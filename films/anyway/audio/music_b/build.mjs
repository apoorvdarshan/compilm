// audio/music_b/build.mjs — turns the raw ElevenLabs generations in raw/ into the two candidates
// music_b1.wav and music_b2.wav (48 kHz, stereo, 24-bit, exactly 21.000 s, drop in at film t = 0).
// Run: node audio/music_b/build.mjs   (needs ffmpeg; makes no API calls)
//
// Why the edit: music_v2_5 held every chunk length but snapped each section change to its own bar grid,
// so the power-up hit landed ~1.6-2.2 s after the 4.6 chunk boundary and the lift ~1.8 s after 8.4.
// Each take keeps its own natural 2-bar hit -> lift distance, so one varispeed (tape-style, pitch rises a little)
// makes 2 bars = 3.8 s, the take is slid so the hit lands on 4.6 and the lift on 8.4, and the lift bar is
// looped (splices sit 15 ms before a downbeat, masked by the hit) to carry max intensity to the 12.6 hard cut.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SR = 48000, DUR = 21.0, N = Math.round(DUR * SR);
const tmp = mkdtempSync(join(tmpdir(), 'music_b-'));

function decode(file, k = 1) {               // -> { x: interleaved stereo Float32 @ 48k, k: effective speed }
  const out = join(tmp, 'd.f32');
  const rate = Math.round(SR * k);
  const af = rate === SR ? 'aresample=48000' : 'asetrate=' + rate + ',aresample=48000:filter_size=64:phase_shift=12';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(HERE, file), '-af', af, '-ac', '2', '-f', 'f32le', '-acodec', 'pcm_f32le', out]);
  const b = readFileSync(out);
  return { x: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), k: rate / SR };
}
// add src[s0 ..] into out[t0 .. t1) with equal-power fades (seconds); fades sit inside [t0, t1)
function place(out, src, t0, t1, s0, fin = 0, fout = 0, gain = 1) {
  const i0 = Math.round(t0 * SR), i1 = Math.round(t1 * SR), j0 = Math.round(s0 * SR);
  const nin = Math.round(fin * SR), nout = Math.round(fout * SR);
  for (let i = i0; i < i1; i++) {
    const j = j0 + (i - i0); if (j < 0 || 2 * j + 1 >= src.length || i >= N) continue;
    let w = gain;
    if (nin > 0 && i - i0 < nin) w *= Math.sin(0.5 * Math.PI * (i - i0 + 0.5) / nin);
    if (nout > 0 && i1 - i <= nout) w *= Math.sin(0.5 * Math.PI * (i1 - i - 0.5) / nout);
    out[2 * i] += src[2 * j] * w; out[2 * i + 1] += src[2 * j + 1] * w;
  }
}
function envelope(out, fn) { for (let i = 0; i < N; i++) { const g = fn(i / SR); out[2 * i] *= g; out[2 * i + 1] *= g; } }
const db = (d) => Math.pow(10, d / 20);
const peakOf = (x, a = 0, b = x.length) => { let p = 0; for (let i = a; i < b; i++) p = Math.max(p, Math.abs(x[i])); return p; };

const XF = 0.015;                            // splice crossfade, ends exactly on the downbeat
const CUT = 12.6;                            // hard cut (lead's cut to the tail impact)
const takes = {
  b1: { file: 'raw/b1.mp3', bar: 1.96623, hit: 6.7846, fadeIn: 0.8,
        // gain automation (dB): b1 has no key change, so a gentle rise sells the lift and the climb to the cut
        gain: (t) => t < 8.4 ? 0 : t < 10.3 ? 1.5 * (t - 8.4) / 1.9 : 1.5 + 1.5 * Math.min(1, (t - 10.3) / 2.3),
        button: { file: 'raw/button_b1.wav', k: 1, at: 19.5, rel: -12 } },
  b2: { file: 'raw/b2.mp3', bar: 2.0, hit: 6.242, fadeIn: 1.0,
        gain: (t) => t < 10.3 ? 0 : 2.0 * Math.min(1, (t - 10.3) / 2.3),
        button: { file: 'raw/button_b2.wav', k: 1.04, at: 19.4, rel: -9 } },
};

const report = {};
for (const [id, tk] of Object.entries(takes)) {
  const { x, k } = decode(tk.file, tk.bar / 1.9);   // 2 bars -> 3.8 s
  const H = tk.hit / k, L = (tk.hit + 2 * tk.bar) / k;   // hit and lift in varisped seconds
  const off = H - 4.6;                               // source second that plays at film t = 0
  const out = new Float32Array(2 * N);
  // 1) intro -> hit (4.6) -> 2 bars -> lift (8.4) -> lift bar, contiguous to 10.3
  place(out, x, 0, 10.3, off, tk.fadeIn, XF);
  // 2) the lift bar again (10.3 -> 12.2), then its downbeat once more (12.2 -> 12.6)
  place(out, x, 10.3 - XF, 12.2, L - XF, XF, XF);
  place(out, x, 12.2 - XF, CUT, L - XF, XF, 0.006);
  envelope(out, (t) => (t < CUT ? db(tk.gain(t)) : 1));
  // 3) the comedic button
  const bodyPeak = peakOf(out, 0, Math.round(CUT * SR) * 2);
  const btn = decode(tk.button.file, tk.button.k);
  const bLen = Math.min(btn.x.length / 2 / SR, DUR - tk.button.at);
  const bGain = bodyPeak * db(tk.button.rel) / peakOf(btn.x);
  place(out, btn.x, tk.button.at, tk.button.at + bLen, 0, 0.002, Math.min(0.12, bLen * 0.1), bGain);
  // 4) loudness: integrated -16 LUFS unless the true peak would pass -1 dBTP
  const f32 = join(tmp, id + '.f32');
  writeFileSync(f32, Buffer.from(out.buffer));
  const m = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', f32, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const I = parseFloat(m.match(/I:\s+(-?[\d.]+) LUFS/g).pop().split(/\s+/)[1]);
  const TP = parseFloat(m.match(/Peak:\s+(-?[\d.]+) dBFS/g).pop().split(/\s+/)[1]);
  const g = Math.min(-16 - I, -1.0 - TP);
  const wav = join(HERE, 'music_' + id + '.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', f32, '-af', 'volume=' + g.toFixed(2) + 'dB', '-c:a', 'pcm_s24le', wav]);
  // stems for re-cutting: the button alone at unity of the final mix
  const bOut = new Float32Array(2 * Math.round(bLen * SR));
  for (let i = 0; i < bOut.length; i++) bOut[i] = btn.x[i] * bGain * db(g);
  const bf = join(tmp, id + '_btn.f32'); writeFileSync(bf, Buffer.from(bOut.buffer));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', bf, '-c:a', 'pcm_s24le', join(HERE, 'music_' + id + '_button.wav')]);
  report[id] = { varispeed: +k.toFixed(6), semitones: +(12 * Math.log2(k)).toFixed(2), sourceStartAtT0: +(off * k).toFixed(3),
                 preNormI: I, preNormTP: TP, gainDb: +g.toFixed(2), button: tk.button };
}
rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify(report, null, 1));
