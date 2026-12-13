#!/usr/bin/env node
// …anyway: the whole film rendered by several render.mjs processes at once (each takes one render slot). Resumable.
//   node tools/render.mjs                    vertical 1080x1920, 4 sub-frames -> out/frames (4 processes)
//   node tools/render.mjs --wide             16:9 1920x1080 -> out/frames_wide
//   node tools/render.mjs --status           what is rendered, which renders run, which render slots are taken
// Options: --jobs=4  --samples=4  --scale=1  --range=1-630  --split=stride|chunks  --retries=2  --dir=out  --out=<folder>
//          --fresh (move the folder's old frames aside first)  --force (ignore a settings mismatch)  --dry-run  --poll=20
//          Any other option goes to every render.mjs as it is (--with=far,haze  --pick=ape:ape_b  --workers=2).
// stride (default): process i draws frames i, i+jobs, i+2*jobs… so heavy and light shots are shared evenly;
// chunks: process i draws one stretch of the film. Frames already there are skipped (--resume); when a pass ends with
// frames missing (a crash, a killed page), another pass renders just those (--frames=…), up to --retries times.
// Logs: <dir>/logs/render_<9x16|16x9>_p<pass>_<job>.log. The settings are kept in <out>/.render.json so that frames of
// another size or quality are never mixed into one folder (a test at --scale=0.25 belongs in its own --dir).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanFrames, spans, frameName, describe } from './frames.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.chdir(ROOT);
const ST = await import(pathToFileURL(path.join(ROOT, 'src', 'story.js')).href);
const OWN = new Set(['wide', 'jobs', 'samples', 'scale', 'range', 'split', 'retries', 'dir', 'out', 'fresh', 'force', 'dry-run', 'status', 'poll']);
const REFUSE = new Set(['t', 'frames', 'step', 'test', 'jpeg', 'w', 'h', 'sheet', 'resume']);
const args = {}, pass = [];
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (!m) { console.error(`render: not an option: ${a}`); process.exit(2); }
  if (REFUSE.has(m[1])) { console.error(`render: --${m[1]} is set by this script (or would break the pipeline); use render.mjs directly for that`); process.exit(2); }
  if (OWN.has(m[1])) args[m[1]] = m[2] ?? '1'; else pass.push(a);
}
const rel = (p) => path.relative(ROOT, p) || '.';
const DIR = path.resolve(ROOT, args.dir ?? 'out');
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const stampName = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
const ps = () => { try { return execFileSync('ps', ['-axo', 'pid=,etime=,command='], { encoding: 'utf8' }).split('\n').filter((l) => /^\s*\d+\s+\S+\s+(\S*\/)?node\s.*render\.mjs/.test(l) && !/--status/.test(l)); } catch { return []; } };

// ------------------------------------------------------------------ --status
if (args.status) {
  for (const [tag, sub] of [['9x16', 'frames'], ['16x9', 'frames_wide']]) {
    const dir = path.join(DIR, sub);
    if (!fs.existsSync(dir)) { console.log(`${tag}  ${rel(dir)}: not started`); continue; }
    const r = scanFrames(dir, { a: 1, b: ST.FRAMES });
    let s = '';
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, '.render.json'), 'utf8')); s = ` | settings: ${j.w}x${j.h}, ${j.samples} samples${j.pass.length ? ', ' + j.pass.join(' ') : ''}, last pass ${j.updated}${j.complete ? ', complete' : ''}`; } catch { /* no stamp */ }
    console.log(`${tag}  ${describe(r)}${s}`);
  }
  const procs = ps();
  console.log(procs.length ? `running (pid, time, command):\n  ${procs.map((l) => l.trim()).join('\n  ')}` : 'no render.mjs running');
  const slotDir = path.join(ROOT, '.render-slots');
  const slots = fs.existsSync(slotDir) ? fs.readdirSync(slotDir).filter((n) => /^slot\d+$/.test(n)).map((n) => { let pid = '?'; try { pid = fs.readFileSync(path.join(slotDir, n, 'pid'), 'utf8').trim(); } catch { /* being made */ } return `${n}=${pid}`; }) : [];
  console.log(`render slots taken: ${slots.length}/${process.env.RENDER_SLOTS ?? 8}${slots.length ? ' (' + slots.join(' ') + ')' : ''}`);
  process.exit(0);
}

// ------------------------------------------------------------------ the plan
const wide = !!args.wide, tag = wide ? '16x9' : '9x16';
const jobs = Math.max(1, Number(args.jobs ?? 4)), samples = Number(args.samples ?? 4), scale = Number(args.scale ?? 1);
const retries = Number(args.retries ?? 2), split = args.split ?? 'stride', poll = Number(args.poll ?? 20);
if (!['stride', 'chunks'].includes(split)) { console.error('render: --split is stride or chunks'); process.exit(2); }
const [A, B] = (args.range ?? `1-${ST.FRAMES}`).split('-').map(Number);
if (!(A >= 1 && B >= A)) { console.error('render: --range=a-b with 1 <= a <= b'); process.exit(2); }
const W = Math.round((wide ? 1920 : 1080) * scale / 2) * 2, H = Math.round((wide ? 1080 : 1920) * scale / 2) * 2;
const OUT = path.resolve(ROOT, args.out ?? path.join(DIR, wide ? 'frames_wide' : 'frames'));
const LOGS = path.join(DIR, 'logs');
const STAMP = path.join(OUT, '.render.json');
const settings = { film: 'anyway', format: tag, w: W, h: H, scale, samples, pass };

// never mix frames of another size or quality into a folder
if (fs.existsSync(OUT) && fs.readdirSync(OUT).some((n) => /^f\d{5}\.png$/.test(n))) {
  const have = scanFrames(OUT, { a: 1, b: Math.max(B, ST.FRAMES) });
  let old = null; try { old = JSON.parse(fs.readFileSync(STAMP, 'utf8')); } catch { /* none */ }
  const sizeDiffers = (have.dims && have.dims !== `${W}x${H}`) || have.mixedDims;
  const settingsDiffer = old && (old.samples !== samples || JSON.stringify(old.pass) !== JSON.stringify(pass) || old.w !== W || old.h !== H);
  if (args.fresh) {
    const aside = `${OUT}.old-${stampName()}`;
    if (!args['dry-run']) fs.renameSync(OUT, aside);
    console.log(`[render ${tag}] moved the old frames aside: ${rel(aside)} (delete it when you no longer need it)`);
  } else if (sizeDiffers || (settingsDiffer && !args.force)) {
    console.error(`[render ${tag}] ${rel(OUT)} already holds frames made differently (${have.dims ?? JSON.stringify(have.mixedDims)}${old ? `, ${old.samples} samples ${old.pass.join(' ')}` : ''}) than asked (${W}x${H}, ${samples} samples ${pass.join(' ')}).`);
    console.error(`  --fresh moves them aside and starts again; --out=<folder> or --dir=<folder> renders somewhere else${sizeDiffers ? '' : '; --force keeps them and renders the rest'}.`);
    process.exit(1);
  }
}
if (!args['dry-run']) { fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(LOGS, { recursive: true }); }

// a half-written PNG (a killed process) would be skipped by --resume: move broken ones aside so they are drawn again
function missingFrames() {
  const r = scanFrames(OUT, { a: A, b: B });
  for (const f of r.bad) { const p = path.join(OUT, frameName(f)); if (!args['dry-run']) fs.renameSync(p, `${p}.broken-${stampName()}`); console.log(`[render ${tag}] ${frameName(f)} was cut off: moved aside, it will be drawn again`); }
  return [...r.missing, ...r.bad].sort((x, y) => x - y);
}

function plan(missing) {
  const J = Math.min(jobs, missing.length), whole = missing.length === B - A + 1;
  const lists = Array.from({ length: J }, () => []);
  if (split === 'chunks') { const n = Math.ceil(missing.length / J); for (let i = 0; i < J; i++) lists[i] = missing.slice(i * n, (i + 1) * n); }
  else missing.forEach((f, i) => lists[i % J].push(f));
  const outArg = OUT.startsWith(ROOT + path.sep) ? rel(OUT) : OUT;
  return lists.filter((l) => l.length).map((l, i) => {
    let sel;
    if (whole && split === 'stride') sel = [`--range=${A + i}-${B}`, ...(J > 1 ? [`--step=${J}`] : [])];
    else if (whole) sel = [`--range=${l[0]}-${l[l.length - 1]}`];
    else sel = [`--frames=${l.join(',')}`];
    return { frames: l, argv: ['render.mjs', ...sel, `--samples=${samples}`, `--scale=${scale}`, ...(wide ? ['--wide'] : []), `--out=${outArg}`, '--resume', ...pass] };
  });
}

const children = new Set();
const stop = (sig) => { for (const p of children) { try { p.kill('SIGTERM'); } catch { /* gone */ } } process.exit(sig === 'SIGINT' ? 130 : 143); };
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));

const t0 = Date.now();
const fmtTime = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 90 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`);
let firstMissing = null;
for (let passNo = 1; ; passNo++) {
  const missing = missingFrames();
  if (firstMissing === null) firstMissing = missing.length;
  if (!missing.length) break;
  if (passNo > retries + 1) break;
  const p = plan(missing);
  console.log(`[render ${tag}] pass ${passNo}: ${missing.length} frames to draw (${spans(missing).slice(0, 120)}), ${W}x${H}, ${samples} samples, ${p.length} process(es), split ${split}`);
  for (const [i, j] of p.entries()) console.log(`  ${i + 1}: node ${j.argv.map((x) => (x.length > 90 ? x.slice(0, 87) + '…' : x)).join(' ')}`);
  if (args['dry-run']) process.exit(0);
  fs.writeFileSync(STAMP, JSON.stringify({ ...settings, range: [A, B], started: now(), updated: now(), complete: false }, null, 1) + '\n');
  const passStart = Date.now();
  const runs = p.map((job, i) => new Promise((resolve) => {
    const log = path.join(LOGS, `render_${tag}_p${passNo}_${i + 1}.log`);
    const fd = fs.openSync(log, 'a');
    fs.writeSync(fd, `\n=== ${now()}  node ${job.argv.join(' ')}\n`);
    const child = spawn(process.execPath, job.argv, { cwd: ROOT, stdio: ['ignore', fd, fd] });
    fs.closeSync(fd);
    children.add(child);
    child.on('exit', (code, sig) => { children.delete(child); resolve({ i, code, sig, log, job }); });
  }));
  const timer = setInterval(() => {
    const done = missing.filter((f) => fs.existsSync(path.join(OUT, frameName(f)))).length;
    const el = (Date.now() - passStart) / 1000;
    const waiting = p.filter((_, i) => { try { const s = fs.readFileSync(path.join(LOGS, `render_${tag}_p${passNo}_${i + 1}.log`), 'utf8').trimEnd().split('\n'); return /waiting for a free render slot/.test(s[s.length - 1]); } catch { return false; } }).length;
    const rate = done ? el / done : 0;
    console.log(`[render ${tag}] ${done}/${missing.length} frames | ${children.size} running${waiting ? `, ${waiting} waiting for a slot` : ''} | ${fmtTime(el)}${done ? ` | ${rate.toFixed(2)} s/frame overall, about ${fmtTime(rate * (missing.length - done))} to go` : ''}`);
  }, poll * 1000);
  const results = await Promise.all(runs);
  clearInterval(timer);
  const after = missingFrames();
  for (const r of results) {
    if (r.code === 0) continue;
    let tail = '';
    try { tail = fs.readFileSync(r.log, 'utf8').trimEnd().split('\n').slice(-12).map((l) => '    ' + l).join('\n'); } catch { /* no log */ }
    console.log(`[render ${tag}] process ${r.i + 1} ended with ${r.sig ?? 'code ' + r.code}; log ${rel(r.log)}:\n${tail}`);
  }
  const drawn = missing.length - after.length;
  fs.writeFileSync(STAMP, JSON.stringify({ ...settings, range: [A, B], updated: now(), complete: after.length === 0, passes: passNo }, null, 1) + '\n');
  if (!after.length) break;
  if (drawn === 0) { console.log(`[render ${tag}] this pass drew nothing: not trying again (see the logs above)`); break; }
}
const left = missingFrames();
const el = (Date.now() - t0) / 1000;
if (left.length) { console.log(`[render ${tag}] INCOMPLETE: ${left.length} frames missing (${spans(left).slice(0, 200)}) after ${fmtTime(el)}; run the same command again to finish (frames there are kept)`); process.exit(1); }
console.log(`[render ${tag}] DONE ${B - A + 1} frames in ${rel(OUT)} (${firstMissing} drawn now) in ${fmtTime(el)}${firstMissing ? `, ${(el / firstMissing).toFixed(2)} s/frame overall` : ''}`);
process.exit(0);