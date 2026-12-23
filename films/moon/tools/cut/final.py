#!/usr/bin/env python3
"""final.py [--pct 100] [--samples 32] [--jobs 2] [--chunk 24] [sNN ...]
The full render: every shot in chunks through tools/bk, into out/final/sNN/NNNN.png. Frames that exist are kept, so it can be
stopped and started again. A chunk that fails is tried three times, then split in two."""
import argparse, json, os, shutil, subprocess, sys, threading, time, glob, queue
F = os.path.dirname(os.path.dirname(os.path.dirname(os.path.realpath(__file__))))
p = argparse.ArgumentParser(description=__doc__); p.add_argument('shots', nargs='*'); p.add_argument('--pct', type=int, default=100); p.add_argument('--samples', type=int, default=32)
p.add_argument('--jobs', type=int, default=2); p.add_argument('--chunk', type=int, default=24); a = p.parse_args()
SH = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import('{F}/src/story.js').then(m=>console.log(JSON.stringify(m.SHOTS)))"], capture_output=True, text=True, check=True).stdout)
name = lambda s, f: f'{F}/out/final/{s}/{f:04d}.png'
ok = lambda q: os.path.exists(q) and os.path.getsize(q) > 200_000 and open(q, 'rb').read()[-8:] == b'IEND\xaeB`\x82'
log = open(f'{F}/out/final.log', 'a'); lock = threading.Lock(); t0 = time.time()
def say(*x):
    with lock: s = time.strftime('%H:%M:%S ') + ' '.join(map(str, x)); print(s, flush=True); log.write(s + '\n'); log.flush()
todo = []
for s in (a.shots or SH):
    os.makedirs(f'{F}/out/final/{s}', exist_ok=True); miss = [f for f in range(SH[s][0], SH[s][1] + 1) if not ok(name(s, f))]
    while miss:
        run = [miss[0]]
        while len(run) < a.chunk and len(miss) > len(run) and miss[len(run)] == run[-1] + 1: run.append(miss[len(run)])
        todo.append((s, run[0], run[-1])); miss = miss[len(run):]
bad = []; busy = set(); cv = threading.Condition(); done = 0; total = sum(h - l + 1 for _, l, h in todo)
def work():
    global done
    while True:
        with cv:
            while True:
                i = next((i for i, t in enumerate(todo) if t[0] not in busy), None)  # one worker per shot: bk writes to out/sNN
                if i is not None: s, lo, hi = todo.pop(i); busy.add(s); break
                if not todo: return
                cv.wait(5)
        good = False
        for n in range(3):
            shutil.rmtree(f'{F}/out/{s}', ignore_errors=True); t = time.time()
            r = subprocess.run([f'{F}/tools/bk', 'render', s, '--pct', str(a.pct), '--samples', str(a.samples), '--range', f'{lo}-{hi}'], capture_output=True, text=True, env={**os.environ, 'MOON_DIRECTOR': '1'})
            for q in glob.glob(f'{F}/out/{s}/frame_*.png'):
                if ok(q): shutil.move(q, name(s, int(q[-8:-4])))
            trouble = [l for l in r.stdout.splitlines() if l.startswith('PROBLEM') and 'info' not in l]
            if all(ok(name(s, f)) for f in range(lo, hi + 1)): good = True; break
            say(s, lo, hi, 'try', n + 1, 'failed', (r.stdout + r.stderr)[-500:].replace('\n', ' '))
        with cv:
            busy.discard(s)
            if good: done += hi - lo + 1; say(f'{s} {lo}-{hi} {time.time() - t:.0f}s | {done}/{total} frames, {(time.time() - t0) / 60:.1f} min, left {(time.time() - t0) / done * (total - done) / 60:.0f} min', *trouble[:2])
            elif hi > lo: m = (lo + hi) // 2; todo[:0] = [(s, lo, m), (s, m + 1, hi)]
            else: bad.append((s, lo)); say('GIVING UP', s, lo)
            cv.notify_all()
T = [threading.Thread(target=work) for _ in range(a.jobs)]; [t.start() for t in T]; [t.join() for t in T]
say('finished', done, 'of', total, 'in', f'{(time.time() - t0) / 60:.1f} min', 'missing', bad); sys.exit(bool(bad))
