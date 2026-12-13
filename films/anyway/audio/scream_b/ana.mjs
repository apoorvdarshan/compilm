// Analysis of raw candidates / finished takes: level envelope (dBFS RMS per 0.25 s), a crude F0 track, spectrogram PNGs.
// Run: node ana.mjs <files...>   (writes analysis/<name>.png and prints a table)
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { basename } from 'node:path';
mkdirSync('analysis', { recursive: true });
export function decode(file, sr = 48000, ch = 1) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', String(ch), '-ar', String(sr), '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(r.stderr.toString());
  return new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 4);
}
function f0(x, sr, i0, n) {
  // normalized autocorrelation, lag range 50..700 Hz
  let best = 0, bl = 0; const lmin = Math.floor(sr / 700), lmax = Math.floor(sr / 50);
  let e0 = 0; for (let i = 0; i < n; i++) e0 += x[i0 + i] * x[i0 + i];
  for (let L = lmin; L <= lmax; L++) {
    let s = 0, e1 = 0; for (let i = 0; i < n; i++) { s += x[i0 + i] * x[i0 + i + L]; e1 += x[i0 + i + L] * x[i0 + i + L]; }
    const c = s / Math.sqrt(e0 * e1 + 1e-12); if (c > best) { best = c; bl = L; }
  }
  return best > 0.55 ? Math.round(sr / bl) : 0;
}
const files = process.argv.slice(2);
const quiet = process.env.QUIET;
for (const f of files) {
  const sr = 16000, x = decode(f, sr, 1);
  const dur = x.length / sr, hop = 0.25 * sr;
  const env = [], pit = [];
  for (let i = 0; i + hop <= x.length; i += hop) {
    let s = 0; for (let k = 0; k < hop; k++) s += x[i + k] * x[i + k];
    env.push(Math.round(10 * Math.log10(s / hop + 1e-12)));
    pit.push(i + hop + 1200 < x.length ? f0(x, sr, i, 800) : 0);
  }
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  const p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=channels,sample_rate', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();
  console.log(`${basename(f)}  [${p}]  ${dur.toFixed(2)}s  peak ${(20 * Math.log10(pk)).toFixed(1)} dBFS`);
  console.log('  dB : ' + env.join(' '));
  console.log('  F0 : ' + pit.join(' '));
  const png = `analysis/${basename(f).replace(/\.\w+$/, '')}.png`;
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-lavfi', `showspectrumpic=s=900x260:mode=combined:fscale=log:legend=1:color=intensity:start=30:stop=12000`, png]);
}