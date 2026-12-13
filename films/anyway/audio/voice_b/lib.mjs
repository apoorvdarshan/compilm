// voice_b — ElevenLabs helpers for the lizard's "…anyway." takes.
// The API key is read from the Bitwarden secure note (search "elevenlabs") using the bw session kept in the macOS
// Keychain as `bw-session` (or $ELEVENLABS_API_KEY). It is never printed, never written to disk, never put in a URL:
// it is sent only in the xi-api-key header.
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
  if (r.status !== 0) throw new Error('no ElevenLabs key: unlock Bitwarden (bw) or set ELEVENLABS_API_KEY');
  for (const it of JSON.parse(r.stdout)) {
    const m = /\b(sk_[A-Za-z0-9]{20,})\b/.exec(it.notes ?? '');
    if (it.type === 2 && m) return (KEY = m[1]);
  }
  throw new Error('no ElevenLabs key found in the Bitwarden notes matching "elevenlabs"');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function get(path) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path, { headers: { 'xi-api-key': key() } });
    if (r.ok) return r.json();
    const msg = (await r.text()).slice(0, 400);
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 4) { await sleep(2500 * (attempt + 1)); continue; }
    throw new Error(`HTTP ${r.status} GET ${path.split('?')[0]}: ${msg}`);
  }
}

/** POST JSON. If out is given, the binary answer is saved there (atomically) and the headers returned; else JSON. */
export async function post(path, body, out = null) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path, {
      method: 'POST',
      headers: { 'xi-api-key': key(), 'Content-Type': 'application/json', Accept: '*/*' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      if (!out) return r.json();
      const buf = Buffer.from(await r.arrayBuffer());
      writeFileSync(out + '.part', buf); renameSync(out + '.part', out);
      return Object.fromEntries(r.headers.entries());
    }
    const msg = (await r.text()).slice(0, 500);
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 4) { await sleep(3000 * (attempt + 1)); continue; }
    const e = new Error(`HTTP ${r.status} POST ${path.split('?')[0]}: ${msg}`); e.status = r.status; throw e;
  }
}

/** POST multipart form (speech to text). */
export async function postForm(path, form) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'xi-api-key': key() }, body: form });
  if (!r.ok) throw new Error(`HTTP ${r.status} POST ${path}: ${(await r.text()).slice(0, 400)}`);
  return r.json();
}
