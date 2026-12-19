#!/usr/bin/env node
// Draws frames of the film (or of one shot) to out/. See README.md.
//   node render.mjs --shot=palm --t=4.4,5,6.2 --scale=.5 --samples=2 --sheet --out=out/me/a
//   node render.mjs --samples=12 --workers=3 --png --out=out/sequence          (the whole film)
// --pick=street:street_b  use src/shots/street_b.js for the "street" slot
// --over=fx,title         overlays to load (default: all for the whole film, none with --shot)
// --test=NAME             load src/shots/NAME.js as the only shot, on the whole clock, as slot "palm"
import { build } from 'esbuild';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, existsSync, statSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { shots, overlays, fps, duration } from './src/story.js';

const root = fileURLToPath(new URL('.', import.meta.url));
process.chdir(root);
const args = Object.fromEntries(process.argv.slice(2).map(x => {
  const [k, ...v] = x.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : '1'];
}));
const out = path.resolve(args.out || 'out/preview');
const scratch = path.resolve(`out/job-${process.pid}`);
mkdirSync(out, {recursive: true});
mkdirSync(scratch, {recursive: true});
process.on('exit', () => rmSync(scratch, {recursive: true, force: true}));
const bin = path.resolve('out/eyes-draw');
if (!existsSync(bin) || statSync(bin).mtimeMs < statSync('tools/Frames.swift').mtimeMs) {
  execFileSync('swiftc', ['-parse-as-library', 'tools/Frames.swift', '-o', `${scratch}/Frames`], {stdio: 'inherit'});
  renameSync(`${scratch}/Frames`, bin);
}
const size = +(args.scale || 1), format = args.png ? 'png' : 'jpg';
const outputFile = f => path.join(out, `f${String(f).padStart(5, '0')}.${format}`);
const job = {w: 2*Math.round(540*size), h: 2*Math.round(960*size), fps, format,
  samples: +(args.samples || 1), quality: +(args.quality || .96), raw: !!args.raw, strict: !!(args.shot || args.test || args.strict)};
const positive = x => Number.isSafeInteger(+x) && +x > 0;
if (!positive(job.w) || !positive(args.workers || 1) || !positive(args.step || 1) || !positive(job.samples))
  throw Error('Invalid resolution, samples, workers or step');
const safe = n => { if (!/^[a-z0-9_]+$/i.test(n)) throw Error(`bad name ${n}`); return n; };
const pick = Object.fromEntries((args.pick || '').split(',').filter(Boolean).map(p => p.split(':').map(safe)));
let wanted = [...new Set(shots.map(s => s.mod))];
const only = args.shot ? shots.filter(s => s.name === args.shot || s.mod === args.shot) : null;
if (args.shot && !only.length) throw Error(`No shot called ${args.shot}`);
if (only) wanted = [...new Set(only.map(s => s.mod))];
if (args.test) wanted = ['palm'], pick.palm = safe(args.test);
wanted = wanted.filter(m => existsSync(`src/shots/${pick[m] || m}.js`) || (args.shot || args.test ? (() => { throw Error(`src/shots/${pick[m] || m}.js not found`); })() : false));
const overs = (args.over !== undefined ? args.over.split(',').filter(Boolean) : (args.shot || args.test ? [] : overlays))
  .map(safe).filter(o => existsSync(`src/over/${pick[o] || o}.js`));
let frames;
if (args.t) frames = args.t.split(',').map(t => Math.round(+t*fps));
else if (args.frames) frames = args.frames.split(',').map(Number);
else {
  let first = 0, last = duration*fps - 1;
  if (only) first = Math.round(only[0].t0*fps), last = Math.round(only.at(-1).t1*fps) - 1;
  if (args.range) [first, last] = args.range.split('-').map(Number);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 0 || first > last)
    throw Error('Use --range=FIRST-LAST (inclusive, zero-based)');
  frames = [];
  for (let i = first; i <= last; i += Number(args.step || 1)) frames.push(i);
}
if (frames.some(f => !Number.isSafeInteger(f) || f < 0)) throw Error('Invalid frame number');
if (args.resume) frames = frames.filter(f => !existsSync(outputFile(f)));
if (!frames.length) process.exit(0);
const bundle = `${scratch}/draw.js`;
const patchClock = args.test ? `import {shots} from './src/story.js'; shots.length=0; shots.push({name:'test',mod:'palm',t0:0,t1:1e9});` : '';
await build({
  stdin: {contents: `import init from './src/screen.js'; import {makeFilm} from './src/film.js'; ${patchClock}
    ${wanted.map((m, i) => `import * as s${i} from './src/shots/${pick[m] || m}.js';`).join('\n')}
    ${overs.map((m, i) => `import * as o${i} from './src/over/${pick[m] || m}.js';`).join('\n')}
    export const initFilm = job => init(job, makeFilm({${wanted.map((m, i) => `'${m}':s${i}`)}}, {${overs.map((m, i) => `'${m}':o${i}`)}}));`,
    resolveDir: root},
  outfile: bundle, bundle: true, format: 'iife', globalName: 'FF', target: 'es2022',
  loader: {'.png': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl'}, legalComments: 'none', logLevel: 'error',
});
const n = Math.min(+(args.workers || 1), frames.length);
await Promise.all(Array.from({length: n}, (_, i) => new Promise((resolve, reject) => {
  const req = `${scratch}/req-${i}.json`;
  writeFileSync(req, JSON.stringify({...job, frames: frames.filter((_, j) => j % n === i)}));
  const worker = spawn(bin, [bundle, req, out], {stdio: 'inherit'});
  worker.on('exit', c => c === 0 ? resolve() : reject(Error(`Renderer exited: ${c}`)));
  worker.on('error', reject);
})));
if (args.sheet) {
  const files = frames.map(f => `file '${outputFile(f).replaceAll("'", "'\\''")}'`).join('\n');
  writeFileSync(`${scratch}/sheet.txt`, files);
  const cols = Math.min(frames.length, +args.cols || 5);
  const tw = +args.tw || 360;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${scratch}/sheet.txt`,
    '-vf', `scale=${tw}:-2:flags=lanczos,tile=${cols}x${Math.ceil(frames.length/cols)}:padding=4`,
    '-q:v', '2', '-frames:v', '1', path.join(out, 'sheet.jpg')], {stdio: 'inherit'});
  console.log(path.join(out, 'sheet.jpg'));
}
