#!/usr/bin/env node
// …anyway: is every frame a pure function of its time? Renders the same frames twice with render.mjs, in two different
// orders and in two separate builds, and compares the PNGs pixel by pixel.
//   node tools/determinism.mjs                       one round on the whole film at --scale=0.25: t=1,3,6,8.5,12.6,14.6,17 plus a
//                                                    "poison" frame at t=20. Order A = forward; order B = t=20 first, then
//                                                    t=12.6, then the rest interleaved, so every frame has a different predecessor
//                                                    (and the cold first frame differs: A starts at t=1, B at t=20).
//   node tools/determinism.mjs --tests=all           once per test scene in tests/ (or --tests=ape,aura,sky)
//   node tools/determinism.mjs --rounds=3 --every=600   repeat the film round every 10 minutes
// Both renders of a pair (and every re-check) run from one frozen copy of the sources (out/determinism/snap/<id>: src/, tests/,
// index.html, render.mjs copied; node_modules, assets, .render-slots linked), so edits other agents make meanwhile can't pass
// for nondeterminism. The copy is deleted when everything matches and kept when frames differ, to reproduce.
// When frames differ it renders order A again (A2: same order, new build) to tell "depends on render order" (state carried
// between frames) from "differs run to run" (build-time randomness, clocks, textures still loading at the first frame), then
// re-renders the differing frames with --only=<module subsets> (cam alone, cam + one group, cam + one module) to name the culprit.
// Options: --t=1,3  --poison=20 (0 = none)  --scale=0.25  --with=far  --pick=ape:ape_b  --only=a,b  --jobs=2 (renders at once)
//          --no-culprit  --keep (keep the PNGs of identical runs)  --out=out/determinism  --timeout=900 (s per render)
//          --test-t=1,6 (frames for --tests)  --report (only rewrite report.md from the saved results)
// Writes out/determinism/report.md (+ film.json, tests.json, and for every frame that differs an image A | B | difference
// where any changed pixel is red, brighter yellow the bigger the change). Exit 0 = identical, 3 = frames differ, 1 = render failed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILM = path.resolve(HERE, '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.length ? v.join('=') : '1']; }));
const ST = await import(pathToFileURL(path.join(FILM, 'src/story.js')).href);
const OUT = path.resolve(FILM, args.out ?? 'out/determinism');
const SCALE = Number(args.scale ?? 0.25);
const JOBS = Math.max(1, Number(args.jobs ?? 2));
const TIMEOUT = Number(args.timeout ?? 900) * 1000;
const TIMES = (args.t ?? '1,3,6,8.5,12.6,14.6,17').split(',').filter(Boolean).map(Number);
const POISON_T = args.poison === '0' ? null : Number(args.poison ?? 20);
const fr = (t) => Math.round(t * ST.FPS) + 1;
const tOf = (f) => +((f - 1) / ST.FPS).toFixed(3);
const POISON = POISON_T == null ? null : fr(POISON_T);
const HIT = fr(ST.T.hit);
const rel = (p) => path.relative(FILM, p);
const relOut = (p) => path.relative(OUT, p);
const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const log = (...a) => console.log(`[det ${new Date().toTimeString().slice(0, 8)}]`, ...a);
fs.mkdirSync(OUT, { recursive: true });
const writeAtomic = (file, text) => { const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); };
const readJSON = (file, dflt) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return dflt; } };
/** a frozen copy of the film's sources, so both renders of a pair see the same code while other agents keep editing */
function snapshot(label) {
  const dir = path.join(OUT, 'snap', `${label}-${Date.now().toString(36)}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const n of ['src', 'tests']) fs.cpSync(path.join(FILM, n), path.join(dir, n), { recursive: true, filter: (f) => !/\.(bak|orig|tmp)$/.test(f) });
  for (const n of ['index.html', 'render.mjs', 'package.json']) if (fs.existsSync(path.join(FILM, n))) fs.copyFileSync(path.join(FILM, n), path.join(dir, n));
  for (const n of ['node_modules', 'assets', '.render-slots', 'audio']) if (fs.existsSync(path.join(FILM, n))) fs.symlinkSync(path.join(FILM, n), path.join(dir, n));
  return dir;
}
const dropSnapshot = (dir) => { if (dir && dir.startsWith(path.join(OUT, 'snap'))) fs.rmSync(dir, { recursive: true, force: true }); };

// ---------------------------------------------------------------- orders
/** A = ascending; B = poison first, then the hit frame, then the rest interleaved from both ends (511, 31, 439, 91, …). */
function orders(frames) {
  const A = [...new Set(frames)].sort((a, b) => a - b);
  const rest = A.filter((f) => f !== POISON && f !== HIT);
  const mix = [];
  for (let i = 0, j = rest.length - 1; i <= j;) { mix.push(rest[j--]); if (i <= j) mix.push(rest[i++]); }
  const B = [...(POISON && A.includes(POISON) ? [POISON] : []), ...(A.includes(HIT) ? [HIT] : []), ...mix];
  return { A, B };
}
/** for re-checking a few frames D: A' = D ascending then the poison frame, B' = poison first then D descending (every predecessor differs) */
function subOrders(D) {
  const d = [...new Set(D)].filter((f) => f !== POISON).sort((a, b) => a - b);
  if (POISON == null) return { A: d, B: [...d].reverse() };
  return { A: [...d, POISON], B: [POISON, ...[...d].reverse()] };
}

// ---------------------------------------------------------------- rendering (render.mjs owns the machine-wide render slots)
function render(frames, dir, extra = {}, root = FILM) {
  fs.mkdirSync(dir, { recursive: true });
  for (const n of fs.readdirSync(dir)) if (/^f\d{5}\.png$/.test(n)) fs.rmSync(path.join(dir, n));
  const a = ['render.mjs', `--frames=${frames.join(',')}`, `--scale=${SCALE}`, `--out=${dir}`];
  for (const k of ['test', 'only', 'with', 'pick']) if (extra[k]) a.push(`--${k}=${extra[k]}`);
  const t0 = Date.now();
  return new Promise((resolve) => {
    const p = spawn(process.execPath, a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    const kill = setTimeout(() => { out += '\n[determinism] render timed out, killed'; p.kill('SIGTERM'); }, TIMEOUT);
    p.on('close', (code) => {
      clearTimeout(kill);
      fs.writeFileSync(path.join(dir, 'render.log'), `cd ${root}\nnode ${a.join(' ')}\n${out}`);
      const modules = {};
      const m = out.match(/^modules: (.*)$/m);
      if (m) for (const e of m[1].split(/\s+/).filter(Boolean)) { const i = e.lastIndexOf(':'); modules[e.slice(0, i)] = e.slice(i + 1); }
      const b = out.match(/built in ([\d.]+)s/);
      const errors = out.split('\n').filter((l) => /page error|film failed to build|\] module .* failed|update failed|camera failed|timed out|^Error|FAILED/.test(l)).map((l) => l.trim().slice(0, 300));
      const missing = frames.filter((f) => !fs.existsSync(path.join(dir, `f${String(f).padStart(5, '0')}.png`)));
      const waited = (out.match(/waiting for a free render slot/g) ?? []).length;
      resolve({ code, ok: code === 0 && !missing.length, missing, modules, build: b ? Number(b[1]) : null, errors: [...new Set(errors)].slice(0, 12), seconds: Math.round((Date.now() - t0) / 1000), waitedForSlot: waited > 0, dir });
    });
  });
}
const okModules = (mods) => Object.entries(mods ?? {}).filter(([, v]) => v === 'ok').map(([k]) => (k.includes('=') ? k.split('=')[1] : k));

// ---------------------------------------------------------------- pixels (ffmpeg decodes, node compares)
function pngSize(p) { const b = Buffer.alloc(24); const fd = fs.openSync(p, 'r'); fs.readSync(fd, b, 0, 24, 0); fs.closeSync(fd); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }
function decode(p) { const [w, h] = pngSize(p); const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 }); return { w, h, buf }; }
function composite(A, B, d, file) {
  const { w, h } = A, W3 = w * 3, o = Buffer.alloc(W3 * h * 3);
  for (let y = 0; y < h; y++) {
    A.buf.copy(o, y * W3 * 3, y * w * 3, (y + 1) * w * 3);
    B.buf.copy(o, (y * W3 + w) * 3, y * w * 3, (y + 1) * w * 3);
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = (y * W3 + 2 * w + x) * 3, m = d[i];
      if (m) { const v = Math.min(1, m / 32); o[k] = 255; o[k + 1] = Math.round(50 + 205 * v); o[k + 2] = Math.round(60 * v); }
      else { const l = Math.round((A.buf[3 * i] * 0.3 + A.buf[3 * i + 1] * 0.59 + A.buf[3 * i + 2] * 0.11) * 0.3); o[k] = o[k + 1] = o[k + 2] = l; }
    }
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W3}x${h}`, '-i', '-', file], { input: o });
}
/** max / mean absolute difference (0–255, mean over all channels), share of pixels that changed at all / by more than 8, bbox */
function compare(pa, pb, img) {
  if (!fs.existsSync(pa) || !fs.existsSync(pb)) return { error: `missing ${!fs.existsSync(pa) ? 'A' : 'B'} frame` };
  const A = decode(pa), B = decode(pb);
  if (A.w !== B.w || A.h !== B.h) return { error: `size ${A.w}x${A.h} vs ${B.w}x${B.h}` };
  const n = A.w * A.h, a = A.buf, b = B.buf, d = new Uint8Array(n);
  let max = 0, sum = 0, px = 0, px8 = 0, x0 = A.w, y0 = A.h, x1 = -1, y1 = -1;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const r = Math.abs(a[j] - b[j]), g = Math.abs(a[j + 1] - b[j + 1]), bl = Math.abs(a[j + 2] - b[j + 2]);
    const m = r > g ? (r > bl ? r : bl) : (g > bl ? g : bl);
    if (!m) continue;
    sum += r + g + bl; d[i] = m; px++; if (m > 8) px8++; if (m > max) max = m;
    const x = i % A.w, y = (i / A.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const res = { max, mean: +(sum / (n * 3)).toFixed(4), pct: +(100 * px / n).toFixed(3), pct8: +(100 * px8 / n).toFixed(3), bbox: px ? [x0, y0, x1, y1].map((v, k) => +(v / (k % 2 ? A.h : A.w)).toFixed(2)) : null, w: A.w, h: A.h };
  if (px && img) { fs.mkdirSync(path.dirname(img), { recursive: true }); composite(A, B, d, img); res.img = img; }
  return res;
}
const fname = (dir, f) => path.join(dir, `f${String(f).padStart(5, '0')}.png`);
function compareRuns(frames, da, db, diffDir) {
  return frames.map((f) => ({ f, t: tOf(f), shot: ST.shotAt(tOf(f)).id, ...compare(fname(da, f), fname(db, f), path.join(diffDir, `f${String(f).padStart(5, '0')}.png`)) }));
}
const differs = (s) => !!s.error || s.max > 0;
const dropPngs = (dir) => { if (args.keep) return; for (const n of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (/^f\d{5}\.png$/.test(n)) fs.rmSync(path.join(dir, n)); };

async function pool(tasks, n) {
  const res = new Array(tasks.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (next < tasks.length) { const i = next++; res[i] = await tasks[i](); } }));
  return res;
}
/** two renders (orders A and B), at most JOBS at once from this tool */
async function pair(A, B, dir, extra, root) {
  const go = [() => render(A, path.join(dir, 'A'), extra, root), () => render(B, path.join(dir, 'B'), extra, root)];
  return pool(go, Math.min(2, JOBS));
}

// ---------------------------------------------------------------- culprit search with --only subsets
const GROUP = { sky: 'env', far: 'env', haze: 'env', air: 'env', sea: 'env', shore: 'env', city: 'env', street: 'env', life: 'env', gags: 'env',
  ape: 'chars', lizard: 'chars', meteor: 'fx', aura: 'fx', lightning: 'fx', debris: 'fx', crystals: 'fx', dust: 'fx', splash: 'fx', hit: 'fx', sparkles: 'fx',
  cam: 'cam', rays: 'look', post: 'look', anime2d: 'look', hud: 'look' };
const baseOf = (n) => n.split('_')[0];
async function culprit(D, mods, dir, extra, root) {
  const { A, B } = subOrders(D);
  const K = Math.max(1, Math.floor(JOBS / 2));
  const tests = [];
  const run = async (list, label) => {
    const d = path.join(dir, 'only', label);
    log(`  --only=${list.join(',') || '(placeholders only)'}  [${label}]`);
    const [ra, rb] = await pair(A, B, d, { ...extra, only: list.join(',') || 'none' }, root);
    const s = compareRuns(D, path.join(d, 'A'), path.join(d, 'B'), path.join(d, 'diff'));
    const r = { label, only: list.join(','), ok: ra.ok && rb.ok, max: Math.max(0, ...s.map((x) => x.max ?? 0)), differ: s.filter(differs).map((x) => x.f), frames: s, errors: [...ra.errors, ...rb.errors].slice(0, 6), build: ra.build };
    if (!r.differ.length) { dropPngs(path.join(d, 'A')); dropPngs(path.join(d, 'B')); }
    tests.push(r);
    return r;
  };
  // base = the camera + the REAL characters, so the stand-ins (placeholders.js) never appear in a subset (they carry state of their own)
  const cam = mods.find((m) => baseOf(m) === 'cam');
  const chars = mods.filter((m) => GROUP[baseOf(m)] === 'chars');
  const base = [...(cam ? [cam] : []), ...chars];
  const r0 = await run(base, 'base');
  const bad0 = new Set(r0.differ);
  const found = [];
  if (r0.differ.length) {
    found.push(`base (${base.join('+')}) differs at ${r0.differ.join(',')}`);
    // which one? (dropping a character brings in its stand-in, so read these with care)
    const parts = await pool([...chars.map((c) => () => run(base.filter((x) => x !== c), 'base-minus-' + c)), ...(cam ? [() => run(chars, 'base-minus-' + cam)] : [])], K);
    parts.forEach((r) => { if (!r.differ.length) found.push(`${r.label.replace('base-minus-', '')} is needed for the base difference (gone without it)`); });
  }
  const groups = {};
  for (const m of mods) if (!base.includes(m)) (groups[GROUP[baseOf(m)] ?? 'other'] ??= []).push(m);
  const gl = Object.entries(groups);
  const extraOf = (r) => r.differ.filter((f) => !bad0.has(f) || (r.frames.find((x) => x.f === f)?.max ?? 0) > (r0.frames.find((x) => x.f === f)?.max ?? 0) + 2);
  const gr = await pool(gl.map(([g, ms]) => () => run([...base, ...ms], 'group-' + g)), K);
  const singles = [];
  gl.forEach(([, ms], i) => { gr[i].extra = extraOf(gr[i]); if (gr[i].extra.length && ms.length > 1) singles.push(...ms); });
  const sr = await pool(singles.map((m) => () => run([...base, m], 'one-' + m)), K);
  sr.forEach((r) => { r.extra = extraOf(r); });
  gl.forEach(([, ms], i) => {
    if (!gr[i].extra.length) return;
    if (ms.length === 1) { found.push(`${ms[0]} (frames ${gr[i].extra.join(',')})`); return; }
    const hit = ms.filter((m) => sr[singles.indexOf(m)]?.extra.length);
    if (hit.length) found.push(...hit.map((m) => `${m} (frames ${sr[singles.indexOf(m)].extra.join(',')})`)); else found.push(`only in combination: ${ms.join('+')}`);
  });
  if (!found.length) found.push('not reproduced by any subset (needs modules from several groups together, or flaky)');
  return { v: 2, frames: D, orderA: A, orderB: B, base, tests, found };
}

// ---------------------------------------------------------------- the film round
async function filmRound() {
  const file = path.join(OUT, 'film.json');
  const hist = readJSON(file, []);
  const round = (hist.at(-1)?.round ?? 0) + 1;
  const dir = path.join(OUT, 'film', `r${String(round).padStart(2, '0')}`);
  const extra = { with: args.with, pick: args.pick, only: args.only };
  const frames = [...TIMES.map(fr), ...(POISON ? [POISON] : [])];
  const { A, B } = orders(frames);
  const snap = snapshot(`film-r${round}`);
  log(`film round ${round}: A=${A.join(',')}  B=${B.join(',')}  scale ${SCALE}  sources frozen in ${rel(snap)}`);
  const t0 = Date.now();
  const [ra, rb] = await pair(A, B, dir, extra, snap);
  const per = compareRuns(A, path.join(dir, 'A'), path.join(dir, 'B'), path.join(dir, 'diff'));
  per.forEach((s) => { s.cold = [s.f === A[0] ? 'A' : null, s.f === B[0] ? 'B' : null].filter(Boolean).join('+'); });
  const D = per.filter(differs).map((s) => s.f);
  const R = { round, date: stamp(), snapshot: rel(snap), scale: SCALE, opts: extra, orderA: A, orderB: B, modules: okModules(ra.modules), status: ra.modules, build: [ra.build, rb.build],
    renderOk: ra.ok && rb.ok, errors: [...new Set([...ra.errors, ...rb.errors])].slice(0, 12), seconds: { A: ra.seconds, B: rb.seconds }, frames: per, differ: D };
  log(`  A ${ra.ok ? 'ok' : 'FAILED'} (${ra.seconds}s, build ${ra.build}s)  B ${rb.ok ? 'ok' : 'FAILED'} (${rb.seconds}s)  differing frames: ${D.length ? D.join(',') : 'none'}`);
  if (D.length && R.renderOk) {
    // same order again, new build: which differences are order-dependent and which differ from run to run?
    const ra2 = await render(A, path.join(dir, 'A2'), extra, snap);
    const p2 = compareRuns(D, path.join(dir, 'A'), path.join(dir, 'A2'), path.join(dir, 'diff-A-A2'));
    for (const s of per) {
      const q = p2.find((x) => x.f === s.f); if (!q) continue;
      s.a2 = { max: q.max, mean: q.mean, pct: q.pct, img: q.img, error: q.error };
      s.kind = q.error ? 'unknown (A2 missing)' : q.max > 0 ? 'run-to-run (differs even in the same order: build-time randomness, clocks, async loading, or GPU)' : (s.cold ? 'order: first frame after load (cold start; something not ready or warmed up yet)' : 'order: state carried from the previous frame(s)');
    }
    R.a2 = { ok: ra2.ok, seconds: ra2.seconds };
    const prevC = hist.at(-1)?.culprit;
    if (prevC?.v === 2 && prevC.frames.join() === D.join() && !args.culprit) { R.culpritSame = hist.at(-1).round; log(`  same frames as round ${hist.at(-1).round}: culprit search not repeated`); }
    else if (!args['no-culprit'] && R.modules.length) {
      log(`  culprit search on frames ${D.join(',')} over ${R.modules.length} modules`);
      R.culprit = await culprit(D, R.modules, dir, { with: args.with, pick: args.pick }, snap);
      log(`  culprit: ${R.culprit.found.join(' | ')}`);
    }
  } else if (!D.length) { dropPngs(path.join(dir, 'A')); dropPngs(path.join(dir, 'B')); }
  if (!D.length) { dropSnapshot(snap); R.snapshot = null; }
  R.wall = Math.round((Date.now() - t0) / 1000);
  hist.push(R);
  writeAtomic(file, JSON.stringify(hist, null, 1));
  return R;
}

// ---------------------------------------------------------------- test scenes
function testNames() {
  const all = fs.readdirSync(path.join(FILM, 'tests')).filter((n) => n.endsWith('.js')).map((n) => n.slice(0, -3)).sort();
  return args.tests === 'all' || args.tests === '1' ? all : args.tests.split(',').filter((n) => all.includes(n));
}
function testModules(name) {
  try { const src = fs.readFileSync(path.join(FILM, 'tests', name + '.js'), 'utf8'); const m = src.match(/modules\s*=\s*\[([^\]]*)\]/); if (m) return m[1].split(',').map((s) => s.trim().replace(/['"`]/g, '')).filter(Boolean); const r = src.match(/from\s+['"]\.\/([\w-]+)\.js['"]/); return r ? [`(from ${r[1]})`] : []; } catch { return []; }
}
async function testsSweep() {
  const file = path.join(OUT, 'tests.json');
  const prev = readJSON(file, {});
  const names = testNames();
  const frames = [...(args['test-t'] ? args['test-t'].split(',').map(Number) : TIMES).map(fr), ...(POISON ? [POISON] : [])];
  const { A, B } = orders(frames);
  log(`tests: ${names.length} scenes, A=${A.join(',')}  B=${B.join(',')}`);
  const K = Math.max(1, Math.floor(JOBS / 2));
  await pool(names.map((name) => async () => {
    const dir = path.join(OUT, 'tests', name);
    const snap = snapshot(`test-${name}`);
    const [ra, rb] = await pair(A, B, dir, { test: name }, snap);
    const per = compareRuns(A, path.join(dir, 'A'), path.join(dir, 'B'), path.join(dir, 'diff'));
    per.forEach((s) => { s.cold = [s.f === A[0] ? 'A' : null, s.f === B[0] ? 'B' : null].filter(Boolean).join('+'); });
    const D = per.filter(differs).map((s) => s.f);
    const r = { name, date: stamp(), declared: testModules(name), modules: okModules(ra.modules), status: ra.modules, renderOk: ra.ok && rb.ok, build: ra.build,
      errors: [...new Set([...ra.errors, ...rb.errors])].slice(0, 8), frames: per, differ: D, seconds: ra.seconds + rb.seconds, orderA: A, orderB: B };
    r.max = Math.max(0, ...per.map((s) => s.max ?? 0));
    if (!D.length) { dropPngs(path.join(dir, 'A')); dropPngs(path.join(dir, 'B')); dropSnapshot(snap); } else r.snapshot = rel(snap);
    const cur = readJSON(file, prev);
    cur[name] = r; Object.assign(prev, cur);
    writeAtomic(file, JSON.stringify(cur, null, 1));
    log(`  ${name}: ${!r.renderOk ? 'RENDER FAILED ' : ''}${D.length ? `DIFFERS at ${D.join(',')} (max ${r.max})` : per.some((s) => s.error) ? 'incomplete' : 'identical'}  (${r.seconds}s)`);
    writeReport();
    return r;
  }), K);
  return prev;
}

// ---------------------------------------------------------------- static scan: randomness and clocks in src/
function staticScan() {
  const hits = [];
  const RX = /Math\.random|crypto\.getRandomValues|Date\.now|performance\.now|new Date\b|THREE\.Clock|new Clock\b|getDelta|getElapsedTime|setTimeout|setInterval|requestAnimationFrame/;
  const scan = (p) => {
    const lines = fs.readFileSync(p, 'utf8').split('\n');
    lines.forEach((l, i) => {
      const m = l.match(RX); if (!m || /^\s*\/\//.test(l)) return;
      let method = '?';
      for (let k = i; k >= 0; k--) { const mm = lines[k].match(/^\s{2}(?:async\s+|static\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/) || lines[k].match(/^(?:export\s+)?(?:async\s+)?function\s+([\w$]+)/); if (mm) { method = mm[1]; break; } }
      const file = rel(p);
      const timing = m[0] === 'performance.now' && /t0\s*=\s*performance\.now|performance\.now\(\)\s*-|buildSeconds|buildMs|built in|timing/.test(l);
      const lead = file === 'src/main.js' || (file === 'src/film.js' && m[0] === 'performance.now');
      const note = lead ? 'lead code (live preview / build timing): harmless' : timing ? 'build timing log: harmless'
        : /^(update|render|camera|renderFrame|onBeforeRender)$/.test(method) ? 'DRAW TIME: breaks determinism' : 'build time: differs between builds (each render worker builds its own film)';
      hits.push({ at: `${file}:${i + 1}`, call: m[0], method, note });
    });
  };
  const walk = (d) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.m?js$/.test(n) && !/\.dev\.js$|\.bak$/.test(n)) scan(p); } };
  walk(path.join(FILM, 'src'));
  return hits;
}

// ---------------------------------------------------------------- report
const f2 = (v, d = 2) => (v == null ? '–' : Number(v).toFixed(d));
const bb = (b) => (b ? `x ${b[0]}–${b[2]}, y ${b[1]}–${b[3]}` : '–');
const link = (p) => (p ? `[img](${relOut(p)})` : '–');
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
function writeReport() {
  const film = readJSON(path.join(OUT, 'film.json'), []);
  const tests = readJSON(path.join(OUT, 'tests.json'), {});
  const scan = staticScan();
  const L = [];
  L.push('# …anyway — determinism report', '');
  L.push(`Updated ${stamp()} (UTC) by \`node tools/determinism.mjs\`. Every frame must be a pure function of film time: the same frames are`,
    'rendered with `render.mjs` in two orders (A forward; B starts at the t=20 "poison" frame, then t=12.6, then interleaved, so every',
    'frame has a different predecessor and a different cold first frame) in two separate builds, and the PNGs are compared pixel by pixel.',
    'Both renders of a pair run from one frozen copy of the sources (other agents keep editing src/ meanwhile), kept under `out/determinism/snap/`',
    'when frames differ so the case can be reproduced. Differences are re-checked with order A again (A2: same order, new build) and then',
    'with `--only=<module subsets>` to name the module.', '');
  const notes = fs.existsSync(path.join(OUT, 'notes.md')) ? fs.readFileSync(path.join(OUT, 'notes.md'), 'utf8').trim() : '';
  L.push('## Verdict', '');
  const last = film.at(-1);
  if (last) {
    const v = !last.renderOk ? `render FAILED (${last.errors.map(cell).join('; ') || 'see render.log'})` : last.differ.length ? `**DIFFERS** at frames ${last.differ.join(', ')} (max ${Math.max(...last.frames.map((s) => s.max ?? 0))}/255)` : `**identical** (${last.frames.length}/${last.frames.length} frames bit-exact)`;
    L.push(`- Whole film, latest round ${last.round} (${last.date} UTC, ${last.modules.length} modules): ${v}`);
    const bad = film.filter((r) => r.differ.length);
    L.push(`- Rounds so far: ${film.length} (${film.map((r) => `#${r.round} ${r.date.slice(11, 16)} ${!r.renderOk ? 'failed' : r.differ.length ? 'DIFFERS' : 'identical'}`).join(', ')}); rounds with differences: ${bad.length ? bad.map((r) => r.round).join(', ') : 'none'}`);
    const lc = [...film].reverse().find((r) => r.culprit);
    if (lc) L.push(`- Culprit search (round ${lc.round}${lc.culprit.v === 2 ? '' : ', old method: stand-ins in every subset'}): ${lc.culprit.found.join('; ')}`);
  } else L.push('- Whole film: not run yet');
  const tv = Object.values(tests).sort((a, b) => a.name.localeCompare(b.name));
  if (tv.length) {
    const same = tv.filter((r) => r.renderOk && !r.differ.length);
    const diff = tv.filter((r) => r.differ.length && !r.frames.every((s) => s.error));
    const fail = tv.filter((r) => !r.renderOk);
    L.push(`- Test scenes: ${tv.length} checked, ${same.length} identical, ${diff.length} differ${diff.length ? ` (${diff.map((r) => r.name).join(', ')})` : ''}, ${fail.length} with render errors${fail.length ? ` (${fail.map((r) => r.name).join(', ')})` : ''}`);
  } else L.push('- Test scenes: not run yet');
  const sus = scan.filter((h) => /DRAW TIME|build time:/.test(h.note));
  L.push(`- Static scan of src/: ${sus.length ? `${sus.length} suspect call(s): ${sus.map((h) => `${h.at} ${h.call} in ${h.method}()`).join('; ')}` : 'no Math.random, clocks or timers outside build-timing logs and the live preview'}`, '');
  if (notes) L.push('## Findings (read from the code, with the evidence below)', '', notes, '');
  if (film.length) {
    L.push('## Whole film, rounds', '', `Frames t=${TIMES.join(', ')} + poison t=${POISON_T ?? '–'}, --scale=${SCALE}, 1 sample.`, '');
    L.push('| round | time (UTC) | modules | result | max | frames ≠ | build A / B (s) | wall (s) |', '|---|---|---|---|---|---|---|---|');
    for (const r of film) L.push(`| ${r.round} | ${r.date.slice(11, 16)} | ${r.modules.length}${r.opts.with ? ` +with ${r.opts.with}` : ''}${r.opts.pick ? ` pick ${r.opts.pick}` : ''} | ${!r.renderOk ? 'RENDER FAILED' : r.differ.length ? 'DIFFERS' : 'identical'} | ${Math.max(0, ...r.frames.map((s) => s.max ?? 0))} | ${r.differ.join(', ') || '–'} | ${r.build.join(' / ')} | ${r.wall} |`);
    L.push('', `Order A: ${last.orderA.join(', ')} · Order B: ${last.orderB.join(', ')}`, '', `Modules loaded (round ${last.round}): ${last.modules.join(', ')}`, '', `Sources: ${last.snapshot ? '`' + last.snapshot + '` (kept: frames differ)' : 'frozen copy taken at the start of the round (deleted: identical)'}`, '');
    L.push(`### Round ${last.round}, per frame`, '', '| frame | t | shot | cold in | max | mean | px ≠ % | px >8 % | where (0–1) | A vs A2 max | kind | A · B · diff |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const s of last.frames) L.push(`| ${s.f} | ${s.t} | ${s.shot} | ${s.cold || '–'} | ${s.error ?? s.max} | ${f2(s.mean, 4)} | ${f2(s.pct, 3)} | ${f2(s.pct8, 3)} | ${bb(s.bbox)} | ${s.a2 ? s.a2.max ?? s.a2.error : '–'} | ${s.kind ?? (differs(s) ? '?' : 'identical')} | ${link(s.img)} |`);
    if (last.errors.length) L.push('', 'Render messages: ' + last.errors.map((e) => '`' + cell(e).replace(/`/g, "'") + '`').join(' · '));
    L.push('');
    const wc = [...film].reverse().find((r) => r.culprit?.v === 2) ?? [...film].reverse().find((r) => r.culprit);
    if (wc) {
      const c = wc.culprit;
      L.push(`### Culprit search (round ${wc.round}, frames ${c.frames.join(', ')}; A' = ${c.orderA.join(', ')}, B' = ${c.orderB.join(', ')})`, '');
      L.push('| subset | --only | max | frames ≠ | beyond the base | build (s) | notes |', '|---|---|---|---|---|---|---|');
      for (const r of c.tests) L.push(`| ${r.label} | ${r.only || '(none)'} | ${r.max} | ${r.differ.join(', ') || '–'} | ${r.extra ? r.extra.join(', ') || '–' : '·'} | ${r.build ?? '–'} | ${r.ok ? '' : 'render failed '}${r.errors.map((e) => cell(e).slice(0, 120)).join('; ')} |`);
      L.push('', `Result: ${c.found.join('; ')}`, '');
    }
  }
  if (tv.length) {
    L.push('## Test scenes (once each: `--test=<name>`, same frames and orders as the film)', '');
    L.push('| test | modules loaded | result | max | worst mean | frames ≠ | only cold frames? | build (s) | A · B · diff | notes |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const r of tv) {
      const worst = r.frames.reduce((a, s) => ((s.max ?? 0) > (a?.max ?? -1) ? s : a), null);
      const dd = r.frames.filter(differs);
      const coldOnly = dd.length && dd.every((s) => s.cold);
      const res = !r.renderOk && r.frames.every((s) => s.error) ? 'RENDER FAILED' : r.frames.some((s) => s.max > 0) ? 'DIFFERS' : r.frames.some((s) => s.error) ? 'incomplete' : 'identical';
      L.push(`| ${r.name} | ${r.modules.join(', ') || '(none)'} | ${res} | ${r.max} | ${f2(worst?.mean, 4)} | ${r.differ.join(', ') || '–'} | ${dd.length ? (coldOnly ? 'yes' : 'no') : '–'} | ${r.build ?? '–'} | ${link(r.frames.find((s) => s.img)?.img)} | ${r.errors.map((e) => cell(e).slice(0, 140)).join('; ')} |`);
    }
    L.push('');
  }
  L.push('## Static scan of src/ (randomness, clocks, timers)', '');
  if (scan.length) { L.push('| where | call | in | note |', '|---|---|---|---|'); for (const h of scan) L.push(`| ${h.at} | ${h.call} | ${h.method}() | ${h.note} |`); }
  else L.push('Nothing found.');
  L.push('', '## How to run', '', '```', 'node tools/determinism.mjs                    # one round on the whole film (--scale=0.25, 8 frames; 2 renders, more only if frames differ)',
    'node tools/determinism.mjs --tests=all       # once per test scene', 'node tools/determinism.mjs --with=far --pick=ape:ape_b   # the film with opt-in modules / an alternative take',
    'node tools/determinism.mjs --report          # rewrite this file from film.json / tests.json', '```', '',
    'Kinds: "order: state carried" = a module keeps state between frames (a cache keyed on the wrong thing, an accumulator, a last-t);',
    '"order: cold start" = the first frame after load differs (a texture or font not awaited in init(), a lazy build on the first update);',
    '"run-to-run" = differs even in the same order (Math.random or clocks at build or draw time, async races, GPU).', '');
  writeAtomic(path.join(OUT, 'report.md'), L.join('\n'));
}

// ---------------------------------------------------------------- main
let code = 0;
if (args.report) { writeReport(); process.exit(0); }
if (args.tests) {
  const res = await testsSweep();
  if (Object.values(res).some((r) => r.differ.length)) code = 3;
  if (Object.values(res).some((r) => !r.renderOk)) code = code || 1;
} else {
  const rounds = Math.max(1, Number(args.rounds ?? 1)), every = Number(args.every ?? 600);
  for (let i = 0; i < rounds; i++) {
    const t0 = Date.now();
    const R = await filmRound();
    writeReport();
    log(`report: ${rel(path.join(OUT, 'report.md'))}`);
    if (R.differ.length) code = 3; else if (!R.renderOk) code = code || 1;
    if (i < rounds - 1) { const wait = Math.max(0, every * 1000 - (Date.now() - t0)); log(`next round in ${Math.round(wait / 1000)}s`); await new Promise((r) => setTimeout(r, wait)); }
  }
}
writeReport();
process.exit(code);
