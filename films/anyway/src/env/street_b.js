// street_b — the shot-A lane, take B: a seaside shopping lane (shotengai) at magic hour, just after rain.
// LAYOUT.street: x = -10, z 140..310, 5.5 m of wet asphalt between two rows of small two-storey shops.
//  - wet asphalt with cracks, patches, worn edge lines, concrete gutter lids, manholes and puddles that mirror the
//    sky through a planar reflection (a mirrored camera renders the scene into a half-res HDR target, mip-blurred for
//    the damp asphalt and sharp in the puddles); this is the money shot.
//  - shops: noren curtains, lit vertical signs and fascia boards with invented names (canvas atlas), striped awnings,
//    paper lanterns, shutter boxes, interiors drawn with a parallax room shader (shelves, ceiling lights, curtains)
//  - the lane's north end: a low entrance arch, a corner convenience store, vending machines, a fruit stand, a tiny
//    shrine gate, bicycles; the east side steps down there so the ape shows over the rooftops.
//  - concrete utility poles with yellow/black guards, transformers, lamps, and many tangled wires drawn as
//    screen-space ribbons that never get thinner than a pixel (no shimmering).
// Footprint: x -26..6, z 138..312 (the city should leave it empty).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeTree, makeBush } from './foliage.js';

const LX = -10, HW = 2.75, XW = LX - HW, XE = LX + HW, ZA = 140, ZB = 310;
const EAST_POLES = [298, 267, 236.5, 207, 176.5, 149];
const WEST_POLES = [282, 251, 219.5, 188.5, 158];
const PX_E = XE - 0.1, PX_W = XW + 0.12;

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function xf(g, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); return g.applyMatrix4(_m);
}
function boxUV(g, s) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    let u, v;
    if (nx >= ny && nx >= nz) { u = p.getZ(i); v = p.getY(i); } else if (ny >= nz) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / s; uv[i * 2 + 1] = v / s;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const C = (h) => new THREE.Color(h);
const nearPole = (side, z0, z1, pad = 0.4) => (side < 0 ? WEST_POLES : EAST_POLES).some((z) => z > z0 - pad && z < z1 + pad);

// ---------------------------------------------------------------- geometry bins (merged per material)
class Bins {
  constructor() { this.b = {}; }
  add(key, g, color = 0xffffff, o = {}) {
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, c = color.isColor ? color : C(color), k = o.k ?? 1, grime = o.grime ?? 0;
    const ca = new Float32Array(n * 3), P = g.attributes.position;
    for (let i = 0; i < n; i++) {
      const y = P.getY(i), gm = grime ? 1 - grime * (1 - Math.min(1, Math.max(0, (y - (o.gy ?? 0)) / 2.2))) : 1;
      ca[i * 3] = c.r * k * gm; ca[i * 3 + 1] = c.g * k * gm; ca[i * 3 + 2] = c.b * k * gm;
    }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    if (!o.keepUV || !g.attributes.uv) boxUV(g, o.uv ?? 1);
    (this.b[key] ??= []).push(g);
  }
  box(key, x0, y0, z0, x1, y1, z1, color, o = {}) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const r = o.r ?? 0;
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w * 0.49, h * 0.49, d * 0.49)) : new THREE.BoxGeometry(w, h, d);
    xf(g, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o.ry ?? 0);
    this.add(key, g, color, o);
  }
}

// ---------------------------------------------------------------- shops, signs and the canvas atlas
const SHOPS = [
  { name: 'KISSA NAGI', sub: 'COFFEE · CAKE', bg: '#f3e7cf', fg: '#3b2418', ac: '#b5462e', noren: '#2c3e63', kind: 'cafe' },
  { name: 'UMIBE DRUG', sub: 'PHARMACY', bg: '#ffffff', fg: '#1d5fb0', ac: '#2bb673', noren: null, kind: 'drug' },
  { name: 'TAKOYA', sub: 'TAKOYAKI', bg: '#c8352a', fg: '#fff4e0', ac: '#ffd23f', noren: '#b8281e', kind: 'food' },
  { name: 'SHIOKAZE', sub: 'FRESH FISH', bg: '#1e3a5c', fg: '#ffffff', ac: '#7fd3ff', noren: '#1e3a5c', kind: 'fish' },
  { name: 'MOMO PAN', sub: 'BAKERY', bg: '#ffe9ef', fg: '#d0466d', ac: '#7a4a2a', noren: null, kind: 'bakery' },
  { name: 'NAMI-YU', sub: 'BATHHOUSE', bg: '#262330', fg: '#ffd27a', ac: '#ff7a59', noren: '#24447a', kind: 'bath' },
  { name: 'HOSHI BOOKS', sub: 'BOOKS · MAGAZINES', bg: '#f3f0e6', fg: '#20402e', ac: '#c9a227', noren: null, kind: 'books' },
  { name: 'KAMOME', sub: 'IZAKAYA', bg: '#5a1d16', fg: '#ffcf8a', ac: '#ff5a3c', noren: '#3a1410', kind: 'izakaya' },
  { name: 'YAOYA AOI', sub: 'FRUIT · VEG', bg: '#2f7d3b', fg: '#ffffff', ac: '#ffcf33', noren: null, kind: 'fruit' },
  { name: 'TSUKI RAMEN', sub: 'NOODLES', bg: '#f7d046', fg: '#2a1a10', ac: '#c0392b', noren: '#c0392b', kind: 'food' },
  { name: 'HANA', sub: 'FLOWERS', bg: '#ffffff', fg: '#c2407a', ac: '#56a35b', noren: null, kind: 'flower' },
  { name: 'SORA CYCLE', sub: 'BICYCLES', bg: '#0f6e8c', fg: '#ffffff', ac: '#ffd23f', noren: null, kind: 'shop' },
  { name: 'BAR MINATO', sub: 'SINCE 1972', bg: '#14121c', fg: '#ff6fa0', ac: '#7af0ff', noren: '#14121c', kind: 'izakaya' },
  { name: 'OKASHI KOBO', sub: 'SWEETS', bg: '#fff3d6', fg: '#a8452a', ac: '#e98bb0', noren: '#a8452a', kind: 'cafe' },
  { name: 'KAI SUSHI', sub: 'SUSHI', bg: '#f2efe6', fg: '#1b1b1b', ac: '#c0392b', noren: '#1b2a44', kind: 'food' },
  { name: 'NEKO TEA', sub: 'TEA · SENCHA', bg: '#2b4a3a', fg: '#f6e8c8', ac: '#e9c46a', noren: '#2b4a3a', kind: 'cafe' },
];
const AT = 2048;
const rectUV = (x, y, w, h) => [x / AT, 1 - (y + h) / AT, (x + w) / AT, 1 - y / AT];
const R_VSIGN = (i) => rectUV(i * 128, 0, 128, 512);
const R_FASCIA = (i) => rectUV((i % 4) * 512, 512 + Math.floor(i / 4) * 128, 512, 128);
const R_NOREN = (i) => rectUV((i % 8) * 256, 1024 + Math.floor(i / 8) * 256, 256, 256);
const R_VEND = (i) => rectUV(i * 256, 1536, 256, 512);
const R_KONBINI = rectUV(1024, 1536, 1024, 128);
const R_ARCH = rectUV(1024, 1664, 1024, 192);
const R_PLATE = (i) => rectUV(1024 + i * 128, 1856, 128, 192);

function shade(hex, k) { const c = C(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + k))); return '#' + c.getHexString(); }
function drawAtlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = AT;
  const g = cv.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, AT, AT);
  const R = rng(77);
  const fit = (txt, font, maxW, size, w = '') => { let s = size; do { g.font = `${w} ${s}px ${font}`; s -= 2; } while (g.measureText(txt).width > maxW && s > 8); return s + 2; };
  // vertical signs (lit boxes): the name runs top to bottom
  SHOPS.forEach((sh, i) => {
    const x = i * 128, y = 0;
    g.fillStyle = sh.bg; g.fillRect(x, y, 128, 512);
    g.strokeStyle = sh.ac; g.lineWidth = 8; g.strokeRect(x + 8, y + 8, 112, 496);
    g.save(); g.translate(x + 64, y + 250);
    const letters = sh.name.replace(/[^A-Z0-9 -]/g, '');
    if (letters.replace(/ /g, '').length <= 6) {
      const L = letters.replace(/ /g, '').split('');
      const step = Math.min(78, 430 / L.length);
      g.fillStyle = sh.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.floor(step * 0.92)}px Dela`;
      L.forEach((ch, k) => g.fillText(ch, 0, (k - (L.length - 1) / 2) * step));
    } else {
      g.rotate(Math.PI / 2); g.fillStyle = sh.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      const s = fit(sh.name, 'Dela', 430, 72); g.font = `${s}px Dela`; g.fillText(sh.name, 0, -4);
    }
    g.restore();
    g.fillStyle = sh.ac; g.fillRect(x + 20, y + 476, 88, 14);
  });
  // fascia boards
  SHOPS.forEach((sh, i) => {
    const x = (i % 4) * 512, y = 512 + Math.floor(i / 4) * 128;
    const gr = g.createLinearGradient(0, y, 0, y + 128); gr.addColorStop(0, sh.bg); gr.addColorStop(1, shade(sh.bg, -0.1));
    g.fillStyle = gr; g.fillRect(x, y, 512, 128);
    g.fillStyle = sh.ac; g.fillRect(x, y + 112, 512, 16); g.fillRect(x, y, 512, 6);
    g.fillStyle = sh.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = fit(sh.name, 'Dela', 400, 64); g.font = `${s}px Dela`; g.fillText(sh.name, x + 270, y + 50);
    g.font = '600 22px Outfit'; g.globalAlpha = 0.85; g.fillText(sh.sub, x + 270, y + 94); g.globalAlpha = 1;
    g.fillStyle = sh.ac; g.beginPath(); g.arc(x + 40, y + 58, 20, 0, 7); g.fill();
    g.fillStyle = sh.bg; g.font = '24px Dela'; g.fillText(sh.name[0], x + 40, y + 60);
  });
  // noren: indigo / red fabric with a big mark and the name
  SHOPS.forEach((sh, i) => {
    const x = (i % 8) * 256, y = 1024 + Math.floor(i / 8) * 256;
    g.fillStyle = sh.noren ?? '#2c3e63'; g.fillRect(x, y, 256, 256);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * R()})`; g.fillRect(x + R() * 256, y, 1 + R() * 2, 256); }
    g.strokeStyle = 'rgba(255,255,255,0.92)'; g.fillStyle = 'rgba(255,255,255,0.92)';
    g.lineWidth = 7; g.beginPath(); g.arc(x + 128, y + 104, 50, 0, 7); g.stroke();
    g.font = '62px Dela'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sh.name[0], x + 128, y + 108);
    const s = fit(sh.name, 'Dela', 210, 30); g.font = `${s}px Dela`; g.fillText(sh.name, x + 128, y + 200);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y, 256, 18);
  });
  // vending machine fronts
  const vcols = ['#d8262e', '#1f5fbf', '#f2f2f2', '#2f9a52'];
  for (let i = 0; i < 4; i++) {
    const x = i * 256, y = 1536;
    g.fillStyle = vcols[i]; g.fillRect(x, y, 256, 512);
    g.fillStyle = '#eef7ff'; g.fillRect(x + 16, y + 20, 224, 300);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      const bx = x + 24 + c * 31, by = y + 32 + r * 72;
      g.fillStyle = ['#e63946', '#f4a261', '#2a9d8f', '#264653', '#e9c46a', '#8ac926', '#1982c4', '#ffffff', '#6a4c93'][Math.floor(R() * 9)];
      g.fillRect(bx, by, 22, 46); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(bx + 3, by + 4, 4, 36);
      g.fillStyle = '#ff3b3b'; g.fillRect(bx + 4, by + 52, 14, 6);
    }
    g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillRect(x + 30, y + 400, 196, 60);
    g.fillStyle = '#9ad'; g.fillRect(x + 196, y + 340, 26, 40);
    g.fillStyle = i === 2 ? '#333' : '#fff'; g.font = '600 22px Outfit'; g.textAlign = 'center'; g.fillText(['COLD · HOT', 'DRINKS', 'TEA · WATER', 'COFFEE'][i], x + 110, y + 362);
  }
  // convenience store fascia (an invented brand)
  { const x = 1024, y = 1536; g.fillStyle = '#ffffff'; g.fillRect(x, y, 1024, 128);
    g.fillStyle = '#1aa7a1'; g.fillRect(x, y + 72, 1024, 20); g.fillStyle = '#ff8a2b'; g.fillRect(x, y + 92, 1024, 18); g.fillStyle = '#2b5fc2'; g.fillRect(x, y + 110, 1024, 18);
    g.fillStyle = '#1b6e6a'; g.font = '56px Dela'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('NAGISA MART', x + 40, y + 38);
    g.fillStyle = '#ff8a2b'; g.font = '700 40px Outfit'; g.textAlign = 'right'; g.fillText('24h', x + 990, y + 40); }
  // shotengai arch sign
  { const x = 1024, y = 1664; const gr = g.createLinearGradient(0, y, 0, y + 192); gr.addColorStop(0, '#fff7e8'); gr.addColorStop(1, '#ffe2b8');
    g.fillStyle = gr; g.fillRect(x, y, 1024, 192); g.strokeStyle = '#c0392b'; g.lineWidth = 12; g.strokeRect(x + 10, y + 10, 1004, 172);
    g.fillStyle = '#b8281e'; g.font = '84px Dela'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHIOKAZE-DORI', x + 512, y + 86);
    g.fillStyle = '#2c3e63'; g.font = '600 30px Outfit'; g.fillText('SEASIDE SHOPPING STREET', x + 512, y + 152);
    for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#c0392b' : '#2c7fb8'; g.beginPath(); g.arc(x + 60 + k * 113, y + 24, 7, 0, 7); g.fill(); } }
  // address plates / small boards
  const plates = [['#1f4fa0', 'SHIOKAZE', '3-12'], ['#1f4fa0', 'SHIOKAZE', '3-14'], ['#2e7d4f', 'CLINIC', '120m'], ['#f2f2f2', 'NO', 'PARKING'],
    ['#1f4fa0', 'MINATO', '2-7'], ['#c0392b', 'KEEP', 'LEFT'], ['#f4c430', 'SCHOOL', 'ZONE'], ['#2a2a2a', 'BAR', 'B1F']];
  plates.forEach((pl, i) => { const x = 1024 + i * 128, y = 1856; g.fillStyle = pl[0]; g.fillRect(x, y, 128, 192); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 5; g.strokeRect(x + 6, y + 6, 116, 180);
    g.fillStyle = pl[0] === '#f2f2f2' || pl[0] === '#f4c430' ? '#222' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = fit(pl[1], 'Outfit', 104, 30, '700'); g.font = `700 ${s}px Outfit`; g.fillText(pl[1], x + 64, y + 70); g.font = '700 34px Outfit'; g.fillText(pl[2], x + 64, y + 124); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function stripeTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = '#f2c21b'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#151515';
  for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * 64, 128); g.lineTo(k * 64 + 32, 128); g.lineTo(k * 64 + 32 + 128, 0); g.lineTo(k * 64 + 128, 0); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------------------------------------------------------------- shaders
const COMMON_GLSL = /* glsl */`
float sbH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sbN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(sbH(i), sbH(i + vec2(1., 0.)), u.x), mix(sbH(i + vec2(0., 1.)), sbH(i + vec2(1., 1.)), u.x), u.y); }
float sbF(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * sbN(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s / .96875; }
vec2 sbV(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(sbH(i + g), sbH(i + g + 17.3));
    vec2 r = g + o - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(sqrt(d1), sqrt(d2)); }
`;

// road: MeshStandardMaterial + procedural wet asphalt + planar reflection
function roadMaterial(T, refl) {
  const m = new THREE.MeshStandardMaterial({ map: T.diff, normalMap: T.nor, roughnessMap: T.rough, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.35 });
  m.userData.u = { tRefl: { value: refl.texture }, uReflMat: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uReflOn: { value: 1 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;
uniform sampler2D tRefl; uniform mat4 uReflMat; uniform float uTime, uReflOn;
${COMMON_GLSL}
`).replace('#include <map_fragment>', `
vec2 q = vWP.xz;
float lx = (q.x - (${LX.toFixed(2)})) / ${HW.toFixed(2)};
float edgeD = ${HW.toFixed(2)} - abs(q.x - (${LX.toFixed(2)}));
float gut = 1. - smoothstep(0.36, 0.38, edgeD);
float n0 = sbF(q * vec2(0.30, 0.16) + 3.1);
float n1 = sbF(q * vec2(1.3, 0.9) + 11.7);
float rut = exp(-pow((abs(lx) - 0.42) / 0.16, 2.));
float pool = exp(-pow((q.y - 262.) / 10.5, 2.)) * (1. - smoothstep(0.55, 0.95, abs(lx + 0.05)));
float pool2 = exp(-pow((q.y - 226.) / 7.0, 2.)) * (1. - smoothstep(0.3, 0.9, abs(lx - 0.25))) + exp(-pow((q.y - 192.) / 6.0, 2.)) * (1. - smoothstep(0.2, 0.8, abs(lx + 0.2)));
float n2 = sbF(q * vec2(0.9, 0.55) + 21.3);
float pool3 = exp(-pow((q.y - 282.5) / 5.0, 2.)) * (1. - smoothstep(0.2, 0.85, abs(lx + 0.25))) + 0.8 * exp(-pow((q.y - 276.) / 3.0, 2.)) * (1. - smoothstep(0.1, 0.6, abs(lx - 0.45)));
float pv = n0 + 0.1 * rut + 0.30 * pool + 0.26 * pool2 + 0.42 * pool3 + 0.24 * (n2 - 0.5) + 0.14 * (n1 - 0.5) - 0.06 * smoothstep(0.6, 1.0, abs(lx));
float fwp = fwidth(pv) + 1e-4;
float puddle = smoothstep(0.585 - fwp, 0.585 + fwp, pv) * (1. - gut);
float damp = smoothstep(0.42, 0.585, pv);
vec2 cw = q * vec2(0.85, 0.6) + vec2(sbN(q * 0.7), sbN(q * 0.7 + 5.3)) * 1.3;
vec2 vv = sbV(cw);
float ce = vv.y - vv.x; float cfw = fwidth(ce) * 1.2 + 1e-4;
float crack = (1. - smoothstep(0.012, 0.012 + cfw + 0.02, ce)) * smoothstep(0.48, 0.62, sbF(q * 0.09 + 7.3)) * (1. - gut);
vec2 pc = floor((q + vec2(0., 1.3)) / vec2(2.2, 6.5)); float ph = sbH(pc + 3.7);
vec2 pf = fract((q + vec2(0., 1.3)) / vec2(2.2, 6.5));
float pty = 0.1 + 0.2 * sbH(pc);
float patchM = step(0.78, ph) * step(0.12, pf.x) * step(pf.x, 0.88) * step(pty, pf.y) * step(pf.y, 0.75) * (1. - gut);
vec2 pe = min(pf - vec2(0.12, pty), vec2(0.88, 0.75) - pf);
float seam = patchM * (1. - smoothstep(0.0, 0.012, min(pe.x * 2.2, pe.y * 6.5)));
float wl = smoothstep(0.075, 0.06, abs(edgeD - 0.55)) * smoothstep(0.32, 0.55, sbF(q * vec2(3., 0.8) + 1.1));
float zeb = step(abs(q.y - 238.2), 1.1) * step(0.5, fract((q.x + 0.25) / 0.9)) * step(0.45, edgeD) * smoothstep(0.3, 0.55, sbF(q * vec2(2.5, 1.5) + 8.1));
zeb = max(zeb, step(abs(q.y - 240.0), 0.15) * step(0.45, edgeD) * smoothstep(0.35, 0.6, sbF(q * 3. + 2.)));
wl = max(wl, zeb);
float green = smoothstep(0.38, 0.40, edgeD) * smoothstep(0.50, 0.48, edgeD) * step(lx, 0.) * smoothstep(0.25, 0.5, sbF(q * 1.7 + 4.4));
vec2 mh[3]; mh[0] = vec2(${(LX + 0.7).toFixed(2)}, 264.5); mh[1] = vec2(${(LX - 0.9).toFixed(2)}, 229.0); mh[2] = vec2(${(LX + 0.4).toFixed(2)}, 186.0);
float man = 0., manPat = 0.;
for (int i = 0; i < 3; i++) { vec2 dd = q - mh[i]; float r = length(dd); float a = smoothstep(0.33, 0.32, r); if (a > man) { man = a;
  float ang = atan(dd.y, dd.x); manPat = step(0.5, fract(r * 22.)) * 0.5 + step(0.5, fract(ang * 3.8197 + r * 6.)) * 0.5; manPat = mix(manPat, 1., smoothstep(0.28, 0.3, r)); } }
#include <map_fragment>
vec3 asph = diffuseColor.rgb;
asph = mix(asph, asph * vec3(0.78, 0.8, 0.86), 0.5);
asph *= mix(1., 0.62, patchM);
asph = mix(asph, vec3(0.025), crack * 0.85);
asph = mix(asph, vec3(0.02), seam);
vec3 conc = vec3(0.34, 0.33, 0.31) * (0.8 + 0.4 * sbN(q * vec2(6., 1.2)));
float lidJ = smoothstep(0.03, 0.0, abs(fract(q.y / 0.6) - 0.5) - 0.47);
float slot = step(abs(fract(q.y / 0.6 + 0.25) - 0.5), 0.12) * step(abs(edgeD - 0.11), 0.03);
conc = mix(conc, vec3(0.06), max(lidJ * 0.7, slot));
asph = mix(asph, conc, gut);
asph = mix(asph, vec3(0.72, 0.72, 0.68), wl * (1. - gut));
asph = mix(asph, vec3(0.10, 0.28, 0.16), green * 0.7);
asph = mix(asph, mix(vec3(0.05, 0.05, 0.055), vec3(0.16, 0.15, 0.14), manPat), man);
float wet = 0.75 + 0.25 * damp;
asph *= mix(1., 0.55, wet * (1. - wl * 0.5));
asph *= mix(1., 0.35, puddle);
diffuseColor.rgb = asph;
`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor * 0.62, 0.62, gut * 0.6);
roughnessFactor = mix(roughnessFactor, 0.24, damp * (1. - gut));
roughnessFactor = mix(roughnessFactor, 0.55, wl);
roughnessFactor = mix(roughnessFactor, 0.04, puddle);
roughnessFactor = mix(roughnessFactor, 0.35, man);
`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(mix(normal, nonPerturbedNormal, clamp(puddle * 0.97 + damp * 0.25, 0., 1.)));
`).replace('#include <opaque_fragment>', `
{
  vec3 Vv = normalize(cameraPosition - vWP);
  float NdV = clamp(Vv.y, 0., 1.);
  float Fr = 0.07 + 0.93 * pow(1. - NdV, 3.);       // stylised: anime wet roads mirror strongly even close up
  vec4 rp = uReflMat * vec4(vWP, 1.0);
  vec2 ruv = rp.xy / rp.w;
  vec2 rip = vec2(sbN(q * 3.1 + uTime * 0.3) - 0.5, sbN(q * 3.1 + 7.7 - uTime * 0.25) - 0.5);
  vec2 dis = (normal.xy - nonPerturbedNormal.xy);
  vec2 uvP = ruv + rip * 0.0035 + dis * 0.01;
  vec3 sharp = textureLod(tRefl, uvP, 0.0).rgb;
  vec3 blr = vec3(0.);
  float lod = mix(4.2, 2.2, damp);
  vec2 uvW = ruv + dis * 0.06;
  for (int i = 0; i < 6; i++) { float o = (float(i) - 2.5) / 2.5; blr += textureLod(tRefl, uvW + vec2(o * 0.0025, o * 0.028 * (1. - 0.6 * damp)), lod).rgb; }
  blr /= 6.;
  vec3 Rc = mix(blr, sharp, puddle);
  float amt = Fr * mix(mix(0.2, 0.48, damp), 0.92, puddle) * (1. - wl * 0.5) * (1. - gut * 0.75) * (1. - man * 0.4) * uReflOn;
  outgoingLight = outgoingLight * (1. - amt) + Rc * amt;
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'street_b_road';
  return m;
}

// windows / shopfronts: a parallax room behind glass
const WIN_VERT = /* glsl */`
attribute vec4 aRoom; attribute vec4 aDim;
varying vec2 vUv; varying vec3 vWP; varying vec4 vRoom; varying vec4 vDim;
#include <fog_pars_vertex>
void main(){ vUv = uv; vRoom = aRoom; vDim = aDim; vec4 wp = modelMatrix * vec4(position, 1.); vWP = wp.xyz;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;
const WIN_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vWP; varying vec4 vRoom; varying vec4 vDim;
uniform float uTime;
#include <fog_pars_fragment>
${COMMON_GLSL}
vec3 pal(float h){ return 0.5 + 0.45 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67))); }
void main(){
  float sgn = vDim.z; vec3 N = vec3(sgn, 0., 0.); vec3 Rt = vec3(0., 0., -sgn);
  vec3 rd = normalize(vWP - cameraPosition);
  vec3 d = vec3(dot(rd, Rt), rd.y, max(dot(rd, -N), 1e-3));
  float w = vDim.x, h = vDim.y, depth = vRoom.x, seed = vRoom.y, L = vRoom.z, kind = vRoom.w;
  vec2 p = vUv * vec2(w, h);
  bool shop = kind < 0.5 || kind > 2.5;
  float fl = shop ? -0.02 : -0.95, cei = h + (shop ? 0.25 : 0.45), mx = 0.5;
  float tx = d.x > 0. ? (w + mx - p.x) / d.x : (-mx - p.x) / min(d.x, -1e-4);
  float ty = d.y > 0. ? (cei - p.y) / d.y : (fl - p.y) / min(d.y, -1e-4);
  float tz = depth / d.z;
  float t = min(tx, min(ty, tz));
  vec3 H = vec3(p, 0.) + d * t;
  vec3 lc = kind > 2.5 ? vec3(0.85, 0.95, 1.0) : (shop ? vec3(1.0, 0.82, 0.6) : vec3(1.0, 0.68, 0.42));
  vec3 lamp = vec3(w * 0.5, cei - 0.05, depth * 0.45);
  float fall = 0.35 + 0.65 / (1. + dot(H - lamp, H - lamp) * 0.35);
  vec3 col;
  float hs = sbH(vec2(seed, 3.1));
  if (t == ty && d.y > 0.) {
    col = vec3(0.75) * (1.0 + 2.5 * smoothstep(0.9, 0.3, length((H.xz - lamp.xz) / vec2(w * 0.35 + 0.2, 0.5))));
  } else if (t == ty) {
    col = mix(vec3(0.25, 0.2, 0.17), vec3(0.42, 0.40, 0.38), hs) * (0.8 + 0.2 * step(0.5, fract(H.x * 2.) + fract(H.z * 2.) - 0.5));
  } else {
    vec2 wuv = t == tz ? H.xy : vec2(H.z, H.y);
    vec3 wall = mix(vec3(0.82, 0.76, 0.66), vec3(0.62, 0.70, 0.66), hs);
    col = wall;
    if (shop) {
      float row = floor((wuv.y - 0.15) / 0.42); float fy = fract((wuv.y - 0.15) / 0.42);
      if (wuv.y > 0.15 && wuv.y < 2.05) {
        float cell = floor(wuv.x / (0.09 + 0.06 * hs));
        float ph = 0.45 + 0.4 * sbH(vec2(cell * 3.1, row + seed));
        vec3 goods = mix(vec3(0.55, 0.5, 0.45), pal(sbH(vec2(cell, row) + seed * 7.1) * (kind > 2.5 ? 1. : 0.6) + seed), kind > 2.5 ? 0.7 : 0.5);
        goods *= 0.45 + 0.4 * sbH(vec2(cell * 1.7, row + 3.));
        col = fy < 0.1 ? vec3(0.7, 0.66, 0.6) : (fy < 0.1 + 0.85 * ph ? goods : wall * 0.45);
        col *= 0.8 + 0.2 * step(0.04, fract(wuv.x / 0.9));
      }
    } else {
      if (t == tz && abs(wuv.x - w * (0.3 + 0.4 * hs)) < 0.28 && abs(wuv.y - 1.2) < 0.2) col = pal(hs + 0.3) * 0.6;
      if (wuv.y < 0.1) col *= 0.7;
    }
    col *= 0.75 + 0.25 * smoothstep(0., 0.6, min(min(H.x + mx, w + mx - H.x), depth - H.z + 0.3));
  }
  col *= lc * fall * L;
  if (kind > 0.5 && kind < 1.5) {
    float cw = w * (0.22 + 0.25 * sbH(vec2(seed, 9.)));
    float cx = min(p.x, w - p.x);
    float fold = 0.75 + 0.25 * sin(p.x * 26. + seed);
    if (cx < cw) col = mix(vec3(0.95, 0.85, 0.7), vec3(0.6, 0.75, 0.85), step(0.6, hs)) * lc * L * 0.55 * fold + vec3(0.01);
  }
  if (kind > 1.5 && kind < 2.5) {
    float bl = 0.6 + 0.4 * vUv.y - 0.35 * smoothstep(0.25, 0.0, abs(vUv.x - 0.3 - 0.4 * hs) - 0.1) * step(vUv.y, 0.7);
    col = lc * L * 0.9 * bl + vec3(0.03, 0.035, 0.05);
  }
  col += vec3(0.012, 0.012, 0.018);
  float Fr = 0.04 + 0.96 * pow(1. - d.z, 5.);
  vec3 refl = mix(vec3(0.05, 0.045, 0.06), vec3(0.75, 0.42, 0.45), smoothstep(-0.05, 0.45, rd.y));
  col = mix(col, refl, Fr * (kind > 1.5 && kind < 2.5 ? 0.4 : 0.85));
  float fr = 0.035;
  float frame = max(step(min(min(p.x, w - p.x), min(p.y, h - p.y)), fr), step(abs(p.x - w * 0.5), 0.022) * step(kind, 2.5) * step(0.5, kind));
  if (shop && kind < 0.5) frame = max(frame, step(abs(p.x - w * 0.5), 0.025) * step(1.2, w));
  col = mix(col, vec3(0.30, 0.31, 0.33), frame);
  gl_FragColor = vec4(col, 1.);
  #include <fog_fragment>
}
`;

// wires: ribbons expanded in screen space, never thinner than ~1.25 px (coverage goes into alpha)
const WIRE_VERT = /* glsl */`
attribute vec3 aPrev; attribute vec3 aNext; attribute float aSide; attribute float aRad; attribute vec3 aCol;
uniform vec2 uRes;
varying float vSide; varying float vCov; varying vec3 vCol; varying float vEdge;
#include <fog_pars_vertex>
void main(){
  mat4 PV = projectionMatrix * modelViewMatrix;
  vec4 c = PV * vec4(position, 1.), cp = PV * vec4(aPrev, 1.), cn = PV * vec4(aNext, 1.);
  vCol = aCol; vSide = aSide; vCov = 1.; vEdge = 1.;
  if (c.w > 0.05 && cp.w > 0.05 && cn.w > 0.05) {
    vec2 hres = uRes * 0.5;
    vec2 s0 = cp.xy / cp.w * hres, s1 = cn.xy / cn.w * hres;
    vec2 dir = s1 - s0; dir = length(dir) > 1e-4 ? normalize(dir) : vec2(1., 0.);
    vec2 nr = vec2(-dir.y, dir.x);
    float px = 2. * aRad * projectionMatrix[1][1] * hres.y / c.w;
    float dw = max(px, 1.25);
    vCov = px / dw;
    float hw2 = dw * 0.5 + 0.75;
    vEdge = hw2 / (dw * 0.5);
    c.xy += nr * aSide * hw2 / hres * c.w;
  }
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
  #include <fog_vertex>
  gl_Position = c;
}
`;
const WIRE_FRAG = /* glsl */`
varying float vSide; varying float vCov; varying vec3 vCol; varying float vEdge;
#include <fog_pars_fragment>
void main(){
  float a = 1. - smoothstep(1., vEdge, abs(vSide) * vEdge);
  float al = a * vCov;
  if (al < 0.004) discard;
  gl_FragColor = vec4(vCol, al);
  #include <fog_fragment>
}
`;

function catenary(a, b, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push(new THREE.Vector3(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u), a.z + (b.z - a.z) * u));
  }
  return pts;
}

// ---------------------------------------------------------------- the module
export default class StreetB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'street_b';
    ctx.scene.add(this.root);
    this.lights = []; this.fruit = []; this.plants = []; this.bikes = []; this.trees = [];
  }

  async init() {
    const ctx = this.ctx;
    await Promise.all([
      new FontFace('Dela', 'url(./assets/fonts/DelaGothicOne-Regular.ttf)').load().then((f) => document.fonts.add(f)).catch(() => {}),
      new FontFace('Outfit', 'url(./assets/fonts/Outfit-Variable.ttf)', { weight: '100 900' }).load().then((f) => document.fonts.add(f)).catch(() => {}),
    ]);
    const ids = ['white_plaster_rough_01', 'painted_plaster_wall', 'japanese_cedar_planks', 'grey_roof_tiles', 'rough_concrete', 'concrete_block_wall_02', 'asphalt_02'];
    const tx = {};
    await Promise.all(ids.map(async (id) => { try { tx[id] = await ctx.tex(id); } catch { tx[id] = null; } }));
    this.atlas = drawAtlas();
    const std = (t, o = {}) => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 1 });
      if (t) { m.map = t.diff; m.normalMap = t.nor; m.roughnessMap = t.rough; m.normalScale = new THREE.Vector2(o.ns ?? 0.8, o.ns ?? 0.8); }
      return m;
    };
    const guard = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.5, vertexColors: true });
    this.M = {
      plaster: std(tx.white_plaster_rough_01, { ns: 0.6 }), paint: std(tx.painted_plaster_wall, { ns: 0.7 }), wood: std(tx.japanese_cedar_planks, { ns: 0.9 }),
      roof: std(tx.grey_roof_tiles, { ns: 1.0, env: 1.2 }), conc: std(tx.rough_concrete, { ns: 0.8 }), block: std(tx.concrete_block_wall_02, { ns: 1.0 }),
      metal: std(null, { roughness: 0.42, metalness: 0.55 }), plain: std(null, { roughness: 0.65 }), cloth: std(null, { roughness: 0.95, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      sign: new THREE.MeshStandardMaterial({ map: this.atlas, roughness: 0.55, side: THREE.DoubleSide }),
      signLit: new THREE.MeshStandardMaterial({ map: this.atlas, emissiveMap: this.atlas, emissive: new THREE.Color(1, 0.95, 0.88), emissiveIntensity: 0.9, roughness: 0.4, side: THREE.DoubleSide }),
      signSoft: new THREE.MeshStandardMaterial({ map: this.atlas, emissiveMap: this.atlas, emissive: new THREE.Color(1, 0.85, 0.7), emissiveIntensity: 0.22, roughness: 0.9, side: THREE.DoubleSide }),
      guard,
    };
    // planar reflection target (half resolution, mip-blurred)
    const rw = Math.max(64, Math.round(ctx.W * 0.5)), rh = Math.max(64, Math.round(ctx.H * 0.5));
    this.reflRT = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 0 });
    this.reflCam = new THREE.PerspectiveCamera();
    this.B = new Bins();
    this.wins = [];
    this.wireList = [];
    this.buildRoad(tx.asphalt_02);
    this.buildSides();
    this.buildNorthEnd();
    this.buildPoles();
    this.buildLanterns();
    this.finish();
  }

  // ------------------------------------------------ the road (reflective)
  buildRoad(T) {
    const g = new THREE.PlaneGeometry(HW * 2, ZB - ZA + 4, 1, 1); g.rotateX(-Math.PI / 2); g.translate(LX, 0, (ZA + ZB) / 2);
    boxUV(g, 2.6);
    const mat = roadMaterial(T ?? { diff: null, nor: null, rough: null }, this.reflRT);
    this.roadMat = mat;
    const road = new THREE.Mesh(g, mat); road.receiveShadow = true; road.name = 'street_b_road';
    const self = this;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), cp = new THREE.Vector3(), vp = new THREE.Vector4();
    const tm = mat.userData.u.uReflMat.value;
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    const clip = new THREE.Vector4(), q = new THREE.Vector4(), pl = new THREE.Plane();
    const fwd = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3();
    road.onBeforeRender = (renderer, scene, camera) => {
      if (self._inRefl) return;
      const rc = self.reflCam;
      cp.setFromMatrixPosition(camera.matrixWorld);
      if (cp.y <= 0.01) return;
      rc.fov = camera.fov; rc.aspect = camera.aspect; rc.near = camera.near; rc.far = camera.far; rc.zoom = camera.zoom ?? 1;
      fwd.set(0, 0, -1).transformDirection(camera.matrixWorld); fwd.y = -fwd.y;
      up.set(0, 1, 0).transformDirection(camera.matrixWorld); up.y = -up.y;
      rc.position.set(cp.x, -cp.y, cp.z); rc.up.copy(up); rc.lookAt(tgt.copy(rc.position).add(fwd));
      rc.updateMatrixWorld(true);
      rc.projectionMatrix.copy(camera.projectionMatrix);
      rc.projectionMatrix.elements[8] *= -1; rc.projectionMatrix.elements[12] *= -1;
      rc._reversedDepth = camera.reversedDepth === true;
      tm.copy(bias).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
      // oblique near plane = the road plane (handles the reversed depth buffer)
      pl.copy(plane).applyMatrix4(rc.matrixWorldInverse);
      clip.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
      const P = rc.projectionMatrix.elements;
      if (rc._reversedDepth) {
        q.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, P[10] / P[14]);
        const s = 1 / clip.dot(q);
        P[2] = -s * clip.x; P[6] = -s * clip.y; P[10] = -1 - s * clip.z; P[14] = -s * clip.w;
      } else {
        q.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
        clip.multiplyScalar(2 / clip.dot(q));
        P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w;
      }
      rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
      const cur = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
      renderer.getCurrentViewport(vp);
      self._inRefl = true; road.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(self.reflRT);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, rc);
      renderer.shadowMap.autoUpdate = auto;
      renderer.setRenderTarget(cur);
      renderer.state.viewport(vp);
      road.visible = true; self._inRefl = false;
    };
    this.root.add(road);
    const B = this.B;
    B.box('conc', -26, -0.3, ZA - 2, XW, 0.06, ZB + 2, 0x8a847c, { uv: 2 });
    B.box('conc', XE, -0.3, ZA - 2, 6, 0.06, ZB + 2, 0x8a847c, { uv: 2 });
  }

  // ------------------------------------------------ shops on both sides
  buildSides() {
    const R = rng(1234);
    const west = [];
    let z = ZB + 2;
    const wplan = [7.2, 6.0, 5.4, 7.8, 'a1.6', 6.4, 5.6, 7.0, 6.2, 'a2.2', 5.8, 6.6, 7.4, 5.2, 6.8, 'a1.8', 6.0, 7.2, 5.6, 6.4, 6.6, 'a2.0', 5.8, 7.0, 6.2, 6.0, 7.6, 5.4];
    let si = 0;
    for (const w of wplan) { if (z < 152) break;
      if (typeof w === 'string') { z -= Number(w.slice(1)); continue; }
      const z1 = z, z0 = Math.max(150, z - w); west.push({ z0, z1, shop: si++ % SHOPS.length }); z = z0; }
    const east = [];
    z = ZB + 2;
    const eplan = [6.4, 7.0, 5.6, 6.8, 6.0, 'a1.4', 7.4, 5.8, 6.6, 6.2, 7.0, 5.4, 6.4];
    for (const w of eplan) { if (z < 230) break;
      if (typeof w === 'string') { z -= Number(w.slice(1)); continue; }
      const z1 = z, z0 = Math.max(228, z - w); east.push({ z0, z1, shop: si++ % SHOPS.length }); z = z0; }
    for (const p of west) this.shop(-1, p.z0, p.z1, SHOPS[p.shop], p.shop, R, p.z0 < 192 ? 7.4 : 9.8);
    for (const p of east) this.shop(1, p.z0, p.z1, SHOPS[p.shop], p.shop, R, p.z0 < 262 ? 7.0 : 9.0);
    // the row behind the shops (seen through alleys and over low roofs)
    const B = this.B;
    for (let zz = ZA + 4; zz < ZB; zz += 9 + R() * 5) {
      const w = 7 + R() * 4, hW = 6 + R() * 4, hE = 5 + R() * 3;
      B.box('plaster', -26, 0, zz, -22.5 + R() * 1.5, hW, zz + w, C().setHSL(0.08 + R() * 0.06, 0.12, 0.62 + R() * 0.15), { uv: 3, grime: 0.35 });
      if (zz > 236) B.box('plaster', 2 + R() * 1.5, 0, zz, 6, hE + 2, zz + w, C().setHSL(0.06 + R() * 0.08, 0.1, 0.6 + R() * 0.15), { uv: 3, grime: 0.35 });
    }
  }

  // one shop building. side -1 = west (facade faces +x), +1 = east (facade faces -x)
  shop(side, z0, z1, sh, si, R, hMax) {
    const B = this.B;
    const out = side;
    const sb = 0.15 + R() * 0.25;
    const fx = side < 0 ? XW - sb : XE + sb;
    const D = 8 + R() * 3;
    const X = (a) => fx + out * a;
    const za = z0 + 0.06, zb = z1 - 0.06, W = zb - za, zm = (za + zb) / 2;
    const g1 = 3.3 + R() * 0.3;
    const st = R() < 0.2 && hMax > 9 ? 3 : 2;
    const H = Math.min(hMax, g1 + (st - 1) * (2.8 + R() * 0.25) + 0.35);
    const hue = R(), style = R();
    const wallKey = style < 0.45 ? 'plaster' : style < 0.75 ? 'paint' : 'wood';
    const wallCol = wallKey === 'wood' ? C().setHSL(0.07, 0.35, 0.36 + R() * 0.12) : C().setHSL((0.05 + hue * 0.12) % 1, 0.08 + R() * 0.2, 0.6 + R() * 0.25);
    const xs = (a, b) => [Math.min(X(a), X(b)), Math.max(X(a), X(b))];
    const pole = nearPole(side, za, zb);
    let [x0, x1] = xs(0.36, D);
    B.box(wallKey === 'wood' ? 'plaster' : wallKey, x0, 0, za, x1, H, zb, wallKey === 'wood' ? C().setHSL(0.08, 0.1, 0.55) : wallCol, { uv: 2.5, grime: 0.3 });
    [x0, x1] = xs(0, 0.32);
    B.box(wallKey, x0, g1, za, x1, H, zb, wallCol, { uv: wallKey === 'wood' ? 1.6 : 2.5, grime: 0.2, gy: g1 });
    for (const zz of [za, zb - 0.32]) { [x0, x1] = xs(0, 0.32); B.box(wallKey === 'wood' ? 'wood' : 'conc', x0, 0, zz, x1, g1, zz + 0.32, wallKey === 'wood' ? wallCol : C().setHSL(0.08, 0.05, 0.55), { uv: 1.5, grime: 0.35 }); }
    const open = W - 0.64;
    this.win(side, X(0.33), za + 0.32, zb - 0.32, 0.08, g1 - 0.75, 0, 3.6 + R() * 2, si + 0.37, 1.5 + R() * 1.3);
    [x0, x1] = xs(-0.12, 0.34); B.box('metal', x0, g1 - 0.75, za + 0.3, x1, g1 - 0.45, zb - 0.3, 0xb8b8b4, { r: 0.04 });
    const fy0 = g1 - 0.42, fy1 = g1 + 0.22;
    [x0, x1] = xs(-0.14, 0.0); B.box('plain', x0, fy0 - 0.03, za + 0.05, x1, fy1 + 0.03, zb - 0.05, 0x3a3a3c, { r: 0.02 });
    this.quad(R() < 0.7 ? 'signLit' : 'sign', X(-0.145), (fy0 + fy1) / 2, zm, W - 0.2, fy1 - fy0, side, R_FASCIA(si));
    if (!pole && R() < 0.78) this.awning(side, X(0), za + 0.15, zb - 0.15, fy0 - 0.06, 0.85 + R() * 0.5, R);
    if (sh.noren) {
      const nw = Math.min(1.8, open * 0.55), nz = zm + (R() - 0.5) * (open - nw) * 0.6;
      const panels = 3, pw = nw / panels;
      for (let k = 0; k < panels; k++) {
        const u0 = k / panels, u1 = (k + 1) / panels, r = R_NOREN(si);
        const uv = [r[0] + (r[2] - r[0]) * u0, r[1] + (r[3] - r[1]) * 0.12, r[0] + (r[2] - r[0]) * u1, r[3]];
        this.quad('signSoft', X(0.1), g1 - 0.75 - 0.5, nz - nw / 2 + pw * (k + 0.5), pw - 0.04, 1.0, side, uv, (R() - 0.5) * 0.05);
      }
      [x0, x1] = xs(0.06, 0.14); B.box('wood', x0, g1 - 0.78, nz - nw / 2 - 0.1, x1, g1 - 0.74, nz + nw / 2 + 0.1, 0x6b4a2e);
    }
    for (let f = 1; f < st; f++) {
      const y0 = g1 + (f - 1) * 2.85 + 0.85, wh = 1.15 + R() * 0.25;
      const nW = W > 6.5 ? 3 : W > 4.6 ? 2 : 1;
      const lit = R() < 0.6;
      const kind = R() < 0.4 ? 2 : 1;
      for (let k = 0; k < nW; k++) {
        const cz = za + (W * (k + 0.5)) / nW, ww = Math.min(1.7, (W / nW) * 0.62);
        this.win(side, X(-0.005), cz - ww / 2, cz + ww / 2, y0, wh, kind, 3.5, si * 3 + k + f * 0.7, lit ? 0.9 + R() * 1.3 : 0.06);
        [x0, x1] = xs(-0.08, 0.02); B.box('metal', x0, y0 - 0.06, cz - ww / 2 - 0.05, x1, y0, cz + ww / 2 + 0.05, 0xa9aaa8, { r: 0.01 });
        [x0, x1] = xs(-0.05, 0.0); B.box('metal', x0, y0 + wh, cz - ww / 2 - 0.04, x1, y0 + wh + 0.05, cz + ww / 2 + 0.04, 0x8e8f90);
      }
      if (R() < 0.35) {
        const by = y0 - 0.85;
        [x0, x1] = xs(-0.75, 0.0); B.box('conc', x0, by - 0.12, za + 0.2, x1, by, zb - 0.2, 0x9a958e, { r: 0.02 });
        [x0, x1] = xs(-0.75, -0.7); B.box('metal', x0, by + 0.9, za + 0.2, x1, by + 0.95, zb - 0.2, 0x5a5d60);
        for (let zz = za + 0.25; zz < zb - 0.2; zz += 0.12) { [x0, x1] = xs(-0.735, -0.715); B.box('metal', x0, by, zz, x1, by + 0.9, zz + 0.018, 0x5a5d60); }
        if (R() < 0.6) {
          [x0, x1] = xs(-0.55, -0.52); B.box('metal', x0, by + 1.45, za + 0.3, x1, by + 1.48, zb - 0.3, 0xc0c0c0);
          for (let k = 0; k < 4; k++) { const cz = za + 0.6 + R() * (W - 1.2); [x0, x1] = xs(-0.6, -0.48); B.box('cloth', x0, by + 0.75, cz, x1, by + 1.45, cz + 0.4 + R() * 0.3, C().setHSL(R(), 0.4, 0.75)); }
        }
      }
      if (R() < 0.7) {
        const cz = za + 0.5 + R() * (W - 1.4), ay = R() < 0.5 ? y0 + wh + 0.3 : y0 - 0.85;
        [x0, x1] = xs(-0.32, 0.0); B.box('plain', x0, ay, cz, x1, ay + 0.6, cz + 0.8, 0xd9d6cf, { r: 0.03 });
        const fan = new THREE.CircleGeometry(0.22, 20); fan.rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2); fan.translate(X(-0.325), ay + 0.3, cz + 0.45);
        B.add('plain', fan, 0x2a2a2c);
      }
    }
    { const pz = R() < 0.5 ? za + 0.12 : zb - 0.12; const pg = new THREE.CylinderGeometry(0.045, 0.045, H, 8); pg.translate(X(-0.08), H / 2, pz); B.add('plain', pg, 0x8f908c); }
    if (hMax > 8 && R() < 0.6) {
      const pitch = 0.42 + R() * 0.12, ov = 0.55, ridgeA = D * 0.5, rise = ridgeA * pitch;
      const len = Math.hypot(ridgeA + ov, (ridgeA + ov) * pitch);
      const ang = Math.atan(pitch);
      const roofCol = C().setHSL(0.62, 0.08, 0.32 + R() * 0.1);
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(len, 0.12, W + 0.5);
        const aC = s < 0 ? (ridgeA - ov) / 2 : ridgeA + (ridgeA + ov) / 2;
        const yC = H + rise / 2 - (ov * pitch) / 2;
        g.rotateZ(side * s < 0 ? ang : -ang);
        g.translate(X(aC), yC + 0.06, zm);
        B.add('roof', g, roofCol, { uv: 2.0 });
      }
      [x0, x1] = xs(ridgeA - 0.15, ridgeA + 0.15); B.box('roof', x0, H + rise - 0.02, za - 0.25, x1, H + rise + 0.16, zb + 0.25, 0x3c3f44, { r: 0.05, uv: 1 });
      [x0, x1] = xs(-ov - 0.04, -ov + 0.02); B.box('wood', x0, H - ov * pitch - 0.18, za - 0.25, x1, H - ov * pitch + 0.02, zb + 0.25, 0x4a3a2c);
    } else {
      [x0, x1] = xs(-0.05, D); B.box('conc', x0, H, za, x1, H + 0.45, zb, C().setHSL(0.08, 0.05, 0.5 + R() * 0.15), { uv: 2, r: 0.03 });
      if (R() < 0.5) { const tz = za + 1 + R() * (W - 2.5); [x0, x1] = xs(2.5, 3.6); B.box('plain', x0, H + 0.45, tz, x1, H + 1.5, tz + 1.1, 0x9cb5c4, { r: 0.08 }); }
      if (R() < 0.6) { const az = za + 0.6 + R() * (W - 1.2); const ag = new THREE.CylinderGeometry(0.02, 0.02, 2.2, 5); ag.translate(X(2), H + 1.5, az); B.add('metal', ag, 0x777777);
        for (let k = 0; k < 5; k++) { const bg = new THREE.BoxGeometry(0.02, 0.02, 0.9 - k * 0.12); bg.translate(X(2), H + 2.2 + k * 0.12, az); B.add('metal', bg, 0x777777); } }
    }
    if (R() < 0.85) {
      const sz = R() < 0.5 ? za + 0.2 : zb - 0.2;
      if (!nearPole(side, sz, sz, 0.7)) {
        const sh0 = g1 + 0.25, sh1 = Math.min(H - 0.15, sh0 + 2.3 + R() * 0.6);
        [x0, x1] = xs(-0.85, -0.12);
        B.box('plain', x0, sh0, sz - 0.07, x1, sh1, sz + 0.07, 0xe8e6e0, { r: 0.03 });
        for (const s of [-1, 1]) this.quad('signLit', (X(-0.85) + X(-0.12)) / 2, (sh0 + sh1) / 2, sz + s * 0.075, 0.66, sh1 - sh0 - 0.08, 0, R_VSIGN(si), 0, s);
        [x0, x1] = xs(-0.16, 0.0); B.box('metal', x0, sh0 + 0.3, sz - 0.03, x1, sh0 + 0.36, sz + 0.03, 0x555555); B.box('metal', x0, sh1 - 0.36, sz - 0.03, x1, sh1 - 0.3, sz + 0.03, 0x555555);
      }
    }
    if (sh.kind === 'izakaya' || sh.kind === 'food') {
      for (const s of [-1, 1]) { const lz = zm + s * Math.min(1.1, open * 0.35); this.lantern(X(-0.35), g1 - 1.0, lz, sh.kind === 'izakaya' ? 0xff3a20 : 0xffa040, 0.3, 0.52); }
    }
    if (R() < 0.55) {                                   // nobori banners out front
      const nb = 1 + Math.floor(R() * 2);
      for (let k = 0; k < nb; k++) {
        const bz = za + 0.5 + R() * (W - 1.0), bx = X(-0.62 - R() * 0.2);
        if (nearPole(side, bz, bz, 0.6)) continue;
        const pg = new THREE.CylinderGeometry(0.015, 0.015, 2.7, 6); pg.translate(bx, 1.35, bz); B.add('metal', pg, 0x888888);
        const r = R_VSIGN(Math.floor(R() * 16));
        this.quad('signSoft', bx, 1.6, bz - 0.24 * (side < 0 ? 1 : 1), 0.42, 1.75, 0, r, 0, 1);
        this.quad('signSoft', bx, 1.6, bz - 0.24, 0.42, 1.75, 0, r, 0, -1);
        const tg = new THREE.CylinderGeometry(0.008, 0.008, 0.46, 4); tg.rotateX(Math.PI / 2); tg.translate(bx, 2.5, bz - 0.24); B.add('metal', tg, 0x888888);
      }
    }
    if (st >= 2 && R() < 0.35) {                        // a signboard across part of the upper floor
      const sy0 = g1 + 0.45, sy1 = sy0 + 0.75, sw = Math.min(W - 0.6, 2.4 + R() * 1.5), szc = za + 0.3 + sw / 2 + R() * Math.max(0, W - 0.6 - sw);
      [x0, x1] = xs(-0.12, -0.02); B.box('plain', x0, sy0 - 0.04, szc - sw / 2 - 0.04, x1, sy1 + 0.04, szc + sw / 2 + 0.04, 0x2a2a2c, { r: 0.02 });
      this.quad(R() < 0.5 ? 'signLit' : 'sign', X(-0.125), (sy0 + sy1) / 2, szc, sw, sy1 - sy0, side, R_FASCIA(Math.floor(R() * 16)));
    }
    this.frontGoods(side, X, za, zb, sh, R, g1);
    if (z0 > 236 && this.lights.length < 6 && R() < 0.6) this.addLight(X(-0.9), 2.3, zm, 0xffc890, 5.5, 7.5);
  }

  awning(side, fx, za, zb, y, depth, R) {
    const B = this.B, out = side;
    const drop = 0.38, ang = Math.atan2(drop, depth), len = Math.hypot(depth, drop);
    const sw = 0.32, n = Math.max(2, Math.round((zb - za) / sw));
    const ca = C().setHSL(R(), 0.55 + R() * 0.3, 0.42 + R() * 0.15), cb = C(0xf3efe6), plain = R() < 0.35;
    for (let k = 0; k < n; k++) {
      const z0 = za + ((zb - za) * k) / n, z1 = za + ((zb - za) * (k + 1)) / n;
      const col = plain || k % 2 ? ca : cb;
      const g = new THREE.BoxGeometry(len, 0.03, z1 - z0); g.rotateZ(side < 0 ? -ang : ang); g.translate(fx - out * depth / 2, y - drop / 2, (z0 + z1) / 2);
      B.add('cloth', g, col);
      const v = new THREE.BoxGeometry(0.02, 0.26, z1 - z0); v.translate(fx - out * depth, y - drop - 0.12, (z0 + z1) / 2);
      B.add('cloth', v, col);
    }
    const fg = new THREE.CylinderGeometry(0.018, 0.018, zb - za, 6); fg.rotateX(Math.PI / 2); fg.translate(fx - out * depth, y - drop, (za + zb) / 2); B.add('metal', fg, 0x444444);
  }

  frontGoods(side, X, za, zb, sh, R, g1) {
    const B = this.B;
    const W = zb - za;
    let x0, x1;
    const xs = (a, b) => [Math.min(X(a), X(b)), Math.max(X(a), X(b))];
    if (sh.kind === 'fruit' || sh.kind === 'fish' || sh.kind === 'flower') {
      for (let tier = 0; tier < 2; tier++) {
        const a0 = -0.85 + tier * 0.42, a1 = a0 + 0.46, y = 0.45 + tier * 0.28;
        [x0, x1] = xs(a0, a1); B.box('wood', x0, 0, za + 0.35, x1, y, zb - 0.35, 0x7a5a3a, { r: 0.01 });
        for (let zz = za + 0.4; zz < zb - 0.8; zz += 0.62) {
          [x0, x1] = xs(a0 + 0.02, a1 - 0.02); B.box('wood', x0, y, zz, x1, y + 0.16, zz + 0.56, 0xb08a5a, { r: 0.01 });
          const fc = sh.kind === 'fish' ? C(0xdfe8ee) : sh.kind === 'flower' ? [C(0xff5fa2), C(0xffd23f), C(0xffffff), C(0xb25fff), C(0xff7a3d)][Math.floor(R() * 5)] : [C(0xff8c1a), C(0xd4231c), C(0xf2d22e), C(0x6cbf3a), C(0x8e2b5a)][Math.floor(R() * 5)];
          this.fruit.push({ x: (X(a0) + X(a1)) / 2, y: y + 0.16, z: zz + 0.28, w: Math.abs(X(a1) - X(a0)) - 0.08, d: 0.5, col: fc, fish: sh.kind === 'fish' });
        }
      }
    }
    if (sh.kind === 'cafe' || sh.kind === 'bakery' || sh.kind === 'books') {
      const bz = za + 0.6 + R() * (W - 1.4);
      for (const s of [-1, 1]) { const gg = new THREE.BoxGeometry(0.04, 0.85, 0.5); gg.rotateZ(s * 0.18); gg.translate(X(-0.75) + s * 0.08, 0.42, bz); B.add('plain', gg, 0x2a2420); }
      this.quad('sign', X(-0.75) + (side < 0 ? 0.13 : -0.13), 0.5, bz, 0.4, 0.5, side, R_FASCIA((SHOPS.indexOf(sh) + 3) % 16));
    }
    const np = Math.floor(R() * 3.4);
    for (let k = 0; k < np; k++) {
      const pz = za + 0.4 + R() * (W - 0.8), s = 0.5 + R() * 0.6, pa = -0.3 - R() * 0.25;
      const ph = 0.3 * s + 0.12;
      const pot = new THREE.CylinderGeometry(0.17 * s + 0.08, 0.12 * s + 0.06, ph, 12); pot.translate(X(pa), ph / 2, pz);
      B.add('plain', pot, [0xa0522d, 0xc9c3b6, 0x5a6b7a, 0x8a4a2a][Math.floor(R() * 4)]);
      this.plants.push({ x: X(pa), z: pz, y: ph - 0.02, size: 0.5 + s * 0.6, seed: Math.floor(R() * 1000) });
    }
    if (R() < 0.3) this.bikes.push({ x: X(-0.4), z: za + 0.9 + R() * Math.max(0.1, W - 1.8), ry: (R() - 0.5) * 0.3 });
  }

  // a textured quad facing the lane (side +-1) or facing +-z (side 0, s = facing sign)
  quad(key, x, y, z, w, h, side, uv, tilt = 0, s = 1) {
    const g = new THREE.PlaneGeometry(w, h);
    const a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + (uv[2] - uv[0]) * a.getX(i), uv[1] + (uv[3] - uv[1]) * a.getY(i));
    if (tilt) g.rotateZ(tilt);
    if (side < 0) g.rotateY(Math.PI / 2); else if (side > 0) g.rotateY(-Math.PI / 2); else if (s < 0) g.rotateY(Math.PI);
    g.translate(x, y, z);
    this.B.add(key, g, 0xffffff, { keepUV: true });
  }

  win(side, x, z0, z1, y0, h, kind, depth, seed, light) { this.wins.push({ side, x, z0, z1, y0, h, kind, depth, seed, light }); }

  lantern(x, y, z, color, r = 0.3, h = 0.55) {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12; const rr = r * Math.sin(Math.PI * (0.08 + 0.84 * u)) * (1 + 0.03 * Math.sin(u * 60)); pts.push(new THREE.Vector2(Math.max(0.02, rr), (u - 0.5) * h)); }
    const g = new THREE.LatheGeometry(pts, 14); g.translate(x, y, z);
    this.B.add('glow', g, C(color), { k: 2.3 });
    for (const s of [-1, 1]) { const cap = new THREE.CylinderGeometry(r * 0.32, r * 0.32, 0.05, 10); cap.translate(x, y + s * h * 0.48, z); this.B.add('plain', cap, 0x151515); }
  }

  addLight(x, y, z, color, intensity, dist) {
    const L = new THREE.PointLight(color, intensity, dist, 2); L.position.set(x, y, z); this.root.add(L); this.lights.push(L);
  }

  // ------------------------------------------------ the north end: east side steps down, arch, konbini, shrine, vending
  buildNorthEnd() {
    const B = this.B, R = rng(99);
    this.lowShop(214.2, 227.6, SHOPS[8], 8, 4.1, R);
    // vending machines + bicycle parking (z 201..214)
    B.box('block', XE + 3.4, 0, 201.2, XE + 3.6, 1.4, 214, 0xb9b4aa, { uv: 1.2 });
    for (let k = 0; k < 3; k++) {
      const vz = 211.2 - k * 1.08, vx = XE + 0.85;
      B.box('plain', vx - 0.4, 0.06, vz - 0.5, vx + 0.42, 1.86, vz + 0.5, [0xc8262e, 0x1f5fbf, 0xeeeeee][k], { r: 0.04 });
      this.quad('signLit', vx - 0.41, 1.12, vz, 0.9, 1.42, 1, R_VEND(k));
      B.box('plain', vx - 0.44, 0.08, vz - 0.48, vx - 0.4, 0.42, vz + 0.48, 0x222222);
    }
    this.addLight(XE + 0.1, 1.3, 210.2, 0xd8ecff, 4.0, 6.5);
    for (let k = 0; k < 4; k++) this.bikes.push({ x: XE + 1.55, z: 207.0 - k * 0.72, ry: Math.PI / 2 + 0.12 * ((k % 3) - 1) });
    const rk = new THREE.BoxGeometry(0.05, 0.05, 3.4); rk.translate(XE + 2.3, 0.32, 205.8); B.add('metal', rk, 0x8a8a8a);
    // the tiny shrine (z 184..200): gravel, torii facing the lane, stone lanterns, a hokora, sacred trees
    B.box('conc', XE + 0.2, 0.0, 184.2, XE + 9, 0.09, 200.6, 0x7d776f, { uv: 0.8 });
    const tx = XE + 1.3, tz = 192.4, ver = 0xc23a1e;
    for (const s of [-1, 1]) {
      const p = new THREE.CylinderGeometry(0.11, 0.13, 2.65, 14); p.translate(tx, 1.32, tz + s * 0.95); B.add('plain', p, ver);
      const base = new THREE.CylinderGeometry(0.16, 0.16, 0.22, 14); base.translate(tx, 0.11, tz + s * 0.95); B.add('plain', base, 0x1a1a1a);
    }
    B.box('plain', tx - 0.09, 2.15, tz - 1.28, tx + 0.09, 2.3, tz + 1.28, ver, { r: 0.02 });
    { const kas = new THREE.BoxGeometry(0.26, 0.16, 2.9, 1, 1, 12); const P = kas.attributes.position;
      for (let i = 0; i < P.count; i++) { const zz = P.getZ(i); P.setY(i, P.getY(i) + 0.09 * Math.pow(Math.abs(zz) / 1.45, 2.2)); }
      kas.computeVertexNormals(); kas.translate(tx, 2.62, tz); B.add('plain', kas, ver);
      const top = kas.clone(); top.translate(0, 0.13, 0); B.add('plain', top, 0x1b1b1b); }
    B.box('plain', tx - 0.05, 2.3, tz - 0.12, tx + 0.05, 2.6, tz + 0.12, ver);
    { const pts = catenary(new THREE.Vector3(tx - 0.02, 2.05, tz - 0.86), new THREE.Vector3(tx - 0.02, 2.05, tz + 0.86), 0.18, 16);
      const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 6); B.add('plain', rope, 0xc9b27a);
      for (let k = 1; k < 4; k++) { const pp = pts[k * 4]; B.box('glow', pp.x - 0.005, pp.y - 0.32, pp.z - 0.05, pp.x + 0.005, pp.y - 0.04, pp.z + 0.05, 0xf4f1ea, { k: 0.9 }); } }
    for (const s of [-1, 1]) {
      const lx = XE + 2.6, lz = tz + s * 1.7;
      B.box('conc', lx - 0.22, 0, lz - 0.22, lx + 0.22, 0.25, lz + 0.22, 0x9a958d, { r: 0.04 });
      const col = new THREE.CylinderGeometry(0.08, 0.1, 0.6, 8); col.translate(lx, 0.55, lz); B.add('conc', col, 0x9a958d);
      B.box('conc', lx - 0.2, 0.85, lz - 0.2, lx + 0.2, 1.2, lz + 0.2, 0x9a958d, { r: 0.03 });
      B.box('glow', lx - 0.13, 0.92, lz - 0.13, lx + 0.13, 1.12, lz + 0.13, 0xffb060, { k: 2.2 });
      const cap = new THREE.ConeGeometry(0.34, 0.28, 4); cap.rotateY(Math.PI / 4); cap.translate(lx, 1.34, lz); B.add('conc', cap, 0x8a857d);
    }
    { const hx = XE + 5.4; B.box('conc', hx - 0.6, 0, tz - 0.7, hx + 0.6, 0.6, tz + 0.7, 0x8f8a82, { r: 0.03 });
      B.box('wood', hx - 0.45, 0.6, tz - 0.5, hx + 0.45, 1.5, tz + 0.5, 0x7a5232, { uv: 0.8 });
      B.box('glow', hx - 0.47, 0.8, tz - 0.3, hx - 0.45, 1.35, tz + 0.3, 0xffc070, { k: 1.4 });
      for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.85, 0.06, 1.35); g.rotateZ(s * 0.55); g.translate(hx + s * 0.32, 1.72, tz); B.add('roof', g, 0x3a3d42, { uv: 0.8 }); }
      B.box('plain', hx - 0.08, 1.88, tz - 0.72, hx + 0.08, 1.98, tz + 0.72, 0x2a2a2a); }
    this.trees.push({ kind: 'broadleaf', x: XE + 8.2, z: 197.5, height: 10.5, seed: 7 });
    this.trees.push({ kind: 'broadleaf', x: XE + 7.6, z: 186.2, height: 7.0, seed: 8 });
    for (let k = 0; k < 4; k++) this.plants.push({ x: XE + 0.6 + R() * 0.4, z: 185 + k * 4.1, y: 0.05, size: 0.8 + R() * 0.5, seed: 30 + k, kind: 'bush' });
    this.lowShop(172.6, 184.0, SHOPS[10], 10, 4.3, R);
    this.lowShop(161.2, 172.4, SHOPS[11], 11, 4.0, R);
    // the corner convenience store (z 138..160)
    { const kx0 = XE + 0.9, kx1 = XE + 14, kz0 = ZA - 1.5, kz1 = 160.6, kh = 4.3;
      B.box('plaster', kx0 + 0.4, 0, kz0, kx1, kh, kz1, 0xe9e6df, { uv: 2.5 });
      B.box('conc', kx0 - 0.05, kh - 0.05, kz0 - 0.1, kx1, kh + 0.35, kz1 + 0.1, 0xdedad2, { r: 0.04 });
      B.box('plain', kx0 - 0.04, kh - 0.95, kz0, kx0 + 0.4, kh - 0.05, kz1, 0xf4f4f2);
      this.quad('signLit', kx0 - 0.05, kh - 0.5, (kz0 + kz1) / 2 + 2, 15, 0.86, 1, R_KONBINI);
      this.win(1, kx0 + 0.35, kz0 + 1.0, kz1 - 0.6, 0.06, 2.75, 3, 7, 51.3, 7.5);
      B.box('metal', kx0 + 0.25, 2.8, kz0 + 0.9, kx0 + 0.45, 3.0, kz1 - 0.5, 0xc9c9c9);
      for (let zz = kz0 + 1.0; zz < kz1 - 0.5; zz += 2.4) B.box('metal', kx0 + 0.27, 0.05, zz, kx0 + 0.42, 2.82, zz + 0.07, 0xc9c9c9);
      this.addLight(kx0 - 1.2, 2.6, 151, 0xe6f2ff, 26, 16);
      for (let k = 0; k < 3; k++) this.bikes.push({ x: kx0 - 0.95, z: 152.5 + k * 0.75, ry: Math.PI / 2 }); }
    // the entrance arch (low, the ape stands above it in the frame)
    { const az = 146.5, ah = 5.7;
      for (const s of [-1, 1]) { const px = LX + s * 3.35; const pg = new THREE.CylinderGeometry(0.13, 0.15, ah, 14); pg.translate(px, ah / 2, az); B.add('metal', pg, 0x6f7479);
        const cap = new THREE.SphereGeometry(0.2, 12, 8); cap.translate(px, ah + 1.25, az); B.add('glow', cap, 0xffe2b0, { k: 2.5 }); }
      B.box('plain', LX - 3.6, ah - 0.15, az - 0.18, LX + 3.6, ah + 0.95, az + 0.18, 0xe8e2d6, { r: 0.05 });
      this.quad('signLit', LX, ah + 0.4, az + 0.19, 6.6, 1.0, 0, R_ARCH, 0, 1);
      this.quad('signLit', LX, ah + 0.4, az - 0.19, 6.6, 1.0, 0, R_ARCH, 0, -1);
      B.box('metal', LX - 3.7, ah + 0.95, az - 0.22, LX + 3.7, ah + 1.05, az + 0.22, 0xc0392b);
      for (let k = 0; k < 9; k++) { const bx = LX - 3.2 + k * 0.8; const bulb = new THREE.SphereGeometry(0.06, 8, 6); bulb.translate(bx, ah - 0.22, az + 0.2); B.add('glow', bulb, 0xffd59a, { k: 4 }); } }
  }

  // a single-storey shop on the east side (open front, deep awning)
  lowShop(z0, z1, sh, si, h, R) {
    const B = this.B, fx = XE + 0.35, za = z0 + 0.05, zb = z1 - 0.05, zm = (za + zb) / 2, W = zb - za;
    const D = 7;
    B.box('paint', fx + 0.36, 0, za, fx + D, h, zb, C().setHSL(0.1 + R() * 0.1, 0.15, 0.7), { uv: 2.5, grime: 0.3 });
    B.box('conc', fx, 0, za, fx + 0.3, 0.5, zb, 0x9a958e);
    for (const zz of [za, zb - 0.25]) B.box('conc', fx, 0, zz, fx + 0.3, h, zz + 0.25, 0xa49e96, { grime: 0.3 });
    this.win(1, fx + 0.33, za + 0.25, zb - 0.25, 0.5, h - 1.6, 0, 4.5, si * 1.3 + 0.2, 3.2);
    B.box('plain', fx - 0.14, h - 1.0, za + 0.05, fx + 0.36, h - 0.25, zb - 0.05, 0x333336, { r: 0.02 });
    this.quad('signLit', fx - 0.145, h - 0.62, zm, W - 0.2, 0.7, 1, R_FASCIA(si));
    if (!nearPole(1, za, zb)) this.awning(1, fx, za + 0.1, zb - 0.1, h - 1.05, 1.4, R);
    B.box('conc', fx - 0.1, h, za - 0.05, fx + D, h + 0.3, zb + 0.05, 0x8d8880, { r: 0.03 });
    const X = (a) => fx + a;
    this.frontGoods(1, X, za, zb, sh, R, h);
    if (sh.kind === 'fruit') this.addLight(fx - 1.0, 2.4, zm, 0xffd9a0, 6, 7);
  }

  // ------------------------------------------------ utility poles and the wire tangle
  buildPoles() {
    const B = this.B, R = rng(4242);
    const east = EAST_POLES.map((z) => ({ x: PX_E, z, side: 1 }));
    const west = WEST_POLES.map((z) => ({ x: PX_W, z, side: -1 }));
    const att = [];
    for (const p of [...east, ...west]) {
      const H = p.side > 0 ? 11.6 : 9.6;
      const g = new THREE.CylinderGeometry(0.115, 0.17, H, 16, 1); g.translate(p.x, H / 2, p.z); B.add('conc', g, 0xb9b5ad, { uv: 1.2 });
      const gs = new THREE.CylinderGeometry(0.2, 0.2, 2.0, 20, 1, true); const ua = gs.attributes.uv; for (let i = 0; i < ua.count; i++) ua.setXY(i, ua.getX(i) * 3, ua.getY(i) * 3.2);
      gs.translate(p.x, 1.0, p.z); B.add('guard', gs, 0xffffff, { keepUV: true });
      for (let y = 2.6; y < H - 1.4; y += 0.45) { const a = (Math.floor(y / 0.45) % 2 ? 1 : -1) * Math.PI / 2 + 0.6; const sg = new THREE.CylinderGeometry(0.012, 0.012, 0.32, 5); sg.rotateZ(Math.PI / 2); sg.rotateY(a); sg.translate(p.x + Math.cos(a) * 0.12, y, p.z - Math.sin(a) * 0.12); B.add('metal', sg, 0x555555); }
      this.quad('sign', p.x, 2.9, p.z + 0.17, 0.26, 0.42, 0, R_PLATE(Math.floor(R() * 8)), 0, 1);
      const band = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16); band.translate(p.x, 2.3, p.z); B.add('metal', band, 0x333333);
      if (p.side > 0) {
        for (const [y, w] of [[H - 0.35, 1.9], [H - 1.35, 1.5]]) {
          B.box('metal', p.x - w / 2, y - 0.05, p.z - 0.05, p.x + w / 2, y + 0.05, p.z + 0.05, 0x6b6e70);
          for (const k of [-1, 0, 1]) { const ix = p.x + k * (w / 2 - 0.12); const ig = new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8); ig.translate(ix, y + 0.13, p.z); B.add('plain', ig, 0xe8e4dc); }
        }
        if (R() < 0.6) { const tg = new THREE.CylinderGeometry(0.27, 0.27, 0.85, 16); tg.translate(p.x + 0.38, H - 3.1, p.z); B.add('metal', tg, 0x9da3a6);
          B.box('metal', p.x + 0.1, H - 2.9, p.z - 0.05, p.x + 0.2, H - 2.8, p.z + 0.05, 0x666666);
          for (const k of [-1, 1]) { const bg = new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6); bg.translate(p.x + 0.38 + k * 0.12, H - 2.6, p.z); B.add('plain', bg, 0xddd8cf); } }
        const ly = 6.4 + R() * 0.6;
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(p.x, ly - 0.6, p.z), new THREE.Vector3(p.x - 0.25, ly + 0.05, p.z), new THREE.Vector3(p.x - 0.9, ly + 0.25, p.z), new THREE.Vector3(p.x - 1.35, ly + 0.15, p.z)]);
        B.add('metal', new THREE.TubeGeometry(curve, 12, 0.035, 6), 0x7d8286);
        B.box('metal', p.x - 1.62, ly - 0.02, p.z - 0.13, p.x - 1.18, ly + 0.14, p.z + 0.13, 0x8b9094, { r: 0.04 });
        B.box('glow', p.x - 1.58, ly - 0.05, p.z - 0.1, p.x - 1.22, ly - 0.01, p.z + 0.1, 0xffcf98, { k: 3.6 });
        if (p.z > 200 && this.lights.length < 11) this.addLight(p.x - 1.4, ly - 0.3, p.z, 0xffc890, 15, 15);
      } else {
        B.box('metal', p.x - 0.7, H - 0.4, p.z - 0.04, p.x + 0.7, H - 0.3, p.z + 0.04, 0x6b6e70);
      }
      att.push({ x: p.x, z: p.z, H, side: p.side });
    }
    const dark = new THREE.Color(0.018, 0.018, 0.022), grey = new THREE.Color(0.04, 0.04, 0.045);
    const wire = (pts, rad = 0.008, col = dark) => this.wireList.push({ pts, rad, col });
    const nE = east.length;
    for (let i = 0; i < nE - 1; i++) {
      const a = att[i], b = att[i + 1];
      for (const k of [-1, 0, 1]) wire(catenary(new THREE.Vector3(a.x + k * 0.83, a.H - 0.2, a.z), new THREE.Vector3(b.x + k * 0.83, b.H - 0.2, b.z), 0.32 + 0.05 * k, 40), 0.009);
      for (const k of [-1, 1]) wire(catenary(new THREE.Vector3(a.x + k * 0.63, a.H - 1.2, a.z), new THREE.Vector3(b.x + k * 0.63, b.H - 1.2, b.z), 0.45, 40), 0.008);
      for (let t = 0; t < 4; t++) {
        const y = 7.8 - t * 0.28, off = 0.2 + t * 0.05;
        wire(catenary(new THREE.Vector3(a.x - off, y, a.z), new THREE.Vector3(b.x - off, y - 0.05, b.z), 0.55 + t * 0.12 + R() * 0.2, 48), t === 0 ? 0.022 : 0.013, t === 0 ? grey : dark);
      }
      if (R() < 0.7) { const cz = a.z - Math.sign(a.z - b.z) * (1.2 + R()); const pts = []; for (let k = 0; k <= 48; k++) { const u = (k / 48) * Math.PI * 2 * 2.2; pts.push(new THREE.Vector3(a.x - 0.3 + Math.cos(u) * 0.05, 7.1 + Math.sin(u) * 0.28 - k * 0.002, cz + Math.cos(u) * 0.28)); } wire(pts, 0.008); }
      { const mz = (a.z + b.z) / 2 + (R() - 0.5) * 6; const yy = 7.25; B.box('plain', a.x - 0.36, yy - 0.15, mz - 0.25, a.x - 0.12, yy + 0.1, mz + 0.25, 0x2b2b2b, { r: 0.03 }); }
    }
    for (let i = nE; i < att.length - 1; i++) {
      const a = att[i], b = att[i + 1];
      for (let t = 0; t < 3; t++) wire(catenary(new THREE.Vector3(a.x + 0.15 + t * 0.06, a.H - 0.4 - t * 0.3, a.z), new THREE.Vector3(b.x + 0.15 + t * 0.06, b.H - 0.4 - t * 0.3, b.z), 0.5 + t * 0.15, 40), t === 0 ? 0.018 : 0.011, t === 0 ? grey : dark);
    }
    for (let i = 0; i < nE; i++) {
      const a = att[i];
      const wj = att.slice(nE).reduce((best, w) => (Math.abs(w.z - a.z) < Math.abs(best.z - a.z) ? w : best));
      if (Math.abs(wj.z - a.z) < 20) {
        wire(catenary(new THREE.Vector3(a.x, a.H - 1.25, a.z), new THREE.Vector3(wj.x, wj.H - 0.4, wj.z), 0.5, 40), 0.009);
        wire(catenary(new THREE.Vector3(a.x - 0.2, 7.6, a.z), new THREE.Vector3(wj.x + 0.15, wj.H - 0.75, wj.z), 0.7, 40), 0.012);
      }
      for (let k = 0; k < 5; k++) {
        const toWest = k % 2 === 0;
        const dz = (k - 2) * (3 + R() * 3.5);
        const tx = toWest ? XW - 0.4 : XE + 0.45, ty = 5.2 + R() * 1.4;
        wire(catenary(new THREE.Vector3(a.x - 0.15, a.H - 1.3 - R() * 3.5, a.z), new THREE.Vector3(tx, ty, a.z + dz), 0.25 + R() * 0.45, 32), 0.006 + R() * 0.004);
      }
    }
    for (const w of att.slice(nE)) for (let k = 0; k < 3; k++) {
      const dz = (k - 1) * (4 + R() * 3); wire(catenary(new THREE.Vector3(w.x, w.H - 0.5, w.z), new THREE.Vector3(XW - 0.4, 5.6 + R(), w.z + dz), 0.2 + R() * 0.3, 24), 0.006);
    }
  }

  // strings of paper lanterns across the lane
  buildLanterns() {
    const zs = [289, 275, 261, 247, 233, 219, 205, 191, 177];
    const R = rng(808);
    zs.forEach((z, i) => {
      const a = new THREE.Vector3(XW - 0.35, 4.75, z + (R() - 0.5)), b = new THREE.Vector3(XE + 0.35, 4.6, z + 1.5 + (R() - 0.5));
      const pts = catenary(a, b, 0.42, 30);
      this.wireList.push({ pts, rad: 0.006, col: new THREE.Color(0.03, 0.03, 0.03) });
      for (let k = 1; k < 6; k++) {
        const p = pts[k * 5];
        const red = (k + i) % 2 === 0;
        this.lantern(p.x, p.y - 0.36, p.z, red ? 0xff3420 : 0xfff0d0, 0.17, 0.34);
        this.wireList.push({ pts: [p.clone(), new THREE.Vector3(p.x, p.y - 0.19, p.z)], rad: 0.004, col: new THREE.Color(0.03, 0.03, 0.03) });
      }
    });
  }

  // ------------------------------------------------ merge everything into a handful of meshes
  finish() {
    const B = this.B, M = this.M;
    if (this.fruit.length) {
      const items = [];
      const R = rng(55);
      for (const f of this.fruit) {
        const n = f.fish ? 6 : 18;
        for (let k = 0; k < n; k++) {
          const u = (k % 6) / 5 - 0.5, v = Math.floor(k / 6) / 2 - 0.5;
          items.push({ x: f.x + u * f.w * 0.8 + (R() - 0.5) * 0.03, y: f.y + 0.05 + R() * 0.03, z: f.z + v * f.d * 0.7 + (R() - 0.5) * 0.03, s: f.fish ? 0.06 : 0.055 + R() * 0.015, c: f.col.clone().offsetHSL((R() - 0.5) * 0.03, 0, (R() - 0.5) * 0.1), fish: f.fish });
        }
      }
      const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.45 }), items.length);
      const m4 = new THREE.Matrix4();
      items.forEach((it, i) => { m4.compose(_p.set(it.x, it.y, it.z), _q.identity(), _s.set(it.fish ? it.s * 2.6 : it.s, it.s, it.s)); im.setMatrixAt(i, m4); im.setColorAt(i, it.c); });
      im.castShadow = true; im.receiveShadow = true; this.root.add(im);
    }
    const bike = this.bikeGeo();
    for (const b of this.bikes) for (const [key, g, col] of bike) { const gg = g.clone(); xf(gg, b.x, 0, b.z, b.ry); B.add(key, gg, col); }
    for (const [key, list] of Object.entries(B.b)) {
      if (!list.length || !M[key]) continue;
      const g = mergeGeometries(list, false);
      if (!g) { console.log('[street_b] merge failed for ' + key); continue; }
      const mesh = new THREE.Mesh(g, M[key]);
      mesh.castShadow = key !== 'glow' && key !== 'signSoft';
      mesh.receiveShadow = key !== 'glow';
      mesh.name = 'street_b_' + key;
      this.root.add(mesh);
    }
    this.buildWindows();
    this.buildWires();
    for (const p of this.plants) {
      try { const o = makeBush({ kind: p.kind ?? 'potted', size: p.size, seed: p.seed }); o.position.set(p.x, p.y, p.z); o.rotation.y = p.seed; this.root.add(o); } catch (e) { /* foliage optional */ }
    }
    for (const t of this.trees) {
      try { const o = makeTree({ kind: t.kind, height: t.height, seed: t.seed }); o.position.set(t.x, 0, t.z); this.root.add(o); } catch (e) { /* optional */ }
    }
  }

  bikeGeo() {
    const parts = [];
    const frameC = 0x2f5d8a;
    for (const z of [-0.52, 0.52]) { const w = new THREE.TorusGeometry(0.31, 0.022, 6, 24); w.rotateY(Math.PI / 2); w.translate(0, 0.33, z); parts.push(['plain', w, 0x1a1a1a]);
      const hub = new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6); hub.rotateZ(Math.PI / 2); hub.translate(0, 0.33, z); parts.push(['metal', hub, 0xbbbbbb]); }
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const tube = (a, b, r = 0.016, col = frameC) => { const d = new THREE.Vector3().subVectors(b, a); const g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.translate(0, d.length() / 2, 0);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()))); g.translate(a.x, a.y, a.z); parts.push(['metal', g, col]); };
    tube(V(0, 0.33, -0.52), V(0, 0.42, -0.05)); tube(V(0, 0.42, -0.05), V(0, 0.82, -0.12)); tube(V(0, 0.42, -0.05), V(0, 0.72, 0.38)); tube(V(0, 0.82, -0.12), V(0, 0.75, 0.38));
    tube(V(0, 0.33, 0.52), V(0, 0.95, 0.4)); tube(V(-0.27, 0.98, 0.42), V(0.27, 0.98, 0.42), 0.014, 0x999999);
    tube(V(0, 0.33, -0.52), V(0, 0.82, -0.12));
    const seat = new THREE.BoxGeometry(0.12, 0.05, 0.24); seat.translate(0, 0.86, -0.14); parts.push(['plain', seat, 0x1c1c1c]);
    const bask = new THREE.BoxGeometry(0.34, 0.24, 0.26); bask.translate(0, 0.98, 0.62); parts.push(['metal', bask, 0x9a9a9a]);
    return parts;
  }

  buildWindows() {
    const list = this.wins; if (!list.length) return;
    const n = list.length;
    const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), room = new Float32Array(n * 16), dim = new Float32Array(n * 16), idx = [];
    list.forEach((w, i) => {
      const s = -w.side;
      const zl = s > 0 ? w.z1 : w.z0, zr = s > 0 ? w.z0 : w.z1;
      const P = [[w.x, w.y0, zl], [w.x, w.y0, zr], [w.x, w.y0 + w.h, zr], [w.x, w.y0 + w.h, zl]];
      const U = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (let k = 0; k < 4; k++) {
        pos.set(P[k], i * 12 + k * 3); uv.set(U[k], i * 8 + k * 2);
        room.set([w.depth, w.seed, w.light, w.kind], i * 16 + k * 4);
        dim.set([Math.abs(w.z1 - w.z0), w.h, s, 0], i * 16 + k * 4);
      }
      const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aRoom', new THREE.BufferAttribute(room, 4)); g.setAttribute('aDim', new THREE.BufferAttribute(dim, 4));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    this.winMat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]), vertexShader: WIN_VERT, fragmentShader: WIN_FRAG, fog: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, this.winMat); mesh.name = 'street_b_windows';
    this.root.add(mesh);
  }

  buildWires() {
    const list = this.wireList; if (!list.length) return;
    let nv = 0; for (const w of list) nv += w.pts.length * 2;
    const pos = new Float32Array(nv * 3), prv = new Float32Array(nv * 3), nxt = new Float32Array(nv * 3), side = new Float32Array(nv), rad = new Float32Array(nv), col = new Float32Array(nv * 3), idx = [];
    let v = 0;
    for (const w of list) {
      const P = w.pts, base = v;
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        for (const s of [-1, 1]) { pos.set([P[i].x, P[i].y, P[i].z], v * 3); prv.set([a.x, a.y, a.z], v * 3); nxt.set([b.x, b.y, b.z], v * 3); side[v] = s; rad[v] = w.rad; col.set([w.col.r, w.col.g, w.col.b], v * 3); v++; }
        if (i < P.length - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPrev', new THREE.BufferAttribute(prv, 3)); g.setAttribute('aNext', new THREE.BufferAttribute(nxt, 3));
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setAttribute('aRad', new THREE.BufferAttribute(rad, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    this.wireMat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uRes: { value: new THREE.Vector2(this.ctx.W, this.ctx.H) } }]), vertexShader: WIRE_VERT, fragmentShader: WIRE_FRAG,
      fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, this.wireMat); mesh.frustumCulled = false; mesh.name = 'street_b_wires'; mesh.renderOrder = 2;
    const vp = new THREE.Vector4(), res = this.wireMat.uniforms.uRes.value;
    mesh.onBeforeRender = (renderer) => { renderer.getCurrentViewport(vp); res.set(vp.z, vp.w); };
    this.root.add(mesh);
  }

  update(t, S) {
    if (this.roadMat) this.roadMat.userData.u.uTime.value = t;
    if (this.winMat) this.winMat.uniforms.uTime.value = t;
  }
}