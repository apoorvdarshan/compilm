#!/usr/bin/env node
// …anyway: YouTube thumbnails composed from real frames of the film. 9:16 (1080×1920, Shorts) and 16:9 (1280×720),
// every JPEG under 2 MB. Bold meme lettering with a thick outline in the film's own OFL fonts (assets/fonts), optional
// hand-drawn circle + arrow callouts, a light grade and sharpening. Composed on a 2D canvas in headless Chrome.
//
//   node tools/thumbs.mjs --render        1) render the stills the presets need: full size, NO HUD, 4 samples, tall and 16:9,
//                                            into out/thumbs/src/ and out/thumbs/src-wide/, and probe where the ape's and the
//                                            lizard's faces land on screen (out/thumbs/src/probe.json); 2) compose.
//   node tools/thumbs.mjs                 compose only, from out/thumbs/src[-wide] (clean) or else out/frames (the film).
//   node tools/thumbs.mjs --test          compose from stills the module agents left under out/ (look-dev before the film exists)
//
// Presets:  A  the ape screaming gold + "POWER LEVEL: 99%"     (t 9.1, close after the gold power-up)
//           B  the bored lizard close-up + "…anyway."          (t 16.6, deadpan, mouth still shut)
//           C  before / after split: the power-up at full blast with the bored lizard circled at the edge (t 10.9),
//              then the lizard: "…anyway." (t 18.0)
// Overrides (dotted, any preset/slot):  --A.main=out/frames/f00274.png (a still)   --A.main.t=9.3 (another moment)
//   --B.main.focus=0.45,0.5 (source point to centre on)   --A.main.zoom=1.4   --C.before.circle=0.9,0.55,0.08 (x, y, r as
//   fractions of the source frame; r of its height; 0 = no circle)   --A.big='100%'  --A.top='POWER LEVEL:'
//   --B.line='…anyway.'  --C.before.label=BEFORE  --C.after.label=AFTER  --C.before.text='POWER LEVEL: 99%'
//   --C.after.text='…anyway.'  --A.main.wide=<16:9 still> (a separate source for the 16:9 version)
// Options:  --presets=A,B,C  --sizes=tall,wide  --frames=out/frames  --out=out/thumbs  --samples=4  --rscale=1 (render size)
//           --with=far,haze  --pick=ape:ape_b (same as render.mjs)  --maxbytes=1990000  --no-sheet
// Output:   out/thumbs/A-power-tall.jpg, A-power-wide.jpg, B-anyway-*.jpg, C-split-*.jpg and out/thumbs/sheet.jpg (all of
//           them plus the 16:9 ones at YouTube's small sizes, 320×180 and 168×94, to check they still read).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILM = path.resolve(HERE, '..');
const args = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/); if (m) args[m[1]] = m[2] ?? '1'; }
const rel = (p) => path.resolve(FILM, p);
const OUT = rel(args.out ?? 'out/thumbs');
const SRC = path.join(OUT, 'src'), SRCW = path.join(OUT, 'src-wide');
const FRAMES = rel(args.frames ?? 'out/frames');
const FPS = 30;
const MAXB = Number(args.maxbytes ?? 1990000);
const SIZES = { tall: [1080, 1920], wide: [1280, 720] };
const frameOf = (t) => Math.round(t * FPS) + 1;
const fname = (f) => `f${String(f).padStart(5, '0')}.png`;
const nums = (v) => String(v).split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });

// ------------------------------------------------------------------------------------------------ the presets ----
// A slot is one source frame: t (film time), test (a still under out/ for look-dev), where its subject is (probe joint
// names, used when probe.json has them, else the fallback point `at`, as fractions of the source frame), and how big the
// subject is (span: two joints; spanAt: the fallback length as a fraction of the source height).
const PRESETS = {
  A: {
    name: 'power',
    text: { top: 'POWER LEVEL:', big: '99%' },
    slots: {
      main: { t: 9.1, test: 'out/ape-final/f00272.png',
        face: ['ape.eyeL', 'ape.eyeR', 'ape.mouth'], at: [0.555, 0.30],
        span: ['ape.hairTop', 'ape.chest'], spanAt: 0.26 },
    },
  },
  B: {
    name: 'anyway',
    text: { line: '…anyway.' },
    slots: {
      main: { t: 16.6, test: 'out/lizard_face/f00519.png',
        face: ['lizard.eyeL', 'lizard.eyeR', 'lizard.mouth'], at: [0.45, 0.52] },
    },
  },
  C: {
    name: 'split',
    text: {},
    slots: {
      before: { t: 10.9, test: 'out/hud-final/f00316.png', label: 'BEFORE', text: 'POWER LEVEL: 99%',
        face: ['ape.head', 'ape.chest', 'lizard.head'], at: [0.66, 0.52],
        circle: ['lizard.head', 'lizard.eyeL', 'lizard.eyeR', 'lizard.mouth', 'lizard.chest'], circleAt: [0.905, 0.555, 0.105] },
      after: { t: 18.0, test: 'out/lizard/f00520.png', label: 'AFTER', text: '…anyway.',
        face: ['lizard.eyeL', 'lizard.eyeR', 'lizard.mouth'], at: [0.36, 0.50] },
    },
  },
};

// apply the dotted overrides
for (const [k, v] of Object.entries(args)) {
  const p = k.split('.');
  const P = PRESETS[p[0]];
  if (!P || p.length < 2) continue;
  if (p.length === 2 && P.slots[p[1]]) { P.slots[p[1]].file = v; continue; }
  if (p.length === 2) { P.text[p[1]] = v; continue; }
  const S = P.slots[p[1]];
  if (!S) { console.log(`unknown slot ${k}`); continue; }
  const key = p[2];
  if (key === 't' || key === 'zoom') S[key] = Number(v);
  else if (key === 'focus') S.focusOverride = nums(v);
  else if (key === 'circle') S.circleOverride = nums(v);
  else if (key === 'wide') S.fileWide = v;
  else S[key] = v;
}

const want = (args.presets ?? 'A,B,C').split(',').map((s) => s.trim().toUpperCase()).filter((s) => PRESETS[s]);
const kinds = (args.sizes ?? 'tall,wide').split(',').map((s) => s.trim()).filter((s) => SIZES[s]);

// ------------------------------------------------------------------------------------------------ fonts ----
const FONT_FILES = [
  ['Dela Gothic One', 'DelaGothicOne-Regular.ttf', '400'],
  ['Outfit', 'Outfit-Variable.ttf', '100 900'],
  ['Bangers', 'Bangers-Regular.ttf', '400'],
  ['Chakra Petch', 'ChakraPetch-Bold.ttf', '700'],
];
const fonts = FONT_FILES.filter(([, f]) => fs.existsSync(path.join(FILM, 'assets/fonts', f)))
  .map(([family, f, weight]) => ({ family, weight, url: `data:font/ttf;base64,${fs.readFileSync(path.join(FILM, 'assets/fonts', f)).toString('base64')}` }));

// ------------------------------------------------------------------------------------------------ chrome ----
async function chrome(gpu) {
  return chromium.launch({ channel: 'chrome', headless: true, args: gpu
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-swiftshader']
    : ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
}

// ---------------------------------------------------------------------- 1) render the stills (optional) ----
// The film without its HUD (no scream lettering, meter, subtitle or watermark: the thumbnail brings its own words),
// one build per aspect, holding one of the machine-wide render slots the way render.mjs does.
function moduleListWithoutHud() {
  const src = fs.readFileSync(path.join(FILM, 'src/film.js'), 'utf8');
  const i0 = src.indexOf('export const MODULES');
  const block = src.slice(i0, src.indexOf('];', i0));
  const mods = [...block.matchAll(/\['(\w+)',\s*'[^']+'(\s*,\s*OPT)?\]/g)];
  const withs = String(args.with ?? '').split(',').filter(Boolean);
  return mods.filter((m) => (!m[2] || withs.includes(m[1])) && m[1] !== 'hud').map((m) => m[1]);
}

async function renderStills() {
  const need = new Set();
  for (const id of want) for (const S of Object.values(PRESETS[id].slots)) if (!S.file) need.add(frameOf(S.t));
  const frames = [...need].sort((a, b) => a - b);
  if (!frames.length) return;
  const slotDir = path.join(FILM, '.render-slots');
  fs.mkdirSync(slotDir, { recursive: true });
  const SLOTS = Number(process.env.RENDER_SLOTS ?? 10);
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  let mine = null;
  for (let w = 0; !mine; w++) {
    for (let i = 0; i < SLOTS && !mine; i++) {
      const p = path.join(slotDir, `slot${i}`);
      try { fs.mkdirSync(p); fs.writeFileSync(path.join(p, 'pid'), String(process.pid)); mine = p; }
      catch { try { const pid = Number(fs.readFileSync(path.join(p, 'pid'), 'utf8')); if (!alive(pid)) fs.rmSync(p, { recursive: true, force: true }); } catch { /* being made */ } }
    }
    if (!mine) { if (w % 20 === 0) console.log('waiting for a free render slot...'); await new Promise((r) => setTimeout(r, 1500)); }
  }
  const release = () => { try { fs.rmSync(mine, { recursive: true, force: true }); } catch { /* gone */ } };
  process.on('exit', release);
  process.on('SIGINT', () => { release(); process.exit(130); }); process.on('SIGTERM', () => { release(); process.exit(143); });
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream' };
  const server = http.createServer((req, res) => {
    const p = path.normalize(path.join(FILM, decodeURIComponent(req.url.split('?')[0])));
    if (!p.startsWith(FILM) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const gb = await chrome(true);
  const scale = Number(args.rscale ?? 1), samples = Number(args.samples ?? 4);
  const only = moduleListWithoutHud().join(',');
  const probePath = path.join(SRC, 'probe.json');
  const probe = fs.existsSync(probePath) ? JSON.parse(fs.readFileSync(probePath, 'utf8')) : {};
  try {
    for (const kind of kinds) {
      const [bw, bh] = kind === 'tall' ? [1080, 1920] : [1920, 1080];
      const W = Math.round(bw * scale / 2) * 2, H = Math.round(bh * scale / 2) * 2;
      const dir = kind === 'tall' ? SRC : SRCW;
      fs.mkdirSync(dir, { recursive: true });
      const page = await gb.newPage({ viewport: { width: Math.min(W, 1920), height: Math.min(H, 1920) }, deviceScaleFactor: 1 });
      page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || t.startsWith('[film]')) console.log(`  page ${m.type()}: ${t.slice(0, 600)}`); });
      page.on('pageerror', (e) => console.log('  page error:', String(e.stack || e).slice(0, 600)));
      await page.goto(url + `?render=1&w=${W}&h=${H}&only=${only}${args.pick ? `&pick=${args.pick}` : ''}`);
      await page.waitForFunction(() => window.film && (window.film.ready || window.film.error), null, { timeout: 300000 });
      const info = await page.evaluate(() => ({ error: window.film.error || null, status: window.film.status, build: window.film.buildSeconds }));
      if (info.error) throw new Error('film failed to build: ' + info.error);
      console.log(`${kind} ${W}x${H}: built in ${info.build}s | ` + Object.entries(info.status).filter(([, v]) => v !== 'off').map(([k, v]) => `${k}:${v}`).join(' '));
      for (const f of frames) {
        const data = await page.evaluate(async ([f, s]) => { await window.film.renderFrame(f, s); return window.film.canvas.toDataURL('image/png'); }, [f, samples]);
        fs.writeFileSync(path.join(dir, fname(f)), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
        console.log(`  ${kind} ${fname(f)}  t=${((f - 1) / FPS).toFixed(2)}`);
      }
      // where the characters' joints land on screen at each of these frames (fractions of the frame; 3rd = in front)
      const pr = await page.evaluate((frames) => {
        const film = window.film, THREE = film.ctx.THREE, out = {};
        const J = { ape: ['head', 'eyeL', 'eyeR', 'mouth', 'chest', 'hairTop', 'crystal', 'shoulderL', 'shoulderR'], lizard: ['head', 'mouth', 'eyeL', 'eyeR', 'chest', 'tailTip'] };
        for (const f of frames) {
          film.update((f - 1) / 30);
          film.scene.updateMatrixWorld(true);
          const cam = film.cam, r = {};
          for (const [who, js] of Object.entries(J)) {
            let c = null; try { c = film.ctx.get(who); } catch { c = null; }
            if (!c?.joint) continue;
            let vis = true; for (let o = c.root; o; o = o.parent) if (o.visible === false) vis = false;
            if (!vis) continue;
            for (const j of js) {
              try {
                const v = c.joint(j, new THREE.Vector3());
                if (!v || !Number.isFinite(v.x)) continue;
                const front = v.clone().applyMatrix4(cam.matrixWorldInverse).z < 0;
                const p = v.clone().project(cam);
                r[`${who}.${j}`] = [+((p.x + 1) / 2).toFixed(4), +((1 - p.y) / 2).toFixed(4), front ? 1 : 0];
              } catch { /* no such joint */ }
            }
          }
          out[f] = r;
        }
        return out;
      }, frames);
      for (const [f, r] of Object.entries(pr)) probe[f] = { ...(probe[f] ?? {}), [kind]: r };
      await page.close();
    }
  } finally {
    await gb.close(); server.close(); release();
  }
  fs.mkdirSync(SRC, { recursive: true });
  fs.writeFileSync(probePath, JSON.stringify(probe, null, 1));
  console.log('probe -> ' + path.relative(FILM, probePath));
}

// ---------------------------------------------------------------------- 2) find each slot's source ----
function imageSize(file) {          // PNG IHDR, or a JPEG SOF marker
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return [1080, 1920];
}
function loadProbe() { const p = path.join(SRC, 'probe.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {}; }

function resolveSlot(S, kind, probe) {
  const f = frameOf(S.t);
  let file = null, pkind = null;
  if (kind === 'wide' && S.fileWide) file = rel(S.fileWide);
  else if (S.file) file = rel(S.file);
  else if (args.test) file = rel(S.test);
  else {
    const cands = kind === 'wide' ? [[SRCW, 'wide'], [SRC, 'tall'], [FRAMES, 'tall']] : [[SRC, 'tall'], [FRAMES, 'tall']];
    for (const [d, k] of cands) { const p = path.join(d, fname(f)); if (fs.existsSync(p)) { file = p; pkind = k; break; } }
  }
  if (!file || !fs.existsSync(file)) return null;
  const P = pkind ? probe[f]?.[pkind] ?? null : null;
  const ok = (n) => P && P[n] && P[n][2] === 1 && P[n][0] > -0.02 && P[n][0] < 1.02 && P[n][1] > -0.02 && P[n][1] < 1.02;
  const pts = (names) => (names ?? []).filter(ok).map((n) => [P[n][0], P[n][1]]);
  const face = pts(S.face);
  const [iw, ih] = imageSize(file);
  const out = { file, f, probed: !!P, aspect: iw / ih,
    focus: S.focusOverride ?? (face.length ? [face.reduce((a, p) => a + p[0], 0) / face.length, face.reduce((a, p) => a + p[1], 0) / face.length] : S.at),
    zoom: S.zoom ?? null, label: S.label, text: S.text, spanAt: S.spanAt ?? null };
  const sp = pts(S.span);
  out.spanPts = sp.length === 2 ? sp : null;                 // the page measures them in pixels
  if (S.circleOverride) out.circleAt = S.circleOverride[2] > 0 ? S.circleOverride : null;
  else if (S.circle) {
    if (P) { const c = pts(S.circle); out.circlePts = c.length >= 2 ? c : null; }   // probed: circle the lizard only if it is in frame
    else out.circleAt = S.circleAt;
  }
  return out;
}

// ---------------------------------------------------------------------- 3) the layouts ----
// Plain data for the page: canvas px; colours as CSS. Text sizes are px at that canvas size.
const INK = '#120a10';
const GOLD = ['#fffbe0', '#ffe066', '#ffb52e', '#ff7a1a'];
function layout(id, kind, s, P) {
  const [W, H] = SIZES[kind];
  const L = [];
  const tall = kind === 'tall';
  if (id === 'A') {
    L.push({ type: 'frame', slot: 'main', box: [0, 0, W, H], anchor: tall ? [0.5, 0.62] : [0.735, 0.54], fit: tall ? 0.46 : 0.86, maxZoom: tall ? 2.0 : 2.4, grade: 'saturate(1.18) contrast(1.14) brightness(0.96)' });
    L.push({ type: 'burst', at: 'main', r0: tall ? 0.30 * H : 0.42 * H, n: 70, color: '255,214,110', alpha: 0.16, seed: 3 });
    L.push({ type: 'glow', at: 'main', r: tall ? 0.42 * H : 0.6 * H, color: '255,190,80', alpha: 0.18 });
    if (tall) {
      L.push({ type: 'grad', a: [0, 0], b: [0, 0.43 * H], stops: [[0, 'rgba(14,6,22,0.80)'], [0.6, 'rgba(14,6,22,0.38)'], [1, 'rgba(14,6,22,0)']] });
      L.push({ type: 'text', text: P.text.top, x: W / 2, y: 0.085 * H, size: 112, font: 'Dela Gothic One', fill: '#ffffff', strokes: [[0.17, INK]], shadow: [0, 0.07, 0.10, 'rgba(0,0,0,0.55)'], maxW: 0.92 * W });
      L.push({ type: 'text', text: P.text.big, x: W / 2, y: 0.212 * H, size: 400, font: 'Dela Gothic One', fill: GOLD, strokes: [[0.16, '#fff6dc'], [0.10, INK]], glow: [60, 'rgba(255,170,40,0.95)'], shadow: [0.02, 0.05, 0.05, 'rgba(0,0,0,0.6)'], rotate: -5, maxW: 0.94 * W });
      L.push({ type: 'meter', x: 0.15 * W, y: 0.300 * H, w: 0.70 * W, h: 40, value: 0.99, segs: 22, rotate: -5 });
    } else {
      L.push({ type: 'grad', a: [0, 0], b: [0.64 * W, 0], stops: [[0, 'rgba(14,6,22,0.84)'], [0.55, 'rgba(14,6,22,0.45)'], [1, 'rgba(14,6,22,0)']] });
      L.push({ type: 'text', text: P.text.top, x: 0.27 * W, y: 0.20 * H, size: 66, font: 'Dela Gothic One', fill: '#ffffff', strokes: [[0.17, INK]], shadow: [0, 0.07, 0.10, 'rgba(0,0,0,0.55)'], maxW: 0.50 * W });
      L.push({ type: 'text', text: P.text.big, x: 0.27 * W, y: 0.52 * H, size: 270, font: 'Dela Gothic One', fill: GOLD, strokes: [[0.16, '#fff6dc'], [0.10, INK]], glow: [40, 'rgba(255,170,40,0.95)'], shadow: [0.02, 0.05, 0.05, 'rgba(0,0,0,0.6)'], rotate: -5, maxW: 0.54 * W });
      L.push({ type: 'meter', x: 0.05 * W, y: 0.80 * H, w: 0.47 * W, h: 30, value: 0.99, segs: 18, rotate: -5 });
    }
  }
  if (id === 'B') {
    L.push({ type: 'frame', slot: 'main', box: [0, 0, W, H], anchor: tall ? [0.5, 0.42] : [0.5, 0.40], zoom: s.main.zoom ?? (tall ? 1.0 : s.main.aspect < 1 ? 1.2 : 1.0) });
    if (tall) {
      L.push({ type: 'grad', a: [0, 0.52 * H], b: [0, 0.90 * H], stops: [[0, 'rgba(12,8,22,0)'], [1, 'rgba(12,8,22,0.72)']] });
      L.push({ type: 'text', text: P.text.line, x: W / 2, y: 0.745 * H, size: 230, font: 'Outfit', weight: 900, fill: '#ffffff', strokes: [[0.13, INK]], shadow: [0, 0.05, 0.08, 'rgba(0,0,0,0.6)'], maxW: 0.92 * W, track: -0.01 });
    } else {
      L.push({ type: 'grad', a: [0, 0.48 * H], b: [0, H], stops: [[0, 'rgba(12,8,22,0)'], [1, 'rgba(12,8,22,0.78)']] });
      L.push({ type: 'text', text: P.text.line, x: W / 2, y: 0.80 * H, size: 160, font: 'Outfit', weight: 900, fill: '#ffffff', strokes: [[0.13, INK]], shadow: [0, 0.05, 0.08, 'rgba(0,0,0,0.6)'], maxW: 0.9 * W, track: -0.01 });
    }
  }
  if (id === 'C') {
    const b = s.before, a = s.after;
    // the split: tall = top/bottom along a slanted line, wide = left/right
    const A = tall ? [[0, 0], [W, 0], [W, 0.475 * H], [0, 0.525 * H]] : [[0, 0], [0.535 * W, 0], [0.465 * W, H], [0, H]];
    const B = tall ? [[0, 0.525 * H], [W, 0.475 * H], [W, H], [0, H]] : [[0.535 * W, 0], [W, 0], [W, H], [0.465 * W, H]];
    const boxA = tall ? [0, 0, W, 0.525 * H] : [0, 0, 0.535 * W, H];
    const boxB = tall ? [0, 0.475 * H, W, 0.525 * H] : [0.465 * W, 0, 0.535 * W, H];
    L.push({ type: 'frame', slot: 'before', box: boxA, clip: A, anchor: [0.5, 0.5], zoom: b.zoom ?? 1.0 });
    L.push({ type: 'frame', slot: 'after', box: boxB, clip: B, anchor: tall ? [0.5, 0.5] : [0.5, 0.48], zoom: a.zoom ?? 1.0 });
    if (tall) {
      L.push({ type: 'grad', clip: A, a: [0, 0.30 * H], b: [0, 0.50 * H], stops: [[0, 'rgba(12,6,20,0)'], [1, 'rgba(12,6,20,0.62)']] });
      L.push({ type: 'grad', clip: B, a: [0, 0.70 * H], b: [0, 0.93 * H], stops: [[0, 'rgba(12,6,20,0)'], [1, 'rgba(12,6,20,0.66)']] });
    } else {
      L.push({ type: 'grad', clip: A, a: [0, 0.55 * H], b: [0, H], stops: [[0, 'rgba(12,6,20,0)'], [1, 'rgba(12,6,20,0.7)']] });
      L.push({ type: 'grad', clip: B, a: [0, 0.55 * H], b: [0, H], stops: [[0, 'rgba(12,6,20,0)'], [1, 'rgba(12,6,20,0.7)']] });
    }
    if (tall) {
      L.push({ type: 'badge', text: b.label, x: 0.055 * W, y: 0.05 * H, size: 92, font: 'Dela Gothic One', bg: '#ff3a24', fg: '#ffffff', rotate: -4 });
      L.push({ type: 'badge', text: a.label, x: 0.055 * W, y: 0.555 * H, size: 92, font: 'Dela Gothic One', bg: '#ffffff', fg: INK, rotate: -4 });
      if (b.text) L.push({ type: 'text', text: b.text, x: W / 2, y: 0.435 * H, size: 96, font: 'Dela Gothic One', fill: GOLD, strokes: [[0.15, '#fff6dc'], [0.09, INK]], glow: [26, 'rgba(255,170,40,0.9)'], rotate: -3, maxW: 0.9 * W });
      if (a.text) L.push({ type: 'text', text: a.text, x: W / 2, y: 0.855 * H, size: 190, font: 'Outfit', weight: 900, fill: '#ffffff', strokes: [[0.13, INK]], shadow: [0, 0.05, 0.08, 'rgba(0,0,0,0.6)'], maxW: 0.9 * W });
    } else {
      L.push({ type: 'badge', text: b.label, x: 0.03 * W, y: 0.05 * H, size: 54, font: 'Dela Gothic One', bg: '#ff3a24', fg: '#ffffff', rotate: -4 });
      L.push({ type: 'badge', text: a.label, x: 0.555 * W, y: 0.05 * H, size: 54, font: 'Dela Gothic One', bg: '#ffffff', fg: INK, rotate: -4 });
      if (b.text) L.push({ type: 'text', text: b.text, x: 0.25 * W, y: 0.86 * H, size: 52, font: 'Dela Gothic One', fill: GOLD, strokes: [[0.15, '#fff6dc'], [0.09, INK]], glow: [18, 'rgba(255,170,40,0.9)'], rotate: -3, maxW: 0.44 * W });
      if (a.text) L.push({ type: 'text', text: a.text, x: 0.765 * W, y: 0.85 * H, size: 104, font: 'Outfit', weight: 900, fill: '#ffffff', strokes: [[0.13, INK]], shadow: [0, 0.05, 0.08, 'rgba(0,0,0,0.6)'], maxW: 0.43 * W });
    }
    L.push({ type: 'divider', a: tall ? [0, 0.525 * H] : [0.535 * W, 0], b: tall ? [W, 0.475 * H] : [0.465 * W, H], width: tall ? 16 : 10, color: '#ffffff', outline: tall ? 7 : 4 });
    if (b.circlePts || b.circleAt) {         // the bored lizard, circled, drawn over the divider like a marker on a printout
      L.push({ type: 'circle', slot: 'before', width: tall ? 15 : 9, minR: tall ? 70 : 40, maxR: tall ? 300 : 150, keepIn: tall ? [0, 0, W, 0.475 * H] : [0, 0, 0.465 * W, H] });
      L.push({ type: 'arrow', width: tall ? 15 : 9, len: tall ? 170 : 95, toward: tall ? [0.42 * W, 0.20 * H] : [0.16 * W, 0.30 * H], bend: 0.22 });
    }
  }
  L.push({ type: 'vignette', strength: 0.22 });
  return L;
}

// ---------------------------------------------------------------------- the page side: a 2D canvas compositor ----
async function pageCompose(spec) {
  const INK_ = '#120a10';
  for (const f of spec.fonts) { try { const ff = new FontFace(f.family, `url(${f.url})`, { weight: f.weight }); await ff.load(); document.fonts.add(ff); } catch (e) { console.log('font ' + f.family + ' ' + e); } }
  await document.fonts.ready;
  const imgs = {};
  await Promise.all(Object.entries(spec.images).map(([k, u]) => new Promise((res, rej) => { const im = new Image(); im.onload = () => { imgs[k] = im; res(); }; im.onerror = () => rej(new Error('image ' + k)); im.src = u; })));
  const { W, H } = spec;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
  const xf = {}, marks = {};
  const clipTo = (poly) => { if (!poly) return; g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip(); };
  const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const toCanvas = (slot, u, v) => { const T = xf[slot]; return [T.ox + u * T.sx, T.oy + v * T.sy]; };

  function sharpen(c, amount) {      // unsharp mask, 3x3
    const x = c.getContext('2d', { willReadFrequently: true });
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data, w = c.width, h = c.height, s = new Uint8ClampedArray(d);
    const r = w * 4;
    for (let y = 1; y < h - 1; y++) for (let i = 1; i < w - 1; i++) {
      const o = (y * w + i) * 4;
      for (let k = 0; k < 3; k++) {
        const q = o + k;
        const b = (s[q - 4] + s[q + 4] + s[q - r] + s[q + r]) * 0.125 + (s[q - r - 4] + s[q - r + 4] + s[q + r - 4] + s[q + r + 4]) * 0.0625 + s[q] * 0.25;
        d[q] = s[q] + amount * (s[q] - b);
      }
    }
    x.putImageData(id, 0, 0);
  }

  const D = {
    frame(L) {
      const S = spec.slots[L.slot], im = imgs[L.slot];
      const sw = im.naturalWidth, sh = im.naturalHeight;
      const [bx, by, bw, bh] = L.box;
      const cover = Math.max(bw / sw, bh / sh);
      let zoom = L.zoom ?? S.zoom ?? 1;
      if (L.fit && !S.zoom) {
        let span = S.spanAt;
        if (S.spanPts) { const [p, q] = S.spanPts; span = Math.hypot((p[0] - q[0]) * sw, (p[1] - q[1]) * sh) / sh; }
        if (span) zoom = (L.fit * bh) / (span * sh * cover);
      }
      // reach: zoom in just enough that the subject can actually sit at its anchor (a tall frame in a 16:9 box has no slack)
      if (L.reach !== false) {
        const [fx, fy] = S.focus, [ax, ay] = L.anchor, need = [];
        if (fx > 0.01 && fx < 0.99) need.push(ax * bw / (fx * sw), (1 - ax) * bw / ((1 - fx) * sw));
        if (fy > 0.01 && fy < 0.99) need.push(ay * bh / (fy * sh), (1 - ay) * bh / ((1 - fy) * sh));
        if (need.length) zoom = Math.max(zoom, Math.min(L.reachMax ?? 1.6, Math.max(...need) / cover));
      }
      zoom = Math.max(1, Math.min(zoom, L.maxZoom ?? 2.5));
      const s = cover * zoom;
      let ox = bx + L.anchor[0] * bw - S.focus[0] * sw * s, oy = by + L.anchor[1] * bh - S.focus[1] * sh * s;
      ox = Math.min(bx, Math.max(bx + bw - sw * s, ox)); oy = Math.min(by, Math.max(by + bh - sh * s, oy));
      xf[L.slot] = { ox, oy, sx: sw * s, sy: sh * s, s };
      const c = off(bw, bh), x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.filter = L.grade ?? 'saturate(1.12) contrast(1.06)';
      x.drawImage(im, ox - bx, oy - by, sw * s, sh * s);
      const sharp = L.sharpen ?? (s > 1.05 ? Math.min(0.9, 0.35 + 0.35 * (s - 1)) : 0.25);
      if (sharp > 0) sharpen(c, sharp);
      g.save(); clipTo(L.clip ?? [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]]); g.drawImage(c, bx, by); g.restore();
    },
    grad(L) {
      g.save(); clipTo(L.clip);
      const gr = g.createLinearGradient(L.a[0], L.a[1], L.b[0], L.b[1]);
      for (const [o, c] of L.stops) gr.addColorStop(o, c);
      g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    },
    vignette(L) {
      const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(8,4,14,${L.strength})`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    },
    burst(L) {        // anime speed lines around the subject
      const S = spec.slots[L.at]; const [cx, cy] = toCanvas(L.at, S.focus[0], S.focus[1]);
      const R = Math.hypot(W, H);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < L.n; i++) {
        const a = Math.PI * 2 * (i + hash(i * 7 + L.seed) * 0.8) / L.n, wd = 0.004 + 0.012 * hash(i * 13 + L.seed);
        const r0 = L.r0 * (0.95 + 0.6 * hash(i * 3 + L.seed));
        const gr = g.createRadialGradient(cx, cy, r0, cx, cy, R * 0.75);
        const al = L.alpha * (0.4 + 0.6 * hash(i * 5 + L.seed));
        gr.addColorStop(0, `rgba(${L.color},0)`); gr.addColorStop(0.08, `rgba(${L.color},${al})`); gr.addColorStop(1, `rgba(${L.color},${al * 0.3})`);
        g.fillStyle = gr; g.beginPath();
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        g.lineTo(cx + Math.cos(a - wd) * R, cy + Math.sin(a - wd) * R);
        g.lineTo(cx + Math.cos(a + wd) * R, cy + Math.sin(a + wd) * R);
        g.closePath(); g.fill();
      }
      g.restore();
    },
    glow(L) {
      const S = spec.slots[L.at]; const [cx, cy] = toCanvas(L.at, S.focus[0], S.focus[1]);
      g.save(); g.globalCompositeOperation = 'screen';
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, L.r);
      gr.addColorStop(0, `rgba(${L.color},${L.alpha})`); gr.addColorStop(1, `rgba(${L.color},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    },
    text(L) {
      if (!L.text) return;
      const lines = String(L.text).split('\\n').join('\n').split('\n');
      let size = L.size;
      const setFont = () => { g.font = `${L.weight ?? 400} ${size}px "${L.font}"`; g.letterSpacing = `${(L.track ?? 0) * size}px`; };
      setFont();
      const widest = () => Math.max(...lines.map((l) => g.measureText(l).width)) + 2 * size * Math.max(0, ...(L.strokes ?? []).map((s) => s[0]));
      if (L.maxW && widest() > L.maxW) { size *= L.maxW / widest(); setFont(); }
      g.textAlign = L.align ?? 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.miterLimit = 2;
      const lh = size * (L.lineH ?? 1.05);
      const met = lines.map((l) => g.measureText(l));
      const ys = lines.map((l, i) => (i - (lines.length - 1) / 2) * lh + (met[i].actualBoundingBoxAscent - met[i].actualBoundingBoxDescent) / 2);
      const pass = (fn) => { g.save(); g.translate(L.x, L.y); g.rotate(((L.rotate ?? 0) * Math.PI) / 180); g.lineJoin = 'round'; g.miterLimit = 2; fn(); g.restore(); };
      const strokes = L.strokes ?? [];
      const wmax = strokes.length ? strokes[0][0] : 0;
      if (L.halo) pass(() => { g.filter = `blur(${L.halo[0]}px)`; g.globalAlpha = L.halo[1]; g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 2 * wmax * size + 20; lines.forEach((l, i) => { g.strokeText(l, 0, ys[i]); g.fillText(l, 0, ys[i]); }); });
      if (L.shadow) pass(() => { const [dx, dy, bl, c] = L.shadow; g.filter = `blur(${bl * size}px)`; g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 2 * wmax * size; lines.forEach((l, i) => { g.strokeText(l, dx * size, ys[i] + dy * size); g.fillText(l, dx * size, ys[i] + dy * size); }); });
      if (L.glow) pass(() => { g.shadowColor = L.glow[1]; g.shadowBlur = L.glow[0]; g.strokeStyle = L.glow[1]; g.lineWidth = 2 * wmax * size; lines.forEach((l, i) => g.strokeText(l, 0, ys[i])); });
      for (const [w, c] of strokes) pass(() => { g.strokeStyle = c; g.lineWidth = 2 * w * size; lines.forEach((l, i) => g.strokeText(l, 0, ys[i])); });
      pass(() => {
        lines.forEach((l, i) => {
          if (Array.isArray(L.fill)) {
            const top = ys[i] - met[i].actualBoundingBoxAscent, bot = ys[i] + met[i].actualBoundingBoxDescent;
            const gr = g.createLinearGradient(0, top, 0, bot);
            L.fill.forEach((c, k) => gr.addColorStop(k / (L.fill.length - 1), c));
            g.fillStyle = gr;
          } else g.fillStyle = L.fill;
          g.fillText(l, 0, ys[i]);
        });
      });
    },
    meter(L) {          // the power gauge, pegged
      g.save(); g.translate(L.x + L.w / 2, L.y + L.h / 2); g.rotate(((L.rotate ?? 0) * Math.PI) / 180); g.translate(-L.w / 2, -L.h / 2);
      const r = L.h * 0.22, pad = L.h * 0.16;
      const rr = (x, y, w, h, rad) => { g.beginPath(); g.roundRect(x, y, w, h, rad); };
      g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = L.h * 0.5; g.shadowOffsetY = L.h * 0.12;
      rr(-L.h * 0.16, -L.h * 0.16, L.w + L.h * 0.32, L.h * 1.32, r * 1.3); g.fillStyle = '#fff6dc'; g.fill();
      g.shadowColor = 'transparent';
      rr(-L.h * 0.06, -L.h * 0.06, L.w + L.h * 0.12, L.h * 1.12, r); g.fillStyle = INK_; g.fill();
      const n = L.segs, gap = L.h * 0.12, sw = (L.w - 2 * pad - gap * (n - 1)) / n;
      const lerp = (a, b, k) => a + (b - a) * k;
      const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const mix = (p, q, t) => p.map((v, j) => Math.round(lerp(v, q[j], t)));
      const col = (k) => { const C = [70, 236, 255], G = [255, 206, 64], R = [255, 64, 40]; return k < 0.6 ? mix(C, G, sm(0.3, 0.6, k)) : mix(G, R, sm(0.78, 0.97, k)); };
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, on = k <= L.value + 1e-6;
        const c = col(k);
        g.fillStyle = on ? `rgb(${c})` : 'rgba(255,255,255,0.08)';
        if (on) { g.shadowColor = `rgba(${c},0.9)`; g.shadowBlur = L.h * 0.5; }
        rr(pad + i * (sw + gap), pad, sw, L.h - 2 * pad, Math.min(sw, L.h) * 0.18); g.fill();
        g.shadowColor = 'transparent';
      }
      g.restore();
    },
    circle(L) {          // a hand-drawn marker loop around the subject
      const S = spec.slots[L.slot], T = xf[L.slot];
      let cx, cy, R;
      if (S.circlePts) {
        const px = S.circlePts.map(([u, v]) => toCanvas(L.slot, u, v));
        const x0 = Math.min(...px.map((p) => p[0])), x1 = Math.max(...px.map((p) => p[0])), y0 = Math.min(...px.map((p) => p[1])), y1 = Math.max(...px.map((p) => p[1]));
        cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; R = 0.62 * Math.hypot(x1 - x0, y1 - y0) + 0.25 * L.minR;
      } else if (S.circleAt) { [cx, cy] = toCanvas(L.slot, S.circleAt[0], S.circleAt[1]); R = S.circleAt[2] * T.sy; }
      else return;
      R = Math.max(L.minR, Math.min(L.maxR, R));
      if (L.keepIn) { const [kx, ky, kw, kh] = L.keepIn; cx = Math.min(kx + kw - 0.72 * R, Math.max(kx + 0.72 * R, cx)); cy = Math.min(ky + kh - 0.72 * R, Math.max(ky + 0.72 * R, cy)); }
      marks.circle = { cx, cy, R };
      const pts = [];
      const a0 = -2.2, turn = Math.PI * 2 + 0.55;
      for (let i = 0; i <= 120; i++) {
        const a = a0 + (turn * i) / 120, k = i / 120;
        const rad = R * (1 + 0.035 * Math.sin(3 * a + 1.3) + 0.025 * Math.sin(5 * a + 0.4)) * (1 + 0.09 * k);
        pts.push([cx + Math.cos(a) * rad * 1.06, cy + Math.sin(a) * rad * 0.94]);
      }
      g.save(); clipTo(L.clip);
      g.lineCap = 'round'; g.lineJoin = 'round';
      const trace = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
      g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = L.width * 1.2; g.shadowOffsetY = L.width * 0.3;
      trace(); g.strokeStyle = '#ffffff'; g.lineWidth = L.width * 1.7; g.stroke();
      g.shadowColor = 'transparent';
      trace(); g.strokeStyle = '#ff2d20'; g.lineWidth = L.width; g.stroke();
      g.restore();
    },
    arrow(L) {           // from open space into the circle
      const c = marks.circle; if (!c) return;
      let dx = L.toward[0] - c.cx, dy = L.toward[1] - c.cy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const gap = L.width * 1.6;
      const e = [c.cx + dx * (c.R + gap), c.cy + dy * (c.R + gap)], s = [c.cx + dx * (c.R + gap + L.len), c.cy + dy * (c.R + gap + L.len)];
      const nx = -dy, ny = dx, q = [(s[0] + e[0]) / 2 + nx * L.bend * L.len, (s[1] + e[1]) / 2 + ny * L.bend * L.len];
      const tx = e[0] - q[0], ty = e[1] - q[1], tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
      const hl = L.width * 3.0, hw = L.width * 2.3;
      const tip = [e[0] + ux * L.width * 0.6, e[1] + uy * L.width * 0.6];
      const base = [tip[0] - ux * hl, tip[1] - uy * hl];
      const head = () => { g.beginPath(); g.moveTo(...tip); g.lineTo(base[0] - uy * hw, base[1] + ux * hw); g.lineTo(base[0] + uy * hw, base[1] - ux * hw); g.closePath(); };
      const shaft = () => { g.beginPath(); g.moveTo(...s); g.quadraticCurveTo(q[0], q[1], base[0] + ux * 2, base[1] + uy * 2); };
      g.save(); clipTo(L.clip); g.lineCap = 'round'; g.lineJoin = 'round';
      g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = L.width * 1.2; g.shadowOffsetY = L.width * 0.3;
      shaft(); g.strokeStyle = '#fff'; g.lineWidth = L.width * 1.7; g.stroke();
      head(); g.lineWidth = L.width * 0.7; g.fillStyle = '#fff'; g.fill(); g.stroke();
      g.shadowColor = 'transparent';
      shaft(); g.strokeStyle = '#ff2d20'; g.lineWidth = L.width; g.stroke();
      head(); g.fillStyle = '#ff2d20'; g.fill();
      g.restore();
    },
    badge(L) {
      if (!L.text) return;
      g.save(); g.font = `${L.weight ?? 400} ${L.size}px "${L.font}"`; g.letterSpacing = `${0.04 * L.size}px`;
      const m = g.measureText(L.text), px = L.size * 0.42, py = L.size * 0.26;
      const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
      const w = m.width + 2 * px, h = asc + desc + 2 * py;
      g.translate(L.x, L.y); g.rotate(((L.rotate ?? 0) * Math.PI) / 180);
      g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = L.size * 0.35; g.shadowOffsetY = L.size * 0.08;
      g.beginPath(); g.roundRect(-L.size * 0.07, -L.size * 0.07, w + L.size * 0.14, h + L.size * 0.14, L.size * 0.16); g.fillStyle = INK_; g.fill();
      g.shadowColor = 'transparent';
      g.beginPath(); g.roundRect(0, 0, w, h, L.size * 0.11); g.fillStyle = L.bg; g.fill();
      g.fillStyle = L.fg; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(L.text, px, py + asc);
      g.restore();
    },
    divider(L) {
      const dx = L.b[0] - L.a[0], dy = L.b[1] - L.a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
      const a = [L.a[0] - ux * 50, L.a[1] - uy * 50], b = [L.b[0] + ux * 50, L.b[1] + uy * 50];
      g.save(); g.lineCap = 'butt';
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = L.width;
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = INK_; g.lineWidth = L.width + 2 * L.outline; g.stroke();
      g.shadowColor = 'transparent';
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = L.color; g.lineWidth = L.width; g.stroke();
      g.restore();
    },
  };
  for (const L of spec.layers) { if (!D[L.type]) throw new Error('unknown layer ' + L.type); D[L.type](L); }
  return cv.toDataURL('image/png');
}

async function pageSheet(spec) {
  const load = (u) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u; });
  const wides = await Promise.all(spec.wide.map((w) => load(w.url))), talls = await Promise.all(spec.tall.map((w) => load(w.url)));
  const pad = 16, ww = 640, wh = 360, tw = 270, th = 480;
  const cols = Math.max(wides.length, 1);
  const W = Math.max(pad + cols * (ww + pad), pad + talls.length * (tw + pad) + 540);
  const H = pad + (wides.length ? wh + pad + 14 : 0) + th + pad + 40;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.fillStyle = '#18161a'; g.fillRect(0, 0, W, H);
  g.font = '600 15px "Helvetica Neue", Arial'; g.fillStyle = '#bbb';
  wides.forEach((im, i) => { g.drawImage(im, pad + i * (ww + pad), pad, ww, wh); g.fillText(spec.wide[i].label, pad + i * (ww + pad), pad + wh + 18); });
  const y = pad + (wides.length ? wh + pad + 14 : 0);
  talls.forEach((im, i) => { g.drawImage(im, pad + i * (tw + pad), y, tw, th); g.fillText(spec.tall[i].label, pad + i * (tw + pad), y + th + 18); });
  const x = pad + talls.length * (tw + pad) + 10;          // the 16:9 ones at YouTube's sizes: home/search 320x180, sidebar 168x94
  wides.forEach((im, i) => { g.drawImage(im, x, y + i * 160, 256, 144); g.drawImage(im, x + 272, y + i * 160, 168, 94); });
  if (wides.length) g.fillText('16:9 at YouTube sizes (256×144, 168×94)', x, y + wides.length * 160 + 4);
  return cv.toDataURL('image/png');
}

// ---------------------------------------------------------------------- JPEG under the size limit ----
function saveJpeg(pngBuf, out) {
  const tmp = out.replace(/\.jpg$/, '.tmp.png');
  fs.writeFileSync(tmp, pngBuf);
  let q = 2, size = Infinity;
  for (; q <= 12; q++) {
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-pix_fmt', 'yuvj444p', '-q:v', String(q), out]);
    size = fs.statSync(out).size;
    if (size <= MAXB) break;
  }
  fs.rmSync(tmp, { force: true });
  return { size, q };
}

// ---------------------------------------------------------------------- main ----
if (args.render) await renderStills();
const probe = loadProbe();
const browser = await chrome(false);
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'log') console.log('  page: ' + m.text().slice(0, 400)); });
page.on('pageerror', (e) => console.log('  page error: ' + String(e.stack || e).slice(0, 800)));
await page.setContent('<!doctype html><html><body style="margin:0;background:#000"></body></html>');
const made = { tall: [], wide: [] };
let skipped = 0;
for (const id of want) {
  const P = PRESETS[id];
  for (const kind of kinds) {
    const slots = {}, images = {};
    let missing = null;
    for (const [k, S] of Object.entries(P.slots)) {
      const r = resolveSlot(S, kind, probe);
      if (!r) { missing = `${id}.${k}: no ${fname(frameOf(S.t))} (t=${S.t}) in ${path.relative(FILM, SRC)} or ${path.relative(FILM, FRAMES)}: run with --render, or --test, or --${id}.${k}=<png>`; break; }
      slots[k] = r;
      images[k] = `data:image/${/\.jpe?g$/i.test(r.file) ? 'jpeg' : 'png'};base64,${fs.readFileSync(r.file).toString('base64')}`;
    }
    if (missing) { console.log('SKIP ' + missing); skipped++; continue; }
    const [W, H] = SIZES[kind];
    const spec = { W, H, fonts, images, slots: Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, { ...v, file: undefined }])), layers: layout(id, kind, slots, P) };
    const t0 = Date.now();
    const url = await page.evaluate(pageCompose, spec);
    const out = path.join(OUT, `${id}-${P.name}-${kind}.jpg`);
    const { size, q } = saveJpeg(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'), out);
    console.log(`${path.relative(FILM, out)}  ${W}x${H}  ${(size / 1e6).toFixed(2)} MB (q${q})  ${Date.now() - t0} ms  <- ${Object.values(slots).map((s) => `${path.relative(FILM, s.file)}${s.probed ? ' [probed]' : ''}`).join(' + ')}`);
    if (size > MAXB) console.log(`  WARNING: over ${MAXB} bytes`);
    made[kind].push({ label: `${id}-${P.name}-${kind}`, url: `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}` });
  }
}
if (!args['no-sheet'] && (made.tall.length || made.wide.length)) {
  const url = await page.evaluate(pageSheet, made);
  const tmp = path.join(OUT, 'sheet.tmp.png');
  fs.writeFileSync(tmp, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-q:v', '3', path.join(OUT, 'sheet.jpg')]);
  fs.rmSync(tmp, { force: true });
  console.log('SHEET ' + path.relative(FILM, path.join(OUT, 'sheet.jpg')));
}
await browser.close();
process.exit(skipped && !made.tall.length && !made.wide.length ? 2 : 0);