#!/usr/bin/env node
import { build } from 'esbuild';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, existsSync, statSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
process.chdir(root);
const args = Object.fromEntries(process.argv.slice(2).map(x => {
  const [k, v] = x.replace(/^--/, '').split('=');
  return [k, v ?? '1'];
}));
const out = path.resolve(args.out || 'out/preview');
const scratch = path.resolve(`out/job-${process.pid}`);
mkdirSync(out, {recursive: true});
mkdirSync(scratch, {recursive: true});
process.on('exit', () => rmSync(scratch, {recursive: true, force: true}));
// Keep the executable distinct from an output folder called "frames" on APFS.
const bin = path.resolve('out/freefall-draw');
if (!existsSync(bin) || statSync(bin).mtimeMs < statSync('tools/Frames.swift').mtimeMs) {
  execFileSync('swiftc', ['-parse-as-library', 'tools/Frames.swift', '-o', `${scratch}/Frames`], {stdio: 'inherit'});
  renameSync(`${scratch}/Frames`, bin);
}
const fps = 30, size = +(args.scale || 1),format=args.png?'png':'jpg';
const outputFile=f=>path.join(out,`f${String(f).padStart(5,'0')}.${format}`);
const job = {w:2*Math.round(540*size), h:2*Math.round(960*size), fps,
  format,samples:+(args.samples || 1), quality:+(args.quality || .98),
  ink:+(args.ink ?? 1), test:args.test || '', raw:!!args.raw};
const positive=x=>Number.isSafeInteger(+x)&&+x>0;
if (!positive(job.w)||!positive(job.h)||!positive(args.workers||1)||!positive(args.step||1)||
    !positive(job.samples)) throw Error('Invalid resolution, samples, workers or step');
let frames;
if (args.t) frames = args.t.split(',').map(t => Math.round(+t*fps));
else if (args.frames) frames = args.frames.split(',').map(Number);
else {
  const [first,last] = (args.range || '0-1799').split('-').map(Number);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first<0 || first>last)
    throw Error('Use --range=FIRST-LAST (inclusive, zero-based)');
  frames=[];
  for(let i=first;i<=last;i+=Number(args.step || 1)) frames.push(i);
}
if (frames.some(f=>!Number.isSafeInteger(f)||f<0)) throw Error('Invalid frame number');
if (args.resume) frames=frames.filter(f=>!existsSync(outputFile(f)));
if (!frames.length) process.exit(0);
if (args.test && !/^[a-z0-9_-]+$/i.test(args.test)) throw Error('invalid test name');
const bundle = `${scratch}/draw.js`;
await build({
  stdin:{contents:`import * as film from '${args.test ? './tests/'+args.test : './src/film'}.js';
    import init from './src/screen.js'; export const initFilm = job => init(job,film)`, resolveDir:root},
  outfile:bundle, bundle:true, format:'iife', globalName:'FF', target:'es2022',
  loader:{'.png':'dataurl', '.jpg':'dataurl', '.woff2':'dataurl'}, legalComments:'none',
});
const n = Math.min(+(args.workers || 1),frames.length);
await Promise.all(Array.from({length:n}, (_, i)=>new Promise((resolve,reject)=>{
  const req = `${scratch}/req-${i}.json`;
  writeFileSync(req, JSON.stringify({...job,frames:frames.filter((_,j)=>j%n===i)}));
  const worker=spawn(bin,[bundle,req,out],{stdio:'inherit'});
  worker.on('exit', c=>c===0 ? resolve() : reject(Error(`Renderer exited: ${c}`)));
  worker.on('error',reject);
})));
if (args.sheet) {
  const files=frames.map(f=>`file '${outputFile(f).replaceAll("'","'\\''")}'`).join('\n');
  writeFileSync(`${scratch}/sheet.txt`,files);
  const cols = Math.min(frames.length,+args.cols || 5);
  const tw = +args.tw || 270;
  execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',`${scratch}/sheet.txt`,
    '-vf',`scale=${tw}:-2:flags=lanczos,tile=${cols}x${Math.ceil(frames.length/cols)}:padding=3`,
    '-q:v','2','-frames:v','1',path.join(out,'sheet.jpg')],{stdio:'inherit'});
}
