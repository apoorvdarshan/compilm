// voice_b — make the deliverables: node process.mjs
// raw/<take>.wav → <out>.wav: 30 Hz high-pass, trimmed (20 ms before the first sound within 40 dB of the loudest
// 10 ms frame, 60 ms after the last; 8 ms fade in, 50 ms fade out), 48 kHz mono 24-bit, sample peak −3.0 dBFS.
// "pitch" (semitones, optional) = tape-style shift (asetrate), which also lowers the formants and slows it a little.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const SR = 48000;
export const PICKS = JSON.parse(readFileSync('picks.json', 'utf8'));
function decode(path, pitch = 0) {
  const k = Math.pow(2, pitch / 12);
  const af = (pitch ? 'asetrate=' + Math.round(48000 * k) + ',aresample=48000,' : '') + 'highpass=f=30';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-af', af, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('decode ' + path + ' ' + r.stderr);
  const b = r.stdout; return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
function wav24(path, x) {
  const n = x.length, buf = Buffer.alloc(44 + n * 3);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 3, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 3, 28); buf.writeUInt16LE(3, 32); buf.writeUInt16LE(24, 34); buf.write('data', 36); buf.writeUInt32LE(n * 3, 40);
  for (let i = 0; i < n; i++) { let v = Math.round(Math.max(-1, Math.min(1, x[i])) * 8388607); buf.writeIntLE(v, 44 + i * 3, 3); }
  writeFileSync(path, buf);
}
const out = [];
for (const p of PICKS) {
  const x = decode('raw/' + p.take + '.wav', p.pitch || 0);
  const H = SR / 100, W = SR / 50, env = [];
  for (let s = 0; s + W <= x.length; s += H) { let e = 0; for (let k = 0; k < W; k++) e += x[s + k] * x[s + k]; env.push(Math.sqrt(e / W)); }
  const mx = Math.max(...env), thr = Math.max(mx * 0.01, 1e-3 * 0.8);
  const a = env.findIndex(v => v > thr), b = env.length - 1 - [...env].reverse().findIndex(v => v > thr);
  const s0 = Math.max(0, a * H - Math.round(0.02 * SR)), s1 = Math.min(x.length, b * H + W + Math.round(0.06 * SR));
  const y = x.slice(s0, s1);
  const fi = Math.round(0.008 * SR), fo = Math.round(0.05 * SR);
  for (let i = 0; i < fi && i < y.length; i++) y[i] *= i / fi;
  for (let i = 0; i < fo && i < y.length; i++) y[y.length - 1 - i] *= i / fo;
  let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v));
  const g = Math.pow(10, -3 / 20) / pk;
  for (let i = 0; i < y.length; i++) y[i] *= g;
  wav24(p.out, y);
  // word timing from speech to text on the raw take, mapped into the processed file
  const A = JSON.parse(readFileSync('analysis/' + p.take + '.json', 'utf8'));
  const k = Math.pow(2, -(p.pitch || 0) / 12);
  const words = (A.stt?.words || []).map(w => ({ text: w.text, start: +((w.start * k) - s0 / SR).toFixed(2), end: +((w.end * k) - s0 / SR).toFixed(2) }));
  out.push({ ...p, dur: +(y.length / SR).toFixed(3), gain_db: +(20 * Math.log10(g)).toFixed(1), trimmed_from: +(s0 / SR).toFixed(3), words });
}
writeFileSync('takes.json', JSON.stringify(out, null, 1));
for (const o of out) console.log(o.out.padEnd(34), o.dur + ' s', 'gain ' + o.gain_db + ' dB', o.words.map(w => w.text + '@' + w.start + '-' + w.end).join(' '));
