// Builds the finished 8.0 s ape power-up screams (film 4.6–12.6 s) from the raw ElevenLabs takes in raw/.
// Pure offline DSP in Node (varispeed with a rising pitch curve, saturation, a rising filter sweep, FFT convolution
// reverb, limiter); ffmpeg only decodes, encodes and measures loudness. Run: node process.mjs [v1 v2 v3]
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('work', { recursive: true });
const SR = 48000, DUR = 8.0, N = Math.round(DUR * SR);
const GOLD = 8.4 - 4.6;           // 3.8 s into the take: the gold flash (hair spikes) = second wind
const AURA = 5.0 - 4.6;           // 0.4 s: the aura ignites = the growl opens into the scream

// ---------- io ----------
function load(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(r.stderr.toString());
  const x = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.byteLength));
  const n = x.length / 2, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = x[2 * i]; R[i] = x[2 * i + 1]; }
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < n; i++) { L[i] /= pk; R[i] /= pk; }     // peak-normalise every source
  return { L, R, n };
}
function save(file, L, R, bits = 24) {
  const x = new Float32Array(L.length * 2);
  for (let i = 0; i < L.length; i++) { x[2 * i] = L[i]; x[2 * i + 1] = R[i]; }
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-c:a', bits === 24 ? 'pcm_s24le' : 'pcm_f32le', file], { input: Buffer.from(x.buffer) });
  if (r.status !== 0) throw new Error(r.stderr.toString());
}
function loudness(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const s = r.stderr; const I = /I:\s+(-?[\d.]+) LUFS/.exec(s.slice(s.lastIndexOf('Summary'))); const P = /Peak:\s+(-?[\d.]+) dBFS/.exec(s.slice(s.lastIndexOf('Summary')));
  return { I: I ? +I[1] : NaN, TP: P ? +P[1] : NaN };
}

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const db = (d) => Math.pow(10, d / 20);
function keys(pts, t) {           // piecewise smooth keys [[t, v], ...]
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) { const [t0, v0] = pts[i], [t1, v1] = pts[i + 1]; if (t <= t1) { const k = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * k * k * (3 - 2 * k); } }
  return pts[pts.length - 1][1];
}
function herm(a, p) {
  const i = Math.floor(p), f = p - i;
  const y0 = a[i - 1] ?? 0, y1 = a[i] ?? 0, y2 = a[i + 1] ?? 0, y3 = a[i + 2] ?? 0;
  const c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
  return ((c3 * f + c2) * f + c1) * f + y1;
}
// read `src` from srcStart (s) at a time-varying rate (rate < 1 = slower and lower), write into [t0, t1) of the take
// loop = [a, b] (source seconds): the sustained part is looped with a 140 ms equal-power crossfade, so a layer never runs dry
function vari(src, srcStart, rateFn, t0, t1, gainFn, mono = false, detune = 0, loop = null) {
  const L = new Float32Array(N), R = new Float32Array(N);
  let p = srcStart * SR;
  const det = Math.pow(2, detune / 1200);
  const A = loop ? loop[0] * SR : 0, B = loop ? loop[1] * SR : 0, XF = 0.14 * SR;
  for (let n = Math.round(t0 * SR); n < Math.min(N, Math.round(t1 * SR)); n++) {
    if (loop && p >= B) p -= (B - A);
    if (p >= src.n - 3) break;
    const tau = n / SR, g = gainFn(tau);
    let l = herm(src.L, p), r = herm(src.R, p);
    if (loop && p > B - XF) { const w = (p - (B - XF)) / XF, q = p - (B - A), c = Math.cos(w * Math.PI / 2), sn = Math.sin(w * Math.PI / 2); l = l * c + herm(src.L, q) * sn; r = r * c + herm(src.R, q) * sn; }
    if (mono) { l = r = 0.5 * (l + r); }
    L[n] = l * g; R[n] = r * g;
    p += rateFn(tau) * det;
  }
  return { L, R };
}
function add(bus, lay, g = 1, pan = 0) {   // pan -1..1 (equal power-ish on top of the source's own stereo)
  const gl = g * Math.min(1, 1 - pan), gr = g * Math.min(1, 1 + pan);
  for (let i = 0; i < N; i++) { bus.L[i] += lay.L[i] * gl; bus.R[i] += lay.R[i] * gr; }
}
// RBJ biquad with per-block coefficient updates: type lp | hp | peak | lowshelf | bp
function biquad(x, type, fFn, qFn, gFn = () => 0) {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  for (let n = 0; n < x.length; n++) {
    if ((n & 31) === 0) {
      const t = n / SR, f = Math.min(fFn(t), SR * 0.45), Q = qFn(t), A = Math.pow(10, gFn(t) / 40);
      const w = 2 * Math.PI * f / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * Q);
      let B0, B1, B2, A0, A1, A2;
      if (type === 'lp') { B0 = (1 - cs) / 2; B1 = 1 - cs; B2 = B0; A0 = 1 + al; A1 = -2 * cs; A2 = 1 - al; }
      else if (type === 'hp') { B0 = (1 + cs) / 2; B1 = -(1 + cs); B2 = B0; A0 = 1 + al; A1 = -2 * cs; A2 = 1 - al; }
      else if (type === 'bp') { B0 = al; B1 = 0; B2 = -al; A0 = 1 + al; A1 = -2 * cs; A2 = 1 - al; }
      else if (type === 'peak') { B0 = 1 + al * A; B1 = -2 * cs; B2 = 1 - al * A; A0 = 1 + al / A; A1 = -2 * cs; A2 = 1 - al / A; }
      else if (type === 'lowshelf') { const sq = 2 * Math.sqrt(A) * al; B0 = A * ((A + 1) - (A - 1) * cs + sq); B1 = 2 * A * ((A - 1) - (A + 1) * cs); B2 = A * ((A + 1) - (A - 1) * cs - sq); A0 = (A + 1) + (A - 1) * cs + sq; A1 = -2 * ((A - 1) + (A + 1) * cs); A2 = (A + 1) + (A - 1) * cs - sq; }
      b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = A1 / A0; a2 = A2 / A0;
    }
    const v = b0 * x[n] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[n]; y2 = y1; y1 = v; y[n] = v;
  }
  return y;
}
const st = (bus, fn) => ({ L: fn(bus.L, 0), R: fn(bus.R, 1) });
function saturate(x, dFn, bias = 0.12) {
  const y = new Float32Array(x.length), tb = Math.tanh(bias);
  for (let n = 0; n < x.length; n++) { const d = dFn(n / SR); y[n] = (Math.tanh(d * x[n] + bias) - tb) / Math.pow(d, 0.55); }
  return y;
}
function peakOf(bus) { let p = 1e-9; for (let i = 0; i < N; i++) p = Math.max(p, Math.abs(bus.L[i]), Math.abs(bus.R[i])); return p; }
function scale(bus, g) { for (let i = 0; i < N; i++) { bus.L[i] *= g; bus.R[i] *= g; } }

// ---------- FFT convolution reverb ----------
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) {
      const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function convolve(x, h) {
  let M = 1; while (M < x.length + h.length) M <<= 1;
  const ar = new Float64Array(M), ai = new Float64Array(M), br = new Float64Array(M), bi = new Float64Array(M);
  ar.set(x); br.set(h); fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < M; i++) { const r = ar[i] * br[i] - ai[i] * bi[i], im = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; ai[i] = im; }
  fft(ar, ai, true); return Float32Array.from(ar.subarray(0, x.length));
}
function makeIR(seed, rt60 = 1.9, len = 2.4) {   // seeded: a big outdoor space (city canyon) with slapback echoes
  let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const n = Math.round(len * SR), h = new Float32Array(n);
  const pre = Math.round(0.035 * SR);
  for (let i = pre; i < n; i++) { const t = (i - pre) / SR; h[i] = rnd() * Math.exp(-6.9 * t / rt60) * (1 - Math.exp(-t / 0.02)); }
  for (const [t, a] of [[0.012, 0.5], [0.027, 0.35], [0.051, 0.3], [0.19, 0.22], [0.33, 0.14], [0.52, 0.08]]) h[Math.round((t + (rnd() * 0.004)) * SR)] += a * (rnd() > 0 ? 1 : -1);
  // darken the tail over time (one-pole low-pass with a falling cutoff)
  let z = 0; for (let i = 0; i < n; i++) { const t = i / SR, fc = 9000 * Math.exp(-t * 1.6) + 900, k = 1 - Math.exp(-2 * Math.PI * fc / SR); z += k * (h[i] - z); h[i] = z; }
  let e = 0; for (const v of h) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) h[i] *= g;
  return h;
}

// ---------- limiter (offline look-ahead: backward attack pass + forward release pass) ----------
function limit(bus, ceilDb = -1.3, att = 0.004, rel = 0.12) {
  const c = db(ceilDb), g = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(bus.L[i]), Math.abs(bus.R[i])); g[i] = p > c ? c / p : 1; }
  const kA = 1 - Math.exp(-1 / (att * SR)), kR = 1 - Math.exp(-1 / (rel * SR));
  for (let i = N - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + (1 - g[i + 1]) * kA);
  for (let i = 1; i < N; i++) g[i] = Math.min(g[i], g[i - 1] + (1 - g[i - 1]) * kR);
  for (let i = 0; i < N; i++) { bus.L[i] *= g[i]; bus.R[i] *= g[i]; }
}
// a slow RMS compressor to even out the source layers (glue), offline
function compress(bus, thrDb = -18, ratio = 3, att = 0.01, rel = 0.15) {
  const kA = 1 - Math.exp(-1 / (att * SR)), kR = 1 - Math.exp(-1 / (rel * SR)); let e = 0;
  for (let i = 0; i < N; i++) {
    const p = 0.5 * (bus.L[i] * bus.L[i] + bus.R[i] * bus.R[i]); e += (p > e ? kA : kR) * (p - e);
    const lv = 10 * Math.log10(e + 1e-12), over = lv - thrDb, gr = over > 0 ? -over * (1 - 1 / ratio) : 0, g = db(gr);
    bus.L[i] *= g; bus.R[i] *= g;
  }
}

// ---------- sources ----------
const S = {
  growlRise: load('raw/sfx_growl_rise.wav'),
  ttsHarry3: load('raw/tts_harry_v3.wav'),
  ttsHarry4: load('raw/tts_harry_v4.wav'),
  roarBed2: load('raw/sfx_roar_bed_2.wav'),
  roarBed: load('raw/sfx_roar_bed.wav'),
  screamA: load('raw/sfx_scream_rise_a.wav'),
  screamB: load('raw/sfx_scream_rise_b.wav'),
  warcry: load('raw/sfx_warcry_human.wav'),
};

// ---------- one take ----------
function build(P) {
  // the shared pitch curve (semitones): a slow climb, a step up on the gold flash, an unhinged wobble at the top
  const semi = (t) => P.rise * Math.pow(clamp(t / DUR), 1.25) + P.goldStep * sstep(GOLD - 0.06, GOLD + 0.14, t)
    + P.vib * sstep(4.6, 7.4, t) * Math.sin(2 * Math.PI * (6.2 + 0.8 * sstep(4.6, 8, t)) * t)
    - 1.2 * (1 - sstep(0, AURA + 0.25, t))
    + (P.cracks ?? []).reduce((a, [c, d, k]) => a + k * sstep(c - 0.03, c + 0.02, t) * (1 - sstep(c + d - 0.02, c + d + 0.05, t)), 0);                                    // the growl starts a little under and rises into the scream
  const rate = (base) => (t) => base * Math.pow(2, semi(t) / 12);
  const bus = { L: new Float32Array(N), R: new Float32Array(N) };
  const env = (pts) => (t) => keys(pts, t);
  const L = P.layers;
  // 0.0–0.9 growl rising (sharp onset at 0), handing over to the scream as the aura ignites (0.4)
  if (L.growl) add(bus, vari(S.ttsHarry3, 0.27, rate(0.66), 0, 1.05, env([[0, 0.75], [0.03, 1], [0.45, 1], [0.95, 0]]), true), L.growl);
  if (L.growl2) add(bus, vari(S.growlRise, 0.86, rate(0.80), 0, 1.0, env([[0, 0.8], [0.03, 1], [0.5, 1], [0.95, 0]])), L.growl2);
  // the monster body: a continuous roar, from just under the growl to the cut
  if (L.bed) add(bus, vari(S.roarBed2, 0.30, rate(P.bedRate ?? 0.72), 0.12, DUR, env([[0.12, 0], [0.5, 1], [DUR, 1]]), false, 0, [2.0, 6.0]), L.bed);
  if (L.low) add(bus, vari(S.screamA, 0.05, rate(0.74), 0.30, 4.9, env([[0.3, 0], [0.6, 1], [4.0, 1], [4.85, 0]]), false, 0, [0.6, 4.6]), L.low);
  // the voice: a human war cry dropped ~9 semitones (a giant's AAAAAH), doubled and detuned for width
  if (L.cry) { add(bus, vari(S.warcry, 0.30, rate(0.60), 0.40, DUR, env([[0.4, 0], [0.75, 1], [DUR, 1]]), true, -5, [1.5, 5.3]), L.cry, -0.35); add(bus, vari(S.warcry, 0.31, rate(0.60), 0.41, DUR, env([[0.41, 0], [0.76, 1], [DUR, 1]]), true, +5, [1.6, 5.25]), L.cry, 0.35); }
  if (L.cry2) add(bus, vari(S.screamB, 0.35, rate(0.64), 0.55, DUR, env([[0.55, 0], [1.0, 1], [DUR, 1]]), false, 0, [1.5, 5.8]), L.cry2);
  // second wind on the gold flash: a fresh roar burst and (anime takes) a human scream on top
  if (L.surge) add(bus, vari(S.roarBed, 0.45, rate(0.70), GOLD - 0.04, DUR, env([[GOLD - 0.04, 0], [GOLD + 0.04, 1], [GOLD + 2.2, 0.9], [DUR, 0.7]]), false, 0, [0.9, 2.7]), L.surge);
  if (L.hero) { add(bus, vari(S.ttsHarry4, 3.22, rate(0.60), GOLD - 0.02, DUR, env([[GOLD - 0.02, 0], [GOLD + 0.06, 1], [DUR, 1]]), true, -4, [3.6, 5.8]), L.hero, -0.2); add(bus, vari(S.ttsHarry4, 3.23, rate(0.60), GOLD - 0.01, DUR, env([[GOLD - 0.01, 0], [GOLD + 0.07, 1], [DUR, 1]]), true, +4, [3.65, 5.75]), L.hero, 0.2); }
  if (L.heroRise) add(bus, vari(S.ttsHarry4, 1.40, rate(0.62), 1.2, GOLD + 0.1, env([[1.2, 0], [1.6, 1], [GOLD - 0.15, 1], [GOLD + 0.1, 0]]), true), L.heroRise);
  // the sub: the roar an octave and a half down, only the chest
  if (L.sub) { const s = vari(S.roarBed2, 0.6, rate(0.36), 0.3, DUR, env([[0.3, 0], [0.9, 1], [DUR, 1]]), true, 0, [2.0, 6.0]); const f = (x) => biquad(biquad(x, 'lp', () => 140, () => 0.7), 'lp', () => 140, () => 0.7); add(bus, { L: f(s.L), R: f(s.R) }, L.sub); }

  scale(bus, 0.5 / peakOf(bus));
  compress(bus, -20, 2.5, 0.02, 0.2);
  scale(bus, 0.6 / peakOf(bus));
  // saturation, growing with the power (and a kick on the gold flash)
  const drive = (t) => P.drive[0] + (P.drive[1] - P.drive[0]) * Math.pow(clamp(t / DUR), 1.1) + P.drive[2] * sstep(GOLD - 0.05, GOLD + 0.1, t);
  let wet = P.noSat ? { L: bus.L.slice(), R: bus.R.slice() } : st(bus, (x) => saturate(x, drive));
  // parallel fuzz (hard, band-limited), faded in for the unhinged top
  if (P.fuzz && !P.noSat) {
    const fz = st(bus, (x) => { const y = new Float32Array(N); for (let i = 0; i < N; i++) y[i] = Math.tanh(18 * x[i]) * 0.5; return biquad(biquad(y, 'hp', () => 350, () => 0.7), 'lp', () => 3800, () => 0.7); });
    const fg = (t) => P.fuzz * sstep(1.0, 7.5, t) + 0.5 * P.fuzz * sstep(GOLD - 0.05, GOLD + 0.1, t);
    for (let i = 0; i < N; i++) { const g = fg(i / SR); wet.L[i] += fz.L[i] * g; wet.R[i] += fz.R[i] * g; }
  }
  // the rising filter sweep: a low-pass opening up + a resonant peak climbing with the scream
  const lpF = (t) => keys([[0, P.lp0], [AURA + 0.15, P.lp0 * 2.4], [GOLD - 0.05, P.lpGold0], [GOLD + 0.12, P.lpGold1], [7.6, 17000], [DUR, 17000]], t);
  const pkF = (t) => 420 * Math.pow(2600 / 420, Math.pow(clamp((t - 0.3) / 7.5), 0.9));
  const eq = (x) => {
    let y = biquad(x, 'hp', (t) => 30 + 15 * clamp(t / DUR), () => 0.7);
    y = biquad(y, 'lp', lpF, () => 0.9);
    y = biquad(y, 'peak', pkF, () => 1.3, (t) => P.peakDb * sstep(0.2, 1.0, t));
    y = biquad(y, 'peak', () => 3200, () => 0.8, () => -2.5);                          // tame the fizz
    y = biquad(y, 'lowshelf', () => 110, () => 0.7, () => P.lowDb);
    return y;
  };
  wet = st(wet, eq);
  // tremolo shake at the top (the whole body shaking with power)
  for (let i = 0; i < N; i++) { const t = i / SR, k = P.trem * sstep(5.0, 7.6, t); const g = 1 - k * (0.5 + 0.5 * Math.sin(2 * Math.PI * 9.5 * t)); wet.L[i] *= g; wet.R[i] *= g; }
  // gain ride: growl at -8 dB, scream erupts at the aura, climbs to the cut
  const ride = (t) => db(keys([[0, -10], [AURA - 0.05, -8.5], [AURA + 0.3, -6.5], [GOLD - 0.1, -4.2], [GOLD + 0.06, -0.4], [GOLD + 0.5, -1.6], [7.0, 0], [DUR, 0.4]], t));
  for (let i = 0; i < N; i++) { const g = ride(i / SR); wet.L[i] *= g; wet.R[i] *= g; }
  // reverb (send, rising with the power)
  const irL = makeIR(11, P.rt60), irR = makeIR(23, P.rt60);
  const send = (t) => P.verb * (0.7 + 0.5 * clamp(t / DUR));
  const sL = new Float32Array(N), sR = new Float32Array(N);
  for (let i = 0; i < N; i++) { const g = send(i / SR); sL[i] = wet.L[i] * g; sR[i] = wet.R[i] * g; }
  const vL = convolve(sL, irL), vR = convolve(sR, irR);
  for (let i = 0; i < N; i++) { wet.L[i] += vL[i] * 0.5; wet.R[i] += vR[i] * 0.5; }
  // edges: a 3 ms fade-in at 0, and the DEAD cut at 8.000 s (a 2 ms ramp only, so it does not click)
  for (let i = 0; i < N; i++) { const t = i / SR; const g = clamp(t / 0.003) * clamp((DUR - t) / 0.002); wet.L[i] *= g; wet.R[i] *= g; }
  return wet;
}

const BASE = { rise: 3.0, goldStep: 2.0, vib: 0.35, drive: [1.6, 4.5, 1.2], fuzz: 0.12, lp0: 1300, lpGold0: 6500, lpGold1: 11000, peakDb: 4, lowDb: 2.5, trem: 0.12, verb: 0.32, rt60: 1.9 };
const TAKES = {
  v1: { name: 'scream_b_v1_beast', ...BASE, rise: 2.5, goldStep: 1.5, vib: 0.25, drive: [1.5, 3.6, 0.8], fuzz: 0.06, lowDb: 3.5, trem: 0.05,
        layers: { growl: 0.7, growl2: 1.0, bed: 1.0, cry: 0.4, cry2: 0.3, surge: 0.95, sub: 0.45 } },
  v2: { name: 'scream_b_v2_anime', ...BASE, rise: 3.5, goldStep: 2.5, vib: 0.45, drive: [1.8, 5.5, 1.5], fuzz: 0.16, peakDb: 4, trem: 0.07, cracks: [[5.25, 0.16, 2.5], [6.55, 0.2, 3]],
        layers: { growl: 1.0, growl2: 0.6, bed: 0.6, cry: 1.0, cry2: 0.5, surge: 0.45, hero: 0.9, heroRise: 0.35, sub: 0.35 } },
  v3: { name: 'scream_b_v3_kaiju_max', ...BASE, rise: 3.0, goldStep: 2.0, vib: 0.4, drive: [1.7, 6.0, 1.6], fuzz: 0.2, peakDb: 3.5, lowDb: 3, trem: 0.08, verb: 0.36, cracks: [[5.6, 0.18, 2.5], [6.9, 0.22, 2.5]],
        layers: { growl: 0.9, growl2: 0.9, bed: 0.95, cry: 0.75, cry2: 0.45, surge: 0.8, hero: 0.6, heroRise: 0.25, sub: 0.4 } },
};

const TARGET = -15;              // LUFS integrated over the 8.0 s; true peak <= -1 dBTP
const which = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TAKES);
const report = [];
const OV = JSON.parse(process.env.OV || '{}');
for (const k of which) {
  const P = { ...TAKES[k], ...OV, layers: { ...TAKES[k].layers, ...(OV.layers || {}) } }; if (process.env.OUT) P.name = process.env.OUT.replace(/\.wav$/, '');
  const out = build(P);
  scale(out, 0.5 / peakOf(out));
  save('work/pre.wav', out.L, out.R, 32);
  const m0 = loudness('work/pre.wav');
  scale(out, db(TARGET - m0.I));
  limit(out, -1.6);
  save(`${P.name}.wav`, out.L, out.R, 24);
  const m = loudness(`${P.name}.wav`);
  report.push({ take: k, file: `${P.name}.wav`, lufs: m.I, truePeak: m.TP });
  console.log(`${P.name}.wav  ${m.I} LUFS  TP ${m.TP} dBFS`);
}
writeFileSync('work/report.json', JSON.stringify(report, null, 1));