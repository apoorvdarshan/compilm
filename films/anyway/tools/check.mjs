#!/usr/bin/env node
// …anyway: the checks that need no eyes, on the finished films.
//   node tools/check.mjs [9x16|16x9|both] [--dir=out] [--mix=out/mix.wav|none] [--frames=630] [--scale=1]
//                        [--lufs=-14] [--lufs-tol=1] [--tp=-1]
// Each film: H.264 High yuv420p BT.709, 30 fps, 630 frames, 21.000 s, moov before mdat (+faststart); its sound AAC
// 48 kHz stereo ~320 kbit/s, loudness by EBU R128 (integrated LUFS, LRA, true peak); black and frozen stretches; a rough
// flash count (photosensitivity hint, not a certified test); the biggest cuts; the first and last frame as PNGs and a
// contact sheet (a frame a second) in <dir>/check/. Also the frame folder (complete, whole PNGs, one size) and the mix.
// Prints PASS / WARN / FAIL / INFO lines, writes <dir>/check/report.json; exits 1 when anything FAILs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanFrames, spans, describe } from './frames.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.chdir(ROOT);
const ST = await import(pathToFileURL(path.join(ROOT, 'src', 'story.js')).href);
const opt = {}; let which = 'both';
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=(.*))?$/); if (m) opt[m[1]] = m[2] ?? '1'; else which = a; }
const DIR = path.resolve(ROOT, opt.dir ?? 'out');
const MIX = opt.mix === 'none' ? null : path.resolve(ROOT, opt.mix ?? 'out/mix.wav');
const FPS = ST.FPS, N = Number(opt.frames ?? ST.FRAMES), scale = Number(opt.scale ?? 1), DUR = N / FPS;
const full = N === ST.FRAMES;
const LUFS = Number(opt.lufs ?? -14), TOL = Number(opt['lufs-tol'] ?? 1), TPMAX = Number(opt.tp ?? -1);
const CHECK = path.join(DIR, 'check');
fs.mkdirSync(CHECK, { recursive: true });
const rel = (p) => path.relative(ROOT, p) || '.';
const sh = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) throw r.error; return r; };
const report = { when: new Date().toISOString(), dir: rel(DIR), frames: N, duration: DUR, rows: [], films: {} };
let fails = 0;
const say = (who, level, item, detail) => { report.rows.push({ who, level, item, detail }); if (level === 'FAIL') fails++; console.log(`${level.padEnd(4)}  ${who.padEnd(5)} ${item.padEnd(13)} ${detail}`); };
const shotOf = (t) => ST.shotAt(Math.min(Math.max(t, 0), ST.DURATION - 1e-6)).id;
const at = (t) => `${t.toFixed(2)} s (f${Math.round(t * FPS) + 1}, ${shotOf(t)})`;
const dB = (x) => (x === -Infinity ? '-inf' : x.toFixed(1));

function loudness(file) {
  const r = sh('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']);
  const s = r.stderr.slice(Math.max(0, r.stderr.lastIndexOf('Summary:')));
  const num = (re) => { const m = s.match(re); return m ? (/inf/.test(m[1]) ? -Infinity : Number(m[1])) : null; };
  return { I: num(/I:\s+(-?inf|-?[\d.]+)\s+LUFS/), LRA: num(/LRA:\s+(-?inf|-?[\d.]+)\s+LU\b/), TP: num(/Peak:\s+(-?inf|-?[\d.]+)\s+dBFS/) };
}
function judgeLoudness(who, L) {
  if (L.I === null) { say(who, 'FAIL', 'loudness', 'ebur128 gave no summary'); return; }
  const txt = `${dB(L.I)} LUFS integrated, LRA ${dB(L.LRA)} LU, true peak ${dB(L.TP)} dBTP`;
  if (L.I === -Infinity || L.I <= -69) { say(who, full ? 'WARN' : 'INFO', 'loudness', `silent (${txt}): placeholder sound?`); return; }
  if (!full) { say(who, 'INFO', 'loudness', `${txt} (only ${DUR.toFixed(2)} s: not comparable with ${LUFS} LUFS)`); return; }
  say(who, Math.abs(L.I - LUFS) <= TOL ? 'PASS' : 'WARN', 'loudness', `${dB(L.I)} LUFS integrated (want ${LUFS} ± ${TOL}), LRA ${dB(L.LRA)} LU`);
  say(who, L.TP < TPMAX ? 'PASS' : 'FAIL', 'true peak', `${dB(L.TP)} dBTP (want below ${TPMAX})${L.TP >= TPMAX ? ': re-encode with --gain=' + (TPMAX - 0.2 - L.TP).toFixed(1) + ' or fix the mix' : ''}`);
}
function atoms(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size, out = [], b = Buffer.alloc(16);
  for (let pos = 0; pos + 8 <= size && out.length < 64;) {
    fs.readSync(fd, b, 0, 16, pos);
    let len = b.readUInt32BE(0);
    if (len === 1) len = Number(b.readBigUInt64BE(8)); else if (len === 0) len = size - pos;
    out.push(b.toString('latin1', 4, 8));
    if (len < 8) break;
    pos += len;
  }
  fs.closeSync(fd);
  return out;
}
// flashes: swings of the mean luma (8-bit codes) of at least TH, in alternating directions; a flash is a pair of them.
function flashCount(Y, TH = 20) {
  const trans = []; let d = 0, lo = Y[0], hi = Y[0], cand = Y[0];
  for (let i = 1; i < Y.length; i++) {
    const y = Y[i];
    if (d === 0) { lo = Math.min(lo, y); hi = Math.max(hi, y); if (y - lo >= TH) { d = 1; cand = y; trans.push(i); } else if (hi - y >= TH) { d = -1; cand = y; trans.push(i); } }
    else if (d === 1) { if (y > cand) cand = y; else if (cand - y >= TH) { d = -1; cand = y; trans.push(i); } }
    else if (y < cand) cand = y; else if (y - cand >= TH) { d = 1; cand = y; trans.push(i); }
  }
  let best = 0, bestAt = 0;
  for (let k = 0; k < trans.length; k++) { let j = k; while (j + 1 < trans.length && trans[j + 1] - trans[k] < FPS) j++; if (j - k + 1 > best) { best = j - k + 1; bestAt = trans[k]; } }
  return { transitions: trans.length, maxFlashesPerSecond: Math.floor(best / 2), at: bestAt / FPS };
}

const formats = which === 'both' ? ['9x16', '16x9'] : [which];
for (const fmt of formats) {
  const wide = fmt === '16x9';
  const W = Math.round((wide ? 1920 : 1080) * scale / 2) * 2, H = Math.round((wide ? 1080 : 1920) * scale / 2) * 2;
  const mp4 = path.join(DIR, `anyway_${fmt}.mp4`), frames = path.join(DIR, wide ? 'frames_wide' : 'frames');
  const film = (report.films[fmt] = { file: rel(mp4), want: { w: W, h: H, frames: N, duration: DUR } });
  // the frames
  if (fs.existsSync(frames)) {
    const r = scanFrames(frames, { a: 1, b: N, w: W, h: H });
    film.framesFolder = { found: r.found, missing: spans(r.missing), bad: spans(r.bad), dims: r.dims, small: spans(r.small), bytes: r.bytes };
    say(fmt, r.ok ? 'PASS' : r.bad.length || r.mixedDims || r.wrongDims ? 'FAIL' : 'WARN', 'frames', describe(r));
    if (r.ok && r.colorTypes.RGBA) {
      const probes = [1, Math.ceil(N / 2), N].map((f) => path.join(frames, `f${String(f).padStart(5, '0')}.png`));
      const mins = probes.map((p) => { const o = sh('ffmpeg', ['-hide_banner', '-nostats', '-i', p, '-vf', 'alphaextract,signalstats,metadata=mode=print:key=lavfi.signalstats.YMIN', '-f', 'null', '-']).stderr.match(/YMIN=(\d+)/); return o ? Number(o[1]) : null; });
      say(fmt, mins.every((m) => m === 255) ? 'PASS' : 'WARN', 'alpha', mins.every((m) => m === 255) ? 'frames are opaque (first, middle, last)' : `transparent pixels (alpha min ${mins.join('/')}): the encode ignores alpha`);
    }
  } else say(fmt, 'INFO', 'frames', `no ${rel(frames)} (checking the film only)`);
  if (!fs.existsSync(mp4)) { say(fmt, 'FAIL', 'file', `${rel(mp4)} does not exist (./build.sh encode ${fmt})`); continue; }
  // the file
  const pr = JSON.parse(sh('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', mp4]).stdout);
  const v = pr.streams.find((s) => s.codec_type === 'video'), a = pr.streams.find((s) => s.codec_type === 'audio');
  const size = Number(pr.format.size), fdur = Number(pr.format.duration);
  film.probe = { size, duration: fdur, bitrate: Number(pr.format.bit_rate), video: v && { codec: v.codec_name, profile: v.profile, pix_fmt: v.pix_fmt, w: v.width, h: v.height, rate: v.r_frame_rate, frames: Number(v.nb_read_frames), duration: Number(v.duration), bitrate: Number(v.bit_rate), color: [v.color_space, v.color_primaries, v.color_transfer, v.color_range] }, audio: a && { codec: a.codec_name, rate: Number(a.sample_rate), channels: a.channels, bitrate: Number(a.bit_rate), duration: Number(a.duration) } };
  say(fmt, 'INFO', 'file', `${rel(mp4)}: ${(size / 1e6).toFixed(1)} MB, ${(Number(pr.format.bit_rate) / 1e6).toFixed(1)} Mbit/s overall, video ${(Number(v?.bit_rate) / 1e6).toFixed(1)} Mbit/s`);
  if (!v) { say(fmt, 'FAIL', 'video', 'no video stream'); continue; }
  const vOk = v.codec_name === 'h264' && v.profile === 'High' && v.pix_fmt === 'yuv420p' && v.width === W && v.height === H && v.r_frame_rate === `${FPS}/1`;
  say(fmt, vOk ? 'PASS' : 'FAIL', 'video', `${v.codec_name} ${v.profile} ${v.pix_fmt} ${v.width}x${v.height} ${v.r_frame_rate} fps (want h264 High yuv420p ${W}x${H} ${FPS}/1)`);
  const colorOk = v.color_space === 'bt709' && v.color_primaries === 'bt709' && v.color_transfer === 'bt709' && v.color_range === 'tv';
  say(fmt, colorOk ? 'PASS' : 'WARN', 'colour tags', `${v.color_space}/${v.color_primaries}/${v.color_transfer}, range ${v.color_range}`);
  const nf = Number(v.nb_read_frames), vdur = Number(v.duration);
  say(fmt, nf === N ? 'PASS' : 'FAIL', 'frame count', `${nf} decoded frames (want ${N})`);
  say(fmt, Math.abs(vdur - DUR) < 0.0005 ? 'PASS' : 'FAIL', 'duration', `video ${vdur.toFixed(3)} s, audio ${a ? Number(a.duration).toFixed(3) : '-'} s, container ${fdur.toFixed(3)} s (want ${DUR.toFixed(3)})`);
  if (Math.abs(fdur - DUR) > 0.5 / FPS) say(fmt, 'WARN', 'duration', `the container says ${fdur.toFixed(3)} s`);
  const at0 = atoms(mp4), mi = at0.indexOf('moov'), di = at0.indexOf('mdat');
  say(fmt, mi >= 0 && di >= 0 && mi < di ? 'PASS' : 'FAIL', 'faststart', `top-level boxes: ${at0.join(' ')}`);
  if (!a) say(fmt, 'FAIL', 'audio', 'no audio stream');
  else {
    const aOk = a.codec_name === 'aac' && Number(a.sample_rate) === 48000 && a.channels === 2 && Math.abs(Number(a.bit_rate) - 320000) < 48000;
    film.loudness = loudness(mp4);
    const silent = film.loudness.I !== null && film.loudness.I <= -69;
    say(fmt, aOk ? 'PASS' : silent ? 'INFO' : 'WARN', 'audio', `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch ${Math.round(Number(a.bit_rate) / 1000)} kbit/s (want aac 48000 Hz 2 ch ~320)`);
    say(fmt, Math.abs(Number(a.duration) - vdur) <= 1 / FPS ? 'PASS' : 'WARN', 'a/v length', `audio ends ${((Number(a.duration) - vdur) * 1000).toFixed(0)} ms after the picture`);
    judgeLoudness(fmt, film.loudness);
  }
  // one pass over the picture: black and frozen stretches, mean luma per frame (flashes, cuts)
  const lumaFile = path.join(CHECK, `${fmt}_luma.txt`);
  const vf = `blackdetect=d=0:pix_th=0.10,freezedetect=n=-60dB:d=0.5,scale=360:-2,signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=${rel(lumaFile)}`;
  const scan = sh('ffmpeg', ['-hide_banner', '-nostats', '-loglevel', 'info', '-i', mp4, '-map', '0:v:0', '-vf', vf, '-f', 'null', '-']).stderr;
  const blacks = [...scan.matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)].map((m) => ({ start: Number(m[1]), end: Number(m[2]), dur: Number(m[3]) }));
  film.black = blacks;
  if (!blacks.length) say(fmt, 'PASS', 'black', 'no black frames');
  else say(fmt, 'WARN', 'black', blacks.map((b) => `${Math.round(b.dur * FPS)} frame(s) from ${at(b.start)}`).join('; ') + ' — intended? (impact frames, cuts to black)');
  const freezes = []; let cur = null;
  for (const m of scan.matchAll(/freezedetect\.freeze_(start|duration|end): ([\d.]+)/g)) {
    if (m[1] === 'start') { cur = { start: Number(m[2]), end: null }; freezes.push(cur); } else if (m[1] === 'end' && cur) cur.end = Number(m[2]);
  }
  film.freeze = freezes;
  if (!freezes.length) say(fmt, 'PASS', 'freeze', 'no still stretch of 0.5 s or more');
  else say(fmt, 'WARN', 'freeze', freezes.map((f) => `${at(f.start)} to ${f.end === null ? 'the end' : at(f.end)}`).join('; ') + ' — the picture does not change there (fine for a held end card)');
  const Y = []; for (const m of fs.readFileSync(lumaFile, 'utf8').matchAll(/YAVG=([\d.]+)/g)) Y.push(Number(m[1]));
  const fl = flashCount(Y);
  film.flashes = fl;
  say(fmt, fl.maxFlashesPerSecond > 3 ? 'WARN' : 'PASS', 'flashes', `at most ${fl.maxFlashesPerSecond} flash(es) in any second${fl.maxFlashesPerSecond ? ` (around ${at(fl.at)})` : ''}; ${fl.maxFlashesPerSecond > 3 ? 'more than 3 a second: a photosensitivity risk, ' : ''}rough full-frame luma count, not a certified test`);
  const cuts = Y.slice(1).map((y, i) => ({ i: i + 1, d: Math.abs(y - Y[i]) })).sort((p, q) => q.d - p.d).slice(0, 8).sort((p, q) => p.i - q.i);
  film.cuts = cuts.map((c) => ({ t: c.i / FPS, frame: c.i + 1, change: Number(c.d.toFixed(1)) }));
  say(fmt, 'INFO', 'jumps', 'biggest luma jumps: ' + cuts.map((c) => `${(c.i / FPS).toFixed(2)} s ${shotOf(c.i / FPS)} +${c.d.toFixed(0)}`).join(', '));
  // stills: first, last, one a second
  const first = path.join(CHECK, `${fmt}_first.png`), last = path.join(CHECK, `${fmt}_last.png`), sheet = path.join(CHECK, `${fmt}_sheet.jpg`);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-vf', "select='eq(n,0)'", '-fps_mode', 'passthrough', '-frames:v', '1', first]);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-vf', `select='eq(n,${nf - 1})'`, '-fps_mode', 'passthrough', '-frames:v', '1', last]);
  const tiles = Math.ceil(nf / FPS), cols = Math.min(7, tiles), rows = Math.ceil(tiles / cols);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-vf', `select='not(mod(n,${FPS}))',scale=${wide ? 320 : 200}:-2,tile=${cols}x${rows}:padding=4:color=0x202020`, '-fps_mode', 'passthrough', '-frames:v', '1', '-q:v', '3', sheet]);
  const made = [first, last, sheet].filter((p) => fs.existsSync(p));
  film.stills = made.map(rel);
  say(fmt, made.length === 3 ? 'PASS' : 'FAIL', 'stills', made.map(rel).join('  '));
}

// the mix itself
if (MIX && fs.existsSync(MIX)) {
  const pr = JSON.parse(sh('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', MIX]).stdout);
  const s = pr.streams[0], d = Number(pr.format.duration);
  report.mix = { file: rel(MIX), codec: s.codec_name, rate: Number(s.sample_rate), channels: s.channels, duration: d };
  say('mix', Math.abs(d - ST.DURATION) < 0.001 && Number(s.sample_rate) === 48000 && s.channels === 2 ? 'PASS' : 'WARN', 'format', `${rel(MIX)}: ${s.codec_name} ${s.sample_rate} Hz ${s.channels} ch, ${d.toFixed(3)} s (want 48000 Hz 2 ch ${ST.DURATION.toFixed(3)} s)`);
  const L = (report.mix.loudness = loudness(MIX));
  const wasFull = full; // the mix is always the whole film
  if (L.I !== null) {
    say('mix', Math.abs(L.I - LUFS) <= TOL ? 'PASS' : 'WARN', 'loudness', `${dB(L.I)} LUFS integrated (want ${LUFS} ± ${TOL}), LRA ${dB(L.LRA)} LU`);
    say('mix', L.TP < TPMAX ? 'PASS' : 'FAIL', 'true peak', `${dB(L.TP)} dBTP (want below ${TPMAX})`);
  }
  void wasFull;
} else say('mix', full ? 'WARN' : 'INFO', 'format', `${MIX ? rel(MIX) : 'no mix'}: not there (the films carry silence)`);

fs.writeFileSync(path.join(CHECK, 'report.json'), JSON.stringify(report, null, 1) + '\n');
console.log(`${fails ? 'FAILED' : 'OK'}: ${report.rows.filter((r) => r.level === 'PASS').length} pass, ${report.rows.filter((r) => r.level === 'WARN').length} warn, ${fails} fail -> ${rel(path.join(CHECK, 'report.json'))}`);
process.exit(fails ? 1 : 0);