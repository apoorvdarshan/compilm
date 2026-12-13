#!/usr/bin/env node
// sfx_b — layered designs built only from the generated takes (run after process.mjs).
//   node audio/sfx_b/design.mjs   ->  audio/sfx_b/*_mix*.wav, review/designs.png, review/designs.json
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../dsp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REVIEW = path.join(HERE, 'review');
const { SR, db, todb } = D;
const A = JSON.parse(readFileSync(path.join(REVIEW, 'analysis.json'), 'utf8'));
const info = (cue, k) => A[cue][k - 1];
const L = (f) => D.decode(path.join(HERE, f));
const cosF = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
function fades(c, fin, fout) { const o = D.copy(c), n = D.len(o), a = Math.round(fin * SR), b = Math.round(fout * SR); for (let i = 0; i < Math.min(a, n); i++) { const g = cosF(i / a); o.l[i] *= g; o.r[i] *= g; } for (let i = 0; i < Math.min(b, n); i++) { const g = cosF(i / b); o.l[n - 1 - i] *= g; o.r[n - 1 - i] *= g; } return o; }
function mix(parts) { const n = Math.max(...parts.map(([c, o]) => Math.round(o * SR) + D.len(c))), out = D.clip(n); for (const [c, o, g = 0] of parts) { const a = Math.round(o * SR), k = db(g); for (let i = 0; i < D.len(c); i++) { out.l[a + i] += c.l[i] * k; out.r[a + i] += c.r[i] * k; } } return out; }
const rev = (c) => ({ l: c.l.slice().reverse(), r: c.r.slice().reverse() });
function lastAbove(c, relDb) { const e = D.env(c, 0.004); let m = 0; for (const v of e) m = Math.max(m, v); let i = e.length - 1; while (i > 0 && e[i] < m * db(relDb)) i--; return i / SR; }
function loudestT(c, win = 0.01) { const e = D.env(c, win); let mi = 0; for (let i = 1; i < e.length; i++) if (e[i] > e[mi]) mi = i; return mi / SR; }
const out = {};
function save(name, c, hit, note, from) { const f = D.toPeak(fades(c, 0.002, 0.06), -1); D.writeWav24(path.join(HERE, name), f); out[name] = { dur: +(D.len(f) / SR).toFixed(3), hit: +hit.toFixed(3), loudest: +loudestT(f, 0.03).toFixed(3), note, from }; }

// ---- THWACK: the cleanest slap+thump (take 3) with take 5's very crisp crack on top
{
  const t3 = L('thwack_3.wav'), h3 = info('thwack', 3).hit, t5 = L('thwack_5.wav'), h5 = info('thwack', 5).hit;
  const crack = D.filter(D.filter(D.slice(t5, h5 - 0.004), 'hp', 320), 'hp', 320);
  save('thwack_mix_a.wav', mix([[t3, 0], [fades(crack, 0.001, 0.05), h3 - 0.004, -3]]), h3, 'take 3 (slap + deep thump) + take 5 crack (HP 320 Hz, -3 dB), hits aligned', ['thwack_3', 'thwack_5']);
  const t2 = L('thwack_2.wav'), h2 = info('thwack', 2).hit, slap = D.slice(t2, h2 - 0.004);
  const thump = D.filter(D.filter(D.slice(t3, h3 - 0.004), 'lp', 180), 'lp', 180);
  save('thwack_mix_b.wav', mix([[fades(slap, 0.001, 0.05), 0], [thump, 0, 0]]), 0.004, 'take 2 slap (its little wind-up blip cut) + take 3 low end (LP 180 Hz) for the deep thump', ['thwack_2', 'thwack_3']);
}
// ---- ZOOM whoosh-hits: take 3's rising zip cut at its top, slammed into a hit
{
  const z3 = L('zoom_3.wav'), top = lastAbove(z3, -14);
  const zip = fades(D.slice(z3, 0, top), 0.004, 0.004);
  const z8 = L('zoom_8.wav'), z2 = L('zoom_2.wav'), z1 = L('zoom_1.wav');
  save('zoom_mix_1.wav', mix([[zip, 0, -2], [z8, top - 0.003, 0]]), top, 'take 3 rising zip (cut at its top) -> take 8 shing + boom; smaller one for 3.3 s', ['zoom_3', 'zoom_8']);
  const zip2 = D.varispeed(zip, 0.88, D.len(zip) / SR / 0.88), top2 = D.len(zip2) / SR;
  save('zoom_mix_2.wav', mix([[fades(zip2, 0.004, 0.004), 0, -2], [z2, top2 - 0.003, 0], [z1, top2 - 0.003, -7]]), top2, 'take 3 zip slowed 0.88x -> take 2 deep whump + take 1 metallic ring (-7 dB); bigger one for 3.85 s', ['zoom_3', 'zoom_2', 'zoom_1']);
}
// ---- GOLD BWOOM: the massive body (take 1) + the bright energy burst (take 2)
{
  const g1 = L('gold_bwoom_1.wav'), g2 = L('gold_bwoom_2.wav');
  save('gold_bwoom_mix.wav', mix([[g1, 0, 0], [g2, 0, -4]]), 0.004, 'take 1 (deep BWOOM body) + take 2 (golden energy burst, -4 dB), onsets aligned', ['gold_bwoom_1', 'gold_bwoom_2']);
}
// ---- METEOR whoosh, 1.65 s ending on its loudest moment (place at 0.5 s)
{
  const target = 1.65, m7 = L('meteor_whoosh_7_fit.wav');
  const m3 = L('meteor_whoosh_3.wav'), p3 = loudestT(m3, 0.03), tail3 = D.filter(D.filter(rev(D.slice(m3, p3)), 'hp', 500), 'hp', 500);
  const n7 = D.len(m7) / SR, n3 = D.len(tail3) / SR;
  save('meteor_whoosh_mix_a.wav', D.slice(mix([[m7, 0, 0], [fades(tail3, 0.25, 0.003), n7 - n3, -4]]), 0, target), target, 'take 7 (natural crescendo) + take 3 burning crackle reversed into the peak (HP 500 Hz, -4 dB): more top end for phone speakers', ['meteor_whoosh_7', 'meteor_whoosh_3']);
  const m1 = L('meteor_whoosh_1.wav'), p1 = loudestT(m1, 0.03), sw = rev(D.slice(m1, p1));
  const len1 = D.len(sw) / SR, sw2 = len1 >= target ? D.slice(sw, len1 - target) : mix([[sw, target - len1, 0]]);
  save('meteor_whoosh_mix_b.wav', fades(sw2, 0.3, 0.003), target, 'take 1 played backwards from its loudest moment: a reverse-whoosh swell that ends on the peak', ['meteor_whoosh_1']);
}
writeFileSync(path.join(REVIEW, 'designs.json'), JSON.stringify(out, null, 1) + '\n');
const files = Object.keys(out).map((f) => path.join(HERE, f));
const fc = files.map((_, i) => `[${i}:a]apad=whole_dur=1.9,showspectrumpic=s=700x110:legend=1:fscale=log:scale=log:drange=90:color=intensity[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `vstack=inputs=${files.length}`;
const ff = spawnSync('ffmpeg', ['-y', '-v', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', fc, '-frames:v', '1', path.join(REVIEW, 'designs.png')], { encoding: 'utf8' });
if (ff.status !== 0) console.log(ff.stderr.slice(0, 400));
console.log(JSON.stringify(out, null, 1));