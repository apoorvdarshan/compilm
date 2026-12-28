#!/usr/bin/env python3
"""flowd: the one place that talks to ElevenLabs for this film.

It holds the API key in memory only (from $ELEVENLABS_API_KEY or the Bitwarden note "API elevenlabs"), listens on
127.0.0.1, queues work so many agents can share it, keeps a ledger, and refuses work once the budget is spent.
The key is never printed, logged, written to disk or put in a URL. Start: python3 tools/flowd.py  (see tools/flow)."""
import base64, json, os, re, subprocess, sys, threading, time, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = int(os.environ.get("FLOW_PORT", "7431"))
API = "https://api.elevenlabs.io"
LEDGER = ROOT / "out" / "ledger.jsonl"
# Credits this film may use in total, counted from the first run (out/budget.json keeps the starting figure).
BUDGET = int(os.environ.get("FLOW_BUDGET", "6000000"))
SEM = {"video": threading.Semaphore(12), "image": threading.Semaphore(20), "audio": threading.Semaphore(6)}
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4",
        ".mov": "video/quicktime", ".wav": "audio/wav", ".mp3": "audio/mpeg"}
LOCK = threading.Lock()


def get_key():
    k = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if k:
        return k
    env = dict(os.environ)
    if not env.get("BW_SESSION"):
        r = subprocess.run(["security", "find-generic-password", "-a", env["USER"], "-s", "bw-session", "-w"], capture_output=True, text=True)
        env["BW_SESSION"] = r.stdout.strip()
    r = subprocess.run(["bw", "list", "items", "--search", "elevenlabs", "--nointeraction"], capture_output=True, text=True, env=env)
    for it in json.loads(r.stdout or "[]"):
        m = re.search(r"\b(sk_[A-Za-z0-9]{20,})\b", it.get("notes") or "")
        if m:
            return m.group(1)
    sys.exit("flowd: no ElevenLabs key (is Bitwarden unlocked?)")


KEY = get_key()


def call(method, path, body=None, timeout=600):
    data = json.dumps(body).encode() if body is not None else None
    h = {"xi-api-key": KEY}
    if data:
        h["content-type"] = "application/json"
    req = urllib.request.Request(API + path, data=data, headers=h, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), dict(r.headers)


def used():
    d = json.loads(call("GET", "/v1/user/subscription", timeout=60)[0])
    return d["character_count"], d["character_limit"]


def start_mark():
    p = ROOT / "out" / "budget.json"
    if p.exists():
        return json.loads(p.read_text())["start"]
    u, lim = used()
    p.parent.mkdir(exist_ok=True)
    p.write_text(json.dumps({"start": u, "limit": lim, "at": time.strftime("%F %T")}))
    return u


START = start_mark()
_spent = [0, 0.0]


def spent():
    if time.time() - _spent[1] > 20:
        try:
            _spent[0] = used()[0] - START
            _spent[1] = time.time()
        except Exception:
            pass
    return _spent[0]


def ref(p):
    f = Path(p)
    if not f.is_absolute():
        f = ROOT / f
    return {"type": "inline_base64", "content_base64": base64.b64encode(f.read_bytes()).decode(), "mime_type": MIME[f.suffix.lower()]}


def ledger(row):
    with LOCK:
        LEDGER.parent.mkdir(exist_ok=True)
        with LEDGER.open("a") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def inside(p):
    f = Path(p)
    f = (f if f.is_absolute() else ROOT / f).resolve()
    if ROOT not in f.parents:
        raise ValueError(f"output must be inside {ROOT}")
    return f


def fresh(f):
    """Never overwrite: name.png, name-2.png, name-3.png ..."""
    if not f.exists():
        return f
    n = 2
    while (g := f.with_name(f"{f.stem}-{n}{f.suffix}")).exists():
        n += 1
    return g


def run(job):
    kind = job["kind"]
    out = inside(job["out"])
    out.parent.mkdir(parents=True, exist_ok=True)
    if spent() > BUDGET:
        raise RuntimeError(f"the film's credit budget is spent ({spent()} of {BUDGET}); ask the director")
    body = dict(job["body"])
    refs = job.get("refs") or {}
    for k, v in refs.items():
        body[k] = [ref(x) for x in v] if isinstance(v, list) else ref(v)
    t0 = time.time()
    with SEM["audio" if kind in ("tts", "sfx", "music") else kind]:
        t1 = time.time()
        if kind in ("video", "image"):
            for attempt in range(12):
                try:
                    r, hdr = call("POST", f"/v1/flows/{kind}", body)
                    break
                except urllib.error.HTTPError as e:
                    msg = e.read().decode(errors="replace")[:1500]
                    if e.code in (429, 500, 502, 503, 504) and attempt < 11:
                        time.sleep(8 * (attempt + 1))
                        continue
                    raise RuntimeError(f"HTTP {e.code}: {msg}")
            gid = json.loads(r)
            gid = gid.get("id") or gid.get("generation_id")
            while True:
                time.sleep(4)
                try:
                    st = json.loads(call("GET", f"/v1/flows/{kind}/{gid}", timeout=60)[0])
                except Exception as e:
                    if time.time() - t1 > 1800:
                        raise RuntimeError(f"lost {gid}: {e}")
                    continue
                if st["status"] == "completed":
                    break
                if st["status"] == "failed":
                    raise RuntimeError(f"{st.get('failure_reason')}: {st.get('error_message')}")
                if time.time() - t1 > 1800:
                    raise RuntimeError(f"timed out waiting for {gid}")
            with urllib.request.urlopen(st["content_url"], timeout=300) as r:
                data = r.read()
        else:
            path = job["path"]
            for attempt in range(5):
                try:
                    data, hdr = call("POST", path, body)
                    break
                except urllib.error.HTTPError as e:
                    msg = e.read().decode(errors="replace")[:1500]
                    if e.code in (429, 500, 502, 503, 504) and attempt < 4:
                        time.sleep(6 * (attempt + 1))
                        continue
                    raise RuntimeError(f"HTTP {e.code}: {msg}")
            gid = None
        with LOCK:
            out = fresh(out)
            out.write_bytes(data)
    row = {"at": time.strftime("%F %T"), "who": job.get("who"), "kind": kind, "out": str(out.relative_to(ROOT)), "id": gid,
           "queued_s": round(t1 - t0, 1), "took_s": round(time.time() - t1, 1), "refs": refs, "body": job["body"],
           "cost": hdr.get("character-cost") or hdr.get("Character-Cost")}
    ledger(row)
    return {"ok": True, "out": str(out), "took_s": row["took_s"], "queued_s": row["queued_s"], "cost": row["cost"]}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(b)))
        self.end_headers()
        try:
            self.wfile.write(b)
        except BrokenPipeError:
            pass

    def do_GET(self):
        u, lim = used()
        self.send(200, {"spent_by_film": u - START, "budget": BUDGET, "account_used": u, "account_limit": lim})

    def do_POST(self):
        if self.headers.get("x-flow") != "folded":  # a web page can't set this header without permission
            return self.send(403, {"ok": False, "error": "missing x-flow header"})
        try:
            job = json.loads(self.rfile.read(int(self.headers["content-length"])))
            self.send(200, run(job))
        except Exception as e:
            ledger({"at": time.strftime("%F %T"), "error": str(e)[:600]})
            self.send(200, {"ok": False, "error": str(e)[:1500]})


if __name__ == "__main__":
    print(f"flowd on 127.0.0.1:{PORT}, budget {BUDGET}, spent {spent()}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
