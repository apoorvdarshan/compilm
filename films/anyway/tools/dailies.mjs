#!/usr/bin/env node
// …anyway dailies (QA only: never edits src, never runs git). The whole film as a small, quick animatic, every few minutes.
//   node tools/dailies.mjs round                       render the film, encode out/dailies/dailies_<HHMM>.mp4, sheet_<HHMM>.jpg, log
//   node tools/dailies.mjs loop --every=8 --until=19:46  rounds every ~8 min (one render slot at a time) until that clock time
//   node tools/dailies.mjs alts                        comparison sheets of the alternative takes: out/dailies/alts_<piece>_<HHMM>.jpg
//   node tools/dailies.mjs sheet --round=1912          re-make one round's contact sheet
// Options: --scale=0.25  --with=far,haze,...  --alt-scale=0.3  --alt-jobs=2  --alt-with=<list or none>  --pieces=ape,lizard
// Everything lands in out/dailies/ and every round is logged in out/dailies/LOG.md (+ rounds.json for machines).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILM = path.resolve(HERE, '..');
const OUT = path.join(FILM, 'out', 'dailies');
const cmd = process.argv[2] ?? 'round';
const args = Object.fromEntries(process.argv.slice(3).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const ST = await import('../src/story.js');
const WITH = args.with ?? 'far,haze,gags,hit,rays,air,crystals,sparkles';
const SCALE = Number(args.scale ?? 0.25);
const ALT_SCALE = Number(args['alt-scale'] ?? 0.3);
const ALT_WITH = args['alt-with'] ?? WITH;
const ALT_JOBS = Number(args['alt-jobs'] ?? 2);
fs.mkdirSync(OUT, { recursive: true });

const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (d = new Date()) => pad2(d.getHours()) + pad2(d.getMinutes());
const clock = (d = new Date()) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (...a) => console.log(`[dailies ${clock()}]`, ...a);
const frameOf = (t) => Math.round(Number(t) * ST.FPS) + 1;            // the same rule as render.mjs --t=
const fname = (dir, f) => path.join(dir, `f${String(f).padStart(5, '0')}.jpg`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ROUNDS = path.join(OUT, 'rounds.json');
const readRounds = () => { try { return JSON.parse(fs.readFileSync(ROUNDS, 'utf8')); } catch { return []; } };

function uniqueStamp(prefix) {
  const s = hhmm();
  for (const suf of ['', 'b', 'c', 'd', 'e']) if (!fs.existsSync(path.join(OUT, `${prefix}${s}${suf}`))) return s + suf;
  return s + 'x' + Date.now() % 1000;
}

// ---- run render.mjs, keep its output (timestamped) and what it says about modules, timing and errors ----
function runRender(renderArgs, logPath) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const res = { args: renderArgs, status: {}, gpu: null, build: null, w: 0, h: 0, frames: 0, done: 0, ok: false, errors: [], waitedSlot: false, tGpu: null, tDone: null, chunks: [] };
    const child = spawn(process.execPath, ['render.mjs', ...renderArgs], { cwd: FILM, stdio: ['ignore', 'pipe', 'pipe'] });
    const log = fs.createWriteStream(logPath, { flags: 'a' });
    log.write(`# ${clock()}  node render.mjs ${renderArgs.join(' ')}\n`);
    let buf = '';
    const onLine = (line) => {
      const ts = (Date.now() - t0) / 1000;
      log.write(`${ts.toFixed(1).padStart(7)}  ${line}\n`);
      let m;
      if (line.startsWith('waiting for a free render slot')) res.waitedSlot = true;
      else if ((m = line.match(/^gpu: (.*?) \| built in ([\d.]+)s \| (\d+)x(\d+), (\d+) samples, (\d+) frames/))) { res.gpu = m[1]; res.build = Number(m[2]); res.w = +m[3]; res.h = +m[4]; res.frames = +m[6]; res.tGpu = ts; }
      else if ((m = line.match(/^modules: (.*)$/))) { for (const kv of m[1].trim().split(/\s+/)) { const i = kv.lastIndexOf(':'); res.status[kv.slice(0, i)] = kv.slice(i + 1); } }
      else if ((m = line.match(/^FRAME (\d+)\s+\((\d+)\/(\d+)\)/))) { res.done = +m[2]; res.chunks.push([+m[1], +m[2], ts]); }
      else if ((m = line.match(/^DONE (\d+) frames in (\d+)s/))) { res.ok = true; res.tDone = ts; }
      else if (line.trim() === 'FAILED') { res.ok = false; res.tDone = ts; }
      else if (line.startsWith('film failed to build')) { res.errors.push(line.trim()); }
      else if (/page (error|warning)/.test(line) || /\[film\] .*(failed|error)/i.test(line)) { res.errors.push(line.trim()); if (/status of 404/.test(line)) res.n404 = (res.n404 ?? 0) + 1; }
    };
    const feed = (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i)); buf = buf.slice(i + 1); } };
    child.stdout.on('data', feed); child.stderr.on('data', feed);
    child.on('close', (code) => { if (buf) onLine(buf); res.code = code; res.total = (Date.now() - t0) / 1000; if (res.tDone == null) res.tDone = res.total; log.write(`# exit ${code} after ${res.total.toFixed(0)} s\n`); log.end(); resolve(res); });
  });
}

const leadingFrames = (dir, total = ST.FRAMES) => { let n = 0; while (n < total && fs.existsSync(fname(dir, n + 1))) n++; return n; };
const countFrames = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /^f\d{5}\.jpg$/.test(n)).length : 0);
const srtTime = (t) => { const ms = Math.round(t * 1000); return `${pad2(Math.floor(ms / 3600000))}:${pad2(Math.floor(ms / 60000) % 60)}:${pad2(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`; };

function encode(dir, stamp) {
  const lead = leadingFrames(dir);
  if (!lead) return null;
  const mp4 = path.join(OUT, `dailies_${stamp}.mp4`);
  const srt = path.join(OUT, `.shots_${stamp}.srt`);
  fs.writeFileSync(srt, ST.SHOTS.map((s, i) => `${i + 1}\n${srtTime(s.t0)} --> ${srtTime(s.t1)}\n${s.id} · ${s.name}  (${s.t0.toFixed(1)}–${s.t1.toFixed(1)} s)\n`).join('\n'));
  const wav = path.join(FILM, 'out', 'mix.wav');
  const hasWav = fs.existsSync(wav);
  const a = ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(ST.FPS), '-start_number', '1', '-i', path.join(dir, 'f%05d.jpg')];
  if (hasWav) a.push('-i', wav);
  a.push('-i', srt, '-map', '0:v');
  if (hasWav) a.push('-map', '1:a');
  a.push('-map', `${hasWav ? 2 : 1}:s`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(ST.FPS), '-g', '30');
  if (hasWav) a.push('-c:a', 'aac', '-b:a', '160k');
  a.push('-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng', '-metadata', `title=…anyway dailies ${stamp}`, '-t', (lead / ST.FPS).toFixed(3), '-movflags', '+faststart', mp4);
  try { execFileSync('ffmpeg', a, { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { say('encode failed: ' + String(e.stderr || e.message).slice(0, 400)); return null; } finally { fs.rmSync(srt, { force: true }); }
  return { mp4, frames: lead, seconds: lead / ST.FPS, audio: hasWav };
}

function probe(mp4) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames:format=duration', '-of', 'json', mp4], { encoding: 'utf8' });
  try { const j = JSON.parse(r.stdout); return { duration: Number(j.format.duration), streams: j.streams.map((s) => `${s.codec_type}:${s.codec_name}${s.width ? ` ${s.width}x${s.height} ${s.r_frame_rate}` : ''}`) }; } catch { return null; }
}

// black stretches in the animatic (an empty or failed shot shows up here; the impact frames may legitimately be dark)
function blackSpans(mp4) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', mp4, '-vf', 'blackdetect=d=0.1:pix_th=0.05:pic_th=0.97', '-an', '-sn', '-f', 'null', '-'], { encoding: 'utf8' });
  return [...String(r.stderr).matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

// ---- contact sheets: an HTML page with the frames and labels, screenshotted by headless Chrome (no WebGL, no render slot) ----
async function snapHTML(html, outPath, width) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width, height: 200 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 90, fullPage: true });
  } finally { await browser.close(); }
  return outPath;
}
const dataURI = (p) => `data:image/jpeg;base64,${fs.readFileSync(p).toString('base64')}`;
const CSS = `body{margin:0;background:#101014;color:#e8e6e3;font:12px/1.25 Menlo,monospace}
.wrap{padding:8px;display:grid;gap:8px}.tile{background:#1b1b22;border-radius:4px;overflow:hidden}
.tile img{display:block}.lab{padding:3px 6px 4px;white-space:nowrap;overflow:hidden}.lab b{color:#ffd27a}.lab i{color:#9aa4b8;font-style:normal}
.miss{display:flex;align-items:center;justify-content:center;color:#ff8a8a;background:repeating-linear-gradient(45deg,#1b1b22 0 10px,#23232c 10px 20px)}
.info{padding:8px 10px;font-size:11.5px;line-height:1.45}.info h1{font-size:14px;margin:0 0 6px;color:#ffd27a}.bad{color:#ff8a8a}.ok{color:#8fe3a1}.dim{color:#9aa4b8}
.hdr{padding:4px 6px;font-weight:bold;color:#ffd27a}.rowlab{writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;padding:6px 2px;color:#9aa4b8}`;

// one frame per shot: the shot's midpoint (C2 at 8.7 so the gold hair shows, F at 17.3 in the middle of "…anyway")
const SHEET_T = { C2: 8.7, F: 17.3 };
const shotTimes = () => ST.SHOTS.map((s) => ({ s, t: SHEET_T[s.id] ?? Math.round((s.t0 + s.t1) * 5) / 10 }));

async function roundSheet(dir, stamp, info) {
  const w = info.w || Math.round(1080 * SCALE / 2) * 2, h = info.h || Math.round(1920 * SCALE / 2) * 2;
  const tiles = shotTimes().map(({ s, t }) => {
    const f = frameOf(t), p = fname(dir, f);
    const img = fs.existsSync(p) ? `<img src="${dataURI(p)}" width="${w}" height="${h}">` : `<div class="miss" style="width:${w}px;height:${h}px">no frame</div>`;
    return `<div class="tile"><div class="lab"><b>${s.id}</b> ${esc(s.name)} <i>${t.toFixed(2)}s f${f}</i></div>${img}</div>`;
  });
  const st = info.status ?? {};
  const by = (v) => Object.entries(st).filter(([, x]) => x === v).map(([k]) => k);
  tiles.push(`<div class="tile info" style="width:${w - 20}px"><h1>…anyway · dailies ${esc(stamp.slice(0, 2) + ':' + stamp.slice(2))}</h1>
    <div>${info.frames}/${ST.FRAMES} frames · ${w}×${h}</div><div>${info.spf ? info.spf.toFixed(2) + ' s/frame' : '–'} · build ${info.build ?? '–'} s</div>
    <div class="ok">ok (${by('ok').length}): ${esc(by('ok').join(' '))}</div>
    <div class="bad">failed: ${esc(by('FAILED').join(' ') || '–')}</div><div class="dim">missing: ${esc(by('missing').join(' ') || '–')}</div>
    <div class="${info.errors ? 'bad' : 'dim'}">page errors/warnings: ${info.errors ?? 0}</div>${info.black?.length ? `<div class="dim">black: ${info.black.map(([a, b]) => `${a.toFixed(2)}–${b.toFixed(2)}`).join(', ')}</div>` : ''}</div>`);
  const cols = 5, width = cols * (w + 8) + 8;
  const html = `<html><head><style>${CSS}.wrap{grid-template-columns:repeat(${cols},${w}px)}</style></head><body><div class="wrap">${tiles.join('')}</div></body></html>`;
  const out = path.join(OUT, `sheet_${stamp}.jpg`);
  try { return await snapHTML(html, out, width); }
  catch (e) {   // fallback: plain tile without labels
    say('sheet via Chrome failed, plain ffmpeg tile: ' + e.message.slice(0, 200));
    const list = shotTimes().map(({ t }) => fname(dir, frameOf(t))).filter((p) => fs.existsSync(p));
    const a = ['-hide_banner', '-loglevel', 'error', '-y']; list.forEach((p) => a.push('-i', p));
    a.push('-filter_complex', `${list.map((_, i) => `[${i}:v]`).join('')}concat=n=${list.length}:v=1:a=0,tile=5x2:padding=4`, '-frames:v', '1', out);
    try { execFileSync('ffmpeg', a); return out; } catch { return null; }
  }
}

function summarize(res) {
  const spf = res.done && res.tGpu != null ? (res.tDone - res.tGpu) / res.done : null;
  let slow = null;
  for (let i = 1; i < res.chunks.length; i++) {
    const [f1, d1, t1] = res.chunks[i], [, d0, t0] = res.chunks[i - 1];
    const s = (t1 - t0) / (d1 - d0);
    if (!slow || s > slow.spf) slow = { spf: s, t0: (f1 - (d1 - d0)) / ST.FPS, t1: (f1 - 1) / ST.FPS };
  }
  const uniq = [...new Set(res.errors.map((e) => e.replace(/\s+/g, ' ').slice(0, 220)))];
  return { spf, slow, uniq };
}

function appendLog(md) {
  const LOG = path.join(OUT, 'LOG.md');
  if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, `# …anyway — dailies log\n\nWhole film as an animatic: \`node render.mjs --scale=${SCALE} --samples=1 --with=${WITH} --jpeg\` (one render slot), encoded to H.264 30 fps with out/mix.wav (soft subtitle track = shot names), one frame per shot on the sheet (shot midpoints; C2 at 8.7, F at 17.3).\nMade by \`tools/dailies.mjs\`. s/frame counts rendering only (after the build); "slowest" is the slowest 1-second stretch.\n`);
  fs.appendFileSync(LOG, md);
}

// src files changed since a time (so a visual change can be traced to a module), and which alternative takes exist
function srcChanges(sinceMs, untilMs = Infinity) {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name) && !/\.(dev|bak)\.js$/.test(e.name)) { const m = fs.statSync(p).mtimeMs; if (m > sinceMs && m <= untilMs) out.push([path.relative(path.join(FILM, 'src'), p), m]); } } };
  walk(path.join(FILM, 'src'));
  return out.sort((a, b) => a[1] - b[1]).map(([p, m]) => `${p} ${clock(new Date(m)).slice(0, 5)}`);
}
function altFilesPresent() {
  const src = fs.readFileSync(path.join(FILM, 'src', 'film.js'), 'utf8');
  const m = src.match(/export const ALTS = \[([\s\S]*?)\];/);
  if (!m) return [];
  return [...m[1].matchAll(/\['(\w+)',\s*'\.\/([^']+)'\]/g)].filter(([, , p]) => fs.existsSync(path.join(FILM, 'src', p))).map(([, n]) => n);
}

async function round(n = 1) {
  const stamp = uniqueStamp('r');
  const dir = path.join(OUT, `r${stamp}`);
  const logPath = path.join(OUT, `render_${stamp}.log`);
  const started = new Date();
  say(`round ${stamp}: rendering the whole film -> ${path.relative(FILM, dir)}`);
  const rargs = [`--scale=${SCALE}`, '--samples=1', `--with=${WITH}`, `--out=${path.relative(FILM, dir)}`, '--jpeg'];
  let res = await runRender(rargs, logPath);
  const attempts = [res];
  if (countFrames(dir) < ST.FRAMES && !args['no-retry']) {           // a page error stops render.mjs: pick up where it stopped, once
    say(`round ${stamp}: only ${countFrames(dir)}/${ST.FRAMES} frames, resuming once`);
    const r2 = await runRender([...rargs, '--resume'], logPath);
    attempts.push(r2);
    if (Object.keys(r2.status).length) res = { ...r2, status: r2.status };
  }
  const frames = countFrames(dir);
  const sum = summarize(attempts[0]);
  const errs = [...new Set(attempts.flatMap((a) => summarize(a).uniq))];
  const enc = encode(dir, stamp);
  const pr = enc ? probe(enc.mp4) : null;
  const black = enc ? blackSpans(enc.mp4) : [];
  const info = { status: res.status, frames, w: res.w, h: res.h, spf: sum.spf, build: attempts[0].build, errors: errs.length, black };
  const sheet = frames ? await roundSheet(dir, stamp, info) : null;
  // compare with the previous round
  const prev = readRounds().at(-1);
  const changes = [];
  if (prev) for (const [k, v] of Object.entries(res.status)) if (prev.status?.[k] !== v) changes.push(`${k}: ${prev.status?.[k] ?? '–'} → ${v}`);
  const by = (v) => Object.entries(res.status).filter(([, x]) => x === v).map(([k]) => k);
  const changed = srcChanges(prev ? Date.parse(prev.started) : 0, started.getTime());
  const during = srcChanges(started.getTime());
  const alts = altFilesPresent();
  const n404 = attempts[0].n404 ?? 0, unexplained404 = Math.max(0, n404 - by('missing').length);
  const rec = { stamp, n, started: started.toISOString(), clock: clock(started), status: res.status, frames, spf: sum.spf, slow: sum.slow, build: attempts[0].build, total: attempts.reduce((s, a) => s + a.total, 0), waitedSlot: attempts[0].waitedSlot, gpu: attempts[0].gpu, errors: errs, black, mp4: enc?.mp4 ?? null, sheet, dir, probe: pr, attempts: attempts.length, ok: frames === ST.FRAMES, changed, alts, n404, unexplained404 };
  fs.writeFileSync(ROUNDS, JSON.stringify([...readRounds(), rec], null, 1));
  const md = [`\n## Round ${n} · r${stamp} · started ${clock(started)} · ${rec.ok ? 'complete' : `INCOMPLETE (${frames}/${ST.FRAMES} frames)`}\n`,
    `- modules ok (${by('ok').length}): ${by('ok').join(', ') || '–'}`,
    `- **failed:** ${by('FAILED').join(', ') || 'none'} · missing (no file yet): ${by('missing').join(', ') || 'none'}`,
    changes.length ? `- changed since round ${prev.n}: ${changes.join('; ')}` : prev ? `- module status unchanged since round ${prev.n}` : null,
    `- timing: ${sum.spf ? sum.spf.toFixed(2) : '–'} s/frame at ${res.w}×${res.h} (1 sample) · build ${attempts[0].build ?? '–'} s · whole round ${rec.total.toFixed(0)} s${attempts[0].waitedSlot ? ' (waited for a render slot)' : ''}${sum.slow ? ` · slowest stretch ${sum.slow.t0.toFixed(1)}–${sum.slow.t1.toFixed(1)} s at ${sum.slow.spf.toFixed(2)} s/frame` : ''}${attempts.length > 1 ? ` · ${attempts.length} attempts (resumed after a stop)` : ''}`,
    prev ? `- src changed between round ${prev.n} and this round's start: ${changed.length ? changed.join(', ') : 'nothing'}${during.length ? ` · edited while this round rendered (may or may not be in it): ${during.join(', ')}` : ''}` : null,
    `- alternative takes with a file: ${alts.length ? alts.join(', ') : 'none yet'}`,
    `- 404s: ${n404} (${by('missing').length} = missing modules)${unexplained404 ? ` · **${unexplained404} unexplained (a referenced asset is missing?)**` : ''}`,
    `- page errors/warnings: ${errs.length ? errs.length + ' unique' : 'none'}${errs.length ? '\n' + errs.slice(0, 8).map((e) => `  - \`${e.replace(/`/g, "'")}\``).join('\n') : ''}`,
    black.length ? `- black stretches: ${black.map(([a, b]) => `${a.toFixed(2)}–${b.toFixed(2)} s`).join(', ')}` : `- black stretches: none`,
    `- files: \`${enc?.mp4 ?? '(no video)'}\`${pr ? ` (${pr.duration.toFixed(2)} s; ${pr.streams.join(', ')})` : ''} · \`${sheet ?? '(no sheet)'}\` · frames \`${dir}/\` · render log \`${logPath}\``,
  ].filter(Boolean).join('\n') + '\n';
  appendLog(md);
  say(`round ${stamp} done: ${frames}/${ST.FRAMES} frames, ${sum.spf ? sum.spf.toFixed(2) : '–'} s/frame, ${rec.total.toFixed(0)} s total`);
  return rec;
}

// ---- alternative takes, side by side ----
const PIECES = {
  ape: { takes: ['ape', 'ape_b', 'ape_c', 'ape_d'], t: [6.5, 12.65] },
  lizard: { takes: ['lizard', 'lizard_b', 'lizard_c', 'lizard_d'], t: [12.1, 17.2] },
  sky: { takes: ['sky', 'sky_b', 'sky_c'], t: [1.5, 10.5] },
  street: { takes: ['street', 'street_b', 'street_c'], t: [1.2] },
};
const altPath = (take) => { const m = { ape: 'chars/ape', lizard: 'chars/lizard', sky: 'env/sky', street: 'env/street' }[take.split('_')[0]]; return path.join(FILM, 'src', `${m}${take.includes('_') ? '_' + take.split('_')[1] : ''}.js`); };

async function alts() {
  const stamp = uniqueStamp('alts_');
  const root = path.join(OUT, `alts_${stamp}`);
  fs.mkdirSync(root, { recursive: true });
  const logPath = path.join(OUT, `render_alts_${stamp}.log`);
  const pieces = (args.pieces ? args.pieces.split(',') : Object.keys(PIECES)).filter((p) => PIECES[p]);
  for (const p of pieces) if (args[`${p}-t`]) PIECES[p].t = args[`${p}-t`].split(',').map(Number);
  const withArg = ALT_WITH && ALT_WITH !== 'none' ? [`--with=${ALT_WITH}`] : [];
  // one render of the film as it is (every base take, all times) + one per alternative take that has a file
  const baseTimes = [...new Set(pieces.flatMap((p) => PIECES[p].t))].sort((a, b) => a - b);
  const jobs = [{ take: 'base', dir: path.join(root, 'base'), args: [`--t=${baseTimes.join(',')}`] }];
  const skipped = {};
  for (const p of pieces) for (const take of PIECES[p].takes.slice(1)) {
    if (!fs.existsSync(altPath(take))) { skipped[take] = 'no file yet'; continue; }
    jobs.push({ take, piece: p, dir: path.join(root, take), args: [`--pick=${p}:${take}`, `--t=${PIECES[p].t.join(',')}`] });
  }
  say(`alts ${stamp}: ${jobs.length} renders (${jobs.map((j) => j.take).join(' ')}), ${ALT_JOBS} at a time; skipped: ${Object.keys(skipped).join(' ') || 'none'}`);
  const results = {};
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(ALT_JOBS, jobs.length) }, async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      const r = await runRender([...withArg, ...j.args, `--scale=${ALT_SCALE}`, '--samples=1', `--out=${path.relative(FILM, j.dir)}`, '--jpeg'], logPath);
      results[j.take] = r;
      say(`alts: ${j.take} ${r.ok ? 'ok' : 'FAILED'} (build ${r.build ?? '–'} s, ${r.total.toFixed(0)} s)`);
    }
  }));
  const sheets = [];
  const W = Math.round(1080 * ALT_SCALE / 2) * 2, H = Math.round(1920 * ALT_SCALE / 2) * 2;
  const summary = [];
  for (const p of pieces) {
    const P = PIECES[p];
    const col = P.takes.map((take) => {
      if (take === p) { const r = results.base; return { take, dir: path.join(root, 'base'), st: r?.status?.[p] ?? '?', r }; }
      if (skipped[take]) return { take, dir: null, st: skipped[take] };
      const r = results[take]; return { take, dir: path.join(root, take), st: r?.status?.[`${p}=${take}`] ?? (r ? 'not loaded' : '?'), r };
    });
    const cells = [];
    cells.push('<div></div>' + col.map((c) => `<div class="tile hdr" style="width:${W - 12}px">${esc(c.take)} <span class="${c.st === 'ok' ? 'ok' : 'bad'}">${esc(c.st)}</span>${c.r?.build ? ` <span class="dim">build ${c.r.build}s</span>` : ''}</div>`).join(''));
    for (const t of P.t) {
      const f = frameOf(t);
      cells.push(`<div class="rowlab">t=${t}s · ${ST.shotAt(t).id} · f${f}</div>` + col.map((c) => {
        const fp = c.dir ? fname(c.dir, f) : null;
        return fp && fs.existsSync(fp) ? `<div class="tile"><img src="${dataURI(fp)}" width="${W}" height="${H}"></div>` : `<div class="tile miss" style="width:${W}px;height:${H}px">${esc(c.st === 'ok' ? 'no frame' : c.st)}</div>`;
      }).join(''));
    }
    const html = `<html><head><style>${CSS}.wrap{grid-template-columns:22px repeat(${col.length},${W}px)}</style></head><body><div class="wrap">${cells.join('')}</div>
      <div class="info dim">…anyway · alternative takes · ${esc(p)} · ${stamp.slice(0, 2)}:${stamp.slice(2, 4)} · scale ${ALT_SCALE}, 1 sample${withArg.length ? ' · with ' + esc(ALT_WITH) : ''} · everything else = the current base modules</div></body></html>`;
    const out = path.join(OUT, `alts_${p}_${stamp}.jpg`);
    try { await snapHTML(html, out, 22 + col.length * (W + 8) + 16); sheets.push(out); } catch (e) { say('alt sheet failed: ' + e.message.slice(0, 200)); }
    summary.push(`- ${p} (t = ${P.t.join(', ')} s): ${col.map((c) => `${c.take} ${c.st}`).join(' · ')} → \`${out}\``);
  }
  const errs = Object.entries(results).flatMap(([k, r]) => summarize(r).uniq.map((e) => `${k}: ${e}`));
  appendLog(`\n## Alternative takes · alts_${stamp} · ${clock()}\n${summary.join('\n')}\n- renders (render.mjs result / module status): ${Object.entries(results).map(([k, r]) => { const ms = k === 'base' ? 'base modules' : (r.status?.[`${k.split('_')[0]}=${k}`] ?? '?'); return `${k} ${r.ok ? 'rendered' : 'RENDER FAILED'}/${ms} (build ${r.build ?? '–'} s)`; }).join(', ')}${withArg.length ? ` · with ${ALT_WITH}` : ''} · scale ${ALT_SCALE}\n- page errors/warnings: ${errs.length ? '\n' + [...new Set(errs)].slice(0, 10).map((e) => `  - \`${e.replace(/`/g, "'")}\``).join('\n') : 'none'}\n- frames \`${root}/\` · render log \`${logPath}\`\n`);
  fs.writeFileSync(path.join(root, 'alts.json'), JSON.stringify({ stamp, skipped, results: Object.fromEntries(Object.entries(results).map(([k, r]) => [k, { ok: r.ok, status: r.status, build: r.build, total: r.total, errors: summarize(r).uniq }])), sheets }, null, 1));
  say(`alts ${stamp} done: ${sheets.join(' ')}`);
  return sheets;
}

async function loop() {
  const every = Number(args.every ?? 8) * 60e3;
  const [uh, um] = String(args.until ?? '').split(':').map(Number);
  const until = new Date(); if (args.until) until.setHours(uh, um, 0, 0); else until.setTime(Date.now() + Number(args.minutes ?? 45) * 60e3);
  let n = readRounds().length, lastDur = 5 * 60e3;
  while (Date.now() + lastDur * 0.9 < until.getTime()) {
    const t0 = Date.now();
    await round(++n);
    lastDur = Date.now() - t0;
    const wait = t0 + every - Date.now();
    if (Date.now() + Math.max(0, wait) + lastDur * 0.9 >= until.getTime()) break;
    if (wait > 0) { say(`next round in ${(wait / 60e3).toFixed(1)} min`); await sleep(wait); }
  }
  say('loop finished');
}

if (cmd === 'round') await round(readRounds().length + 1);
else if (cmd === 'loop') await loop();
else if (cmd === 'alts') await alts();
else if (cmd === 'sheet') {
  const rec = readRounds().find((r) => r.stamp === args.round);
  if (!rec) { console.log('no such round'); process.exit(1); }
  console.log(await roundSheet(rec.dir, rec.stamp, { status: rec.status, frames: rec.frames, spf: rec.spf, build: rec.build, errors: rec.errors.length, black: rec.black }));
} else { console.log('usage: node tools/dailies.mjs round|loop|alts|sheet'); process.exit(1); }