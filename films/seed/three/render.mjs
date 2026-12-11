// Draws frames of the film to PNG files. The page (index.html) builds the film with Three.js; this script opens it in
// Chrome without a window, asks for one frame at a time and saves what the canvas shows.
//   node render.mjs --frames=1,300,900 --out=out/stills            a few stills
//   node render.mjs --t=12.2 --out=out/stills                       the frame at a film time (seconds)
//   node render.mjs --scale=0.5 --samples=4 --out=out/preview       the whole film, small and quick
//   node render.mjs --out=out/frames --resume                       the whole film, full quality (skips frames already there)
// Options: --range=a-b  --step=n  --samples=n (sub-frames blended per frame)  --scale=f  --jpeg  --workers=n
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);                       // films/seed: the page also reads ../assets and ../out
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const FPS = 24, TOTAL = 2160;
const scale = Number(args.scale ?? 1);
const W = Math.round(1920 * scale / 2) * 2, H = Math.round(818 * scale / 2) * 2;
const samples = Number(args.samples ?? 16);
const outDir = path.resolve(HERE, args.out ?? 'out/stills');
const ext = args.jpeg ? 'jpg' : 'png';
fs.mkdirSync(outDir, { recursive: true });

let frames;
if (args.frames) frames = args.frames.split(',').map(Number);
else if (args.t) frames = args.t.split(',').map((t) => Math.round(Number(t) * FPS) + 1);
else { const [a, b] = (args.range ?? `1-${TOTAL}`).split('-').map(Number); frames = []; for (let f = a; f <= b; f += Number(args.step ?? 1)) frames.push(f); }
const name = (f) => path.join(outDir, `f${String(f).padStart(5, '0')}.${ext}`);
if (args.resume) frames = frames.filter((f) => !fs.existsSync(name(f)));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/three/index.html`;

const workers = Math.max(1, Math.min(Number(args.workers ?? 1), frames.length));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const t0 = Date.now();
let done = 0, failed = false;

async function work(list, id) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning' || t.startsWith('[film]')) console.log(`  page ${m.type()}: ${t.slice(0, 1800)}`); });
  page.on('pageerror', (e) => { console.log('  page error:', String(e.stack || e).slice(0, 1800)); failed = true; });
  await page.goto(`${base}?render=1&w=${W}&h=${H}${args.look ? `&look=${args.look}` : ''}`);
  await page.waitForFunction(() => window.film && (window.film.ready || window.film.error), null, { timeout: 180000 });
  const info = await page.evaluate(() => ({ error: window.film.error || null, gpu: window.film.gpu, build: window.film.buildSeconds }));
  if (info.error) { console.log('film failed to build:', info.error); failed = true; return; }
  if (id === 0) console.log(`gpu: ${info.gpu} | built in ${info.build}s | ${W}x${H}, ${samples} samples, ${frames.length} frames, ${workers} worker(s)`);
  for (const f of list) {
    if (failed) return;
    const data = await page.evaluate(async ([f, s, jpeg]) => { await window.film.renderFrame(f, s); return window.film.canvas.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.95); }, [f, samples, !!args.jpeg]);
    fs.writeFileSync(name(f), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    done++;
    if (frames.length <= 12 || done % 24 === 0 || done === frames.length) console.log(`FRAME ${f}  (${done}/${frames.length})  ${((Date.now() - t0) / 1000 / done).toFixed(2)} s/frame`);
  }
  await page.close();
}
const lists = Array.from({ length: workers }, () => []);
frames.forEach((f, i) => lists[i % workers].push(f));
await Promise.all(lists.map((l, i) => work(l, i)));
await browser.close();
server.close();
console.log(failed ? 'FAILED' : `DONE ${frames.length} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${path.relative(HERE, outDir)}`);
process.exit(failed ? 1 : 0);