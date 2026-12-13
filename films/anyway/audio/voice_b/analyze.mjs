// voice_b — analyse takes: node analyze.mjs [prefix] → analysis/<name>.json + a table.
// Pitch (normalised autocorrelation, 45–400 Hz), pitch range, contour, periodicity ("clarity": lower = rougher/gravellier),
// trim points (first/last 10 ms frame within 40 dB of the loudest), and ElevenLabs speech to text (with audio events).
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import * as E from './lib.mjs';
mkdirSync('analysis', { recursive: true });
const prefix = process.argv[2] || '';
const noStt = process.argv.includes('--no-stt');
const files = readdirSync('raw').filter(f => /\.(wav|mp3)$/.test(f) && f.startsWith(prefix)).sort();

export function decode(path, sr) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg decode failed ' + path);
  const b = r.stdout; return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
}
const db = (x) => 20 * Math.log10(Math.max(1e-9, x));
function envelope(x, sr, hop = 0.01, win = 0.02) {
  const H = Math.round(sr * hop), W = Math.round(sr * win), out = [];
  for (let s = 0; s + W <= x.length; s += H) { let e = 0; for (let k = 0; k < W; k++) e += x[s + k] * x[s + k]; out.push(Math.sqrt(e / W)); }
  return out;
}
function pitch(x, sr) {
  const W = Math.round(sr * 0.04), H = Math.round(sr * 0.01), lo = Math.floor(sr / 400), hi = Math.ceil(sr / 45);
  const fr = [];
  for (let s = 0; s + W + hi <= x.length; s += H) {
    let e0 = 0; for (let k = 0; k < W; k++) e0 += x[s + k] * x[s + k];
    const r = new Float32Array(hi + 1);
    let best = 0;
    for (let t = lo; t <= hi; t++) {
      let c = 0, e1 = 0; for (let k = 0; k < W; k++) { c += x[s + k] * x[s + k + t]; e1 += x[s + k + t] * x[s + k + t]; }
      r[t] = c / Math.sqrt(e0 * e1 + 1e-12); if (r[t] > best) best = r[t];
    }
    // first local peak within 90% of the best (avoids sub-octave errors)
    let lag = 0;
    for (let t = lo + 1; t < hi; t++) if (r[t] >= 0.9 * best && r[t] >= r[t - 1] && r[t] >= r[t + 1]) { lag = t; break; }
    fr.push({ t: (s + W / 2) / sr, rms: Math.sqrt(e0 / W), clar: best, f0: lag ? sr / lag : 0 });
  }
  return fr;
}
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; };
export function analyse(path) {
  const sr = 16000, x = decode(path, sr);
  const env = envelope(x, sr); const mx = Math.max(...env);
  const thr = Math.max(mx * Math.pow(10, -40 / 20), Math.pow(10, -62 / 20));
  let a = env.findIndex(v => v > thr), b = env.length - 1 - [...env].reverse().findIndex(v => v > thr);
  const start = Math.max(0, a * 0.01 - 0.02), end = Math.min(x.length / sr, b * 0.01 + 0.02 + 0.06);
  const fr = pitch(x, sr);
  const loud = fr.filter(f => f.rms > mx * Math.pow(10, -22 / 20));
  const voiced = loud.filter(f => f.clar > 0.45 && f.f0 > 0);
  const f0s = voiced.map(f => f.f0);
  const first = voiced.slice(0, Math.max(1, Math.floor(voiced.length / 3))).map(f => f.f0), last = voiced.slice(-Math.max(1, Math.floor(voiced.length / 3))).map(f => f.f0);
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  return {
    dur_raw: +(x.length / sr).toFixed(3), trim: [+start.toFixed(3), +end.toFixed(3)], dur_trim: +(end - start).toFixed(3),
    peak_db: +db(pk).toFixed(1), f0_med: +pct(f0s, 0.5).toFixed(1), f0_p10: +pct(f0s, 0.1).toFixed(1), f0_p90: +pct(f0s, 0.9).toFixed(1),
    range_st: f0s.length ? +(12 * Math.log2(pct(f0s, 0.9) / pct(f0s, 0.1))).toFixed(1) : 0,
    contour_st: f0s.length ? +(12 * Math.log2(pct(last, 0.5) / pct(first, 0.5))).toFixed(1) : 0,
    voiced_s: +(voiced.length * 0.01).toFixed(2), loud_s: +(loud.length * 0.01).toFixed(2),
    clarity: +(voiced.reduce((s, f) => s + f.clar, 0) / Math.max(1, voiced.length)).toFixed(2),
  };
}
async function stt(path) {
  const buf = readFileSync(path);
  for (const model of ['scribe_v3', 'scribe_v2']) {
    const form = new FormData();
    form.append('model_id', model); form.append('tag_audio_events', 'true'); form.append('timestamps_granularity', 'word'); form.append('language_code', 'en');
    form.append('file', new Blob([buf]), path.split('/').pop());
    try { const j = await E.postForm('/v1/speech-to-text', form); return { model, text: j.text, words: (j.words || []).filter(w => w.type !== 'spacing').map(w => ({ text: w.text, type: w.type, start: w.start, end: w.end })) }; }
    catch (e) { if (model === 'scribe_v2') return { error: e.message.slice(0, 200) }; }
  }
}
const rows = [];
await Promise.all(files.map(async (f) => {
  const name = f.replace(/\.(wav|mp3)$/, '');
  const A = analyse('raw/' + f);
  const cache = 'analysis/' + name + '.json';
  let S = existsSync(cache) ? JSON.parse(readFileSync(cache, 'utf8')).stt : null;
  if (!S && !noStt) S = await stt('raw/' + f);
  writeFileSync(cache, JSON.stringify({ name, ...A, stt: S }, null, 1));
  rows.push({ name, ...A, heard: S ? (S.text || S.error) : '' , words: S && S.words ? S.words.map(w => w.text + '@' + w.start + '-' + w.end).join(' ') : '' });
}));
rows.sort((p, q) => p.name.localeCompare(q.name));
for (const r of rows) console.log([r.name.padEnd(22), 'raw ' + r.dur_raw, 'trim ' + r.dur_trim, 'pk ' + r.peak_db, 'F0 ' + r.f0_med + ' [' + r.f0_p10 + '-' + r.f0_p90 + ']', 'rng ' + r.range_st + 'st', 'contour ' + r.contour_st + 'st', 'voiced ' + r.voiced_s, 'clar ' + r.clarity, '| ' + r.heard, '| ' + r.words].join('  '));
