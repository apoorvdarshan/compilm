// Draws frames of the film to PNG files. The page (index.html) builds the film with Three.js; this script opens it in
// Chrome without a window, asks for one frame at a time and saves what the canvas shows.
//   node render.mjs --t=1.5,8.4 --out=out/stills                    stills at film times (seconds)
//   node render.mjs --frames=1,300 --out=out/stills                 stills by frame number (1 = first)
//   node render.mjs --test=ape --t=5,9 --scale=0.5 --out=out/ape    a module's own test scene (tests/ape.js)
//   node render.mjs --scale=0.5 --samples=2 --out=out/preview       the whole film, small and quick
//   node render.mjs --samples=4 --out=out/frames --resume           the whole film, full quality
//   node render.mjs --with=far,haze --pick=ape:ape_b --t=6 --out=out/try    the film with opt-in modules / an alternative take
// Options: --range=a-b  --step=n  --samples=n (sub-frames blended per frame, motion blur)  --scale=f  --wide (1920x1080)
//          --jpeg  --workers=n  --sheet (also write a contact sheet out/<dir>/sheet.jpg)
// At most SLOTS renders run at once on this machine (other callers wait for a free slot).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = HERE;
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const ST = await import('./src/story.js');
const FPS = ST.FPS, TOTAL = ST.FRAMES;
const scale = Number(args.scale ?? 1);
const baseW = args.wide ? 1920 : Number(args.w ?? 1080), baseH = args.wide ? 1080 : Number(args.h ?? 1920);
const W = Math.round(baseW * scale / 2) * 2, H = Math.round(baseH * scale / 2) * 2;
const samples = Number(args.samples ?? 1);
const outDir = path.resolve(HERE, args.out ?? 'out/stills');
const ext = args.jpeg ? 'jpg' : 'png';
fs.mkdirSync(outDir, { recursive: true });

let frames;
if (args.frames) frames = args.frames.split(',').map(Number);
else if (args.t) frames = args.t.split(',').map((t) => Math.round(Number(t) * FPS) + 1);
else { const [a, b] = (args.range ?? `1-${TOTAL}`).split('-').map(Number); frames = []; for (let f = a; f <= b; f += Number(args.step ?? 1)) frames.push(f); }
const name = (f) => path.join(outDir, `f${String(f).padStart(5, '0')}.${ext}`);
if (args.resume) frames = frames.filter((f) => !fs.existsSync(name(f)));

// ---- a machine-wide limit on concurrent renders (many agents share one GPU) ----
const SLOTS = Number(process.env.RENDER_SLOTS ?? 10);
const slotDir = path.join(HERE, '.render-slots');
fs.mkdirSync(slotDir, { recursive: true });
let mySlot = null;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (let waited = 0; mySlot === null; waited++) {
  for (let i = 0; i < SLOTS && mySlot === null; i++) {
    const p = path.join(slotDir, `slot${i}`);
    try { fs.mkdirSync(p); fs.writeFileSync(path.join(p, 'pid'), String(process.pid)); mySlot = p; }
    catch { try { const pid = Number(fs.readFileSync(path.join(p, 'pid'), 'utf8')); if (!alive(pid)) fs.rmSync(p, { recursive: true, force: true }); } catch { /* being created */ } }
  }
  if (mySlot === null) { if (waited % 20 === 0) console.log('waiting for a free render slot...'); await new Promise((r) => setTimeout(r, 1500)); }
}
const release = () => { try { fs.rmSync(mySlot, { recursive: true, force: true }); } catch { /* gone */ } };
process.on('exit', release); process.on('SIGINT', () => { release(); process.exit(130); }); process.on('SIGTERM', () => { release(); process.exit(143); });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;

const workers = Math.max(1, Math.min(Number(args.workers ?? 1), frames.length));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-swiftshader'] });
const t0 = Date.now();
let done = 0, failed = false;

async function work(list, id) {
  const page = await browser.newPage({ viewport: { width: Math.min(W, 1920), height: Math.min(H, 1920) }, deviceScaleFactor: 1 });
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning' || t.startsWith('[film]') || t.startsWith('[test]')) console.log(`  page ${m.type()}: ${t.slice(0, 2400)}`); });
  page.on('pageerror', (e) => { console.log('  page error:', String(e.stack || e).slice(0, 2400)); failed = true; });
  const q = `?render=1&w=${W}&h=${H}${args.test ? `&test=${args.test}` : ''}${args.only ? `&only=${args.only}` : ''}${args.with ? `&with=${args.with}` : ''}${args.pick ? `&pick=${args.pick}` : ''}`;  await page.goto(base + q);
  await page.waitForFunction(() => window.film && (window.film.ready || window.film.error), null, { timeout: 300000 });
  const info = await page.evaluate(() => ({ error: window.film.error || null, gpu: window.film.gpu, build: window.film.buildSeconds, status: window.film.status }));
  if (info.error) { console.log('film failed to build:', info.error); failed = true; return; }
  if (id === 0) {
    console.log(`gpu: ${info.gpu} | built in ${info.build}s | ${W}x${H}, ${samples} samples, ${frames.length} frames, ${workers} worker(s)`);
    if (info.status) console.log('modules: ' + Object.entries(info.status).map(([k, v]) => `${k}:${v}`).join('  '));
  }
  for (const f of list) {
    if (failed) return;
    const data = await page.evaluate(async ([f, s, jpeg]) => { await window.film.renderFrame(f, s); return window.film.canvas.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.95); }, [f, samples, !!args.jpeg]);
    fs.writeFileSync(name(f), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    done++;
    if (frames.length <= 12 || done % 30 === 0 || done === frames.length) console.log(`FRAME ${f}  (${done}/${frames.length})  ${((Date.now() - t0) / 1000 / done).toFixed(2)} s/frame`);
  }
  await page.close();
}
const lists = Array.from({ length: workers }, () => []);
frames.forEach((f, i) => lists[i % workers].push(f));
await Promise.all(lists.map((l, i) => work(l, i)));
await browser.close();
server.close();
if (args.sheet && !failed && frames.length > 1) {
  const cols = frames.length <= 4 ? frames.length : frames.length <= 9 ? 3 : 4, rows = Math.ceil(frames.length / cols);
  const tw = Math.round(W > H ? 640 : 360);
  try { execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-pattern_type', 'glob', '-i', path.join(outDir, `f*.${ext}`), '-vf', `scale=${tw}:-2,tile=${cols}x${rows}:padding=4`, '-frames:v', '1', path.join(outDir, 'sheet.jpg')]); console.log('SHEET ' + path.join(outDir, 'sheet.jpg')); } catch (e) { console.log('sheet failed: ' + e.message); }
}
console.log(failed ? 'FAILED' : `DONE ${frames.length} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${path.relative(HERE, outDir)}`);
release();
process.exit(failed ? 1 : 0);