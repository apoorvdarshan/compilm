#!/usr/bin/env node
// sfx_b — trim, level and measure the raw takes.
//   node audio/sfx_b/process.mjs
// writes audio/sfx_b/<cue>_<take>.wav (48 kHz, 24-bit stereo, peak -1 dBFS, starts a few ms before the first sound,
// silent tail cut, short fades), fitted variants (*_fit.wav), review/<cue>.png spectrogram sheets and review/analysis.json.
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../dsp.mjs';
import { CUES } from './gen.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, 'raw'), REVIEW = path.join(HERE, 'review');
const { SR, db, todb } = D;
const PEAK_DB = -1.0;
// 'hit': the sync point is a transient near the start; 'swell': the sound builds (whistle, whooshes)
const KIND = { thwack: 'hit', twinkle: 'hit', splash: 'hit', house_crunch: 'hit', gold_bwoom: 'hit', meteor_impact: 'hit', zoom: 'swell', whistle: 'swell', meteor_whoosh: 'swell' };

function envMax(c, win) { return D.env(c, win); }
function maxOf(a) { let m = 0; for (const v of a) if (v > m) m = v; return m; }
const cosFade = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
function fades(c, fin, fout) {
  const o = D.copy(c), n = D.len(o), a = Math.round(fin * SR), b = Math.round(fout * SR);
  for (let i = 0; i < Math.min(a, n); i++) { const g = cosFade(i / a); o.l[i] *= g; o.r[i] *= g; }
  for (let i = 0; i < Math.min(b, n); i++) { const g = cosFade(i / b); o.l[n - 1 - i] *= g; o.r[n - 1 - i] *= g; }
  return o;
}
function pad(c, before, after = 0) { const o = D.clip(D.len(c) + before + after); o.l.set(c.l, before); o.r.set(c.r, before); return o; }

/** trim: start `pre` s before the first sample above `headDb` re peak; end `post` s after the last sample above `tailDb` */
function trim(c, headDb, tailDb, pre, post) {
  const e2 = envMax(c, 0.002), e20 = envMax(c, 0.02), P2 = maxOf(e2), P20 = maxOf(e20);
  let on = 0; while (on < e2.length && e2[on] < P2 * db(headDb)) on++;
  let off = e20.length - 1; while (off > on && e20[off] < P20 * db(tailDb)) off--;
  const a = Math.max(0, on - Math.round(pre * SR)), b = Math.min(D.len(c), off + Math.round(post * SR));
  return { c: D.slice(c, a / SR, b / SR), a: a / SR, b: b / SR, cutTail: b < D.len(c) - 0.01 * SR };
}

// ---------- tiny FFT for the measurements
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
function spectrum(c, t0, N = 4096) {
  const re = new Float64Array(N), im = new Float64Array(N), i0 = Math.round(t0 * SR);
  for (let i = 0; i < N; i++) { const k = i0 + i; const x = k >= 0 && k < D.len(c) ? 0.5 * (c.l[k] + c.r[k]) : 0; re[i] = x * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); }
  fft(re, im); const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i], im[i]); return m;
}
function centroid(m) { let s = 0, w = 0; for (let i = 1; i < m.length; i++) { const p = m[i] * m[i]; s += p * i * SR / (2 * m.length); w += p; } return w > 0 ? s / w : 0; }
function peakFreq(m, f0, f1) {
  const N2 = m.length, bin = SR / (2 * N2); let bi = Math.round(f0 / bin);
  for (let i = Math.round(f0 / bin); i <= Math.round(f1 / bin); i++) if (m[i] > m[bi]) bi = i;
  const a = m[bi - 1], b = m[bi], c = m[bi + 1], d = (a - c) / (2 * (a - 2 * b + c) || 1);
  const band = []; for (let i = Math.round(f0 / bin); i <= Math.round(f1 / bin); i++) band.push(m[i]); band.sort((x, y) => x - y);
  return { f: (bi + (Number.isFinite(d) ? d : 0)) * bin, prom: todb(b / Math.max(band[band.length >> 1], 1e-12)) };
}
function lowShare(c, t0, t1, fc = 150) {
  const s = D.slice(c, Math.max(0, t0), t1), lo = D.filter(D.filter(s, 'lp', fc), 'lp', fc);
  let a = 0, b = 0; for (let i = 0; i < D.len(s); i++) { a += lo.l[i] ** 2 + lo.r[i] ** 2; b += s.l[i] ** 2 + s.r[i] ** 2; } return b > 0 ? a / b : 0;
}
/** the sharpest level rise (10 ms windows) in the 0.25 s up to the loudest moment, where the level after it is within `minDb` of the peak */
function sharpestRise(c, minDb = -12) {
  const e = envMax(c, 0.004), P = maxOf(e), w = Math.round(0.01 * SR); let best = -1e9, at = 0;
  const L = Math.round(loudest(c, 0.01) * SR), i0 = Math.max(w, L - Math.round(0.25 * SR)), i1 = Math.min(e.length - w, L + Math.round(0.004 * SR));
  for (let i = i0; i < i1; i += 12) { if (e[i + w] < P * db(minDb)) continue; const j = todb(e[i + w]) - todb(Math.max(e[i - w], P * 1e-4)); if (j > best) { best = j; at = i; } }
  return { t: at / SR, jump: best };
}
function onsets(c, rise = 8, minDb = -24) {
  const e = envMax(c, 0.004), P = maxOf(e), w = Math.round(0.008 * SR), out = []; let last = -1e9;
  for (let i = w; i < e.length - w; i += 48) { if (e[i + w] < P * db(minDb)) continue; const j = todb(e[i + w]) - todb(Math.max(e[i - w], P * 1e-4)); if (j > rise && i - last > 0.05 * SR) { out.push(+(i / SR).toFixed(3)); last = i; } }
  return out;
}
function loudest(c, win = 0.03) { const e = envMax(c, win); let mi = 0; for (let i = 1; i < e.length; i++) if (e[i] > e[mi]) mi = i; return mi / SR; }
function rmsWin(c, t0, t1) { return todb(D.rms(c, Math.max(0, Math.round(t0 * SR)), Math.min(D.len(c), Math.round(t1 * SR)))); }
function loud100(c) { let best = -200; for (let t = 0; t + 0.1 <= D.len(c) / SR + 1e-9; t += 0.01) best = Math.max(best, rmsWin(c, t, t + 0.1)); return best; }
function decayTo(c, from, dbDown) { const e = envMax(c, 0.02); const i0 = Math.round(from * SR); const ref = e[Math.min(i0, e.length - 1)]; for (let i = i0; i < e.length; i++) if (e[i] < ref * db(-dbDown)) return (i - i0) / SR; return null; }
function corr(c) { let a = 0, b = 0, ab = 0; for (let i = 0; i < D.len(c); i++) { a += c.l[i] ** 2; b += c.r[i] ** 2; ab += c.l[i] * c.r[i]; } return ab / Math.sqrt(a * b || 1); }
function pitchTrack(c, f0, f1, step = 0.02, gateDb = -30) {
  const e = envMax(c, 0.02), P = maxOf(e), out = [];
  for (let t = 0; t + 4096 / SR < D.len(c) / SR; t += step) { const i = Math.round((t + 2048 / SR) * SR); if (e[i] < P * db(gateDb)) continue; const p = peakFreq(spectrum(c, t), f0, f1); out.push([+t.toFixed(3), Math.round(p.f), +p.prom.toFixed(1)]); }
  return out;
}

const W = (f, c) => D.writeWav24(path.join(HERE, f), c);
const level = (c) => D.toPeak(c, PEAK_DB);
mkdirSync(REVIEW, { recursive: true });
const report = {};
for (const [cue, spec] of Object.entries(CUES)) {
  const kind = KIND[cue]; report[cue] = [];
  spec.takes.forEach((tk, idx) => {
    const k = idx + 1, src = path.join(RAW, `${cue}_${k}.wav`);
    let c = D.decode(src);
    const rawDur = D.len(c) / SR, rawPeak = todb(D.peak(c));
    c = D.filter(c, 'hp', 20, 0.707);                                       // DC and sub-sonic rumble out
    const tr = kind === 'hit' ? trim(c, -30, -60, 0.004, 0.03) : trim(c, -50, -60, 0.01, 0.03);
    c = fades(tr.c, kind === 'hit' ? 0.0015 : 0.008, Math.min(0.12, 0.15 * D.len(tr.c) / SR));
    c = level(c);
    const name = `${cue}_${k}.wav`; W(name, c);
    const dur = D.len(c) / SR, hitR = sharpestRise(c, kind === 'swell' ? -8 : -12), lo = loudest(c);
    const r = { file: name, prompt: tk[0], seconds: tk[1], influence: tk[2], rawDur: +rawDur.toFixed(3), rawPeakDb: +rawPeak.toFixed(1), headCut: +tr.a.toFixed(3), tailCut: tr.cutTail,
      dur: +dur.toFixed(3), hit: +hitR.t.toFixed(3), hitJumpDb: +hitR.jump.toFixed(1), loudest: +lo.toFixed(3), onsets: onsets(c),
      loud100Db: +loud100(c).toFixed(1), crestDb: +(PEAK_DB - loud100(c)).toFixed(1), stereoCorr: +corr(c).toFixed(2),
      centroidHit: Math.round(centroid(spectrum(c, Math.max(0, hitR.t - 0.005), 2048))), centroidLate: Math.round(centroid(spectrum(c, Math.min(dur - 0.05, hitR.t + 0.25), 2048))),
      low150Share: +lowShare(c, hitR.t, hitR.t + 0.3).toFixed(3), ring30: decayTo(c, lo, 30), ring45: decayTo(c, lo, 45) };
    if (cue === 'whistle' || cue === 'twinkle') {
      const pt = pitchTrack(c, cue === 'whistle' ? 250 : 900, cue === 'whistle' ? 6000 : 12000);
      r.pitch = pt.filter((_, i) => i % Math.max(1, Math.floor(pt.length / 14)) === 0).map(([t, f, p]) => `${t}s:${f}Hz/${p}dB`);
      if (pt.length > 3) { let down = 0, up = 0; for (let i = 1; i < pt.length; i++) { const s = 12 * Math.log2(pt[i][1] / pt[i - 1][1]); if (s < -0.02) down++; else if (s > 0.5) up++; } r.pitchFrom = pt[0][1]; r.pitchTo = pt[pt.length - 1][1]; r.pitchSemis = +(12 * Math.log2(pt[pt.length - 1][1] / pt[0][1])).toFixed(1); r.stepsDown = +(down / (pt.length - 1)).toFixed(2); r.jumpsUp = up; r.meanProm = +(pt.reduce((s, x) => s + x[2], 0) / pt.length).toFixed(1); r.voicedDur = +(pt[pt.length - 1][0] - pt[0][0]).toFixed(2); }
    }
    // ---- fitted variants
    if (cue === 'whistle') {
      const target = spec.until - spec.at, L = dur, rate = L / target;
      let f = Math.abs(Math.log2(rate)) < 0.45 ? D.varispeed(c, rate, target) : D.slice(c, 0, target);
      f = level(fades(f, 0.008, 0.25)); W(`${cue}_${k}_fit.wav`, f);
      r.fit = { file: `${cue}_${k}_fit.wav`, dur: target, rate: +rate.toFixed(3), semis: +(12 * Math.log2(rate)).toFixed(2), note: 'place at 12.7 s; ends at 15.3 s' };
    }
    if (cue === 'meteor_whoosh' && lo >= 1.4) {
      const target = spec.until - spec.at, endT = lo + 0.002, build = endT;
      let seg = D.slice(c, 0, endT), rate = build / target;
      if (rate > 1 && rate < 1.4) seg = D.varispeed(seg, rate, target); else rate = 1;
      let f = D.len(seg) / SR > target ? D.slice(seg, D.len(seg) / SR - target) : pad(seg, Math.round((target - D.len(seg) / SR) * SR));
      f = fades(f, D.len(seg) / SR > target ? 0.12 : 0.004, 0.003); f = level(f); W(`${cue}_${k}_fit.wav`, f);
      r.fit = { file: `${cue}_${k}_fit.wav`, dur: +(D.len(f) / SR).toFixed(3), build: +build.toFixed(3), rate: +rate.toFixed(3), semis: +(12 * Math.log2(rate)).toFixed(2), note: 'place at 0.5 s; its loudest moment is the last sample (2.15 s)' };
    }
    if (cue === 'zoom' && hitR.t > 0.42) {
      const preMax = 0.42, postMax = 0.55, a = Math.max(0, hitR.t - preMax), b = Math.min(dur, hitR.t + postMax);
      let f = D.slice(c, a, b); f = fades(f, a > 0 ? 0.06 : 0.004, 0.12); f = level(f); W(`${cue}_${k}_fit.wav`, f);
      r.fit = { file: `${cue}_${k}_fit.wav`, dur: +(D.len(f) / SR).toFixed(3), hit: +(hitR.t - a).toFixed(3), note: 'pre-hit build ≤ 0.42 s, tail ≤ 0.55 s, so two fit 0.55 s apart' };
    }
    report[cue].push(r);
  });
  // spectrogram sheet: the takes stacked, same time scale
  for (let g0 = 0; g0 < report[cue].length; g0 += 4) {
  const grp = report[cue].slice(g0, g0 + 4), files = grp.map((r) => path.join(HERE, r.file));
  const maxDur = Math.max(...grp.map((r) => r.dur));
  const fc = files.map((_, i) => `[${i}:a]apad=whole_dur=${maxDur.toFixed(3)},showspectrumpic=s=900x170:legend=1:fscale=log:scale=log:drange=90:color=intensity[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `vstack=inputs=${files.length}`;
  const ff = spawnSync('ffmpeg', ['-y', '-v', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', fc, '-frames:v', '1', path.join(REVIEW, g0 ? `${cue}_${g0 / 4 + 1}.png` : `${cue}.png`)], { encoding: 'utf8' });
  if (ff.status !== 0) console.log('spectrogram failed for', cue, ff.stderr.slice(0, 300));
  }
}
writeFileSync(path.join(REVIEW, 'analysis.json'), JSON.stringify(report, null, 1) + '\n');
for (const [cue, rs] of Object.entries(report)) for (const r of rs) console.log(cue, JSON.stringify({ f: r.file, dur: r.dur, hit: r.hit, jump: r.hitJumpDb, loud: r.loudest, ons: r.onsets.slice(0, 6), crest: r.crestDb, cHit: r.centroidHit, cLate: r.centroidLate, low: r.low150Share, ring30: r.ring30, corr: r.stereoCorr, ...(r.pitchSemis !== undefined ? { pf: r.pitchFrom, pt: r.pitchTo, ps: r.pitchSemis, down: r.stepsDown, up: r.jumpsUp, prom: r.meanProm, vd: r.voicedDur } : {}), ...(r.fit ? { fit: r.fit } : {}) }));