import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const files = process.argv.slice(2);
function key() {
  const env = { ...process.env };
  if (!env.BW_SESSION) { const s = spawnSync('security', ['find-generic-password', '-a', env.USER, '-s', 'bw-session', '-w'], { encoding: 'utf8' }); if (s.status === 0) env.BW_SESSION = s.stdout.trim(); }
  const r = spawnSync('bw', ['list', 'items', '--search', 'elevenlabs'], { encoding: 'utf8', env, maxBuffer: 1 << 24 });
  for (const it of JSON.parse(r.stdout)) { const m = /\b(sk_[A-Za-z0-9]{20,})\b/.exec(it.notes ?? ''); if (it.type === 2 && m) return m[1]; }
  throw new Error('no key');
}
const K = key(), out = {};
let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (i < files.length) { const f = files[i++]; try {
  const fd = new FormData(); fd.append('model_id', 'scribe_v2'); fd.append('tag_audio_events', 'true');
  fd.append('file', new Blob([readFileSync(path.join(HERE, f))], { type: 'audio/wav' }), f);
  const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': K }, body: fd });
  const j = r.ok ? await r.json() : { text: 'HTTP ' + r.status + ' ' + (await r.text()).slice(0, 120) };
  out[f] = (j.text ?? '').trim();
} catch (e) { out[f] = 'ERR ' + e.message; } } }));
writeFileSync(path.join(HERE, 'review', 'stt.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out, null, 1));