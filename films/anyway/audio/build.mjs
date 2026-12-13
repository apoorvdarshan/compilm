#!/usr/bin/env node
// …anyway — the soundtrack.   node audio/build.mjs  ->  out/mix.wav (21.000 s, 48 kHz stereo, 24 bit, about -14 LUFS)
//
// Every sound is an ElevenLabs generation (sound effects, the "…anyway." line, the score), kept in audio/clips/ and
// listed in audio/sources.mjs. Anything missing there is generated first (needs the key, see audio/eleven.mjs);
// otherwise this runs offline. Every cue is placed on the film's own clock (src/story.js T), so a retimed story
// re-times the sound. It also writes audio/CUES.md and review plots in audio/clips/raw/review/.
//   --force=name,...   regenerate those clips      --stt   check the line in the final mix with speech to text
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { T, DURATION } from '../src/story.js';
import * as D from './dsp.mjs';
import { SFX, VOICES, LINE, MUSIC, CLIPS, HERE, clipPath, generate, SFX_MODEL, TTS_MODEL, MUSIC_MODEL } from './sources.mjs';

const { SR, db } = D;
const ROOT = path.dirname(HERE);
const OUT = path.join(ROOT, 'out', 'mix.wav');
const REVIEW = path.join(CLIPS, 'raw', 'review');
const N = Math.round(DURATION * SR);
const TARGET_LUFS = -14, CEILING = -1.5;
const args = process.argv.slice(2);
const force = (args.find((a) => a.startsWith('--force=')) ?? '').slice(8).split(',').filter(Boolean);

// the takes chosen (by level shape, and by speech-to-text: see CUES.md)
const PICK = { meteor: [2, 1], growl: [2, 1], zoom: [2, 1], scream: [2, 1], roar: [1, 2], gold: 1, thwack: [3, 2], whistle: 1, footsteps: [1, 2], sting: 1, score: 1, voice: 'callum' };

await generate(force);                                  // no-op when every clip is cached
const cache = new Map();
const load = (name, take = 1) => { const k = name + '#' + take; if (!cache.has(k)) cache.set(k, D.decode(clipPath(name, take))); return cache.get(k); };
/** where the word starts in a voice take, as heard by ElevenLabs speech to text; cached in clips/voice_<who>.words.json */
async function wordStart(who) {
  const f = path.join(CLIPS, `voice_${who}.words.json`);
  if (!existsSync(f)) {
    const { postForm } = await import('./eleven.mjs');
    const fd = new FormData(); fd.append('model_id', 'scribe_v2'); fd.append('timestamps_granularity', 'word');
    fd.append('file', new Blob([readFileSync(path.join(CLIPS, `voice_${who}.mp3`))], { type: 'audio/mpeg' }), `voice_${who}.mp3`);
    const j = await postForm('/v1/speech-to-text', fd);
    writeFileSync(f, JSON.stringify({ model: 'scribe_v2', text: j.text, words: (j.words ?? []).filter((w) => w.type === 'word') }, null, 1) + '\n');
  }
  return JSON.parse(readFileSync(f, 'utf8')).words[0].start;
}
const voiceClip = (who) => { const k = 'voice#' + who; if (!cache.has(k)) cache.set(k, D.decode(path.join(CLIPS, `voice_${who}.mp3`))); return cache.get(k); };

// ------------------------------------------------------------------ the buses
const fx = D.clip(N);          // everything that lives on after the cut
const power = D.clip(N);       // the power-up: scream, score, rumble, wind, electricity — cut dead at T.hit
const cues = [];
function place(bus, c, at, label, src, check = null) {
  let a = Math.round(at * SR), i0 = 0;
  if (a < 0) { i0 = -a; a = 0; }
  const n = Math.min(D.len(c) - i0, N - a);
  for (let i = 0; i < n; i++) { bus.l[a + i] += c.l[i0 + i]; bus.r[a + i] += c.r[i0 + i]; }
  cues.push({ at: Math.max(0, at), end: Math.min(DURATION, at + D.len(c) / SR), label, src, check, bus: bus === power ? 'power' : 'fx' });
}
const ramp = (pts) => (t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 0; i < pts.length - 1; i++) { const [t0, v0] = pts[i], [t1, v1] = pts[i + 1]; if (t <= t1) return v0 + (v1 - v0) * (t - t0) / (t1 - t0); } return pts[pts.length - 1][1]; };
const dbRamp = (pts) => { const f = ramp(pts); return (t) => db(f(t)); };
/** a clip with its loudest moment (or first sound) put on a film time */
const onLoudest = (c, t, win = 0.03) => t - D.loudest(c, win) / SR;

// ------------------------------------------------------------------ A  0–2.6  the seaside town at magic hour
{
  const amb = D.toRms(load('amb_evening'), -31);
  const until = T.impact + 1.2;
  // cicadas and waves; the meteor's roar swallows them and the impact silences them
  const a = D.automate(D.slice(amb, 0.4, 0.4 + until), (t) => Math.min(D.clampf?.(1) ?? 1, t < 0.03 ? t / 0.03 : 1) * db(ramp([[0, 0], [1.3, 0], [T.impact, -5], [T.impact + 0.15, -16], [until, -40]])(t)));
  place(fx, a, 0, 'evening ambience: higurashi cicadas, distant waves', 'amb_evening');
  const crow = D.pan(D.trimmed(D.toRms(load('crow'), -27)), -0.4);
  place(fx, D.filter(crow, 'hp', 300), 0.1, 'a crow, far off to the left', 'crow');
  // the meteor: a rising roar (take 2, sped up as it comes), its shriek arriving on the impact (take 1)
  const [m1, m2] = PICK.meteor;
  const rise = D.varispeed(load('meteor', m1), (t) => D.semis(-3 + 5 * t / 1.75), 1.75);
  const riseA = D.automate(D.toPeak(rise, -7), dbRamp([[0, -26], [0.4, -16], [1.2, -6], [1.7, 0]]));
  const fl = (c) => D.fade(c, 0.02, 0.01);
  const GAP = 0.045;                                   // a breath of nothing just before the hit, so it lands harder
  place(fx, fl(D.slice(riseA, 0, T.impact - GAP - T.meteorStart)), T.meteorStart, 'meteor whoosh, rising', `meteor_${m1}`);
  const shriek = D.toPeak(D.slice(load('meteor', m2), 0.15, 0.68 - GAP), -6);
  place(fx, fl(D.automate(shriek, dbRamp([[0, -18], [0.53 - GAP, 0]]))), T.impact - 0.53, 'meteor shriek arriving', `meteor`);
  // impact: the boom and the crystal's ring
  // the explosion's long tail would bury shot B: it dies away after the first half second
  const boom = D.automate(D.slice(D.trimmed(load('impact')), 0, 2.2), dbRamp([[0, 0], [0.35, 0], [0.9, -10], [1.6, -22], [2.2, -60]]));
  place(fx, D.toPeak(D.filter(boom, 'ls', 90, 0.7, 3), -1), T.impact, 'IMPACT boom', 'impact', T.impact);
  place(fx, D.filter(D.toRms(D.trimmed(load('crystal_ring')), -24), 'lp', 7000), T.impact + 0.02, 'crystal ring', 'crystal_ring');
}

// ------------------------------------------------------------------ B  2.6–4.4  close on the ape
{
  const hum = D.fade(D.toRms(D.slice(load('crystal_hum'), 0, T.roar + 0.25 - 2.45), -29), 0.5, 0.2);
  place(fx, hum, 2.45, 'eerie crystal hum', 'crystal_hum');
  const [g1, g2] = PICK.growl;
  const growl = D.varispeed(D.trimmed(load('growl', g1)), 0.84, 1.95);
  place(fx, D.fade(D.toRms(growl, -19), 0.08, 0.35), T.eyes - 0.62, 'low growl (pitched down)', `growl_${g1}`);
  const sub = D.varispeed(D.trimmed(load('growl', g2)), 0.62, 1.95);
  place(fx, D.fade(D.filter(D.toRms(sub, -23), 'lp', 400), 0.2, 0.4), T.eyes - 0.62, 'growl, an octave under', 'growl');
  const [z1, z2] = PICK.zoom;
  const za = D.toPeak(load('zoom_hit', z1), -1.5), zb = D.toPeak(load('zoom_hit', z2), -1.5);
  place(fx, za, onLoudest(za, T.zoom1), 'anime zoom whoosh-hit 1', `zoom_hit_${z1}`, T.zoom1);
  place(fx, zb, onLoudest(zb, T.zoom2), 'anime zoom whoosh-hit 2', `zoom_hit`, T.zoom2);
  const inh = D.varispeed(D.slice(load('inhale'), 0, 0.55), 0.8, 0.66);
  place(fx, D.fade(D.toRms(inh, -21), 0.05, 0.1), T.roar - 0.66, 'a huge breath in', 'inhale');
}

// ------------------------------------------------------------------ C  4.6–12.6  the power-up (power bus)
{
  const R = T.roar, G = T.gold, H = T.hit;
  // the SCREAM: two takes, each sustained and rising in pitch; the second, bigger one bursts in with the gold flash
  const [s1, s2] = PICK.scream;
  const p1len = G - R + 0.12;
  const sc1 = D.sustain(D.varispeed(load('scream', s1), (t) => D.semis(-2.5 + 2.5 * t / p1len), p1len), 0.25, 8);
  place(power, D.fade(D.toRms(sc1, -11.5), 0.01, 0.1), R, 'APE SCREAM (rising)', `scream_${s1}`, R);
  const p2len = H - G + 0.1;
  const sc2 = D.sustain(D.varispeed(load('scream', s2), (t) => D.semis(0 + 2.5 * t / p2len), p2len), 0.25, 8);
  place(power, D.fade(D.toRms(sc2, -12), 0.006, 0.0), G - 0.02, 'APE SCREAM, second wind (rising)', 'scream', G);
  // body: a roar an octave-ish down, and a second scream for the last stretch
  const [r1, r2] = PICK.roar;
  const body = D.sustain(D.varispeed(load('roar_power', r1), 0.74, H - 5.6 + 0.1), 0.3, 8);
  place(power, D.fade(D.filter(D.toRms(body, -18), 'lp', 1800), 0.8, 0), 5.6, 'roar body, pitched down', 'roar_power');
  const dbl = D.sustain(D.varispeed(load('roar_power', r2), D.semis(1), H - 10.2 + 0.1), 0.3, 8);
  place(power, D.fade(D.toRms(dbl, -19), 1.2, 0), 10.2, 'second scream layer (climax)', `roar_power_${r2}`);
  // the score: chunk 2 ("Transformation") starts 3.8 s in, on the gold flash
  const score = load('score', PICK.score);
  const se = D.env(score, 0.008), sw = Math.round(0.012 * SR); let hitAt = 3.8, best = -1;
  for (let i = Math.round(3.4 * SR); i < Math.round(4.4 * SR); i += 48) { const j = D.todb(se[i + sw]) - D.todb(se[i - sw]); if (j > best) { best = j; hitAt = i / SR; } }
  const m0 = G - hitAt;                                 // the score's own big hit (near its chunk change) lands on the gold flash
  place(power, D.fade(D.toRms(D.slice(score, 0, H - m0 + 0.3), -15.5), 0.005, 0), m0, `SCORE: epic anime power-up (choir, drums); its hit at ${hitAt.toFixed(2)} s on the gold flash`, 'score', null);
  // the world coming apart
  const rum = D.filter(D.filter(D.toRms(D.slice(load('rumble'), 0, H - 4.7 + 0.1), -19), 'lp', 260), 'ls', 60, 0.7, 3);
  place(power, D.automate(rum, dbRamp([[0, -14], [0.9, -6], [3.7, -3], [H - 4.7, 0]])), 4.7, 'ground rumble', 'rumble');
  const wnd = D.filter(D.toRms(D.slice(load('wind'), 0, H - 5.0 + 0.1), -23), 'hp', 180);
  place(power, D.automate(wnd, dbRamp([[0, -20], [1.2, -8], [H - 5.0, 0]])), 5.0, 'power wind, swirling', 'wind');
  const el = D.looped(D.slice(load('electric'), 2.0, 8.0), H - 5.0 + 0.1, 0.5);
  place(power, D.automate(D.toRms(el, -25), dbRamp([[0, -12], [0.6, -5], [7.2 - 5.0, -3], [7.4 - 5.0, 0], [H - 5.0, 1]])), 5.0, 'crackling electricity', 'electric');
  const cr = D.looped(D.slice(load('creaks'), 1.2, 6.2), H - T.lift + 0.1, 0.6);
  place(power, D.automate(D.toRms(cr, -26), dbRamp([[0, -12], [1.0, -3], [H - T.lift, 0]])), T.lift, 'debris creaking, cars lifting', 'creaks');
  const ign = D.toPeak(D.trimmed(load('aura_ignite')), -5);
  place(power, D.fade(ign, 0, 0.8), T.auraIgnite - 0.02, 'golden aura ignites', 'aura_ignite', T.auraIgnite);
  const bw = D.toPeak(D.filter(load('gold_bwoom', PICK.gold), 'ls', 80, 0.7, 2), -1);
  place(power, bw, G - 0.01, 'GOLD FLASH: BWOOM', 'gold_bwoom', G);
  // the power-up grows to the very end, then: nothing
  const lvl = dbRamp([[R, -2], [R + 0.5, -2.5], [G - 0.05, -1], [G, 0], [H, 2]]);
  for (let i = 0; i < N; i++) {
    const t = i / SR; let g = lvl(t);
    if (t >= H) g = t < H + 0.002 ? g * (1 - (t - H) / 0.002) : 0;
    power.l[i] *= g; power.r[i] *= g;
  }
}

// ------------------------------------------------------------------ D/E  12.3–16  the flick, the flight, the fallout
{
  const sw = D.toPeak(load('tail_swish'), -9);
  place(fx, D.fade(sw, 0.03, 0.05), onLoudest(sw, T.hit - 0.08), 'tail swish', 'tail_swish');
  const [k1, k2] = PICK.thwack;
  const slap = D.toPeak(D.trimmed(load('thwack', k1), 0.05, 0.002), -1);
  place(fx, slap, T.hit - 0.002, 'THWACK (tail slap)', `thwack_${k1}`, T.hit);
  const punch = D.toPeak(D.trimmed(load('thwack', k2), 0.05, 0.002), -6);
  place(fx, D.filter(punch, 'lp', 2500), T.hit - 0.002, 'thwack body', `thwack_${k2}`);
  // the cartoon whistle as he flies off: further and further (quieter, duller)
  const wh = D.toRms(D.trimmed(load('whistle', PICK.whistle)), -19);
  const whLen = T.splash - 12.7;
  const whd = D.filter(D.automate(D.slice(wh, 0, whLen), dbRamp([[0, 0], [0.6, -2], [1.6, -10], [whLen - 0.2, -24], [whLen, -40]])), 'lp', (t) => 9000 * Math.pow(0.25, t / whLen));
  place(fx, D.fade(whd, 0.01, 0.15), 12.7, 'cartoon whistle, flying away', 'whistle', 12.7);
  place(fx, D.pan(D.toPeak(D.trimmed(load('debris_thuds')), -5), 0.15), 13.6, 'debris crashing down', 'debris_thuds', 13.6);
  place(fx, D.pan(D.toPeak(D.trimmed(load('house_crunch')), -3), -0.35), T.landed - 0.02, 'the house lands upside down: CRUNCH', 'house_crunch', T.landed - 0.02);
  place(fx, D.pan(D.toPeak(D.trimmed(load('twinkle')), -13), 0.35), T.twinkle, 'twinkle ding', 'twinkle', T.twinkle);
  const spl = D.filter(D.toPeak(D.trimmed(load('splash')), -17), 'lp', 2800);
  place(fx, D.pan(spl, 0.3), T.splash, 'distant splash', 'splash', T.splash);
  // crickets: the silence after
  const crk = D.toRms(D.slice(load('crickets'), 0, DURATION - 13.0), -35);
  const duck = (t) => db(ramp([[0, -60], [0.3, -12], [1.6, 0], [T.anyway - 13.05, 0], [T.anyway - 12.95, -5], [T.anywayEnd - 13 + 0.15, -5], [T.anywayEnd - 13 + 0.5, 0], [DURATION - 13.6, 0], [DURATION - 13, -40]])(t));
  place(fx, D.automate(crk, duck), 13.0, 'crickets', 'crickets');
}

// ------------------------------------------------------------------ F/G  16–21  "…anyway."
{
  // the word itself (past the breath before it) starts on T.anyway; the bored breath before it is kept, softly
  let v = D.varispeed(voiceClip(PICK.voice), D.semis(-1.2), D.len(voiceClip(PICK.voice)) / SR / D.semis(-1.2));
  v = D.filter(D.filter(D.filter(v, 'hp', 70), 'ls', 160, 0.7, 2.5), 'peak', 3200, 1.0, 1.5);
  const word = (await wordStart(PICK.voice)) / D.semis(-1.2);   // where speech to text hears the word begin (cached)
  v = D.automate(v, (t) => (t < word - 0.04 ? db(-8) : 1) * Math.min(1, t / 0.05));
  place(fx, D.toRms(v, -14.5), T.anyway + 0.02 - word, `"…anyway." (deep, bored, deadpan, dry); the word starts ${word.toFixed(2)} s into the take`, `voice_${PICK.voice}`, T.anyway + 0.02);
  // heavy footsteps walking away: single thuds cut from the generated steps, each further off
  const thuds = PICK.footsteps.map((k) => D.slice(D.trimmed(load('footsteps', k), 0.1, 0.004), 0, 0.75));
  const steps = [T.turn + 0.05, T.turn + 0.8, T.turn + 1.55, T.turn + 2.25];
  const thump = D.clip(Math.round(0.5 * SR));          // a sub-bass thump under each step (synthesised): 52 -> 38 Hz, fast decay
  for (let i = 0, ph = 0; i < D.len(thump); i++) { const t = i / SR; ph += 2 * Math.PI * (38 + 14 * Math.exp(-t * 18)) / SR; const v = Math.sin(ph) * Math.exp(-t * 9) * Math.min(1, t / 0.003); thump.l[i] = v; thump.r[i] = v; }
  steps.forEach((s, i) => {
    let th = D.fade(D.slice(D.toPeak(thuds[i % 2], -5 - 3.5 * i), 0, 0.6), 0.002, 0.3);
    th = D.filter(D.filter(th, 'lp', 5000 * Math.pow(0.55, i)), 'ls', 90, 0.7, 3);
    place(fx, th, s, `footstep ${i + 1} (walking away)`, PICK.footsteps[i % 2] > 1 ? `footsteps_${PICK.footsteps[i % 2]}` : 'footsteps', s);
    place(fx, D.toPeak(thump, -6 - 3.5 * i), s + 0.004, `footstep ${i + 1}: sub thump`, 'synth');
  });
  const st = D.toPeak(D.trimmed(load('end_sting', PICK.sting)), -9);
  place(fx, D.fade(D.slice(st, 0, DURATION - T.title), 0, 0.2), T.title, 'end sting', 'end_sting', T.title);
}

// ------------------------------------------------------------------ master
const mix = D.clip(N);
for (let i = 0; i < N; i++) { mix.l[i] = fx.l[i] + power.l[i]; mix.r[i] = fx.r[i] + power.r[i]; }
const before = D.loudness(mix);
let g = TARGET_LUFS - before.I, master, lim, after;
for (let k = 0; k < 3; k++) {
  lim = D.limit(D.gain(mix, db(g)), CEILING);
  master = D.fade(lim.out, 0.004, 0.25);
  after = D.loudness(master);
  if (Math.abs(after.I - TARGET_LUFS) < 0.15 && after.TP <= -1.0) break;
  g += TARGET_LUFS - after.I;
}
mkdirSync(path.dirname(OUT), { recursive: true });
D.writeWav24(OUT, master);

// ------------------------------------------------------------------ verification
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate,channels,bits_per_sample:format=duration', '-of', 'json', OUT], { encoding: 'utf8' });
const pj = JSON.parse(probe.stdout);
const finalL = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', OUT, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const pick = (re) => parseFloat([...finalL.matchAll(re)].pop()?.[1]);
const report = { file: OUT, duration: +pj.format.duration, sample_rate: +pj.streams[0].sample_rate, channels: pj.streams[0].channels, bits: pj.streams[0].bits_per_sample,
  lufs: pick(/I:\s+(-?[\d.]+) LUFS/g), true_peak_dbtp: pick(/Peak:\s+(-?[\d.]+) dBFS/g), lra: pick(/LRA:\s+(-?[\d.]+) LU/g),
  sample_peak_dbfs: +D.todb(D.peak(master)).toFixed(2), gain_db: +g.toFixed(2), deepest_limiting_db: +lim.minGainDb.toFixed(2) };
// each hit: where the master's level jumps the most, near the intended time
const e = D.env(master, 0.004);
function detect(t0) {
  let best = -1, bt = t0; const w = Math.round(0.01 * SR);
  for (let i = Math.round((t0 - 0.08) * SR); i < Math.round((t0 + 0.08) * SR); i += 24) {
    if (i - w < 0 || i + w >= N) continue;
    const jump = D.todb(e[i + w]) - D.todb(e[i - w]);
    if (jump > best) { best = jump; bt = i / SR; }
  }
  return [bt, best];
}
const checks = cues.filter((c) => c.check != null).map((c) => { const [d, j] = detect(c.check); return { cue: c.label, want: +c.check.toFixed(3), found: +d.toFixed(3), off_ms: Math.round((d - c.check) * 1000), jump_db: +j.toFixed(1) }; });
const seg = (a, b) => +D.todb(D.rms(master, Math.round(a * SR), Math.round(b * SR))).toFixed(1);
const cut = { 'rms 12.45-12.58 (power-up)': seg(12.45, 12.58), 'rms 12.62-12.70 (slap only)': seg(12.62, 12.70), 'rms 12.75-13.0 (after)': seg(12.75, 13.0), 'power bus after the cut (peak)': D.peak(D.slice(power, T.hit + 0.003, DURATION)) };
const mom = D.momentary(master);
const perHalf = []; for (let t = 0.5; t <= DURATION + 1e-6; t += 0.5) { const m = mom.find((x) => x[0] >= t - 1e-6); perHalf.push(`${t.toFixed(1)}:${m ? Math.round(m[1]) : '?'}`); }

// review plots: level over time with every cue marked; and a spectrogram
mkdirSync(REVIEW, { recursive: true });
{
  const W = Math.round(DURATION * 100), Hh = 420, px = new Uint8Array(W * Hh * 3);
  const set = (x, y, c) => { if (x < 0 || x >= W || y < 0 || y >= Hh) return; const o = (y * W + x) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; };
  for (let x = 0; x < W; x++) for (let y = 0; y < Hh; y++) set(x, y, [16, 18, 24]);
  const yOf = (d) => Math.round(10 + (300 - 10) * Math.min(1, Math.max(0, -d / 60)));
  for (const d of [-6, -14, -24, -36, -48]) for (let x = 0; x < W; x++) set(x, yOf(d), d === -14 ? [70, 70, 40] : [40, 42, 50]);
  for (let s = 0; s <= DURATION; s += 0.5) for (let y = 0; y < Hh; y++) if (y % (Number.isInteger(s) ? 1 : 3) === 0) set(Math.round(s * 100), y, Number.isInteger(s) ? [58, 60, 70] : [34, 36, 44]);
  const col = (bus) => (bus === 'power' ? [255, 170, 60] : [90, 200, 255]);
  for (let x = 0; x < W; x++) {
    const a = x * SR / 100, b = Math.min(N, a + SR / 100);
    const pk = D.todb(D.peak(D.slice(master, a / SR, b / SR))), rm = D.todb(D.rms(master, a, b));
    const pw = D.rms(power, a, b) > D.rms(fx, a, b);
    for (let y = yOf(pk); y <= 300; y++) set(x, y, y >= yOf(rm) ? (pw ? [210, 130, 50] : [60, 150, 200]) : (pw ? [110, 70, 30] : [35, 80, 110]));
  }
  cues.forEach((c, i) => { const x = Math.round(c.at * 100), x2 = Math.round(c.end * 100), y = 310 + (i % 10) * 11; for (let xx = x; xx <= x2; xx++) { set(xx, y, col(c.bus)); set(xx, y + 1, col(c.bus)); } for (let yy = y - 4; yy <= y + 5; yy++) set(x, yy, [255, 255, 255]); if (c.check != null) for (let yy = 0; yy < 300; yy += 2) set(Math.round(c.check * 100), yy, [255, 60, 90]); });
  D.writePng(path.join(REVIEW, 'level.png'), W, Hh, px);
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', OUT, '-lavfi', 'showspectrumpic=s=2100x400:legend=1:scale=log:fscale=log:color=intensity:stop=16000', path.join(REVIEW, 'spectrum.png')]);
}

// the line, heard back: speech to text on the finished mix
let stt = null;
if (args.includes('--stt')) {
  const { postForm } = await import('./eleven.mjs');
  const part = path.join(REVIEW, 'line.wav');
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', OUT, '-ss', '16.0', '-t', '3.0', part]);
  const fd = new FormData(); fd.append('model_id', 'scribe_v2'); fd.append('tag_audio_events', 'true'); fd.append('timestamps_granularity', 'word');
  fd.append('file', new Blob([readFileSync(part)], { type: 'audio/wav' }), 'line.wav');
  const j = await postForm('/v1/speech-to-text', fd);
  stt = (j.words ?? []).filter((w) => w.type !== 'spacing').map((w) => `${w.text} @ ${(16 + w.start).toFixed(2)}–${(16 + w.end).toFixed(2)}`);
}

// ------------------------------------------------------------------ CUES.md
const fmt = (x) => x.toFixed(2).padStart(5);
const srcRow = (n) => { const s = SFX[n]; return s ? `| \`${n}\` | sound effect (${SFX_MODEL}), ${s[1]} s, influence ${s[2]}${s[4] ? ', loop' : ''}${s[3] > 1 ? `, ${s[3]} takes` : ''} | ${s[0]} |` : ''; };
const md = [
  '# …anyway — sound cues', '',
  'Built by `node audio/build.mjs` → `out/mix.wav`. Every time comes from `src/story.js` (T); this file is written by the build.', '',
  `Master: ${report.duration.toFixed(3)} s, ${report.sample_rate} Hz, ${report.channels} ch, ${report.bits}-bit · ${report.lufs} LUFS integrated · true peak ${report.true_peak_dbtp} dBTP · sample peak ${report.sample_peak_dbfs} dBFS · LRA ${report.lra} LU.`, '',
  '## Cue list', '', '| in | out | bus | cue | clip |', '|---:|---:|---|---|---|',
  ...cues.slice().sort((a, b) => a.at - b.at).map((c) => `| ${fmt(c.at)} | ${fmt(c.end)} | ${c.bus} | ${c.label} | \`${c.src}\` |`), '',
  `The **power** bus (scream, score, rumble, wind, electricity, creaks, aura, BWOOM) rises from ${T.roar} s to ${T.hit} s and is cut dead at ${T.hit} s (2 ms); only the tail-slap THWACK sounds on the cut.`, '',
  '## Timing check (the master\'s sharpest level jump within ±80 ms of each hit)', '', '| cue | wanted | found | off (ms) | jump (dB) |', '|---|---:|---:|---:|---:|',
  ...checks.map((c) => `| ${c.cue} | ${c.want.toFixed(3)} | ${c.found.toFixed(3)} | ${c.off_ms} | ${c.jump_db} |`), '',
  '## Sources (all generated with the ElevenLabs API; prompts verbatim)', '', '| clip | how | prompt |', '|---|---|---|',
  ...Object.keys(SFX).map(srcRow),
  `| \`voice_*\` | text to speech (${TTS_MODEL}), voices ${Object.keys(VOICES).join(', ')}; used: **${PICK.voice}**, pitched down 1.2 semitones, dry | \`${LINE}\` |`,
  `| \`score\` | music (${MUSIC_MODEL}), composition plan, seed ${MUSIC[0].seed} (take 2: seed ${MUSIC[1].seed}); used: take ${PICK.score} | ${MUSIC[0].chunks.map(([n, ms, st]) => `${n} ${ms / 1000} s: ${st.join(', ')}`).join(' · ')} |`, '',
  'Takes were chosen by their level shape and by ElevenLabs speech to text (scribe_v2), which heard: screams "[screaming]", the slap "[slap]", the whistle "[whistling]", the sting "[outro jingle]", and each voice "Anyway" (Brian also sighed and said it twice, so it is not used).', '',
];
writeFileSync(path.join(HERE, 'CUES.md'), md.join('\n') + '\n');

console.log(JSON.stringify(report));
console.log('loudness before master', before);
console.log('cut', JSON.stringify(cut));
console.log('momentary LUFS per 0.5 s:', perHalf.join(' '));
for (const c of checks) console.log('check', c.want.toFixed(2), '→', c.found.toFixed(3), `(${c.off_ms} ms, +${c.jump_db} dB)`, c.cue);
if (stt) console.log('speech to text:', stt.join(' | '));