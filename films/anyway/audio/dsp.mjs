// …anyway — the small DSP kit the soundtrack is mixed with (48 kHz stereo float, decoded by ffmpeg).
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

export const SR = 48000;
export const db = (x) => Math.pow(10, x / 20);
export const todb = (x) => 20 * Math.log10(Math.max(x, 1e-9));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** A stereo clip: { l, r } Float32Arrays of the same length. */
export const clip = (n) => ({ l: new Float32Array(n), r: new Float32Array(n) });
export const len = (c) => c.l.length;
export const copy = (c) => ({ l: c.l.slice(), r: c.r.slice() });

export function decode(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error('ffmpeg could not decode ' + file + ': ' + r.stderr);
  const f = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 4);
  const n = f.length / 2, c = clip(n);
  for (let i = 0; i < n; i++) { c.l[i] = f[2 * i]; c.r[i] = f[2 * i + 1]; }
  return c;
}

export function interleave(c) {
  const n = len(c), f = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) { f[2 * i] = c.l[i]; f[2 * i + 1] = c.r[i]; }
  return f;
}

/** seconds a..b of a clip (b may be past the end: silence) */
export function slice(c, a, b = len(c) / SR) {
  const i0 = Math.max(0, Math.round(a * SR)), i1 = Math.max(i0, Math.round(b * SR)), o = clip(i1 - i0);
  const n = Math.min(len(c), i1) - i0;
  if (n > 0) { o.l.set(c.l.subarray(i0, i0 + n)); o.r.set(c.r.subarray(i0, i0 + n)); }
  return o;
}

export function peak(c) { let m = 0; for (let i = 0; i < len(c); i++) m = Math.max(m, Math.abs(c.l[i]), Math.abs(c.r[i])); return m; }
export function rms(c, a = 0, b = len(c)) { let s = 0; for (let i = a; i < b; i++) s += c.l[i] * c.l[i] + c.r[i] * c.r[i]; return Math.sqrt(s / Math.max(1, 2 * (b - a))); }
/** RMS of the loud part only (samples above 5% of the peak), so silence around a sound doesn't skew its level */
export function loudRms(c) { const p = peak(c) * 0.05; let s = 0, n = 0; for (let i = 0; i < len(c); i++) { const m = Math.max(Math.abs(c.l[i]), Math.abs(c.r[i])); if (m > p) { s += c.l[i] * c.l[i] + c.r[i] * c.r[i]; n += 2; } } return Math.sqrt(s / Math.max(1, n)); }

export function gain(c, g) { const o = copy(c); for (let i = 0; i < len(o); i++) { o.l[i] *= g; o.r[i] *= g; } return o; }
export const toPeak = (c, d) => gain(c, db(d) / Math.max(peak(c), 1e-9));
export const toRms = (c, d) => gain(c, db(d) / Math.max(loudRms(c), 1e-9));

/** per-sample gain from a function of time (seconds from the clip's start), evaluated every 64 samples */
export function automate(c, fn) {
  const o = copy(c); const n = len(o);
  for (let i = 0; i < n; i += 64) { const g0 = fn(i / SR), g1 = fn(Math.min(n, i + 64) / SR); for (let k = 0; k < 64 && i + k < n; k++) { const g = g0 + (g1 - g0) * k / 64; o.l[i + k] *= g; o.r[i + k] *= g; } }
  return o;
}
export function fade(c, fin = 0, fout = 0) {
  const T = len(c) / SR;
  return automate(c, (t) => Math.min(fin > 0 ? clamp(t / fin, 0, 1) : 1, fout > 0 ? clamp((T - t) / fout, 0, 1) : 1));
}

/** envelope: max(|l|,|r|) smoothed by a moving average of `win` seconds */
export function env(c, win = 0.02) {
  const n = len(c), w = Math.max(1, Math.round(win * SR)), e = new Float32Array(n);
  let s = 0; const m = new Float32Array(n);
  for (let i = 0; i < n; i++) m[i] = Math.max(Math.abs(c.l[i]), Math.abs(c.r[i]));
  for (let i = 0; i < n + w; i++) { if (i < n) s += m[i]; if (i - w >= 0) s -= m[i - w]; const j = i - (w >> 1); if (j >= 0 && j < n) e[j] = s / w; }
  return e;
}
/** first sample where the envelope passes `rel` of its maximum */
export function onset(c, rel = 0.06, win = 0.01) { const e = env(c, win); let mx = 0; for (const v of e) mx = Math.max(mx, v); for (let i = 0; i < e.length; i++) if (e[i] > rel * mx) return i; return 0; }
export function loudest(c, win = 0.05) { const e = env(c, win); let mi = 0; for (let i = 1; i < e.length; i++) if (e[i] > e[mi]) mi = i; return mi; }
/** the clip from its first sound (minus a few ms) */
export function trimmed(c, rel = 0.06, pre = 0.006) { return slice(c, Math.max(0, onset(c, rel) / SR - pre)); }

/** RBJ biquad coefficients */
export function coefs(type, f, q = 0.707, g = 0) {
  f = clamp(f, 10, SR * 0.49);
  const w = 2 * Math.PI * f / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q), A = Math.pow(10, g / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
  else if (type === 'ls') { const s = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) - (A - 1) * cs + s); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - s); a0 = (A + 1) + (A - 1) * cs + s; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - s; }
  else if (type === 'hs') { const s = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) + (A - 1) * cs + s); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - s); a0 = (A + 1) - (A - 1) * cs + s; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - s; }
  else throw new Error('filter ' + type);
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** filter a clip; `spec` = [type, f, q, gainDb], f may be a function of time (seconds) for a sweep */
export function filter(c, type, f, q = 0.707, g = 0) {
  const o = copy(c), n = len(o);
  for (const ch of [o.l, o.r]) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, k = coefs(type, typeof f === 'function' ? f(0) : f, q, g);
    for (let i = 0; i < n; i++) {
      if (typeof f === 'function' && (i & 127) === 0) k = coefs(type, f(i / SR), q, g);
      const x = ch[i], y = k[0] * x + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; ch[i] = y;
    }
  }
  return o;
}

/** play the clip at a varying rate (pitch and speed together, like tape): rate(t) with t in output seconds */
export function varispeed(c, rate, outSeconds) {
  const n = Math.round(outSeconds * SR), o = clip(n), N = len(c);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const j = Math.floor(p), f = p - j;
    if (j + 2 >= N) break;
    const h = (a, i0) => { const y0 = a[Math.max(0, i0 - 1)], y1 = a[i0], y2 = a[i0 + 1], y3 = a[i0 + 2]; const c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2); return ((c3 * f + c2) * f + c1) * f + y1; };
    o.l[i] = h(c.l, j); o.r[i] = h(c.r, j);
    p += typeof rate === 'function' ? rate(i / SR) : rate;
  }
  return o;
}
export const semis = (s) => Math.pow(2, s / 12);

/** repeat to `seconds`, each repeat cross-faded into the next (equal power) */
export function looped(c, seconds, cross = 0.8) {
  const n = Math.round(seconds * SR), o = clip(n), L = len(c), x = Math.min(Math.round(cross * SR), L >> 2);
  let pos = 0;
  while (pos < n) {
    for (let i = 0; i < L && pos + i < n; i++) {
      let g = 1;
      if (pos > 0 && i < x) g = Math.sin(0.5 * Math.PI * i / x);
      if (i > L - x) g *= Math.cos(0.5 * Math.PI * (i - (L - x)) / x);
      o.l[pos + i] += c.l[i] * g; o.r[pos + i] += c.r[i] * g;
    }
    pos += L - x;
  }
  return o;
}

/** constant-power pan, p in -1..1 */
export function pan(c, p) { const a = (p + 1) * Math.PI / 4, gl = Math.cos(a) * Math.SQRT2, gr = Math.sin(a) * Math.SQRT2; const o = copy(c); for (let i = 0; i < len(o); i++) { o.l[i] *= gl; o.r[i] *= gr; } return o; }
/** mono-ise partly (0 = as is, 1 = mono) */
export function narrow(c, k) { const o = copy(c); for (let i = 0; i < len(o); i++) { const m = 0.5 * (o.l[i] + o.r[i]); o.l[i] += (m - o.l[i]) * k; o.r[i] += (m - o.r[i]) * k; } return o; }

/** flatten a sound's level (an "auto-sustain"): divide by its slow envelope, boost limited to maxDb */
export function sustain(c, win = 0.3, maxDb = 9) {
  const e = env(c, win); let mx = 0; for (const v of e) mx = Math.max(mx, v);
  const o = copy(c), lim = db(maxDb);
  for (let i = 0; i < len(o); i++) { const g = Math.min(lim, mx / Math.max(e[i], 1e-6)); o.l[i] *= g; o.r[i] *= g; }
  return o;
}

export function softclip(c, drive = 1) { const o = copy(c); const k = Math.tanh(drive); for (let i = 0; i < len(o); i++) { o.l[i] = Math.tanh(o.l[i] * drive) / k; o.r[i] = Math.tanh(o.r[i] * drive) / k; } return o; }

/** look-ahead limiter: the gain is already down when a peak arrives (sliding minimum, then a moving average) */
export function limit(c, ceilingDb = -1.5, window = 0.008) {
  const n = len(c), w = Math.round(window * SR) | 1, h = w >> 1, ceil = db(ceilingDb);
  const need = new Float32Array(n + 2 * h).fill(1);
  for (let i = 0; i < n; i++) need[i + h] = Math.min(1, ceil / Math.max(Math.abs(c.l[i]), Math.abs(c.r[i]), 1e-9));
  const low = new Float32Array(n + 2 * h).fill(1), dq = new Int32Array(need.length); let qh = 0, qt = 0;
  for (let i = 0; i < need.length; i++) {
    while (qt > qh && need[dq[qt - 1]] >= need[i]) qt--; dq[qt++] = i;
    if (dq[qh] <= i - w) qh++;
    if (i >= w - 1) low[i - h] = need[dq[qh]];
  }
  const o = copy(c); let s = 0, minG = 1;
  for (let i = 0; i < n + w; i++) {
    if (i < low.length) s += low[i]; if (i - w >= 0) s -= low[i - w];
    const j = i - w + 1; if (j >= 0 && j < n) { const g = Math.min(s / w, need[j + h] < 1 ? need[j + h] : 1e9, 1); const gg = Math.min(g, s / w); o.l[j] *= gg; o.r[j] *= gg; minG = Math.min(minG, gg); }
  }
  return { out: o, minGainDb: todb(minG) };
}

/** EBU R128 via ffmpeg: integrated loudness, true peak, loudness range */
export function loudness(c) {
  const f = interleave(c);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { input: Buffer.from(f.buffer), maxBuffer: 1 << 26 });
  const s = r.stderr.toString();
  const num = (re) => { const m = [...s.matchAll(re)]; return m.length ? parseFloat(m[m.length - 1][1]) : NaN; };
  return { I: num(/I:\s+(-?[\d.]+) LUFS/g), LRA: num(/LRA:\s+(-?[\d.]+) LU/g), TP: num(/Peak:\s+(-?[\d.inf]+) dBFS/g) };
}
/** momentary loudness per 100 ms (LUFS), via ffmpeg's framelog */
export function momentary(c) {
  const f = interleave(c);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-v', 'verbose', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-af', 'ebur128=framelog=verbose', '-f', 'null', '-'], { input: Buffer.from(f.buffer), maxBuffer: 1 << 26 });
  const out = [];
  for (const m of r.stderr.toString().matchAll(/t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.inf]+)\s+S:\s*(-?[\d.inf]+)/g)) out.push([parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])]);
  return out;
}

export function writeWav24(file, c) {
  const n = len(c), data = Buffer.alloc(n * 6), hdr = Buffer.alloc(44);
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < n; i++) for (let ch = 0; ch < 2; ch++) {
    const x = (ch ? c.r : c.l)[i];
    let v = Math.round(clamp(x, -1, 1) * 8388607 + (rnd() - rnd()));   // TPDF dither
    v = clamp(v, -8388608, 8388607); data.writeIntLE(v, (i * 2 + ch) * 3, 3);
  }
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write('WAVE', 8); hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 6, 28); hdr.writeUInt16LE(6, 32); hdr.writeUInt16LE(24, 34);
  hdr.write('data', 36); hdr.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([hdr, data]));
}

/** a tiny PNG writer for review plots (RGB) */
export function writePng(file, w, h, px /* Uint8Array w*h*3 */) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(px.buffer, px.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const chunk = (t, d) => { const b = Buffer.alloc(8 + d.length + 4); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc32(Buffer.concat([Buffer.from(t), d])) >>> 0, 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; ih[10] = 0; ih[11] = 0; ih[12] = 0;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}