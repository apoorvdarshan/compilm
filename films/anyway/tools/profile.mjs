#!/usr/bin/env node
// …anyway: performance profiler (QA tool, never edits src). Opens the film page in headless Chrome the way render.mjs does
// and measures build time, per-frame cost (renderFrame + gl.finish + a 1-pixel readback) and renderer.info, for the whole
// film and for each module alone (?only=cam,<name>, the cam module only supplies the real camera).
//   node tools/profile.mjs                          whole film + every base / opt-in module alone
//   node tools/profile.mjs --film-only              just the whole film
//   node tools/profile.mjs --mods=city,ape          just these modules alone (+ the baseline); add --film to also time the film
//   node tools/profile.mjs --alts                   also every alternative take (sky_b, ape_b, ...)
//   node tools/profile.mjs --loo                    also leave-one-out cost of every module inside the film (slow)
//   node tools/profile.mjs --rounds=3 --every=600   repeat; modules whose files didn't change are reused (--fresh: re-measure all)
//   node tools/profile.mjs --film-only --tag=all-opt-in --with=far,haze,...   a film variant, kept beside the main film
//   node tools/profile.mjs --report-only            rewrite report.md from results.json (and notes.md)
// Options: --w=1080 --h=1920 --samples=4 --reps=2 --t=1.9,3.5,... (film times measured, default one per shot) --with=a,b --pick=a:b
// Writes out/perf/report.md, out/perf/results.json, out/perf/history.jsonl (and appends out/perf/notes.md to the report).
// Times are wall-clock on a GPU shared with other renders: noisy. The min over --reps is used; the baseline is subtracted.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const ST = await import(path.join(ROOT, 'src/story.js'));
const W = Number(args.w ?? 1080), H = Number(args.h ?? 1920);
const SAMPLES = Number(args.samples ?? 4), REPS = Number(args.reps ?? 2);
const OUT = path.join(ROOT, 'out/perf');
fs.mkdirSync(OUT, { recursive: true });
const TIMES = args.t ? args.t.split(',').map(Number) : [1.9, 3.5, 6.2, 8.6, 10.8, 12.65, 14.0, 17.2, 20.2];
const FRAMES = TIMES.map((t) => Math.round(t * ST.FPS) + 1);
const shotOf = (f) => ST.shotAt((f - 1) / ST.FPS).id;
const list = (v) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---- the module lists, read from film.js (not imported: it needs a browser) ----
function readModules() {
  const src = fs.readFileSync(path.join(ROOT, 'src/film.js'), 'utf8');
  const grab = (name) => { const m = src.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\];`)); return [...(m?.[1] ?? '').matchAll(/\['(\w+)', '\.\/([^']+)'(, OPT)?\]/g)].map((x) => ({ name: x[1], file: 'src/' + x[2], opt: !!x[3] })); };
  return { MODULES: grab('MODULES'), ALTS: grab('ALTS') };
}
const SHARED = ['src/lib', 'src/props', 'src/chars/toon.js', 'src/env/foliage.js', 'src/chars/placeholders.js', 'src/film.js'];
const mtime = (p) => { try { const s = fs.statSync(path.join(ROOT, p)); if (!s.isDirectory()) return s.mtimeMs; return Math.max(0, ...fs.readdirSync(path.join(ROOT, p)).map((n) => fs.statSync(path.join(ROOT, p, n)).mtimeMs)); } catch { return 0; } };
const sigOf = (file) => `${mtime(file)}|${SHARED.map(mtime).join(',')}`;

// ---- a machine-wide limit on concurrent renders (same slots as render.mjs) ----
const SLOTS = Number(process.env.RENDER_SLOTS ?? 10);
const slotDir = path.join(ROOT, '.render-slots');
let mySlot = null;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const busySlots = () => { try { return fs.readdirSync(slotDir).filter((n) => n.startsWith('slot')).length; } catch { return 0; } };
async function acquire() {
  fs.mkdirSync(slotDir, { recursive: true });
  for (let waited = 0; mySlot === null; waited++) {
    for (let i = 0; i < SLOTS && mySlot === null; i++) {
      const p = path.join(slotDir, `slot${i}`);
      try { fs.mkdirSync(p); fs.writeFileSync(path.join(p, 'pid'), String(process.pid)); mySlot = p; }
      catch { try { const pid = Number(fs.readFileSync(path.join(p, 'pid'), 'utf8')); if (!alive(pid)) fs.rmSync(p, { recursive: true, force: true }); } catch { /* being created */ } }
    }
    if (mySlot === null) { if (waited % 20 === 0) log('waiting for a free render slot...'); await new Promise((r) => setTimeout(r, 1500)); }
  }
}
const release = () => { if (mySlot) { try { fs.rmSync(mySlot, { recursive: true, force: true }); } catch { /* gone */ } mySlot = null; } };
process.on('exit', release); process.on('SIGINT', () => { release(); process.exit(130); }); process.on('SIGTERM', () => { release(); process.exit(143); });

// ---- static server (copied from render.mjs) that also logs when each file was asked for ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream' };
const reqLog = [];
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  reqLog.push([performance.now(), url]);
  const p = path.normalize(path.join(ROOT, url));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/index.html`;

// ---- runs inside the page: instruments the film and times frames ----
async function pageProfile(o) {
  const film = window.film, r = film.renderer, gl = r.getContext(), THREE = film.ctx.THREE;
  const px = new Uint8Array(4);
  const sync = () => { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const now = () => performance.now();
  const info = r.info; info.autoReset = false;
  const syncRT = new THREE.WebGLRenderTarget(1, 1); { const prev = r.getRenderTarget(); r.setRenderTarget(syncRT); r.setRenderTarget(prev); }
  const hard = () => { gl.finish(); const rt = r.getRenderTarget(), cf = r.getActiveCubeFace(), ml = r.getActiveMipmapLevel(); r.readRenderTargetPixels(syncRT, 0, 0, 1, 1, px); r.setRenderTarget(rt, cf, ml); };
  const mods = [];
  for (const n of film.order) { const m = n.startsWith('_') ? film._ph?.[n.slice(1)] : film.mods[n]; if (m && !mods.some((x) => x[1] === m)) mods.push([n, m]); }
  const triCount = (ob, grp) => {
    const g = ob.geometry; if (!g || !ob.isMesh) return 0;
    let n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
    if (grp && Number.isFinite(grp.count)) n = Math.min(n, grp.count);
    else if (Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count);
    const inst = ob.isInstancedMesh ? ob.count : (g.isInstancedBufferGeometry && Number.isFinite(g.instanceCount) ? g.instanceCount : 1);
    return Math.floor(n / 3) * inst;
  };
  // draw attribution: count main-pass and shadow-pass draws of everything under each module's root
  const draws = {};
  const attach = (name, root) => root.traverse((ob) => {
    if (!(ob.isMesh || ob.isPoints || ob.isLine || ob.isSprite) || ob.__perf) return;
    ob.__perf = name;
    const d = draws[name] ??= { calls: 0, tris: 0, scalls: 0, stris: 0 };
    const pr = ob.onBeforeRender, ps = ob.onBeforeShadow;
    ob.onBeforeRender = function (rr, sc, cam, geo, mat, grp) { d.calls++; d.tris += triCount(this, grp); return pr.apply(this, arguments); };
    ob.onBeforeShadow = function (rr, obj, cam, scam, geo, dm, grp) { d.scalls++; d.stris += triCount(this, grp); return ps?.apply(this, arguments); };
  });
  for (const [n, m] of mods) if (m.root) attach(n, m.root);
  attach('(other)', film.scene);
  const resetDraws = () => { for (const d of Object.values(draws)) d.calls = d.tris = d.scalls = d.stris = 0; };
  // CPU time of every module's update()
  const upd = {}, updFrame = {};
  for (const [n, m] of mods) {
    if (typeof m.update !== 'function' || m.__perfU) continue;
    const orig = m.update; m.__perfU = true;
    m.update = function (...a) { const t0 = now(); try { return orig.apply(this, a); } finally { const dt = now() - t0; upd[n] = (upd[n] ?? 0) + dt; updFrame[n] = (updFrame[n] ?? 0) + dt; } };
  }
  // shadow pass + per composer pass timing (gl.finish around each, only when timing.on)
  const timing = { on: false, pass: {}, shadow: 0, update: 0, composer: 0 };
  const acc = { scalls: 0, stris: 0 };
  const sm = r.shadowMap;
  if (!sm.__perf) {
    const orig = sm.render; sm.__perf = true;
    sm.render = function (...a) {
      const c0 = info.render.calls, t0 = info.render.triangles; let ts = 0;
      if (timing.on) { hard(); ts = now(); }
      const out = orig.apply(this, a);
      if (timing.on) { hard(); timing.shadow += now() - ts; }
      acc.scalls += info.render.calls - c0; acc.stris += info.render.triangles - t0;
      return out;
    };
  }
  const owner = new Map();
  for (const [n, m] of mods) for (const p of (m.passes ?? [])) owner.set(p, n);
  const passNames = film.composer.passes.map((p, i) => `${i}:${owner.get(p) ?? (p.constructor?.name === 'RenderPass' ? 'scene' : 'film')}/${p.constructor?.name ?? 'Pass'}`);
  film.composer.passes.forEach((p, i) => {
    if (p.__perf) return; p.__perf = true;
    const orig = p.render;
    p.render = function (...a) { if (!timing.on) return orig.apply(this, a); hard(); const t0 = now(); const out = orig.apply(this, a); hard(); timing.pass[i] = (timing.pass[i] ?? 0) + now() - t0; return out; };
  });

  // film.update (CPU + any GPU work modules queue there) and the composer as a whole, also only when timing.on
  if (!film.__perfF) {
    film.__perfF = true;
    const fu = film.update, cr = film.composer.render;
    film.update = function (...a) { if (!timing.on) return fu.apply(this, a); hard(); const t0 = now(); const out = fu.apply(this, a); hard(); timing.update += now() - t0; return out; };
    film.composer.render = function (...a) { if (!timing.on) return cr.apply(this, a); hard(); const t0 = now(); const out = cr.apply(this, a); hard(); timing.composer += now() - t0; return out; };
  }
  const res = { frames: {}, passNames, timerExt: !!gl.getExtension('EXT_disjoint_timer_query_webgl2') };
  // 1) warm-up: first render of each frame (compiles shaders, uploads textures)
  for (const f of o.frames) { const a = now(); await film.renderFrame(f, 1); sync(); res.frames[f] = { first: now() - a, ms: Infinity, shot: film.S?.shot }; }
  // 2) timed sub-frames (samples = 1), min over reps; renderer.info and draw attribution on the first rep
  for (const k of Object.keys(upd)) upd[k] = 0;
  for (let rep = 0; rep < o.reps; rep++) {
    for (const f of o.frames) {
      info.reset(); resetDraws(); acc.scalls = acc.stris = 0; for (const k of Object.keys(updFrame)) updFrame[k] = 0;
      const a = now(); await film.renderFrame(f, 1); sync(); const ms = now() - a;
      const F = res.frames[f]; F.ms = Math.min(F.ms, ms); (F.all ??= []).push(+ms.toFixed(1));
      if (rep === 0) {
        Object.assign(F, { calls: info.render.calls, tris: info.render.triangles, points: info.render.points, lines: info.render.lines, scalls: acc.scalls, stris: acc.stris,
          programs: info.programs?.length ?? 0, geometries: info.memory.geometries, textures: info.memory.textures,
          draws: Object.fromEntries(Object.entries(draws).filter(([, d]) => d.calls || d.scalls).map(([k, d]) => [k, { ...d }])),
          upd: Object.fromEntries(Object.entries(updFrame).map(([k, v]) => [k, +v.toFixed(2)])) });
      }
    }
  }
  res.upd = Object.fromEntries(Object.entries(upd).map(([k, v]) => [k, +(v / (o.reps * o.frames.length)).toFixed(2)]));
  // 3) the real thing: frames with o.samples sub-frames
  if (o.samples > 1) for (const f of o.frames) { const a = now(); await film.renderFrame(f, o.samples); sync(); res.frames[f].msN = now() - a; }
  // 4) breakdown: gl.finish around the shadow pass and every composer pass
  if (o.breakdown) {
    for (const f of o.frames) {
      timing.on = true; timing.pass = {}; timing.shadow = 0; timing.update = 0; timing.composer = 0;
      const a = now(); await film.renderFrame(f, 1); sync(); const ms = now() - a;
      timing.on = false;
      res.frames[f].breakdown = { total: +ms.toFixed(1), update: +timing.update.toFixed(1), composer: +timing.composer.toFixed(1), shadow: +timing.shadow.toFixed(1), passes: Object.fromEntries(Object.entries(timing.pass).map(([i, v]) => [passNames[i], +v.toFixed(1)])) };
    }
    const a = now(); film.canvas.toDataURL('image/png'); res.encodePNG = now() - a;
  }
  // 5) leave-one-out: hide one module (root and passes) and time the same frames again
  if (o.loo) {
    const fu = film.update; let hide = null; res.loo = {};
    film.update = function (t) { const S = fu.call(this, t); if (hide?.root) hide.root.visible = false; return S; };
    for (const [n, m] of mods) {
      if (n.startsWith('_') || (!m.root && !m.passes?.length)) continue;
      hide = m; const ps = (m.passes ?? []).map((p) => [p, p.enabled]); ps.forEach(([p]) => { p.enabled = false; });
      const per = {};
      for (const f of o.frames) { const a = now(); await film.renderFrame(f, 1); sync(); per[f] = +(now() - a).toFixed(1); }
      ps.forEach(([p, e]) => { p.enabled = e; }); hide = null;
      res.loo[n] = per;
    }
    film.update = fu;
  }
  // 6) what each module is made of
  const texs = (mats) => { const s = new Set(); for (const m of mats) { for (const v of Object.values(m)) if (v?.isTexture) s.add(v); if (m.uniforms) for (const u of Object.values(m.uniforms)) { const v = u?.value; if (v?.isTexture) s.add(v); else if (Array.isArray(v)) v.forEach((x) => x?.isTexture && s.add(x)); } } return s; };
  const graph = (root) => {
    const g = { objects: 0, meshes: 0, inst: 0, instances: 0, points: 0, lines: 0, tris: 0, casters: 0, casterTris: 0, transparent: 0, matTypes: {}, texMB: 0, maxTex: 0, lights: 0 };
    const geos = new Set(), mats = new Set();
    root.traverse((ob) => {
      g.objects++;
      if (ob.isLight) g.lights++;
      if (!(ob.isMesh || ob.isPoints || ob.isLine || ob.isSprite)) return;
      if (ob.isInstancedMesh) { g.inst++; g.instances += ob.count; } else if (ob.isMesh) g.meshes++; else if (ob.isPoints) g.points++; else if (ob.isLine) g.lines++;
      const tri = triCount(ob); g.tris += tri;
      if (ob.castShadow && ob.isMesh) { g.casters++; g.casterTris += tri; }
      if (tri > 50000) (g.big ??= []).push([tri, `${ob.name || ob.parent?.name || ob.type}${ob.isInstancedMesh ? ` ×${ob.count} of ${Math.round(tri / Math.max(1, ob.count))} tris` : ''}${ob.castShadow ? ' (casts)' : ''} ${[].concat(ob.material)[0]?.type ?? ''}`]);
      geos.add(ob.geometry); for (const m of [].concat(ob.material ?? [])) if (m) mats.add(m);
    });
    for (const m of mats) { g.matTypes[m.type] = (g.matTypes[m.type] ?? 0) + 1; if (m.transparent) g.transparent++; }
    for (const t of texs(mats)) { const im = t.image ?? {}; const w = im.width ?? 0, h = im.height ?? 0, d = im.depth ?? 1; const bpp = t.type === THREE.FloatType ? 16 : t.type === THREE.HalfFloatType ? 8 : 4; g.texMB += w * h * d * bpp * (t.generateMipmaps !== false && !t.isDataTexture ? 1.33 : 1) / 1048576; g.maxTex = Math.max(g.maxTex, w, h); }
    g.geos = geos.size; g.mats = mats.size; g.texs = texs(mats).size; g.texMB = +g.texMB.toFixed(1);
    if (g.big) g.big = g.big.sort((a, b) => b[0] - a[0]).slice(0, 5);
    return g;
  };
  res.graph = {};
  for (const [n, m] of mods) if (m.root) res.graph[n] = graph(m.root);
  res.passes = Object.fromEntries(mods.filter(([, m]) => m.passes?.length).map(([n, m]) => [n, m.passes.map((p) => p.constructor?.name ?? 'Pass')]));
  res.sceneTotal = graph(film.scene);
  res.memory = { ...info.memory, programs: info.programs?.length ?? 0 };
  res.shadowMapSize = film.sun?.shadow?.mapSize?.x;
  return res;
}

// ---- one page load + measurement ----
async function runJob(browser, key, query, opts = {}) {
  const page = await browser.newPage({ viewport: { width: Math.min(W, 1920), height: Math.min(H, 1920) }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || (t.startsWith('[film]') && /fail/i.test(t))) errors.push(t.slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message || e).slice(0, 300)));
  reqLog.length = 0;
  const tStart = performance.now();
  try {
    await page.goto(BASE + query);
    await page.waitForFunction(() => window.film && (window.film.ready || window.film.error), null, { timeout: 300000, polling: 50 });
    const tReady = performance.now();
    const info = await page.evaluate(() => ({ error: window.film.error || null, gpu: window.film.gpu, build: Number(window.film.buildSeconds), status: window.film.status, order: window.film.order }));
    const reqs = reqLog.map(([t, u]) => [+((t - tStart) / 1000).toFixed(3), u]);
    if (info.error) return { key, query, error: info.error, errors };
    const prof = await page.evaluate(pageProfile, { frames: opts.frames ?? FRAMES, reps: opts.reps ?? REPS, samples: opts.samples ?? 0, breakdown: !!opts.breakdown, loo: !!opts.loo });
    return { key, query, ...info, wall: +((tReady - tStart) / 1000).toFixed(2), readyAt: +((tReady - tStart) / 1000).toFixed(3), reqs: opts.keepReqs ? reqs : undefined, errors: errors.slice(0, 10), ...prof };
  } catch (e) {
    return { key, query, error: String(e.message || e).slice(0, 500), errors };
  } finally { await page.close().catch(() => {}); }
}

// ---- helpers for the report ----
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const fmt = (x, d = 0) => (x === undefined || x === null || Number.isNaN(x) || !Number.isFinite(Number(x)) ? '–' : Number(x).toFixed(d));
const kfmt = (x) => (x === undefined || x === null || !Number.isFinite(x) ? '–' : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : Math.abs(x) >= 1e3 ? (x / 1e3).toFixed(0) + 'k' : String(Math.round(x)));
const frameVals = (job, k) => Object.values(job?.frames ?? {}).map((F) => F[k]).filter((v) => typeof v === 'number' && Number.isFinite(v));

function marginal(job, base) {
  // a module alone minus the baseline (cam + placeholders + fallback bloom/grade), per frame
  const per = {};
  for (const f of Object.keys(job.frames ?? {})) {
    const F = job.frames[f], B = base.frames?.[f]; if (!B) continue;
    per[f] = { ms: F.ms - B.ms, calls: F.calls - B.calls, tris: F.tris - B.tris, scalls: F.scalls - B.scalls, stris: F.stris - B.stris, first: F.first - B.first };
  }
  const v = (k) => Object.values(per).map((p) => p[k]);
  const ms = v('ms');
  return { per, msAvg: avg(ms), msMax: Math.max(...ms), calls: Math.max(...v('calls')), tris: Math.max(...v('tris')), scalls: Math.max(...v('scalls')), stris: Math.max(...v('stris')),
    compile: Math.max(...v('first')) / 1000, build: job.build - base.build, textures: (job.memory?.textures ?? 0) - (base.memory?.textures ?? 0), programs: (job.memory?.programs ?? 0) - (base.memory?.programs ?? 0) };
}

function filmBuildPerModule(job, MODULES) {
  if (!job?.reqs) return {};
  const firsts = [];
  for (const m of MODULES) { const u = '/' + m.file; const r = job.reqs.find(([, url]) => url === u); if (r) firsts.push([m.name, r[0]]); }
  firsts.sort((a, b) => a[1] - b[1]);
  const out = {};
  firsts.forEach(([n, t], i) => { out[n] = +((i + 1 < firsts.length ? firsts[i + 1][1] : job.readyAt) - t).toFixed(2); });
  return out;
}

function advice(name, g, inFilm, alone, upd, build) {
  const a = [];
  if (!g) return a;
  if (g.meshes > 150) a.push(`${g.meshes} separate meshes → merge static parts (BufferGeometryUtils.mergeGeometries) or use InstancedMesh`);
  if (g.mats > 60) a.push(`${g.mats} materials → share materials / use vertex colours or instanceColor`);
  if (g.casterTris > 1.5e6) a.push(`${kfmt(g.casterTris)} shadow-caster tris (${g.casters} casters) → castShadow only on big near parts, a low-poly shadow proxy`);
  if ((inFilm?.tris ?? 0) > 4e6) a.push(`${kfmt(inFilm.tris)} tris drawn in one shot → LOD / fewer segments far from camera`);
  if ((inFilm?.calls ?? 0) > 400) a.push(`${inFilm.calls} draw calls in one shot → instancing / merging`);
  if (g.texMB > 150) a.push(`${g.texMB} MB of textures (max ${g.maxTex}px) → 1k/2k maps, share`);
  if (g.transparent > 40) a.push(`${g.transparent} transparent materials → sorting + overdraw; merge into one additive/instanced draw`);
  if (g.big?.length && g.tris > 2e6) a.push(`biggest: ${g.big.slice(0, 3).map(([t, d]) => `${kfmt(t)} ${d}`).join(', ')}`);
  if ((upd ?? 0) > 8) a.push(`update() ${fmt(upd, 1)} ms CPU per sub-frame → precompute, avoid per-vertex JS work / needsUpdate on big buffers`);
  if ((build ?? 0) > 20) a.push(`build ${fmt(build, 1)} s > 20 s budget → coarser SDF grid, cache meshes, fewer surface-nets passes`);
  if (alone && alone.compile > 3) a.push(`first frame +${fmt(alone.compile, 1)} s (shader compile) → fewer unique shader variants`);
  return a;
}

function writeReport(R) {
  const film = R.film, base = R.baseline;
  const L = [];
  const now = new Date();
  L.push(`# …anyway — performance report`);
  L.push('');
  L.push(`Round ${R.round} · ${now.toISOString().replace('T', ' ').slice(0, 16)} UTC · ${R.gpu ?? ''} · ${W}×${H} · film frames with ${SAMPLES} sub-frames · min of ${REPS} reps after a warm-up`);
  L.push(`Machine while measuring: load ${R.load}, ${R.busy} of ${SLOTS} render slots busy (other agents rendering) → absolute times are pessimistic and noisy (±30 %).`);
  L.push(`Frames measured (one per shot): ${FRAMES.map((f) => `${f} (${shotOf(f)}, t=${((f - 1) / ST.FPS).toFixed(2)})`).join(', ')}.`);
  L.push('');
  if (film && !film.error) {
    const msN = frameVals(film, 'msN'), ms1 = frameVals(film, 'ms');
    const est = avg(msN.length ? msN : ms1.map((x) => x * SAMPLES)) / 1000;
    L.push(`## Whole film`);
    L.push('');
    L.push(`- **Per frame at ${W}×${H} with ${SAMPLES} sub-frames: avg ${fmt(est, 2)} s, worst ${fmt(Math.max(...(msN.length ? msN : [0])) / 1000, 2)} s** (target ≲ 3 s) → ${est <= 3 ? '**within target**' : '**OVER target**'}; whole film (630 frames, 1 worker) ≈ ${fmt(est * 630 / 60, 0)} min + PNG encode ${fmt(film.encodePNG, 0)} ms/frame.`);
    L.push(`- One sub-frame: avg ${fmt(avg(ms1), 0)} ms, worst ${fmt(Math.max(...ms1), 0)} ms. Build ${fmt(film.build, 1)} s (page ready after ${fmt(film.wall, 1)} s). Shader programs ${film.memory?.programs}, textures ${film.memory?.textures}, geometries ${film.memory?.geometries}. Sun shadow map ${film.shadowMapSize}². Scene: ${film.sceneTotal?.meshes} meshes + ${film.sceneTotal?.inst} instanced (${kfmt(film.sceneTotal?.instances)} instances), ${kfmt(film.sceneTotal?.tris)} tris in total, ${film.sceneTotal?.casters} shadow casters (${kfmt(film.sceneTotal?.casterTris)} tris), ${film.sceneTotal?.mats} materials.`);
    L.push(`- Modules: ${Object.entries(film.status ?? {}).map(([k, v]) => `${k}:${v}`).join(' ')}`);
    if (film.errors?.length) L.push(`- Page errors: ${film.errors.slice(0, 4).map((e) => '`' + e.replace(/`/g, "'").replace(/\|/g, '/').slice(0, 160) + '`').join('; ')}`);
    L.push('');
    L.push(`| frame | shot | t | sub-frame ms | frame ms (${SAMPLES} sub) | first render ms | draw calls | triangles | shadow calls | shadow tris | update ms | composer ms | shadow ms | scene ms | post ms |`);
    L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const f of FRAMES) {
      const F = film.frames?.[f]; if (!F) continue;
      const b = F.breakdown ?? {}; const pass = b.passes ?? {};
      const sceneMs = Object.entries(pass).filter(([k]) => /:scene\//.test(k)).reduce((s, [, v]) => s + v, 0) - (b.shadow ?? 0);
      const postMs = Object.entries(pass).filter(([k]) => !/:scene\//.test(k)).reduce((s, [, v]) => s + v, 0);
      L.push(`| ${f} | ${F.shot} | ${((f - 1) / ST.FPS).toFixed(2)} | ${fmt(F.ms)} | ${fmt(F.msN)} | ${fmt(F.first)} | ${F.calls} | ${kfmt(F.tris)} | ${F.scalls} | ${kfmt(F.stris)} | ${fmt(b.update)} | ${fmt(b.composer)} | ${fmt(b.shadow)} | ${fmt(sceneMs)} | ${fmt(postMs)} |`);
    }
    L.push('');
    const pn = film.passNames ?? [];
    if (pn.length) {
      L.push(`Composer passes (ms per sub-frame, gl.finish around each; avg over the frames): ` + pn.map((n) => `${n} ${fmt(avg(FRAMES.map((f) => film.frames?.[f]?.breakdown?.passes?.[n] ?? 0)), 1)}`).join(' · '));
      L.push('');
    }
  } else if (film?.error) { L.push(`## Whole film\n\nFAILED: \`${String(film.error).slice(0, 400)}\`\n`); }
  for (const [tag, J] of Object.entries(R.extra ?? {})) {
    if (J.error) { L.push(`- Variant **${tag}** (\`${J.query}\`): FAILED \`${String(J.error).slice(0, 200)}\``); continue; }
    const n4 = frameVals(J, 'msN'), n1 = frameVals(J, 'ms');
    L.push(`- Variant **${tag}** (\`${J.query}\`): ${fmt(avg(n4) / 1000, 2)} s/frame avg, worst ${fmt(Math.max(0, ...n4) / 1000, 2)} s (${SAMPLES} sub-frames); sub-frame avg ${fmt(avg(n1))} ms; build ${fmt(J.build, 1)} s; worst shot ${Math.max(0, ...frameVals(J, 'calls'))} draw calls, ${kfmt(Math.max(0, ...frameVals(J, 'tris')))} tris; modules ${Object.entries(J.status ?? {}).filter(([, v]) => v !== 'off').map(([k, v]) => k + (v === 'ok' ? '' : ':' + v)).join(' ')}`);
  }
  if (Object.keys(R.extra ?? {}).length) L.push('');

  // module table
  const names = [...new Set([...(R.order ?? []), ...Object.keys(R.alone ?? {})])];
  const rows = [];
  const fb = filmBuildPerModule(film, R.MODULES ?? []);
  const pickAlt = (obj, n) => (obj ? obj[n] ?? Object.entries(obj).find(([k]) => !k.startsWith('_') && k.split('_')[0] === n.split('_')[0])?.[1] : undefined);
  for (const n of names) {
    const al = R.alone?.[n]; const m = al?.marg ?? null;
    const g = film?.graph?.[n] ?? pickAlt(al?.graph, n);
    const dr = FRAMES.map((f) => film?.frames?.[f]?.draws?.[n]).filter(Boolean);
    const inFilm = dr.length ? { calls: Math.max(...dr.map((d) => d.calls)), tris: Math.max(...dr.map((d) => d.tris)), scalls: Math.max(...dr.map((d) => d.scalls)), stris: Math.max(...dr.map((d) => d.stris)) } : null;
    const upd = film?.upd?.[n] ?? pickAlt(al?.upd, n);
    const loo = film?.loo?.[n] ? avg(FRAMES.map((f) => (film.frames?.[f]?.ms ?? 0) - (film.loo[n][f] ?? 0))) : undefined;
    const st = film?.status?.[n] ?? (al?.status ? Object.entries(al.status).find(([k, v]) => (k === n || k.endsWith('=' + n)) && v !== 'off')?.[1] : undefined);
    rows.push({ n, al, m, g, inFilm, upd, loo, filmBuild: fb[n], status: st });
  }
  rows.sort((a, b) => (b.m?.msAvg ?? -1e9) - (a.m?.msAvg ?? -1e9));
  L.push(`## Modules`);
  L.push('');
  L.push(`"alone" = \`?only=cam,<module>\` (real cameras, placeholders for missing characters, fallback bloom+grade) minus the baseline \`?only=cam\` (${base && !base.error ? `${fmt(avg(frameVals(base, 'ms')), 0)} ms/sub-frame, build ${fmt(base.build, 1)} s` : 'not measured'}). ≈ms/frame = ${SAMPLES} × the per-sub-frame cost. "in film" = draws attributed to the module's root inside the whole film (worst of the measured shots). "build s in film" = time from the module's file request to the next module's (the last one includes the film's env/composer setup).${film?.loo ? ' LOO = sub-frame ms saved by hiding the module inside the film.' : ''}`);
  L.push('');
  L.push(`| module | build s alone | build s in film | ms/sub-frame alone (avg / worst shot) | ≈ ms/frame (${SAMPLES} sub) | draw calls alone | triangles alone | draws in film | tris in film | shadow draws / tris in film | update ms (CPU) |${film?.loo ? ' LOO ms |' : ''} meshes / instanced (instances) | materials | tex MB | measured |`);
  L.push(`|---|---|---|---|---|---|---|---|---|---|---|${film?.loo ? '---|' : ''}---|---|---|---|`);
  for (const r of rows) {
    const { n, m, g, inFilm, al } = r;
    const err = al?.error ? `FAILED: ${String(al.error).replace(/\|/g, '/').slice(0, 60)}` : '';
    L.push(`| **${n}**${r.status && r.status !== 'ok' ? ` (${r.status})` : ''} | ${fmt(m?.build, 1)} | ${fmt(r.filmBuild, 1)} | ${m ? `${fmt(m.msAvg)} / ${fmt(m.msMax)}` : err || '–'} | ${m ? fmt(m.msAvg * SAMPLES) : '–'} | ${m ? m.calls : '–'} | ${m ? kfmt(m.tris) : '–'} | ${inFilm ? inFilm.calls : '–'} | ${inFilm ? kfmt(inFilm.tris) : '–'} | ${inFilm ? `${inFilm.scalls} / ${kfmt(inFilm.stris)}` : '–'} | ${fmt(r.upd, 2)} |${film?.loo ? ` ${fmt(r.loo)} |` : ''} ${g ? `${g.meshes} / ${g.inst} (${kfmt(g.instances)})` : '–'} | ${g ? g.mats : '–'} | ${g ? g.texMB : '–'} | ${al?.when ?? '–'} |`);
  }
  L.push('');
  L.push(`## Heaviest offenders (auto)`);
  L.push('');
  const top = (k, f, nTop = 5) => rows.filter((r) => typeof f(r) === 'number' && Number.isFinite(f(r))).sort((a, b) => f(b) - f(a)).slice(0, nTop).map((r) => `${r.n} ${k(f(r))}`).join(' · ');
  L.push(`- GPU time alone (ms/sub-frame): ${top((v) => fmt(v), (r) => r.m?.msAvg)}`);
  L.push(`- Build (s): ${top((v) => fmt(v, 1), (r) => r.m?.build ?? r.filmBuild)}`);
  L.push(`- Draw calls in film (worst shot): ${top((v) => fmt(v), (r) => r.inFilm?.calls)}`);
  L.push(`- Triangles in film (worst shot): ${top((v) => kfmt(v), (r) => r.inFilm?.tris)}`);
  L.push(`- Shadow-pass triangles in film: ${top((v) => kfmt(v), (r) => r.inFilm?.stris)}`);
  L.push(`- CPU update (ms/sub-frame): ${top((v) => fmt(v, 2), (r) => r.upd)}`);
  if (film?.loo) L.push(`- Leave-one-out (ms/sub-frame saved): ${top((v) => fmt(v), (r) => r.loo)}`);
  L.push('');
  const adv = rows.map((r) => [r.n, advice(r.n, r.g, r.inFilm, r.m, r.upd, r.m?.build ?? r.filmBuild)]).filter(([, a]) => a.length);
  if (adv.length) { L.push(`Automatic flags:`); L.push(''); for (const [n, a] of adv) L.push(`- **${n}**: ${a.join('; ')}`); L.push(''); }
  const notes = path.join(OUT, 'notes.md');
  if (fs.existsSync(notes)) { L.push(fs.readFileSync(notes, 'utf8')); L.push(''); }
  L.push(`---\nRe-run: \`node tools/profile.mjs\` (film + every module alone) · \`--film-only\` · \`--mods=a,b\` · \`--alts\` · \`--loo\` · \`--rounds=3 --every=600\`. Raw data: \`out/perf/results.json\`, history \`out/perf/history.jsonl\`.`);
  fs.writeFileSync(path.join(OUT, 'report.md'), L.join('\n') + '\n');
}

// ---- rounds ----
const rounds = Number(args.rounds ?? 1), every = Number(args.every ?? 600);
let R = {};
try { R = JSON.parse(fs.readFileSync(path.join(OUT, 'results.json'), 'utf8')); } catch { R = {}; }
const save = () => { writeReport(R); fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(R, null, 1)); };
if (args['report-only']) { writeReport(R); log('wrote out/perf/report.md'); server.close(); process.exit(0); }
for (let round = 1; round <= rounds; round++) {
  const { MODULES, ALTS } = readModules();
  const existing = (arr) => arr.filter((m) => fs.existsSync(path.join(ROOT, m.file)));
  let targets = [];
  if (!args['film-only']) {
    if (args.mods) targets = list(args.mods).map((n) => [...MODULES, ...ALTS].find((m) => m.name === n)).filter(Boolean);
    else { targets = existing(MODULES).filter((m) => m.name !== 'cam'); if (args.alts) targets.push(...existing(ALTS)); }
  }
  const doFilm = args.film || (!args.mods && !args['no-film']);
  await acquire();
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-swiftshader'] });
  R.round = (R.round ?? 0) + 1; R.MODULES = MODULES; R.alone = R.alone ?? {};
  R.load = os.loadavg().map((x) => x.toFixed(1)).join(' '); R.busy = busySlots();
  const t0 = Date.now();
  if (doFilm) {
    log(`round ${R.round}: whole film${args.with ? ' with ' + args.with : ''}...`);
    const job = await runJob(browser, 'film', `?render=1&w=${W}&h=${H}${args.with ? `&with=${args.with}` : ''}${args.pick ? `&pick=${args.pick}` : ''}`, { samples: SAMPLES, breakdown: true, loo: !!args.loo, keepReqs: true });
    if (args.tag) { R.extra = R.extra ?? {}; R.extra[args.tag] = job; } else R.film = job; R.gpu = job.gpu ?? R.gpu; if (!args.tag) R.order = (job.order ?? []).filter((n) => !n.startsWith('_'));
    if (job.error) log('film FAILED: ' + job.error.slice(0, 300));
    else log(`film: build ${job.build}s, sub-frame avg ${fmt(avg(frameVals(job, 'ms')))} ms, frame(${SAMPLES}) avg ${fmt(avg(frameVals(job, 'msN')))} ms, worst ${fmt(Math.max(...frameVals(job, 'msN')))} ms`);
    save();
  }
  if (targets.length) {
    log(`baseline (?only=cam)...`);
    R.baseline = await runJob(browser, 'baseline', `?render=1&w=${W}&h=${H}&only=cam`, {});
    if (R.baseline.error) log('baseline FAILED: ' + R.baseline.error);
    else log(`  baseline: build ${R.baseline.build}s, ${fmt(avg(frameVals(R.baseline, 'ms')))} ms/sub-frame`);
    for (const m of targets) {
      const sig = sigOf(m.file);
      if (!args.fresh && R.alone[m.name]?.sig === sig && !R.alone[m.name].error) { log(`${m.name}: unchanged, reused`); continue; }
      log(`${m.name} alone...`);
      const job = await runJob(browser, m.name, `?render=1&w=${W}&h=${H}&only=cam,${m.name}`, {});
      job.sig = sig; job.when = new Date().toISOString().slice(11, 16);
      if (!job.error && R.baseline && !R.baseline.error) job.marg = marginal(job, R.baseline);
      delete job.frames?.draws;
      R.alone[m.name] = job;
      const mm = job.marg;
      log(job.error ? `  FAILED ${job.error.slice(0, 200)}` : `  build +${fmt(mm?.build, 1)}s, +${fmt(mm?.msAvg)} ms/sub-frame (worst +${fmt(mm?.msMax)}), +${mm?.calls} calls, +${kfmt(mm?.tris)} tris; ${Object.entries(job.status ?? {}).filter(([, v]) => v !== 'off').map(([k, v]) => k + ':' + v).join(' ')}${job.errors?.length ? ' | errors: ' + job.errors[0].slice(0, 150) : ''}`);
      save();
    }
  }
  await browser.close();
  release();
  fs.appendFileSync(path.join(OUT, 'history.jsonl'), JSON.stringify({ at: new Date().toISOString(), round: R.round, filmFrameS: +(avg(frameVals(R.film, 'msN')) / 1000).toFixed(2), filmWorstS: +(Math.max(0, ...frameVals(R.film, 'msN')) / 1000).toFixed(2), filmSubFrameMs: +avg(frameVals(R.film, 'ms')).toFixed(0), build: R.film?.build, load: R.load, busy: R.busy, modules: R.film?.status }) + '\n');
  save();
  log(`round ${R.round} done in ${((Date.now() - t0) / 1000).toFixed(0)} s -> out/perf/report.md`);
  if (round < rounds) { log(`sleeping ${every} s`); await new Promise((r) => setTimeout(r, every * 1000)); }
}
server.close();
process.exit(0);