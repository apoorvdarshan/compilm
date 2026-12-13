#!/usr/bin/env node
// …anyway: is a folder of rendered frames complete and sound?
//   node tools/frames.mjs out/frames [--range=1-630] [--w=1080 --h=1920] [--quiet] [--json] [--leading]
// Every frame f00001.png … f00630.png must be there, each a whole PNG (signature, IHDR … IEND), all of one size.
// Frames far smaller than the rest are listed (an empty or cut-off frame, or simply a flat end card: look at them).
// Exit 0 = complete, 2 = frames missing, 1 = broken frames or mixed sizes.
// --leading prints how many frames there are from the first one on without a gap (what ffmpeg's f%05d.png reads).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const frameName = (f) => `f${String(f).padStart(5, '0')}.png`;

/** "1-60, 62, 64-630" */
export function spans(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    let j = i;
    while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++;
    out.push(i === j ? String(list[i]) : `${list[i]}-${list[j]}`);
    i = j;
  }
  return out.join(', ');
}

export function scanFrames(dir, { a = 1, b = 630, w = null, h = null } = {}) {
  const res = { dir, range: [a, b], expected: b - a + 1, found: 0, missing: [], bad: [], small: [], dims: null, mixedDims: null,
    colorTypes: {}, bytes: 0, medianBytes: 0, extra: 0, leading: 0, ok: false };
  if (!fs.existsSync(dir)) { for (let f = a; f <= b; f++) res.missing.push(f); res.error = 'no such folder'; return res; }
  const names = new Set(fs.readdirSync(dir).filter((n) => /^f\d{5}\.png$/.test(n)));
  const sizes = {}, lens = [];
  const head = Buffer.alloc(33), tail = Buffer.alloc(12);
  for (let f = a; f <= b; f++) {
    const n = frameName(f);
    if (!names.has(n)) { res.missing.push(f); continue; }
    names.delete(n);
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    res.bytes += st.size;
    if (st.size < 70) { res.bad.push(f); continue; }
    const fd = fs.openSync(p, 'r');
    fs.readSync(fd, head, 0, 33, 0);
    fs.readSync(fd, tail, 0, 12, st.size - 12);
    fs.closeSync(fd);
    const sigOk = head.readUInt32BE(0) === 0x89504e47 && head.readUInt32BE(4) === 0x0d0a1a0a && head.toString('latin1', 12, 16) === 'IHDR';
    const endOk = tail.toString('latin1', 4, 8) === 'IEND';
    if (!sigOk || !endOk) { res.bad.push(f); continue; }
    const k = head.readUInt32BE(16) + 'x' + head.readUInt32BE(20);
    sizes[k] = (sizes[k] ?? 0) + 1;
    const ct = { 0: 'gray', 2: 'RGB', 3: 'indexed', 4: 'gray+alpha', 6: 'RGBA' }[head[25]] ?? String(head[25]);
    res.colorTypes[ct] = (res.colorTypes[ct] ?? 0) + 1;
    lens.push([f, st.size]);
  }
  res.extra = names.size;
  res.found = lens.length;
  const sorted = lens.map((x) => x[1]).sort((x, y) => x - y);
  res.medianBytes = sorted.length ? sorted[sorted.length >> 1] : 0;
  res.small = lens.filter(([, s]) => s < res.medianBytes * 0.2).map(([f]) => f);
  const dims = Object.keys(sizes);
  if (dims.length === 1) res.dims = dims[0];
  if (dims.length > 1) res.mixedDims = sizes;
  res.wrongDims = !!(w && h && dims.some((d) => d !== w + 'x' + h));
  const good = new Set(lens.map(([f]) => f));
  while (good.has(a + res.leading)) res.leading++;
  res.ok = !res.missing.length && !res.bad.length && dims.length === 1 && !res.wrongDims;
  return res;
}

export function describe(r) {
  const gb = r.bytes >= 1e9 ? (r.bytes / 1e9).toFixed(2) + ' GB' : Math.round(r.bytes / 1e6) + ' MB';
  const parts = [`${path.relative(process.cwd(), r.dir) || '.'}: ${r.found}/${r.expected} frames`];
  if (r.dims) parts.push(r.dims + ' ' + Object.keys(r.colorTypes).join('/'));
  parts.push(gb);
  if (r.error) parts.push(r.error);
  if (r.missing.length && !r.error) parts.push('missing ' + spans(r.missing));
  if (r.bad.length) parts.push('BROKEN (cut off or not PNG) ' + spans(r.bad));
  if (r.mixedDims) parts.push('MIXED SIZES ' + JSON.stringify(r.mixedDims));
  if (r.wrongDims) parts.push('WRONG SIZE');
  if (r.small.length) parts.push('much smaller than the rest: ' + spans(r.small));
  if (r.extra) parts.push(r.extra + ' more outside the range');
  return parts.join(' | ');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = Object.fromEntries(process.argv.slice(3).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
  const dir = path.resolve(process.argv[2] ?? 'out/frames');
  const [a, b] = (args.range ?? '1-630').split('-').map(Number);
  const r = scanFrames(dir, { a, b, w: args.w ? Number(args.w) : null, h: args.h ? Number(args.h) : null });
  if (args.leading) { console.log(r.leading); process.exit(0); }
  if (args.json) console.log(JSON.stringify(r));
  else if (!(args.quiet && r.ok)) console.log(describe(r));
  process.exit(r.bad.length || r.mixedDims || r.wrongDims ? 1 : r.missing.length ? 2 : 0);
}
