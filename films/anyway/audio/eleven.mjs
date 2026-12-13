// ElevenLabs over HTTPS for the …anyway soundtrack: the API key, one POST helper, one GET helper.
//
// The key is never stored, printed or put in a URL. It comes from $ELEVENLABS_API_KEY if set, otherwise from the
// Bitwarden secure note "API elevenlabs" (bw, unlocked with the session kept in the macOS Keychain as `bw-session`).
// It is sent only in the xi-api-key header.
import { spawnSync } from 'node:child_process';
import { writeFileSync, renameSync } from 'node:fs';

export const API = 'https://api.elevenlabs.io';
let KEY = null;

export function key() {
  if (KEY) return KEY;
  if (process.env.ELEVENLABS_API_KEY) return (KEY = process.env.ELEVENLABS_API_KEY.trim());
  const env = { ...process.env };
  if (!env.BW_SESSION) {
    const s = spawnSync('security', ['find-generic-password', '-a', env.USER, '-s', 'bw-session', '-w'], { encoding: 'utf8' });
    if (s.status === 0) env.BW_SESSION = s.stdout.trim();
  }
  const r = spawnSync('bw', ['list', 'items', '--search', 'elevenlabs'], { encoding: 'utf8', env, maxBuffer: 1 << 24 });
  if (r.status !== 0) throw new Error('no ElevenLabs key: set ELEVENLABS_API_KEY or unlock Bitwarden (bw)');
  for (const it of JSON.parse(r.stdout)) {
    const m = /\b(sk_[A-Za-z0-9]{20,})\b/.exec(it.notes ?? '');
    if (it.type === 2 && m) return (KEY = m[1]);
  }
  throw new Error('no ElevenLabs key in the Bitwarden note "API elevenlabs"');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** POST JSON, save the binary answer to `out` (atomically). Returns the response headers. */
export async function post(path, body, out, query = '') {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path + query, {
      method: 'POST',
      headers: { 'xi-api-key': key(), 'Content-Type': 'application/json', Accept: '*/*' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer());
      writeFileSync(out + '.part', buf); renameSync(out + '.part', out);
      return Object.fromEntries(r.headers.entries());
    }
    const msg = (await r.text()).slice(0, 400);
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 4) { await sleep(3000 * (attempt + 1)); continue; }
    throw new Error(`HTTP ${r.status} for ${path}: ${msg}`);
  }
}

/** POST multipart form data (speech to text), JSON answer. */
export async function postForm(path, form) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'xi-api-key': key() }, body: form });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${path}: ${(await r.text()).slice(0, 400)}`);
  return r.json();
}

export async function get(path) {
  const r = await fetch(API + path, { headers: { 'xi-api-key': key() } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${path}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}