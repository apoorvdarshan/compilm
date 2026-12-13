// ElevenLabs helper for audio/scream_b. The API key is read from the Bitwarden secure note (bw, session from the
// macOS Keychain item `bw-session`) inside this process only: never printed, never written to disk, never put in a URL.
// It is sent only in the xi-api-key header.
import { spawnSync } from 'node:child_process';
import { writeFileSync, renameSync } from 'node:fs';

export const API = 'https://api.elevenlabs.io';
let KEY = null;
export function key() {
  if (KEY) return KEY;
  const env = { ...process.env };
  if (!env.BW_SESSION) {
    const s = spawnSync('security', ['find-generic-password', '-a', env.USER, '-s', 'bw-session', '-w'], { encoding: 'utf8' });
    if (s.status === 0) env.BW_SESSION = s.stdout.trim();
  }
  const r = spawnSync('bw', ['list', 'items', '--search', 'elevenlabs'], { encoding: 'utf8', env, maxBuffer: 1 << 24 });
  if (r.status !== 0) throw new Error('bw failed (locked?)');
  for (const it of JSON.parse(r.stdout)) {
    const m = /\b(sk_[A-Za-z0-9]{20,})\b/.exec(it.notes ?? '');
    if (it.type === 2 && m) return (KEY = m[1]);
  }
  throw new Error('no ElevenLabs key found in Bitwarden');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function post(path, body, out, query = '') {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path + query, {
      method: 'POST',
      headers: { 'xi-api-key': key(), 'Content-Type': 'application/json', Accept: '*/*' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer());
      if (out) { writeFileSync(out + '.part', buf); renameSync(out + '.part', out); }
      return { headers: Object.fromEntries(r.headers.entries()), buf };
    }
    const msg = (await r.text()).slice(0, 400);
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 8) { await sleep(2500 * (attempt + 1)); continue; }
    throw new Error(`HTTP ${r.status} for ${path}: ${msg}`);
  }
}
export async function postJSON(path, body) {
  const { buf } = await post(path, body, null);
  return JSON.parse(buf.toString('utf8'));
}
export async function postForm(path, form) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path, { method: 'POST', headers: { 'xi-api-key': key() }, body: form });
    if (r.ok) return r.json();
    const msg = (await r.text()).slice(0, 400);
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 6) { await sleep(2500 * (attempt + 1)); continue; }
    throw new Error(`HTTP ${r.status} for ${path}: ${msg}`);
  }
}
export async function get(path) {
  const r = await fetch(API + path, { headers: { 'xi-api-key': key() } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${path}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}