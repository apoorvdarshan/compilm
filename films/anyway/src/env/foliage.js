// src/env/foliage.js — trees and plants for the city, street and shore modules ("…anyway").
//
// API (stable — other modules import it):
//   makeTree({ kind, height, seed, detail, tint })                 -> THREE.Group, origin at the trunk base, real metres
//   makeBush({ kind, size, seed, detail, tint, color, potColor, plant }) -> THREE.Group, origin on the ground
//   scatter(list, opts)                                            -> THREE.Group of InstancedMeshes (thousands of items OK)
//   setWind({ t, power, center, breeze, auto })                    -> optional manual wind driver (see WIND)
//
// KINDS
//   trees (height = metres to the crown top)
//     'broadleaf'  lush summer garden tree: forked trunk, layered overhanging leaf clumps, dark interior      (default 8)
//     'pine'       Japanese black pine (kuromatsu): leaning twisted trunk, sculpted flat cloud pads          (default 5)
//     'street'     zelkova-like street tree: short trunk, vase of up-swept limbs, airy umbrella crown        (default 10)
//   plants (size = metres, about the overall height)
//     'bush'       rounded clipped shrub (azalea / privet)                                                     (default 1.2)
//     'hydrangea'  leafy mound with mophead flower balls                                                      (default 1.0)
//     'potted'     pot (terracotta / cement / glazed) + plant: shrub ball, strap-leaf fan, young tree, flowers (default 0.8)
//     'weeds'      grass + weed tuft for wall bases, kerbs and cracks                                         (default 0.35)
//
// OPTIONS (makeTree / makeBush / scatter items)
//   seed      number: picks the shape. makeTree/makeBush build a unique shape per seed (cached); scatter() maps each seed
//             onto one of opts.variants shared prototypes, then varies rotation, size and colour per instance.
//   detail    'high' (default) | 'low' (≈45 % of the leaf cards, bigger cards — far away or huge scatters)
//   tint      leaf colour multiplier (hex | '#rrggbb' | THREE.Color | [r,g,b] sRGB). Default: subtle per-seed hue/value shift
//   color     flower colour: 'blue' | 'purple' | 'pink' | 'white' | 'red' | 'orange' | 'magenta' | 'yellow' | hex | [r,g,b]
//             (hydrangea default by seed: blue / purple / pink; potted flowers: red / pink / white / orange / magenta)
//   potColor  'terracotta' | 'cement' | 'glazed' | 'glazedBlue' | 'dark' | hex   (potted; default by seed, mostly terracotta)
//   plant     'shrub' | 'strap' | 'tree' | 'flowers'   (potted, makeBush only; default by seed)
// scatter(list, opts)
//   list item: { kind, x, y = 0, z, height | size, seed, rotY (radians; default random by seed), tint, color, potColor,
//                lod (0 high / 1 low, overrides opts.detail) }
//   opts:      { variants: 4, detail: 'high', castShadow: true, receiveShadow: true }
//   One InstancedMesh per kind × variant × part (wood / leaf / flower / pot): a 5000-item scatter is ~60 draw calls.
//
// LOOK: alpha-tested leaf-cluster cards painted on a procedural canvas atlas (two-tone anime leaves, twigs, needles,
// florets), crown-bent normals so each crown shades as one soft volume with layered clumps, baked AO (dark crown
// interiors and clump undersides), sun translucency (back-lit leaves glow chartreuse/gold at magic hour), per-instance
// hue variation, alpha-to-coverage edges (MSAA) + a mip coverage boost so far trees keep their density.
// WIND: every foliage mesh reads window.film.S (t, power) before it draws and before the shadow pass: a gentle sea
// breeze, plus the ape's aura blast (S.power) bending trees away from LAYOUT.ape. A pure function of film time.
import * as THREE from 'three';
import { LAYOUT } from '../story.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
function rng(seed) {
  let a = (Math.imul(Math.floor(seed) ^ 0x5bd1e995, 2654435761) ^ Math.floor(((seed % 1) + 1) * 1e7)) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function randDir(R) { const z = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - z * z); return v3(r * Math.cos(a), z, r * Math.sin(a)); }
const spline = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);

export const TREE_KINDS = ['broadleaf', 'pine', 'street'];
export const PLANT_KINDS = ['bush', 'hydrangea', 'potted', 'weeds'];
export const REF = { broadleaf: 8, pine: 5, street: 10, bush: 1.2, hydrangea: 1.0, potted: 0.8, weeds: 0.35 };

// ------------------------------------------------------------------------------------------------ wind
const WIND = { fTime: { value: 0 }, fPower: { value: 0 }, fBlast: { value: v3(...LAYOUT.ape) }, fBreeze: { value: 1 } };
let windManual = false;
export function setWind(o = {}) {
  if (o.auto) { windManual = false; return; }
  windManual = true;
  if (o.t !== undefined) WIND.fTime.value = o.t;
  if (o.power !== undefined) WIND.fPower.value = o.power;
  if (o.center) WIND.fBlast.value.set(o.center[0], o.center[1], o.center[2]);
  if (o.breeze !== undefined) WIND.fBreeze.value = o.breeze;
}
function syncWind() {
  if (windManual) return;
  const S = globalThis.film?.S;
  if (S) { WIND.fTime.value = S.t ?? 0; WIND.fPower.value = S.power ?? 0; }
}

const VS_HEAD = /* glsl */`
uniform float fTime;
uniform float fPower;
uniform vec3 fBlast;
uniform float fBreeze;
attribute vec3 aWind;
`;
// aWind.x = bend (object units, grows with height²), aWind.y = flutter amplitude (object units), aWind.z = phase
const VS_WIND = /* glsl */`
{
  mat4 fM = modelMatrix;
  #ifdef USE_INSTANCING
    fM = modelMatrix * instanceMatrix;
  #endif
  vec3 fBase = fM[3].xyz;
  mat3 fR = mat3(fM);
  float fS = max(length(fR[0]), 1e-4);
  float fPh = fBase.x * 0.071 + fBase.z * 0.053;
  float fGust = 0.55 + 0.45 * sin(fTime * 0.47 + fPh * 0.7);
  float fBr = (sin(fTime * 1.13 + fPh) * 0.65 + sin(fTime * 2.31 + fPh * 1.9) * 0.35) * fGust * fBreeze;
  vec3 fDir = vec3(0.25, 0.0, 1.0) * (0.004 + 0.011 * fBr) * fBreeze;
  vec2 fAw = fBase.xz - fBlast.xz;
  float fD = length(fAw);
  float fK = fPower / (1.0 + fD * fD / 40000.0);
  fDir += vec3(fAw.x, 0.0, fAw.y) / max(fD, 1.0) * fK * (0.10 + 0.04 * sin(fTime * 10.0 + fPh * 3.0));
  vec3 fObj = (transpose(fR) * fDir) / fS;
  transformed += fObj * aWind.x;
  transformed.y -= dot(fObj, fObj) * aWind.x * 0.5;
  float fFl = sin(fTime * (5.0 + 5.0 * fK) + aWind.z * 6.2831 + fPh * 2.0) + 0.5 * sin(fTime * 9.7 + aWind.z * 17.0);
  transformed += normal * fFl * aWind.y * (1.0 + 5.0 * fK);
}
`;
function injectWind(sh) {
  Object.assign(sh.uniforms, WIND);
  sh.vertexShader = VS_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VS_WIND);
}

// ------------------------------------------------------------------------------------------------ textures
const hsl = (h, s, l, a = 1) => `hsla(${(((h % 360) + 360) % 360).toFixed(1)},${clamp(s, 0, 100).toFixed(1)}%,${clamp(l, 0, 100).toFixed(1)}%,${a})`;

function leafShape(g, len, wid, shape) {
  g.beginPath(); g.moveTo(0, 0);
  if (shape === 'serrate') {
    const n = 8, pts = [];
    for (let i = 1; i <= 2 * n; i++) { const t = i / (2 * n); const w = wid * Math.pow(Math.sin(Math.PI * Math.min(t, 0.985)), 0.7) * (1 - 0.3 * t) * (i % 2 ? 1.0 : 0.84); pts.push([len * t, -w]); }
    for (const p of pts) g.lineTo(p[0], p[1]);
    for (let i = pts.length - 2; i >= 0; i--) g.lineTo(pts[i][0], -pts[i][1]);
  } else if (shape === 'round') {
    g.bezierCurveTo(len * 0.02, -wid * 1.3, len * 0.9, -wid * 1.2, len, 0); g.bezierCurveTo(len * 0.9, wid * 1.2, len * 0.02, wid * 1.3, 0, 0);
  } else if (shape === 'lance') {
    g.bezierCurveTo(len * 0.2, -wid * 1.05, len * 0.6, -wid * 0.8, len, 0); g.bezierCurveTo(len * 0.6, wid * 0.8, len * 0.2, wid * 1.05, 0, 0);
  } else {
    g.bezierCurveTo(len * 0.1, -wid * 1.15, len * 0.62, -wid * 1.05, len, 0); g.bezierCurveTo(len * 0.62, wid * 1.05, len * 0.1, wid * 1.15, 0, 0);
  }
  g.closePath();
}

// one painted leaf: two-tone split along the midrib, darker base, light tip, midrib, optional veins and gloss, ink edge
function paintLeaf(g, x, y, ang, len, wid, h, s, l, o = {}) {
  g.save(); g.translate(x, y); g.rotate(ang);
  if (o.stalk !== false) { g.strokeStyle = hsl(h + 18, s * 0.5, l * 0.6); g.lineWidth = Math.max(1, wid * 0.16); g.beginPath(); g.moveTo(-len * 0.2, 0); g.lineTo(len * 0.05, 0); g.stroke(); }
  leafShape(g, len, wid, o.shape);
  const gr = g.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, hsl(h + 6, s, l - 9)); gr.addColorStop(0.5, hsl(h, s, l)); gr.addColorStop(1, hsl(h - 7, s + 6, l + 8));
  g.fillStyle = gr; g.fill();
  g.save(); leafShape(g, len, wid, o.shape); g.clip();
  g.fillStyle = hsl(h + 14, s, Math.max(4, l - 15), 0.55);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, wid * 0.1, len * 1.05, 0); g.lineTo(len * 1.05, wid * 1.6); g.lineTo(0, wid * 1.6); g.closePath(); g.fill();
  if (o.gloss) { g.fillStyle = hsl(h - 20, s * 0.5, Math.min(94, l + 36), o.gloss); g.beginPath(); g.ellipse(len * 0.5, -wid * 0.42, len * 0.3, wid * 0.2, 0.06, 0, TAU); g.fill(); }
  g.restore();
  g.strokeStyle = hsl(h - 8, s * 0.6, Math.min(90, l + 17), 0.75); g.lineWidth = Math.max(0.7, wid * 0.08);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, wid * 0.1, len * 0.9, 0); g.stroke();
  if (o.veins) {
    g.lineWidth = Math.max(0.5, wid * 0.04); g.strokeStyle = hsl(h - 8, s * 0.6, Math.min(90, l + 12), 0.45);
    for (let k = 1; k <= o.veins; k++) {
      const t = (k / (o.veins + 1)) * 0.85, x0 = len * t, yy = wid * 0.1 * Math.sin(Math.PI * t);
      for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(x0, yy); g.quadraticCurveTo(x0 + len * 0.08, yy + sg * wid * 0.45, x0 + len * 0.16, yy + sg * wid * 0.8 * Math.sin(Math.PI * Math.min(0.95, t + 0.1))); g.stroke(); }
    }
  }
  if (o.edge !== false) { leafShape(g, len, wid, o.shape); g.strokeStyle = hsl(h + 15, s, Math.max(4, l - 26), 0.5); g.lineWidth = 1; g.stroke(); }
  g.restore();
}

// a broadleaf cluster: twigs from the bottom centre, leaves fanning outward, back leaves darker than front leaves
function paintCluster(g, ox, oy, S, R, P) {
  const cx = ox + S / 2, cy = oy + S * 0.5, by = oy + S * 0.96;
  g.lineCap = 'round';
  for (let k = 0; k < P.twigs; k++) {
    const a = -Math.PI / 2 + (R() - 0.5) * 2.2, L = S * (0.22 + 0.2 * R());
    const x0 = cx + (R() - 0.5) * S * 0.05, x1 = cx + Math.cos(a) * L, y1 = cy + Math.sin(a) * L * 0.8 + S * 0.08;
    g.strokeStyle = hsl(25, 22, 18 + 8 * R()); g.lineWidth = S * (0.009 - 0.004 * k / P.twigs);
    g.beginPath(); g.moveTo(x0, by); g.quadraticCurveTo((x0 + x1) / 2 + (R() - 0.5) * S * 0.1, (by + y1) / 2, x1, y1); g.stroke();
  }
  for (let i = 0; i < P.n; i++) {
    const t = i / P.n;
    const rr = Math.sqrt(R()) * S * P.spread, a = R() * TAU;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.92;
    const ang = Math.atan2(y - by, x - cx) + (R() - 0.5) * 1.4;
    const len = S * (P.len[0] + (P.len[1] - P.len[0]) * R()) * (0.85 + 0.25 * t);
    const l = P.light[0] + (P.light[1] - P.light[0]) * t + (R() - 0.5) * 9;
    paintLeaf(g, x, y, ang, len, len * P.wid * (0.85 + 0.3 * R()), P.hue + (R() - 0.5) * P.hueJ, P.sat + (R() - 0.5) * 10, l, { shape: P.shape, gloss: (P.gloss ?? 0) * R(), veins: P.veins });
  }
}

// zelkova-like spray: thin twigs with small serrated alternate leaves
function paintSpray(g, ox, oy, S, R, P) {
  const bx = ox + S * 0.5, by = oy + S * 0.95;
  g.lineCap = 'round';
  for (let k = 0; k < P.twigs; k++) {
    const t = k / P.twigs;
    const a = -Math.PI / 2 + (R() - 0.5) * (P.fan ?? 2.1), L = S * (0.3 + 0.13 * R());
    const x0 = bx + (R() - 0.5) * S * 0.08, y0 = by;
    const x1 = bx + Math.cos(a) * L, y1 = by + Math.sin(a) * L;
    const qx = (x0 + x1) / 2 + (R() - 0.5) * S * 0.12, qy = (y0 + y1) / 2;
    g.strokeStyle = hsl(26, 20, 22); g.lineWidth = S * 0.005; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(qx, qy, x1, y1); g.stroke();
    for (let i = 0; i < P.perTwig; i++) {
      const u = 0.22 + 0.78 * (i / (P.perTwig - 1));
      const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * qx + u * u * x1, py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * qy + u * u * y1;
      const dx = 2 * (1 - u) * (qx - x0) + 2 * u * (x1 - qx), dy = 2 * (1 - u) * (qy - y0) + 2 * u * (y1 - qy);
      const side = i % 2 ? 1 : -1, len = S * (P.len[0] + (P.len[1] - P.len[0]) * R());
      const l = P.light[0] + (P.light[1] - P.light[0]) * (0.35 * t + 0.65 * R());
      paintLeaf(g, px, py, Math.atan2(dy, dx) + side * (0.65 + 0.35 * R()), len, len * P.wid, P.hue + (R() - 0.5) * P.hueJ, P.sat + (R() - 0.5) * 8, l, { shape: 'serrate', gloss: 0.25 * R() });
    }
    paintLeaf(g, x1, y1, Math.atan2(y1 - qy, x1 - qx), S * P.len[1], S * P.len[1] * P.wid, P.hue, P.sat, P.light[1], { shape: 'serrate' });
  }
}

// black-pine needle tufts (paired needles radiating from short shoots)
function paintNeedles(g, ox, oy, S, R, P) {
  const cx = ox + S / 2, cy = oy + S / 2;
  g.lineCap = 'round';
  for (let k = 0; k < P.tufts; k++) {
    const t = k / P.tufts;
    const rr = Math.sqrt(R()) * S * 0.29, a = R() * TAU;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.85;
    const L = S * (0.075 + 0.05 * R()), nN = 30 + ((R() * 18) | 0);
    const l0 = P.light[0] + (P.light[1] - P.light[0]) * t;
    g.strokeStyle = hsl(28, 25, 20); g.lineWidth = S * 0.007; g.beginPath(); g.moveTo(x, y + L * 0.3); g.lineTo(x, y - L * 0.1); g.stroke();
    for (let j = 0; j < nN; j++) {
      const b = R() * TAU, len = L * (0.6 + 0.5 * R());
      const x1 = x + Math.cos(b) * len, y1 = y + Math.sin(b) * len * 0.8 - len * 0.18;
      const ll = l0 + (R() - 0.5) * 12;
      g.strokeStyle = hsl(P.hue + (R() - 0.5) * 14, P.sat + (R() - 0.5) * 10, ll, 1); g.lineWidth = S * (0.0045 + 0.002 * R());
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + (R() - 0.5) * 5, (y + y1) / 2 - 3, x1, y1); g.stroke();
      if (R() < 0.4) { g.strokeStyle = hsl(P.hue - 25, P.sat + 10, ll + 18, 0.9); g.lineWidth = S * 0.004; g.beginPath(); g.moveTo(x + (x1 - x) * 0.7, y + (y1 - y) * 0.7); g.lineTo(x1, y1); g.stroke(); }
    }
  }
}

function paintGrass(g, ox, oy, S, R, P) {
  const bx = ox + S / 2, by = oy + S * 0.99;
  for (let k = 0; k < P.n; k++) {
    const t = k / P.n;
    const x0 = bx + (R() - 0.5) * S * 0.28, h = S * (0.42 + 0.52 * R()), lean = (R() - 0.5) * S * 0.75, w = S * (0.011 + 0.014 * R());
    const l = P.light[0] + (P.light[1] - P.light[0]) * t + (R() - 0.5) * 8, hue = P.hue + (R() - 0.5) * 24;
    const tx = x0 + lean, ty = by - h, mx = x0 + lean * 0.25, my = by - h * 0.6;
    const gr = g.createLinearGradient(0, by, 0, ty); gr.addColorStop(0, hsl(hue + 10, P.sat * 0.8, l - 15)); gr.addColorStop(1, hsl(hue - 8, P.sat, l + 9));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - w, by); g.quadraticCurveTo(mx - w * 0.6, my, tx, ty); g.quadraticCurveTo(mx + w * 0.6, my, x0 + w, by); g.closePath(); g.fill();
  }
  for (let k = 0; k < P.seeds; k++) { // a few seed stalks
    const x0 = bx + (R() - 0.5) * S * 0.2, h = S * (0.75 + 0.2 * R()), lean = (R() - 0.5) * S * 0.4;
    g.strokeStyle = hsl(60, 30, 50); g.lineWidth = S * 0.004; g.beginPath(); g.moveTo(x0, by); g.quadraticCurveTo(x0 + lean * 0.3, by - h * 0.6, x0 + lean, by - h); g.stroke();
    g.fillStyle = hsl(48, 35, 62); g.beginPath(); g.ellipse(x0 + lean, by - h, S * 0.008, S * 0.03, lean / S, 0, TAU); g.fill();
  }
}

function paintRosette(g, ox, oy, S, R) {
  const cx = ox + S / 2, cy = oy + S / 2;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU + R() * 0.4, len = S * (0.24 + 0.14 * R());
    paintLeaf(g, cx, cy, a, len, len * 0.2, 98 + (R() - 0.5) * 16, 45, 26 + 18 * (k / 14), { shape: 'serrate', stalk: false });
  }
  for (let k = 0; k < 9; k++) { // clover trefoils
    const a = R() * TAU, r = S * (0.2 + 0.2 * R()), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    for (let j = 0; j < 3; j++) paintLeaf(g, x, y, (j / 3) * TAU + a, S * 0.05, S * 0.034, 110, 42, 36 + R() * 12, { shape: 'round', stalk: false });
  }
}

function paintFlorets(g, ox, oy, S, R, P) {
  const cx = ox + S / 2, cy = oy + S / 2;
  if (P.gap) { const gr = g.createRadialGradient(cx, cy - S * 0.08, S * 0.05, cx, cy, S * P.r * 1.05); gr.addColorStop(0, hsl(240, 12, 60)); gr.addColorStop(1, hsl(245, 15, 34)); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, S * P.r * 0.98, 0, TAU); g.fill(); }
  for (let k = 0; k < P.n; k++) {
    const t = k / P.n;
    const rr = Math.sqrt(R()) * S * P.r, a = R() * TAU;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    const pr = S * (P.size[0] + (P.size[1] - P.size[0]) * R()), rot = R() * TAU;
    const hue = P.hue + (R() - 0.5) * P.hueJ, sat = P.sat + R() * 18;
    const dome = (y - (cy - S * P.r)) / (2 * S * P.r);
    const l = P.light - (28 * dome * (1 - 0.5 * t) + (1 - t) * 14) * (P.contrast ?? 1) + (R() - 0.5) * 8;
    for (let p = 0; p < P.petals; p++) {
      const pa = rot + (p * TAU) / P.petals;
      g.fillStyle = hsl(hue, sat, l - p * 1.2);
      g.beginPath(); g.ellipse(x + Math.cos(pa) * pr * 0.72, y + Math.sin(pa) * pr * 0.72, pr * 0.74, pr * 0.55, pa, 0, TAU); g.fill();
      if (P.gap) { g.strokeStyle = hsl(hue + 10, sat + 10, l - 34, 0.35); g.lineWidth = 1; g.stroke(); }
    }
    g.fillStyle = hsl(hue + 15, sat + 20, l - 30); g.beginPath(); g.arc(x, y, pr * 0.2, 0, TAU); g.fill();
  }
}

function paintStrap(g, ox, oy, S, R) {
  const bx = ox + S / 2, by = oy + S * 0.985;
  for (let k = 0; k < 13; k++) {
    const t = k / 13, a = (R() - 0.5) * 1.6, len = S * (0.55 + 0.38 * R()), w = S * (0.026 + 0.016 * R());
    const sg = Math.sign(a) || 1;
    const tx = clamp(bx + Math.sin(a) * len * 0.75 + sg * len * 0.18, ox + S * 0.05, ox + S * 0.95), ty = Math.max(oy + S * 0.04, by - Math.cos(a) * len * 0.82 + len * 0.12);
    const qx = bx + Math.sin(a) * len * 0.35, qy = by - len * 0.8;
    const l = 22 + 22 * t + (R() - 0.5) * 6, hue = 105 + (R() - 0.5) * 18;
    const gr = g.createLinearGradient(bx, by, tx, ty); gr.addColorStop(0, hsl(hue + 12, 35, l - 12)); gr.addColorStop(1, hsl(hue - 6, 48, l + 8));
    g.fillStyle = gr; g.beginPath(); g.moveTo(bx - w * 0.5, by); g.quadraticCurveTo(qx - w, qy, tx, ty); g.quadraticCurveTo(qx + w, qy + w, bx + w * 0.5, by); g.closePath(); g.fill();
    g.strokeStyle = hsl(hue - 10, 30, l + 16, 0.6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(qx, qy + w * 0.5, tx, ty); g.stroke();
  }
}

// atlas tiles (4 × 4, 512 px each)
export const TILE = { BL_A: 0, BL_B: 1, BL_DARK: 2, BL_SPRIG: 3, ZEL_A: 4, ZEL_B: 5, ZEL_C: 6, PINE_A: 7, PINE_B: 8, BUSH: 9, HYD_LEAF: 10, HYD_FLOWER: 11, GRASS: 12, WEED: 13, STRAP: 14, SMALL_FLOWER: 15 };
const PAINT = [
  (g, x, y, S, R) => paintCluster(g, x, y, S, R, { n: 115, len: [0.075, 0.125], wid: 0.42, hue: 104, hueJ: 14, sat: 46, light: [15, 40], spread: 0.35, twigs: 6, gloss: 0.35 }),
  (g, x, y, S, R) => paintCluster(g, x, y, S, R, { n: 95, len: [0.085, 0.135], wid: 0.45, hue: 94, hueJ: 14, sat: 50, light: [19, 46], spread: 0.33, twigs: 5, gloss: 0.4 }),
  (g, x, y, S, R) => paintCluster(g, x, y, S, R, { n: 110, len: [0.07, 0.115], wid: 0.42, hue: 118, hueJ: 12, sat: 36, light: [9, 25], spread: 0.36, twigs: 5, gloss: 0.15 }),
  (g, x, y, S, R) => paintCluster(g, x, y, S, R, { n: 30, len: [0.085, 0.125], wid: 0.42, hue: 98, hueJ: 12, sat: 50, light: [20, 44], spread: 0.27, twigs: 3, gloss: 0.4 }),
  (g, x, y, S, R) => paintSpray(g, x, y, S, R, { twigs: 11, perTwig: 13, len: [0.055, 0.085], wid: 0.38, hue: 96, hueJ: 14, sat: 48, light: [20, 47], fan: 2.9 }),
  (g, x, y, S, R) => paintSpray(g, x, y, S, R, { twigs: 10, perTwig: 12, len: [0.06, 0.09], wid: 0.4, hue: 88, hueJ: 12, sat: 52, light: [24, 51], fan: 2.9 }),
  (g, x, y, S, R) => paintSpray(g, x, y, S, R, { twigs: 7, perTwig: 11, len: [0.06, 0.09], wid: 0.39, hue: 102, hueJ: 12, sat: 44, light: [15, 40], fan: 2.6 }),
  (g, x, y, S, R) => paintNeedles(g, x, y, S, R, { tufts: 30, hue: 138, sat: 34, light: [11, 32] }),
  (g, x, y, S, R) => paintNeedles(g, x, y, S, R, { tufts: 24, hue: 128, sat: 36, light: [15, 38] }),
  (g, x, y, S, R) => paintCluster(g, x, y, S, R, { n: 230, len: [0.05, 0.08], wid: 0.5, hue: 108, hueJ: 12, sat: 42, light: [12, 38], spread: 0.38, twigs: 0, gloss: 0.5, shape: 'round' }),
  (g, x, y, S, R) => { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + R() * 0.5, len = S * (0.27 + 0.1 * R()); paintLeaf(g, x + S / 2, y + S / 2, a, len, len * 0.5, 104 + (R() - 0.5) * 12, 42, 20 + 22 * (k / 9), { veins: 6, gloss: 0.3, shape: 'serrate' }); } },
  (g, x, y, S, R) => paintFlorets(g, x, y, S, R, { n: 150, r: 0.38, size: [0.03, 0.044], hue: 240, hueJ: 40, sat: 14, light: 95, petals: 4, gap: 0.3, contrast: 1.7 }),
  (g, x, y, S, R) => paintGrass(g, x, y, S, R, { n: 42, hue: 86, sat: 46, light: [18, 50], seeds: 3 }),
  (g, x, y, S, R) => paintRosette(g, x, y, S, R),
  (g, x, y, S, R) => paintStrap(g, x, y, S, R),
  (g, x, y, S, R) => paintFlorets(g, x, y, S, R, { n: 60, r: 0.36, size: [0.03, 0.045], hue: 350, hueJ: 20, sat: 10, light: 93, petals: 5 }),
];

function buildAtlas() {
  const N = 2048, S = 512;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 16; i++) {
    const ox = (i % 4) * S, oy = Math.floor(i / 4) * S;
    g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, S - 4, S - 4); g.clip();
    PAINT[i](g, ox, oy, S, rng(101 + i * 37));
    g.restore();
  }
  const src = g.getImageData(0, 0, N, N).data;
  // colour bleed under the transparent texels (no dark fringes when the leaves are filtered / mip-mapped)
  const b = document.createElement('canvas'); b.width = b.height = N;
  const bg = b.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 16; i++) {
    const ox = (i % 4) * S, oy = Math.floor(i / 4) * S; let r = 0, gg = 0, bb = 0, w = 0;
    for (let y = oy; y < oy + S; y += 4) for (let x = ox; x < ox + S; x += 4) { const k = (y * N + x) * 4, a = src[k + 3]; if (a > 128) { r += src[k]; gg += src[k + 1]; bb += src[k + 2]; w++; } }
    bg.fillStyle = w ? `rgb(${r / w | 0},${gg / w | 0},${bb / w | 0})` : '#3a5a2a'; bg.fillRect(ox, oy, S, S);
  }
  bg.filter = 'blur(12px)'; bg.drawImage(c, 0, 0); bg.drawImage(c, 0, 0);
  bg.filter = 'blur(4px)'; bg.drawImage(c, 0, 0); bg.drawImage(c, 0, 0);
  bg.filter = 'none'; bg.drawImage(c, 0, 0);
  const out = bg.getImageData(0, 0, N, N).data;
  for (let k = 3; k < out.length; k += 4) out[k] = src[k];
  const tex = new THREE.DataTexture(new Uint8Array(out.buffer), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8; tex.needsUpdate = true;
  return tex;
}
function tileUV(tile, flip) {
  const pad = 0.003, col = tile % 4, row = Math.floor(tile / 4);
  let u0 = col / 4 + pad, u1 = (col + 1) / 4 - pad; const v0 = row / 4 + pad, v1 = (row + 1) / 4 - pad;
  if (flip) [u0, u1] = [u1, u0];
  return [u0, v0, u1, v1];
}

function buildBark() {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = rng(7);
  g.fillStyle = '#857565'; g.fillRect(0, 0, W, H);
  const wrap = (fn) => { for (const dx of [-W, 0, W]) fn(dx); };
  for (let k = 0; k < 1400; k++) { const x = R() * W, y = R() * H, rx = 3 + R() * 14, ry = rx * (1.5 + R() * 2); const col = hsl(26 + R() * 14, 8 + R() * 14, 30 + R() * 26, 0.2); wrap((dx) => { g.fillStyle = col; g.beginPath(); g.ellipse(x + dx, y, rx, ry, 0, 0, TAU); g.fill(); }); }
  // vertical fissures with light ridges (plated bark)
  for (let k = 0; k < 85; k++) {
    const x = R() * W, y0 = R() * H, len = 40 + R() * 220, w = 1.2 + R() * 3.2, pts = [];
    for (let i = 0; i <= 10; i++) pts.push([x + Math.sin(i * 0.9 + k) * 3 + (R() - 0.5) * 3, y0 + (len * i) / 10]);
    const dark = hsl(24, 22, 13 + R() * 8, 0.75);
    for (const dy of [-H, 0, H]) wrap((dx) => {
      g.lineCap = 'round'; g.strokeStyle = dark; g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy))); g.stroke();
      g.strokeStyle = hsl(30, 12, 62, 0.25); g.lineWidth = w * 0.6; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px + dx + w, py + dy) : g.moveTo(px + dx + w, py + dy))); g.stroke();
    });
  }
  for (let k = 0; k < 70; k++) { const x = R() * W, y = R() * H, r = 2 + R() * 7; const col = hsl(80 + R() * 40, 18, 58, 0.28); wrap((dx) => { g.fillStyle = col; g.beginPath(); g.arc(x + dx, y, r, 0, TAU); g.fill(); }); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// dense, opaque, tiling dark-leaf texture for the clump cores (what you see through the gaps between cards)
function buildCoreTex() {
  const W = 512, c = document.createElement('canvas'); c.width = c.height = W;
  const g = c.getContext('2d'), R = rng(23);
  g.fillStyle = hsl(110, 34, 17); g.fillRect(0, 0, W, W);
  for (let k = 0; k < 900; k++) {
    const t = k / 900, x = R() * W, y = R() * W, len = W * (0.05 + 0.04 * R()), a = R() * TAU;
    for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) {
      if (x + dx < -len || x + dx > W + len || y + dy < -len || y + dy > W + len) continue;
      paintLeaf(g, x + dx, y + dy, a, len, len * 0.42, 106 + (R() - 0.5) * 14, 40, 14 + 24 * t, { edge: false, stalk: false });
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function buildPotTex() {
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = rng(11);
  const gr = g.createLinearGradient(0, 0, 0, H); // with flipY the canvas bottom is v=0 = the pot bottom
  gr.addColorStop(0, '#eaeaea'); gr.addColorStop(0.14, '#f2f2f2'); gr.addColorStop(0.25, '#e2e2e2'); gr.addColorStop(0.82, '#d0d0d0'); gr.addColorStop(1, '#9c9c9c');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 700; k++) { const x = R() * W, y = R() * H, r = 1 + R() * 6; g.fillStyle = `rgba(${R() < 0.5 ? '60,50,45' : '255,250,240'},${0.02 + R() * 0.05})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  for (let k = 0; k < 5; k++) { const y = H * 0.25 + R() * H * 0.6; g.fillStyle = 'rgba(0,0,0,0.025)'; g.fillRect(0, y, W, 2 + R() * 3); }
  for (let k = 0; k < 40; k++) { const x = R() * W, y = H * (0.05 + 0.3 * R()); g.fillStyle = 'rgba(255,255,250,0.10)'; g.beginPath(); g.ellipse(x, y, 6 + R() * 16, 3 + R() * 8, 0, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// ------------------------------------------------------------------------------------------------ materials
let MAT = null, DEPTH = null;
function leafMaterial(o) {
  const m = new THREE.MeshStandardMaterial({ map: o.map, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: o.rough, metalness: 0, envMapIntensity: o.env });
  const U = { fTransColor: { value: new THREE.Color(...o.trans) }, fTransBack: { value: o.back }, fTransWrap: { value: o.wrap } };
  m.userData.uniforms = U;
  m.onBeforeCompile = (sh) => {
    injectWind(sh); Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform vec3 fTransColor;\nuniform float fTransBack;\nuniform float fTransWrap;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  {
    vec2 fTs = vec2(textureSize(map, 0));
    vec2 fDx = dFdx(vMapUv * fTs), fDy = dFdy(vMapUv * fTs);
    float fLod = max(0.0, 0.5 * log2(max(dot(fDx, fDx), dot(fDy, fDy))));
    diffuseColor.a *= 1.0 + fLod * 0.32;
  }
#endif
  {
    vec3 fFn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    diffuseColor.a *= smoothstep(0.06, 0.3, abs(dot(fFn, normalize(vViewPosition))));
  }
`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
#if ( NUM_DIR_LIGHTS > 0 )
  {
    vec3 fL = directLight.direction;
    float fBack = saturate(dot(-geometryViewDir, fL));
    float fNL = dot(geometryNormal, fL);
    float fT = (pow(fBack, 5.0) + 0.25 * fBack * fBack) * fTransBack + saturate(0.3 - fNL) * fTransWrap;
    reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * fTransColor * fT;
  }
#endif
`);
  };
  m.customProgramCacheKey = () => 'foliage-leaf-v2';
  return m;
}
function windMaterial(params, key) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (sh) => injectWind(sh);
  m.customProgramCacheKey = () => key;
  return m;
}
function coreMaterial(params) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (sh) => {
    injectWind(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 fFn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    float fFace = abs(dot(fFn, normalize(vViewPosition)));
    float fN = texture2D(map, vMapUv * 2.3).g;
    if (fFace < 0.5 + 1.4 * (fN - 0.2)) discard;
  }
`);
  };
  m.customProgramCacheKey = () => 'foliage-core-v2';
  return m;
}
function depthMaterial(key) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (sh) => injectWind(sh);
  m.customProgramCacheKey = () => key;
  return m;
}
function init() {
  if (MAT) return;
  const atlas = buildAtlas(), bark = buildBark(), pot = buildPotTex(), core = buildCoreTex();
  MAT = {
    leaf: leafMaterial({ map: atlas, rough: 0.66, env: 0.42, trans: [1.3, 1.4, 0.45], back: 1.25, wrap: 0.16 }),
    flower: leafMaterial({ map: atlas, rough: 0.8, env: 0.5, trans: [1.1, 1.0, 1.0], back: 0.7, wrap: 0.25 }),
    wood: windMaterial({ map: bark, vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.4 }, 'foliage-wood-v2'),
    pot: new THREE.MeshStandardMaterial({ map: pot, vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.7 }),
    core: coreMaterial({ map: core, vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.3 }),
  };
  DEPTH = { leaf: depthMaterial('foliage-depth-leaf-v2'), flower: depthMaterial('foliage-depth-flower-v2'), wood: depthMaterial('foliage-depth-wood-v2'), core: depthMaterial('foliage-depth-core-v1'), pot: undefined };
}
export const materials = () => (init(), MAT);

// ------------------------------------------------------------------------------------------------ geometry builder
class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.w = []; this.i = []; this.nv = 0; }
  v(p, n, u, v, c, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.c.push(c[0], c[1], c[2]); this.w.push(w[0], w[1], w[2]); return this.nv++; }
  t(a, b, c) { this.i.push(a, b, c); }
  geo() {
    if (!this.nv) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.w, 3));
    g.setIndex(this.nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// a tapered tube along P with radii Rr (parallel-transport frames), bark uv
function rod(gb, P, Rr, segs, col, bend, uRep = 1) {
  const n = P.length; if (n < 2) return;
  const T = P.map((p, i) => new V3().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize());
  const ref = Math.abs(T[0].y) < 0.95 ? v3(0, 1, 0) : v3(1, 0, 0);
  const N = new V3().crossVectors(ref, T[0]).normalize(), B = new V3();
  const base = gb.nv, circ = TAU * Math.max(Rr[0], 1e-3);
  let len = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      len += P[i].distanceTo(P[i - 1]);
      const ax = new V3().crossVectors(T[i - 1], T[i]), sl = ax.length();
      if (sl > 1e-6) N.applyAxisAngle(ax.divideScalar(sl), Math.atan2(sl, T[i - 1].dot(T[i])));
    }
    B.crossVectors(T[i], N).normalize();
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * TAU, d = new V3().copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      const p = new V3().copy(P[i]).addScaledVector(d, Rr[i]);
      gb.v(p, d, (j / segs) * uRep, (len / circ) * uRep * 0.5, col, [bend(p), 0, 0]);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const a = base + i * (segs + 1) + j, b = a + segs + 1;
    gb.t(a, a + 1, b); gb.t(a + 1, b + 1, b);
  }
}

// one alpha-tested leaf card. o: { up (texture-up hint), jit, rotJ, aspect, normal(q,n), color(q), bend(q), flutter }
function leafCard(gb, R, p, out, s, tile, o) {
  const n = out.clone().addScaledVector(randDir(R), o.jit ?? 0.5).normalize();
  let up = (o.up ?? out).clone(); up.addScaledVector(n, -up.dot(n));
  if (up.lengthSq() < 1e-4) { up = Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0); up.addScaledVector(n, -up.dot(n)); }
  up.normalize();
  const right = new V3().crossVectors(up, n).normalize();
  const rot = (R() - 0.5) * (o.rotJ ?? 1.2), c = Math.cos(rot), sn = Math.sin(rot);
  const u = right.clone().multiplyScalar(c).addScaledVector(up, sn), v = up.clone().multiplyScalar(c).addScaledVector(right, -sn);
  const hw = s * 0.5 * (o.aspect ?? 1), hh = s * 0.5, lift = o.lift ?? 0;
  const [u0, v0, u1, v1] = tileUV(tile, R() < 0.5);
  const ph = R(), base = gb.nv;
  for (const [a, b, tu, tv] of [[-1, -1, u0, v1], [1, -1, u1, v1], [1, 1, u1, v0], [-1, 1, u0, v0]]) {
    const q = p.clone().addScaledVector(u, a * hw).addScaledVector(v, b * hh + lift * hh);
    gb.v(q, o.normal(q, n), tu, tv, o.color(q, n), [o.bend(q), o.flutter ?? 0, ph + (a + 1) * 0.07 + (b + 1) * 0.11]);
  }
  gb.t(base, base + 1, base + 2); gb.t(base, base + 2, base + 3);
}

// a leafy core blob inside a clump (ellipsoid radii rx, ry, rz); normals bent like the cards; spherical uv (seam-fixed)
const ICO = new THREE.IcosahedronGeometry(1, 2).getAttribute('position');
function coreBlob(gb, c, rx, ry, rz, normal, color, bend, R) {
  const rot = R() * TAU, cr = Math.cos(rot), sr = Math.sin(rot), base = gb.nv, uvs = [];
  for (let i = 0; i < ICO.count; i++) {
    const x = ICO.getX(i), y = ICO.getY(i), z = ICO.getZ(i), wob = 1 + 0.12 * Math.sin(x * 5.1 + z * 3.7 + rot) * Math.sin(y * 4.3 + rot * 2.0);
    const q = v3(c.x + (x * cr - z * sr) * rx * wob, c.y + y * ry * wob, c.z + (x * sr + z * cr) * rz * wob);
    uvs.push([(Math.atan2(z, x) / TAU + 0.5) * 3, (Math.acos(clamp(y, -1, 1)) / Math.PI) * 2]);
    gb.v(q, normal(q, v3(x, y, z)), 0, 0, color(q), [bend(q), 0, 0]);
  }
  for (let i = 0; i < ICO.count; i += 3) {
    const t = [uvs[i], uvs[i + 1], uvs[i + 2]], mx = Math.max(t[0][0], t[1][0], t[2][0]);
    for (let k = 0; k < 3; k++) { if (mx - t[k][0] > 1.5) t[k][0] += 3; gb.uv[(base + i + k) * 2] = t[k][0]; gb.uv[(base + i + k) * 2 + 1] = t[k][1]; }
    gb.t(base + i, base + i + 1, base + i + 2);
  }
}

const ellN = (q, C, CR) => v3((q.x - C.x) / (CR.x * CR.x), (q.y - C.y) / (CR.y * CR.y), (q.z - C.z) / (CR.z * CR.z)).normalize();
const ellD = (q, C, CR) => Math.sqrt(((q.x - C.x) / CR.x) ** 2 + ((q.y - C.y) / CR.y) ** 2 + ((q.z - C.z) / CR.z) ** 2);
const treeBend = (H, k = 1) => (p) => k * H * Math.pow(Math.max(0, p.y) / H, 2);

// a crown of clumps -> leaf cards (shared by broadleaf, street, bush, hydrangea)
function crownCards(leaf, R, clumps, C, CR, P) {
  for (const cl of clumps) {
    const nCard = Math.max(4, Math.round(P.cards * (cl.r / P.rRef) ** 2 * (cl.dens ?? 1)));
    const outC = cl.c.clone().sub(C); outC.y *= 0.6; if (outC.lengthSq() < 1e-6) outC.set(0, 1, 0); outC.normalize();
    const tint = cl.tint ?? [1, 1, 1];
    const ctx = {
      jit: P.jit ?? 0.45, rotJ: P.rotJ ?? 1.3, flutter: P.flutter, bend: P.bend,
      normal: (q, n) => ellN(q, C, CR).multiplyScalar(P.nw[0]).addScaledVector(q.clone().sub(cl.c).normalize(), P.nw[1]).addScaledVector(n, P.nw[2]).normalize(),
      color: (q) => {
        const e = ellD(q, C, CR), hy = clamp((q.y - (C.y - CR.y)) / (2 * CR.y));
        const dc = clamp(q.distanceTo(cl.c) / cl.r, 0, 1.2), under = clamp((cl.c.y - q.y) / (cl.r * cl.sq));
        const ao = clamp(P.ao[0] + P.ao[1] * sstep(0.2, 1.0, e) + P.ao[2] * hy + P.ao[3] * dc - P.ao[4] * under, P.ao[5], 1);
        return [ao * tint[0], ao * tint[1], ao * tint[2]];
      },
    };
    if (P.core && P.coreGB) {
      const k = P.core;
      coreBlob(P.coreGB, cl.c.clone().add(v3(0, -cl.r * cl.sq * 0.08, 0)), cl.r * k, cl.r * cl.sq * k, cl.r * k,
        (q, nl) => ellN(q, C, CR).multiplyScalar(0.6).addScaledVector(nl, 0.4).normalize(),
        (q) => { const c = ctx.color(q), m = Math.max(c[0], c[1], c[2]), k = m < 0.42 ? 0.42 / Math.max(m, 1e-3) : 1; return [c[0] * k, c[1] * k, c[2] * k]; }, P.bend, R);
    }
    for (let k = 0; k < nCard; k++) {
      const interior = k < nCard * (P.interior ?? 0.14);
      const d = randDir(R);
      if (d.dot(outC) < -0.2 && R() < 0.6) d.addScaledVector(outC, -2 * d.dot(outC));
      if (d.y < -0.4 && R() < (P.under ?? 0.5)) d.y *= -0.6;
      d.normalize();
      const rr = interior ? 0.25 + 0.45 * R() : 0.8 + 0.28 * R();
      const p = v3(cl.c.x + d.x * cl.r * rr, cl.c.y + d.y * cl.r * cl.sq * rr, cl.c.z + d.z * cl.r * rr);
      const out = d.clone().multiplyScalar(0.75).addScaledVector(outC, 0.25).normalize();
      const s = cl.r * P.size * (0.82 + 0.36 * R());
      const tile = interior ? P.tiles.inner : rr > 1.0 && P.tiles.edge !== undefined && R() < 0.6 ? P.tiles.edge : P.tiles.main[(R() * P.tiles.main.length) | 0];
      ctx.up = out;
      leafCard(leaf, R, p, out, s, tile, ctx);
    }
  }
}

// ------------------------------------------------------------------------------------------------ builders
function buildBroadleaf(seed, lod) {
  const H = REF.broadleaf, R = rng(seed), wood = new GB(), leaf = new GB(), core = new GB();
  const bend = treeBend(H), bark = [0.62, 0.6, 0.58];
  const lean = v3((R() - 0.5) * 0.16 * H, 0, (R() - 0.5) * 0.16 * H);
  const forkY = H * (0.3 + 0.1 * R());
  const CR = v3(H * (0.37 + 0.09 * R()), H * (0.33 + 0.05 * R()), 0); CR.z = CR.x * (0.85 + 0.25 * R());
  const C = v3(lean.x, H - CR.y * 0.98, lean.z);
  const fork = v3(lean.x * 0.55, forkY, lean.z * 0.55);
  const tp = spline([v3(0, -0.3, 0), v3(lean.x * 0.1 + (R() - 0.5) * 0.15, forkY * 0.45, lean.z * 0.1 + (R() - 0.5) * 0.15), fork], 9);
  rod(wood, tp, tp.map((p, i) => H * 0.04 * (1 + 0.7 * Math.exp(-Math.max(0, p.y) / (0.05 * H))) * (1 - 0.3 * i / 9)), 10, bark, bend, 2);
  const nP = 3 + ((R() * 3) | 0), prim = [];
  for (let k = 0; k < nP; k++) {
    const az = (k / nP) * TAU + R() * 0.9, el = 0.75 + R() * 0.45, L = H * (0.3 + 0.1 * R());
    const dir = v3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const end = fork.clone().addScaledVector(dir, L);
    const mid = fork.clone().lerp(end, 0.5).add(v3((R() - 0.5) * 0.06 * H, 0.03 * H, (R() - 0.5) * 0.06 * H));
    const pts = spline([fork.clone(), mid, end], 6);
    prim.push({ az, pts });
    rod(wood, pts, pts.map((p, i) => H * 0.026 * (1 - 0.68 * i / 6)), 7, bark, bend);
  }
  const nC = lod ? 11 : 17 + ((R() * 4) | 0), clumps = [];
  for (let i = 0; i < nC; i++) {
    const u = (i + 0.5) / nC, sy = -0.6 + 1.55 * u, el = Math.asin(clamp(sy, -1, 1)), az = i * 2.39996 + R() * 0.7;
    const d = v3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    const rr = 0.45 + 0.38 * R(), over = sy < -0.1 ? 1.16 : 1;
    const c = v3(C.x + d.x * CR.x * rr * over, C.y + d.y * CR.y * rr, C.z + d.z * CR.z * rr * over);
    const top = clamp(sy * 0.5 + 0.5);
    clumps.push({ c, r: H * (0.15 + 0.09 * R()) * (sy < -0.1 ? 1.1 : 1), sq: 0.6 + 0.14 * R(), top,
      tint: [1.0 + 0.07 * top - 0.06 * (1 - top), 1.0 + 0.02 * top, 0.86 + 0.16 * (1 - top)] });
  }
  for (const cl of clumps) {
    const az = Math.atan2(cl.c.z - fork.z, cl.c.x - fork.x);
    let best = prim[0], bd = 9;
    for (const p of prim) { const d = Math.abs((((az - p.az) % TAU) + TAU * 1.5) % TAU - Math.PI); if (d < bd) { bd = d; best = p; } }
    const si = 2 + ((R() * 3) | 0), start = best.pts[si].clone();
    const target = cl.c.clone().add(v3(0, -cl.r * cl.sq * 0.25, 0));
    const mid = start.clone().lerp(target, 0.5).add(v3(0, cl.top < 0.4 ? 0.07 * H : 0.03 * H, 0));
    const pts = spline([start, mid, target], 5), rs = H * 0.026 * (1 - 0.68 * si / 6) * 0.75;
    rod(wood, pts, pts.map((p, i) => Math.max(H * 0.004, rs * (1 - 0.72 * i / 5))), 5, bark, bend);
    if (!lod) for (let k = 0; k < 4; k++) {
      const dd = randDir(R); dd.y = Math.abs(dd.y) * 0.6 + 0.15; dd.normalize();
      const e = target.clone().addScaledVector(dd, cl.r * (0.55 + 0.3 * R()));
      rod(wood, [target.clone(), target.clone().lerp(e, 0.5).add(v3(0, 0.02 * H, 0)), e], [H * 0.0042, H * 0.0028, H * 0.0012], 3, bark, bend);
    }
  }
  crownCards(leaf, R, clumps, C, CR, {
    cards: lod ? 15 : 30, rRef: 0.16 * H, size: lod ? 1.35 : 1.05, flutter: 0.03, bend, interior: 0.06, under: 0.25, core: 0.6, coreGB: core,
    nw: [0.55, 0.35, 0.2], ao: [0.1, 0.55, 0.2, 0.25, 0.22, 0.12],
    tiles: { main: [TILE.BL_A, TILE.BL_A, TILE.BL_B], inner: TILE.BL_DARK, edge: TILE.BL_SPRIG },
  });
  return { wood: wood.geo(), core: core.geo(), leaf: leaf.geo() };
}

function buildPine(seed, lod) {
  const H = REF.pine, R = rng(seed), wood = new GB(), leaf = new GB(), core = new GB();
  const bend = treeBend(H, 0.6), bark = [0.56, 0.5, 0.48];
  const la = R() * TAU, lean = H * (0.14 + 0.16 * R());
  const ld = v3(Math.cos(la), 0, Math.sin(la)), side = v3(-ld.z, 0, ld.x), wob = H * (0.05 + 0.05 * R()) * (R() < 0.5 ? -1 : 1);
  const ctrl = [v3(0, -0.2, 0), ld.clone().multiplyScalar(lean * 0.22).addScaledVector(side, wob).setY(H * 0.25),
    ld.clone().multiplyScalar(lean * 0.72).addScaledVector(side, -wob * 0.7).setY(H * 0.52), ld.clone().multiplyScalar(lean * 0.9).addScaledVector(side, wob * 0.3).setY(H * 0.74),
    ld.clone().multiplyScalar(lean * 0.72).setY(H * 0.9)];
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal'), tp = curve.getPoints(14);
  rod(wood, tp, tp.map((p, i) => H * 0.055 * (1 - 0.6 * i / 14) * (1 + 0.6 * Math.exp(-Math.max(0, p.y) / (0.04 * H)))), 9, bark, bend, 2);
  const top = tp[tp.length - 1];
  const pads = [{ c: top.clone().add(v3(0, H * 0.05, 0)), rx: H * (0.16 + 0.03 * R()), rz: H * 0.14, ry: H * 0.075, dir: ld.clone(), inner: 1 }];
  const nB = lod ? 4 : 5 + ((R() * 3) | 0);
  for (let k = 0; k < nB; k++) {
    const u = 0.36 + 0.5 * (k / Math.max(1, nB - 1)) + (R() - 0.5) * 0.05;
    const sp = curve.getPoint(clamp(u, 0, 0.98));
    const az = la + Math.PI * 0.35 + k * 2.39996 + (R() - 0.5) * 0.5;
    const dir = v3(Math.cos(az), 0, Math.sin(az));
    const L = H * (0.28 + 0.16 * R()) * (1.2 - 0.6 * u);
    const end = sp.clone().addScaledVector(dir, L); end.y += H * (0.01 + 0.05 * R());
    const mid = sp.clone().addScaledVector(dir, L * 0.45); mid.y += H * (0.03 + 0.03 * R());
    const pts = spline([sp.clone(), mid, end], 6);
    rod(wood, pts, pts.map((p, i) => H * 0.022 * (1 - 0.35 * u) * (1 - 0.6 * i / 6)), 6, bark, bend);
    const rx = H * (0.14 + 0.07 * R()) * (1.15 - 0.4 * u);
    pads.push({ c: end.clone().add(v3(0, rx * 0.2, 0)), rx, rz: rx * (0.75 + 0.22 * R()), ry: rx * (0.38 + 0.1 * R()), dir, inner: 0 });
    if (R() < 0.45 && !lod) {
      const az2 = az + (R() < 0.5 ? -1 : 1) * (0.6 + 0.3 * R()), d2 = v3(Math.cos(az2), 0, Math.sin(az2));
      const e2 = pts[3].clone().addScaledVector(d2, L * 0.45); e2.y += H * 0.03;
      rod(wood, spline([pts[3].clone(), pts[3].clone().lerp(e2, 0.5).add(v3(0, H * 0.02, 0)), e2], 4), [H * 0.012, H * 0.009, H * 0.007, H * 0.006, H * 0.005], 5, bark, bend);
      const r2 = rx * 0.7;
      pads.push({ c: e2.clone().add(v3(0, r2 * 0.12, 0)), rx: r2, rz: r2 * 0.85, ry: r2 * 0.34, dir: d2, inner: 0 });
    }
  }
  const up = v3(0, 1, 0);
  for (const pd of pads) {
    const perp = v3(-pd.dir.z, 0, pd.dir.x);
    const nCard = Math.round((lod ? 18 : 40) * (pd.rx * pd.rz) / (0.18 * H) ** 2) + 8;
    const toW = (x, y, z) => pd.c.clone().addScaledVector(pd.dir, x).addScaledVector(perp, z).add(v3(0, y, 0));
    const padN = (q) => { const d = q.clone().sub(pd.c); const lx = d.dot(pd.dir) / (pd.rx * pd.rx), lz = d.dot(perp) / (pd.rz * pd.rz), ly = d.y / (pd.ry * pd.ry); return pd.dir.clone().multiplyScalar(lx).addScaledVector(perp, lz).add(v3(0, ly, 0)).normalize(); };
    const ctx = {
      jit: 0.35, rotJ: TAU, flutter: 0.008, bend,
      normal: (q, n) => padN(q).multiplyScalar(0.75).addScaledVector(up, 0.2).addScaledVector(n, 0.12).normalize(),
      color: (q) => { const hy = clamp((q.y - (pd.c.y - pd.ry)) / (2 * pd.ry)); const ao = clamp(0.24 + 0.76 * Math.pow(hy, 0.8), 0.2, 1) * (pd.inner ? 1 : 0.95); return [ao * 0.97, ao, ao * 1.02]; },
    };
    coreBlob(core, pd.c.clone().add(v3(0, pd.ry * 0.05, 0)), pd.rx * 0.7, pd.ry * 0.55, pd.rz * 0.7, (q, nl) => padN(q).multiplyScalar(0.6).addScaledVector(nl, 0.4).normalize(),
      (q) => { const c = ctx.color(q); return [Math.max(0.36, c[0]) * 0.85, Math.max(0.36, c[1]) * 0.88, Math.max(0.36, c[2]) * 0.9]; }, bend, R);
    for (let k = 0; k < nCard; k++) {
      const a = R() * TAU, r = Math.sqrt(R()) * 0.95, bottom = R() < 0.12;
      const yy = bottom ? -pd.ry * (0.3 + 0.3 * R()) : pd.ry * (0.15 + 0.85 * Math.sqrt(Math.max(0, 1 - r * r))) * (0.75 + 0.25 * R());
      const p = toW(Math.cos(a) * r * pd.rx, yy, Math.sin(a) * r * pd.rz);
      const g = padN(p);
      const out = bottom ? v3(0, -1, 0).addScaledVector(g, 0.3).normalize() : up.clone().multiplyScalar(0.8).addScaledVector(g, 0.55).normalize();
      ctx.up = pd.dir;
      leafCard(leaf, R, p, out, pd.rx * (0.7 + 0.3 * R()) * (lod ? 1.3 : 1), R() < 0.55 ? TILE.PINE_A : TILE.PINE_B, ctx);
    }
    for (let k = 0; k < (lod ? 5 : 11); k++) { // rim cards give the pad its edge thickness
      const a = (k / (lod ? 5 : 11)) * TAU + R() * 0.4, p = toW(Math.cos(a) * pd.rx * 0.85, pd.ry * 0.15, Math.sin(a) * pd.rz * 0.85);
      const out = padN(p).multiplyScalar(0.8).addScaledVector(up, 0.3).normalize();
      ctx.up = up;
      leafCard(leaf, R, p, out, pd.ry * 2.4, R() < 0.5 ? TILE.PINE_A : TILE.PINE_B, ctx);
    }
  }
  return { wood: wood.geo(), core: core.geo(), leaf: leaf.geo() };
}

function buildStreet(seed, lod) {
  const H = REF.street, R = rng(seed), wood = new GB(), leaf = new GB(), core = new GB();
  const bend = treeBend(H, 0.8), bark = [0.8, 0.8, 0.78];
  const forkY = H * (0.22 + 0.06 * R());
  const fork = v3((R() - 0.5) * 0.15, forkY, (R() - 0.5) * 0.15);
  const tp = spline([v3(0, -0.3, 0), v3((R() - 0.5) * 0.12, forkY * 0.5, (R() - 0.5) * 0.12), fork], 7);
  rod(wood, tp, tp.map((p, i) => H * 0.03 * (1 + 0.6 * Math.exp(-Math.max(0, p.y) / (0.04 * H))) * (1 - 0.15 * i / 7)), 10, bark, bend, 2);
  const CR = v3(H * (0.4 + 0.08 * R()), H * (0.34 + 0.04 * R()), 0); CR.z = CR.x * (0.88 + 0.18 * R());
  const C = v3(0, H - CR.y, 0);
  const nL = lod ? 6 : 7 + ((R() * 3) | 0), clumps = [];
  const onCrown = (az, yk) => { const y = C.y + CR.y * yk, k = Math.sqrt(Math.max(0.05, 1 - yk * yk)); return v3(C.x + Math.cos(az) * CR.x * k, y, C.z + Math.sin(az) * CR.z * k); };
  const addClump = (c, r) => { const top = clamp((c.y - C.y) / CR.y * 0.5 + 0.5); clumps.push({ c, r, sq: 0.62 + 0.1 * R(), top, dens: 0.9, tint: [1.0 + 0.05 * top, 1.0 + 0.02 * top, 0.88 + 0.14 * (1 - top)] }); };
  for (let k = 0; k < nL; k++) {
    const az = (k / nL) * TAU + R() * 0.5, yk = 0.05 + 0.55 * R();
    const end = onCrown(az, yk).lerp(C, 0.18);
    const dirH = v3(Math.cos(az), 0, Math.sin(az));
    const p1 = fork.clone().addScaledVector(dirH, CR.x * 0.12).setY(forkY + (end.y - forkY) * 0.3);
    const p2 = fork.clone().addScaledVector(dirH, CR.x * 0.45).setY(forkY + (end.y - forkY) * 0.72);
    const pts = spline([fork.clone(), p1, p2, end], 8);
    rod(wood, pts, pts.map((p, i) => H * 0.016 * (1 - 0.7 * i / 8)), 6, bark, bend);
    addClump(end.clone(), H * (0.11 + 0.035 * R()));
    addClump(pts[6].clone().lerp(C, 0.05), H * (0.1 + 0.03 * R()));
    for (const sg of [-1, 1]) {
      const az2 = az + sg * (0.35 + 0.25 * R()), e2 = onCrown(az2, clamp(yk + (R() - 0.3) * 0.5, -0.1, 0.92)).lerp(C, 0.12);
      const s0 = pts[4].clone();
      rod(wood, spline([s0, s0.clone().lerp(e2, 0.5).add(v3(0, H * 0.03, 0)), e2], 5), [H * 0.008, H * 0.0065, H * 0.005, H * 0.0038, H * 0.003, H * 0.0022], 4, bark, bend);
      addClump(e2.clone(), H * (0.1 + 0.035 * R()));
    }
  }
  for (let k = 0; k < (lod ? 3 : 6); k++) addClump(onCrown(R() * TAU, 0.6 + 0.35 * R()).lerp(C, 0.22), H * (0.11 + 0.03 * R()));
  crownCards(leaf, R, clumps, C, CR, {
    cards: lod ? 10 : 20, rRef: 0.1 * H, size: lod ? 1.35 : 1.05, flutter: 0.03, bend, interior: 0.06, under: 0.35, core: 0.5, coreGB: core,
    nw: [0.5, 0.35, 0.25], ao: [0.18, 0.5, 0.22, 0.18, 0.2, 0.16],
    tiles: { main: [TILE.ZEL_A, TILE.ZEL_B, TILE.ZEL_A], inner: TILE.ZEL_C, edge: TILE.ZEL_C },
  });
  return { wood: wood.geo(), core: core.geo(), leaf: leaf.geo() };
}

function mound(R, h, wk, nC, rk) {
  const w = h * wk;
  const C = v3(0, h * 0.5, 0), CR = v3(w * 0.5, h * 0.5, w * 0.5 * (0.8 + 0.3 * R()));
  const clumps = [];
  for (let i = 0; i < nC; i++) {
    const a = (i / nC) * TAU + R() * 0.8, rr = i === 0 ? 0 : 0.42 + 0.12 * R();
    const c = v3(Math.cos(a) * CR.x * rr, h * (0.5 + (i === 0 ? 0.08 : (R() - 0.4) * 0.2)), Math.sin(a) * CR.z * rr);
    const top = clamp((c.y - C.y) / CR.y * 0.5 + 0.5);
    clumps.push({ c, r: Math.min(CR.x, CR.y, CR.z) * rk * (0.85 + 0.25 * R()), sq: 0.85, top, tint: [1, 1, 1] });
  }
  return { C, CR, clumps };
}

function buildBush(seed, lod) {
  const h = REF.bush, R = rng(seed), wood = new GB(), leaf = new GB(), core = new GB();
  const bend = (p) => 0.35 * h * Math.pow(Math.max(0, p.y) / h, 2);
  const { C, CR, clumps } = mound(R, h, 1.1 + 0.4 * R(), 4 + ((R() * 3) | 0), 0.72);
  for (let k = 0; k < 3; k++) { const cl = clumps[k % clumps.length]; rod(wood, [v3((R() - 0.5) * 0.1, -0.05, (R() - 0.5) * 0.1), cl.c.clone().lerp(v3(0, 0, 0), 0.5), cl.c.clone()], [h * 0.025, h * 0.016, h * 0.008], 4, [0.55, 0.5, 0.42], bend); }
  crownCards(leaf, R, clumps, C, CR, {
    cards: lod ? 12 : 26, rRef: 0.3 * h, size: lod ? 1.2 : 0.9, flutter: 0.006, bend, interior: 0.04, under: 0.5, core: 0.68, coreGB: core,
    nw: [0.65, 0.2, 0.15], ao: [0.12, 0.45, 0.45, 0.15, 0.1, 0.12],
    tiles: { main: R() < 0.6 ? [TILE.BUSH, TILE.BUSH, TILE.BL_A] : [TILE.BUSH], inner: TILE.BL_DARK },
  });
  return { wood: wood.geo(), core: core.geo(), leaf: leaf.geo() };
}

function buildHydrangea(seed, lod) {
  const h = REF.hydrangea, R = rng(seed), leaf = new GB(), flower = new GB(), wood = new GB(), core = new GB();
  const bend = (p) => 0.3 * h * Math.pow(Math.max(0, p.y) / h, 2);
  const { C, CR, clumps } = mound(R, h, 1.15 + 0.3 * R(), 4 + ((R() * 2) | 0), 0.7);
  for (let k = 0; k < 4; k++) { const cl = clumps[k % clumps.length]; rod(wood, [v3((R() - 0.5) * 0.1, -0.05, (R() - 0.5) * 0.1), cl.c.clone().lerp(v3(0, 0, 0), 0.5), cl.c.clone()], [h * 0.022, h * 0.014, h * 0.008], 4, [0.5, 0.48, 0.38], bend); }
  crownCards(leaf, R, clumps, C, CR, {
    cards: lod ? 10 : 22, rRef: 0.3 * h, size: lod ? 1.15 : 0.95, flutter: 0.008, bend, interior: 0.04, under: 0.5, core: 0.64, coreGB: core,
    nw: [0.6, 0.25, 0.15], ao: [0.12, 0.45, 0.45, 0.15, 0.1, 0.12],
    tiles: { main: [TILE.HYD_LEAF], inner: TILE.BL_DARK },
  });
  const nH = lod ? 7 : 10 + ((R() * 5) | 0), up = v3(0, 1, 0);
  for (let i = 0; i < nH; i++) {
    const d = randDir(R); d.y = 0.2 + 0.8 * Math.abs(d.y); d.normalize();
    const rf = h * (0.1 + 0.035 * R());
    const hc = v3(C.x + d.x * CR.x * 0.95, C.y + d.y * CR.y * 0.9, C.z + d.z * CR.z * 0.95);
    const ctx = {
      jit: 0.1, rotJ: TAU, flutter: 0.004, bend,
      normal: (q, n) => q.clone().sub(hc).normalize().multiplyScalar(0.6).addScaledVector(d, 0.3).addScaledVector(n, 0.15).normalize(),
      color: (q) => { const k = clamp((q.y - hc.y) / rf * 0.5 + 0.5); const ao = 0.5 + 0.5 * k; return [ao, ao, ao]; },
    };
    const dirs = [up.clone().lerp(d, 0.4).normalize()];
    const nRing = lod ? 4 : 8;
    for (let k = 0; k < nRing; k++) { const a = (k / nRing) * TAU + R(), el = k % 2 ? 0.55 : 0.1; dirs.push(v3(Math.cos(a) * Math.cos(el), Math.sin(el) + 0.15, Math.sin(a) * Math.cos(el)).normalize()); }
    for (const nd of dirs) { ctx.up = up; leafCard(flower, R, hc.clone().addScaledVector(nd, rf * 0.55), nd, rf * (1.45 + 0.3 * R()), TILE.HYD_FLOWER, ctx); }
  }
  return { wood: wood.geo(), core: core.geo(), leaf: leaf.geo(), flower: flower.geo() };
}

const POT_PLANTS = ['shrub', 'strap', 'tree', 'flowers'];
function buildPotted(seed, lod, plant) {
  const S = REF.potted, R = rng(seed), pot = new GB(), wood = new GB(), leaf = new GB(), flower = new GB(), core = new GB();
  const type = plant ?? POT_PLANTS[(hash1(seed * 0.77) * 4) | 0];
  const hp = S * (0.36 + 0.1 * R()), rt = hp * (0.58 + 0.12 * R()), rb = rt * (0.7 + 0.08 * R());
  const prof = [[0, 0.004], [rb * 0.92, 0.004], [rb, 0.025], [rt * 0.96, hp * 0.84], [rt * 1.08, hp * 0.87], [rt * 1.1, hp * 0.97], [rt * 1.06, hp], [rt * 0.95, hp], [rt * 0.92, hp * 0.93], [rt * 0.9, hp * 0.86]];
  const segs = 22, pn = prof.map((p, i) => {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)];
    const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l];
  });
  let acc = 0; const vs = prof.map((p, i) => (i ? (acc += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1])) : 0));
  const base = pot.nv;
  for (let i = 0; i < prof.length; i++) for (let j = 0; j <= segs; j++) {
    const a = (j / segs) * TAU, sa = Math.sin(a), ca = Math.cos(a);
    pot.v(v3(prof[i][0] * sa, prof[i][1], prof[i][0] * ca), v3(pn[i][0] * sa, pn[i][1], pn[i][0] * ca), (j / segs) * 2, (vs[i] / acc) * 0.95, [1, 1, 1], [0, 0, 0]);
  }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < segs; j++) { const a = base + i * (segs + 1) + j, b = a + segs + 1; pot.t(a, a + 1, b); pot.t(a + 1, b + 1, b); }
  // soil (bark texture, dark) in the wood part
  const ys = hp * 0.86, rs = rt * 0.9, soil = [0.2, 0.15, 0.12], c0 = wood.v(v3(0, ys, 0), v3(0, 1, 0), 0.5, 0.5, soil, [0, 0, 0]);
  for (let j = 0; j <= 16; j++) { const a = (j / 16) * TAU; wood.v(v3(rs * Math.sin(a), ys, rs * Math.cos(a)), v3(0, 1, 0), 0.5 + 0.4 * Math.sin(a), 0.5 + 0.4 * Math.cos(a), soil, [0, 0, 0]); }
  for (let j = 0; j < 16; j++) wood.t(c0, c0 + 1 + j, c0 + 2 + j);
  const top = S, ph = S - ys, bend = (p) => 0.25 * S * Math.pow(Math.max(0, p.y - ys) / ph, 2), stem = [0.5, 0.42, 0.34], up = v3(0, 1, 0);
  const ballCards = (cy, br, tiles, n) => {
    const C = v3(0, cy, 0), CR = v3(br, br * 0.85, br);
    const clumps = [{ c: C.clone(), r: br, sq: 0.85, top: 1, tint: [1, 1, 1] }];
    crownCards(leaf, R, clumps, C, CR, { cards: n, rRef: br, size: 0.8, flutter: 0.004, bend, interior: 0.03, under: 0.4, core: 0.6, coreGB: core, nw: [0.7, 0.1, 0.2], ao: [0.25, 0.45, 0.35, 0.1, 0.12, 0.2], tiles });
    return C;
  };
  if (type === 'shrub' || type === 'flowers') {
    const br = rt * (1.15 + 0.25 * R()), cy = Math.min(top - br * 0.8, ys + br * 0.95);
    for (let k = 0; k < 3; k++) rod(wood, [v3((R() - 0.5) * rt * 0.4, ys - 0.02, (R() - 0.5) * rt * 0.4), v3((R() - 0.5) * br * 0.5, cy, (R() - 0.5) * br * 0.5)], [S * 0.012, S * 0.006], 4, stem, bend);
    const C = ballCards(cy, br, type === 'flowers' ? { main: [TILE.BUSH], inner: TILE.BL_DARK } : { main: [TILE.BUSH, TILE.BL_A], inner: TILE.BL_DARK }, lod ? 14 : 30);
    if (type === 'flowers') {
      const ctx = { jit: 0.3, rotJ: TAU, flutter: 0.004, bend, normal: (q, n) => q.clone().sub(C).normalize().multiplyScalar(0.6).addScaledVector(n, 0.4).normalize(), color: (q) => { const ao = 0.6 + 0.4 * clamp((q.y - C.y) / br * 0.5 + 0.5); return [ao, ao, ao]; } };
      for (let k = 0; k < (lod ? 6 : 12); k++) { const d = randDir(R); d.y = 0.3 + 0.7 * Math.abs(d.y); d.normalize(); ctx.up = d; leafCard(flower, R, C.clone().add(v3(d.x * br, d.y * br * 0.85, d.z * br)), d, br * 0.6, TILE.SMALL_FLOWER, ctx); }
    }
  } else if (type === 'strap') {
    const hh = (top - ys) * (1.05 + 0.15 * R());
    const ctx = { jit: 0.06, rotJ: 0.15, flutter: 0.004, bend, normal: (q, n) => v3(q.x, 0, q.z).normalize().multiplyScalar(0.5).addScaledVector(up, 0.6).addScaledVector(n, 0.2).normalize(), color: (q) => { const ao = 0.4 + 0.6 * clamp((q.y - ys) / hh); return [ao, ao, ao]; } };
    const n = lod ? 3 : 4;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI + R() * 0.4, nd = v3(Math.cos(a), 0, Math.sin(a)); ctx.up = up; leafCard(leaf, R, v3((R() - 0.5) * rt * 0.3, ys + hh * 0.5 - 0.01, (R() - 0.5) * rt * 0.3), nd, hh, TILE.STRAP, ctx); }
  } else { // young tree on a thin stem
    const lean = v3((R() - 0.5) * 0.1, 0, (R() - 0.5) * 0.1);
    const sp = spline([v3(0, ys - 0.02, 0), v3(lean.x * 0.5, ys + (top - ys) * 0.5, lean.z * 0.5), v3(lean.x, top * 0.98, lean.z)], 6);
    rod(wood, sp, sp.map((p, i) => S * 0.012 * (1 - 0.5 * i / 6)), 4, stem, bend);
    const tiers = lod ? 3 : 4;
    for (let t = 0; t < tiers; t++) {
      const y = ys + (top - ys) * (0.45 + 0.55 * (t / (tiers - 1))), cc = v3(lean.x * (y / top), y, lean.z * (y / top)), rr = S * (0.14 - 0.03 * t / tiers);
      const C = cc.clone(), CR = v3(rr, rr * 0.7, rr);
      crownCards(leaf, R, [{ c: C, r: rr, sq: 0.7, top: t / tiers, tint: [1, 1, 1] }], C, CR, { cards: lod ? 5 : 9, rRef: rr, size: 0.85, flutter: 0.006, bend, interior: 0, nw: [0.6, 0.2, 0.3], ao: [0.35, 0.4, 0.3, 0.1, 0.12, 0.3], tiles: { main: [TILE.BL_SPRIG, TILE.BL_B] } });
    }
  }
  return { pot: pot.geo(), wood: wood.geo(), core: core.geo(), leaf: leaf.geo(), flower: flower.geo() };
}

function buildWeeds(seed, lod) {
  const h = REF.weeds, R = rng(seed), leaf = new GB(), up = v3(0, 1, 0);
  const bend = (p) => 0.9 * h * Math.pow(Math.max(0, p.y) / h, 2);
  const ctx = { jit: 0.12, rotJ: 0.25, flutter: 0.004, bend, normal: (q, n) => up.clone().multiplyScalar(0.7).addScaledVector(n, 0.3).normalize(), color: (q) => { const ao = 0.42 + 0.58 * clamp(q.y / h); return [ao, ao, ao * 0.95]; } };
  const n = lod ? 2 : 3 + ((R() * 3) | 0);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI + R() * 0.5, nd = v3(Math.cos(a), 0, Math.sin(a)), s = h * (0.75 + 0.45 * R());
    ctx.up = up; leafCard(leaf, R, v3((R() - 0.5) * h * 0.3, s * 0.5 - 0.015, (R() - 0.5) * h * 0.3), nd, s, R() < 0.8 ? TILE.GRASS : TILE.WEED, ctx);
  }
  const ro = { ...ctx, jit: 0.25, rotJ: TAU, normal: (q, n) => up.clone().multiplyScalar(0.8).addScaledVector(n, 0.2).normalize(), color: (q) => [0.75, 0.75, 0.72] };
  for (let k = 0; k < (lod ? 1 : 1 + ((R() * 2) | 0)); k++) { const p = v3((R() - 0.5) * h * 0.6, 0.02 + 0.03 * R(), (R() - 0.5) * h * 0.6); ro.up = randDir(R); leafCard(leaf, R, p, up, h * (0.7 + 0.3 * R()), TILE.WEED, ro); }
  return { leaf: leaf.geo() };
}

const BUILD = { broadleaf: buildBroadleaf, pine: buildPine, street: buildStreet, bush: buildBush, hydrangea: buildHydrangea, potted: buildPotted, weeds: buildWeeds };
const PROTOS = new Map();
function getProto(kind, seed, lod, plant) {
  const key = `${kind}|${seed}|${lod}|${plant ?? ''}`;
  let p = PROTOS.get(key);
  if (!p) { p = BUILD[kind](seed, lod, plant); PROTOS.set(key, p); }
  return p;
}

// ------------------------------------------------------------------------------------------------ colours
const NAMED = {
  blue: '#a4b0dc', purple: '#b3a2d6', pink: '#e2b0cb', white: '#efecf6', red: '#e83a2e', orange: '#ff8a2a', magenta: '#e046a4', yellow: '#ffd23a',
  terracotta: '#c76a40', cement: '#a3a29c', glazed: '#ddd5c2', glazedBlue: '#6f8a9a', dark: '#5c3e2e',
};
function toColor(c, fallback) {
  if (c === undefined || c === null) return fallback.clone();
  if (c.isColor) return c.clone();
  if (Array.isArray(c)) return new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  if (typeof c === 'string' && NAMED[c]) return new THREE.Color(NAMED[c]);
  try { return new THREE.Color(c); } catch { return fallback.clone(); }
}
function leafTint(kind, seed, tint) {
  const a = hash1(seed * 3.17 + 0.3), b = hash1(seed * 5.71 + 0.9);
  const c = new THREE.Color(1.08, 1.02, 0.72).lerp(new THREE.Color(0.82, 0.96, 1.04), a).multiplyScalar(0.84 + 0.26 * b);
  if (kind === 'pine') c.lerp(new THREE.Color(1, 1, 1), 0.5);
  return tint !== undefined ? toColor(tint, c) : c;
}
function flowerColor(kind, seed, col) {
  const list = kind === 'hydrangea' ? ['blue', 'purple', 'blue', 'pink', 'purple'] : ['red', 'pink', 'white', 'orange', 'magenta', 'red'];
  const base = new THREE.Color(NAMED[list[(hash1(seed * 2.13 + 0.4) * list.length) | 0]]);
  base.multiplyScalar(0.92 + 0.16 * hash1(seed * 7.1));
  return col !== undefined ? toColor(col, base) : base;
}
function potColor(seed, col) {
  const r = hash1(seed * 4.41 + 0.2), name = r < 0.58 ? 'terracotta' : r < 0.74 ? 'cement' : r < 0.86 ? 'glazed' : r < 0.94 ? 'glazedBlue' : 'dark';
  const c = new THREE.Color(NAMED[name]).multiplyScalar(0.9 + 0.2 * hash1(seed * 9.3));
  return col !== undefined ? toColor(col, c) : c;
}
function partColor(part, kind, seed, it) {
  if (part === 'leaf' || part === 'core') return leafTint(kind, seed, it.tint);
  if (part === 'flower') return flowerColor(kind, seed, it.color);
  if (part === 'pot') return potColor(seed, it.potColor);
  const w = 0.85 + 0.25 * hash1(seed * 1.9); return new THREE.Color(w, w, w);
}

// ------------------------------------------------------------------------------------------------ public API
function normKind(kind, it) {
  if (BUILD[kind]) return kind;
  if (kind === 'tree' || kind === 'garden') return 'broadleaf';
  if (kind === 'zelkova') return 'street';
  if (kind === 'grass' || kind === 'weed') return 'weeds';
  if (kind === 'pot' || kind === 'plant') return 'potted';
  return it && it.height !== undefined && it.size === undefined ? 'broadleaf' : 'bush';
}
function instMesh(geo, part, n, opts) {
  const m = new THREE.InstancedMesh(geo, MAT[part], n);
  m.castShadow = opts.castShadow ?? true; m.receiveShadow = opts.receiveShadow ?? true;
  if (DEPTH[part]) m.customDepthMaterial = DEPTH[part];
  if (part !== 'pot') { m.onBeforeRender = syncWind; m.onBeforeShadow = syncWind; }
  m.name = `foliage-${part}`;
  return m;
}
function single(kind, o, size) {
  init();
  kind = normKind(kind, o);
  const seed = o.seed ?? 1, lod = o.detail === 'low' ? 1 : 0;
  const plant = kind === 'potted' ? o.plant : undefined;
  const proto = getProto(kind, seed, lod, plant);
  const s = (size ?? REF[kind]) / REF[kind];
  const g = new THREE.Group(); g.name = `foliage-${kind}`; g.userData.kind = kind;
  const mtx = new THREE.Matrix4().makeScale(s, s, s);
  for (const [part, geo] of Object.entries(proto)) {
    if (!geo) continue;
    const m = instMesh(geo, part, 1, o);
    m.setMatrixAt(0, mtx); m.setColorAt(0, partColor(part, kind, seed, o));
    m.computeBoundingSphere();
    g.add(m);
  }
  return g;
}
export function makeTree(o = {}) { return single(o.kind ?? 'broadleaf', o, o.height ?? o.size); }
export function makeBush(o = {}) { return single(o.kind ?? 'bush', o, o.size ?? o.height); }

export function scatter(list, opts = {}) {
  init();
  const nVar = Math.max(1, opts.variants ?? 4), lod0 = opts.detail === 'low' ? 1 : 0;
  const groups = new Map();
  for (const it of list) {
    const kind = normKind(it.kind, it);
    const seed = it.seed ?? ((it.x ?? 0) * 13.7 + (it.z ?? 0) * 7.3);
    const lod = it.lod ?? lod0;
    const v = Math.floor(hash1(seed * 1.37 + 0.5) * nVar) % nVar;
    const key = `${kind}|${v}|${lod}`;
    if (!groups.has(key)) groups.set(key, { kind, v, lod, items: [] });
    groups.get(key).items.push({ it, seed });
  }
  const root = new THREE.Group(); root.name = 'foliage-scatter';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new V3(), scl = new V3(), yAx = v3(0, 1, 0);
  const KSEED = { broadleaf: 11, pine: 23, street: 37, bush: 41, hydrangea: 53, potted: 67, weeds: 79 };
  for (const g of groups.values()) {
    const pSeed = 1000 + g.v * 7919 + KSEED[g.kind] * 131;
    const proto = getProto(g.kind, pSeed, g.lod, g.kind === 'potted' ? POT_PLANTS[g.v % 4] : undefined);
    for (const [part, geo] of Object.entries(proto)) {
      if (!geo) continue;
      const m = instMesh(geo, part, g.items.length, opts);
      g.items.forEach(({ it, seed }, i) => {
        const size = it.height ?? it.size ?? REF[g.kind], s = size / REF[g.kind];
        pos.set(it.x ?? 0, it.y ?? 0, it.z ?? 0); q.setFromAxisAngle(yAx, it.rotY ?? hash1(seed * 2.31 + 0.7) * TAU); scl.set(s, s, s);
        m.setMatrixAt(i, mtx.compose(pos, q, scl));
        m.setColorAt(i, partColor(part, g.kind, seed, it));
      });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      root.add(m);
    }
  }
  return root;
}