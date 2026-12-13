// shore_b — Direction B: a seaside PARK PROMENADE at magic hour ("…anyway").
// A wide cedar boardwalk behind a curved sea-view railing (semicircular viewing bays jut out over the sand), flower beds,
// phoenix palms mixed with Japanese black pines, park lamps with warm lanterns (low bollards inside the plazas), benches,
// pastel beach huts on the sand, a river mouth crossed by a vermilion taiko footbridge, the coastal road with its markings,
// tetrapod breakwaters offshore, a harbour mole with a red lighthouse (white one on the west mole), and the harbour
// (x -700..-200): quays, finger piers, warehouses, container stacks, gantry cranes, moored boats, and an amusement pier with
// a small lit Ferris wheel and a carousel.
// Everything is built once (merged geometry chunked along x for culling, instancing for repeats); update(t) only turns the
// wheel, blinks the lighthouses and drives the palm sway / aura bend uniforms. Pure function of t.
// plazaApe / plazaLizard stay flat: paving continues, only low things (railing, planters, benches, bollards) inside.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LAYOUT } from '../story.js';
import { scatter } from './foliage.js';
import { makeFleet } from '../props/vehicles.js';

const TAU = Math.PI * 2;
const SEA = LAYOUT.seaLevel;
const PA = LAYOUT.plazaApe, PL = LAYOUT.plazaLizard;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const inPlaza = (x, z, m = 0) => Math.hypot(x - PA.c[0], z - PA.c[1]) < PA.r + m || Math.hypot(x - PL.c[0], z - PL.c[1]) < PL.r + m;
function hashv(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }

// ---- layout of this take (metres)
const X0 = -200, X1 = 900;                 // the beach + promenade (the harbour is west of X0)
const HX0 = LAYOUT.harbor.x0;               // -700
const RX = -110, RW = 9;                    // river mouth centre and half width
const inRiver = (x, m = 0) => Math.abs(x - RX) < RW + m;
const BAYS = [-160, -50, 50, 160, 270, 380, 490, 600], BAY_R = 6.5;
const Z_DECK0 = 0.45, Z_DECK1 = 11, Z_STRIP1 = 15, Z_PAVE1 = 27.6, Z_ROAD0 = 29.8, Z_ROAD1 = 39.7, Z_END = 40.6;
const PIER_W = [-600, -520], PIER_M = [-440, -372];
const MOLE_E = [[-200, 40], [-200, -60], [-200, -140], [-188, -190], [-158, -222], [-120, -240]];
const MOLE_W = [[-700, -150], [-700, -222], [-660, -248], [-600, -262], [-548, -266]];
const WHEEL = { x: -232, z: -176, y: 2.4, R: 21 };

// sand height: the same profile the life module uses for beach-goers, plus the river mouth channel
export function sandY(x, z) {
  let y = z >= -30 ? -0.6 + ((z + 30) / 24.5) * 0.32 : -0.6 - (-30 - z) * 0.075;
  y += 0.1 * Math.sin(x * 0.031 + z * 0.05) * Math.sin(x * 0.013 + 1.3) * (z > -30 ? 1 : 0.4);
  y = Math.min(y, -0.22);
  if (z < 2) { const hw = RW + Math.max(0, -z) * 0.42, d = Math.abs(x - RX); const k = sstep(hw - 6, hw + 3, d); y = y * k + -1.1 * (1 - k); }
  return y;
}

// ------------------------------------------------------------------------------------------------ geometry helpers
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const UPV = new THREE.Vector3(0, 1, 0);
function xf(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], order = 'XYZ') {
  _e.set(r[0], r[1], r[2], order); _q.setFromEuler(_e);
  g.applyMatrix4(_m.compose(_p.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2])));
  return g;
}
const KEEP = ['position', 'normal', 'uv', 'color'];
const _c = new THREE.Color();
function prep(g, col = 0xffffff, uvTile = 0) {
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (uvTile) {                                    // world-space box projection (after the transform)
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (ay >= ax && ay >= az) U.setXY(i, x / uvTile, z / uvTile); else if (ax >= az) U.setXY(i, z / uvTile, y / uvTile); else U.setXY(i, x / uvTile, y / uvTile);
    }
  }
  if (!g.attributes.color) {
    const c = new Float32Array(n * 3); _c.set(col);
    for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {}; g.clearGroups();
  return g;
}
// merged geometry per material, chunked along x so frustum culling (main, reflection and shadow passes) still works
class Batch {
  constructor() { this.m = new Map(); }
  add(key, g, col = 0xffffff, uvTile = 0, cx = null) {
    g = prep(g, col, uvTile);
    if (cx === null) { g.computeBoundingBox(); const b = g.boundingBox; cx = (b.min.x + b.max.x) / 2; }
    const ck = key + '|' + Math.floor((cx + 1400) / 220);
    if (!this.m.has(ck)) this.m.set(ck, { key, list: [] });
    this.m.get(ck).list.push(g);
  }
  build(mats, parent, noCast = []) {
    for (const { key, list } of this.m.values()) {
      const g = mergeGeometries(list, false); if (!g) { console.warn('[shore_b] merge failed ' + key); continue; }
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[key]);
      mesh.castShadow = !noCast.includes(key); mesh.receiveShadow = true; mesh.name = 'shore_b:' + key;
      parent.add(mesh);
    }
    this.m.clear();
  }
}
// a prototype geometry made of coloured parts (for instancing)
function proto(parts) { return mergeGeometries(parts.map(([g, col]) => prep(g, col)), false); }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d, r = 0.05, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (r0, r1, h, n = 10, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open);
// a box spanning two points in the xz plane (centre height y, height h, thickness d), oriented along the segment
function seg(x0, z0, x1, z1, y, h, d) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  return xf(box(L, h, d), [(x0 + x1) / 2, y, (z0 + z1) / 2], [0, -Math.atan2(z1 - z0, x1 - x0), 0]);
}
// a box between two 3D points (beam), section s x s2
function beam(a, b, s, s2 = s) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = d.length();
  const g = box(s, L, s2);
  _q.setFromUnitVectors(UPV, d.normalize());
  g.applyMatrix4(_m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, 1, 1)));
  return g;
}
function rod(a, b, r, n = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = d.length();
  const g = cyl(r, r, L, n, true);
  _q.setFromUnitVectors(UPV, d.normalize());
  g.applyMatrix4(_m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, 1, 1)));
  return g;
}
// a horizontal ground quad (xz rectangle) at height y
function quadXZ(x0, z0, x1, z1, y) { return xf(new THREE.PlaneGeometry(x1 - x0, z1 - z0), [(x0 + x1) / 2, y, (z0 + z1) / 2], [-Math.PI / 2, 0, 0]); }
function planeUV(g, tile) { const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / tile, P.getZ(i) / tile); return g; }

// a polyline seawall edge from x0 to x1 (z = 0) that bulges into semicircular bays
function seawallLine(x0, x1) {
  const pts = [];
  let x = x0, guard = 0;
  while (x < x1 - 1e-6 && guard++ < 5000) {
    const bay = BAYS.find((b) => Math.abs(x - (b - BAY_R)) < 1e-6);
    if (bay !== undefined) {
      for (let k = 0; k <= 18; k++) { const a = Math.PI - (k / 18) * Math.PI; pts.push([bay + Math.cos(a) * BAY_R, -Math.sin(a) * BAY_R]); }
      x = bay + BAY_R; continue;
    }
    pts.push([x, 0]);
    let nx = Math.min(x1, x + 2.0);
    const nb = BAYS.find((b) => b - BAY_R > x + 1e-6 && b - BAY_R <= nx + 1e-6 && b + BAY_R < x1);
    if (nb !== undefined) nx = nb - BAY_R;
    x = nx;
  }
  pts.push([x1, 0]);
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);
}

// ------------------------------------------------------------------------------------------------ canvas textures
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
function frondTexture() {
  return canvasTex(128, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const R = rng(77); g.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
      const v = i / 110, y = H * (1 - v) - 3;
      const L = W * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.97)), 0.5) * (0.82 + 0.18 * R());
      for (const s of [-1, 1]) {
        const ex = W / 2 + s * L * 0.96, ey = y - L * (0.55 + 0.25 * v);
        const hue = 88 + 22 * R() + 8 * v, lit = 22 + 16 * R() + 10 * v;
        g.strokeStyle = `hsl(${hue},${46 + 16 * R()}%,${lit}%)`; g.lineWidth = 3.2 - 1.2 * v;
        g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + s * L * 0.5, y - L * 0.1, ex, ey); g.stroke();
        g.strokeStyle = `hsla(${hue + 6},70%,${lit + 18}%,0.55)`; g.lineWidth = 1;
        g.beginPath(); g.moveTo(W / 2, y - 1); g.quadraticCurveTo(W / 2 + s * L * 0.5, y - L * 0.1 - 1, ex, ey - 1); g.stroke();
      }
    }
    const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, '#b9b26a'); gr.addColorStop(1, '#6d8a3a');
    g.strokeStyle = gr; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 4); g.stroke();
  });
}
function trunkTexture() {
  return canvasTex(128, 128, (g, W, H) => {
    g.fillStyle = '#3b2c22'; g.fillRect(0, 0, W, H);
    const R = rng(5);
    for (let row = -1; row < 5; row++) for (let col = -1; col < 3; col++) {
      const cx = (col + (row % 2 ? 0.5 : 0)) * (W / 2) + W / 4, cy = row * (H / 4) + H / 8;
      const gr = g.createLinearGradient(cx, cy - 20, cx, cy + 18);
      const l = 46 + R() * 14; gr.addColorStop(0, `hsl(30,${22 + R() * 10}%,${l}%)`); gr.addColorStop(1, `hsl(24,${26 + R() * 8}%,${l - 22}%)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - 17); g.lineTo(cx + 29, cy); g.lineTo(cx, cy + 15); g.lineTo(cx - 29, cy); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(20,12,8,0.6)'; g.lineWidth = 2; g.stroke();
    }
  });
}
function glowTexture() {
  return canvasTex(64, 64, (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }, false);
}

// ------------------------------------------------------------------------------------------------ materials
function addWorldPos(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWpB;\n')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWpB = (modelMatrix * vec4(transformed, 1.0)).xyz;\n');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWpB;\nfloat hB(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat nB(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hB(i), hB(i + vec2(1, 0)), f.x), mix(hB(i + vec2(0, 1)), hB(i + vec2(1, 1)), f.x), f.y); }\n');
}
function makeMaterials(U) {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const M = {
    sand: std({ roughness: 1 }), wood: std({ roughness: 0.62 }), pav: std({ roughness: 0.85 }), asph: std({ roughness: 0.9 }),
    conc: std({ roughness: 0.95 }), stone: std({ roughness: 0.95 }), plaster: std({ roughness: 0.9 }),
    paint: std({ roughness: 0.5, metalness: 0.1 }), matte: std({ roughness: 0.8 }), mark: std({ roughness: 0.7 }),
    soil: std({ roughness: 1 }), metal: std({ roughness: 0.35, metalness: 0.6 }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.3).multiplyScalar(5.5) }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    water: new THREE.MeshStandardMaterial({ color: 0x0f2c36, roughness: 0.05, metalness: 0.0 }),
  };
  M.sand.onBeforeCompile = (sh) => {
    addWorldPos(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float nn = nB(vWpB.xz * 0.045) * 0.6 + nB(vWpB.xz * 0.21) * 0.4;
      diffuseColor.rgb *= mix(vec3(0.93, 0.9, 0.86), vec3(1.07, 1.03, 0.97), nn);
      float wetB = smoothstep(-0.36, -0.56, vWpB.y + (nB(vWpB.xz * 0.6) - 0.5) * 0.05);
      diffuseColor.rgb *= mix(1.0, 0.52, wetB);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.6, 0.72, 0.78), smoothstep(-0.6, -1.6, vWpB.y));
`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.16, wetB);
`);
  };
  const wetChunk = (gloss) => `
      float pud = smoothstep(0.53, 0.6, nB(vWpB.xz * 0.09) * 0.65 + nB(vWpB.xz * 0.37 + 7.1) * 0.35);
      float damp = 0.55 + 0.45 * nB(vWpB.xz * 0.05 + 3.3);
`;
  M.pav.onBeforeCompile = (sh) => {
    addWorldPos(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
${wetChunk()}
      diffuseColor.rgb *= mix(1.3, 0.6, pud) * (0.9 + 0.2 * nB(vWpB.xz * 0.6));
`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor * mix(1.0, 0.62, damp), 0.04, pud);
`);
  };
  M.wood.onBeforeCompile = (sh) => {
    addWorldPos(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float bd = floor(vWpB.x / 0.16);
      diffuseColor.rgb *= 0.82 + 0.3 * hB(vec2(bd, floor(vWpB.z / 3.6 + hB(vec2(bd, 3.)) )));
      diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.012, 0.0, abs(fract(vWpB.x / 0.16) - 0.5) - 0.47);
`);
  };
  M.asph.onBeforeCompile = (sh) => {
    addWorldPos(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float laneB = abs(fract((vWpB.z - 30.0) / 4.95) - 0.5);
      float track = smoothstep(0.32, 0.22, abs(laneB - 0.22));
      diffuseColor.rgb *= 1.0 - 0.18 * track - 0.12 * nB(vWpB.xz * 0.08);
${wetChunk()}
      diffuseColor.rgb *= mix(1.0, 0.6, pud);
`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(mix(roughnessFactor, 0.5, track * 0.6) * mix(1.0, 0.7, damp), 0.04, pud);
`);
  };
  M.water.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime; addWorldPos(sh);
    sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 p = vWpB.xz; float tt = uTime;
        vec2 gch = vec2(nB(p * 0.9 + vec2(0., tt * 0.6)) - nB(p * 0.9 + vec2(0.37, tt * 0.6)), nB(p * 0.9 + vec2(tt * 0.4, 0.)) - nB(p * 0.9 + vec2(tt * 0.4, 0.41)));
        normal = normalize(normal + (viewMatrix * vec4(gch.x * 0.5, 0., gch.y * 0.5, 0.)).xyz); }
`);
  };
  return M;
}

// ------------------------------------------------------------------------------------------------ palm (phoenix)
function palmProto(seed) {
  const R = rng(seed);
  const rings = 22, N = 14, lean = (R() - 0.5) * 0.06;
  const pos = [], uv = [], idx = [];
  const r0 = 0.055;
  for (let i = 0; i <= rings; i++) {
    const s = i / rings, y = s * 0.86;
    const cx = lean * s * s;
    const r = r0 * (1 + 0.45 * Math.exp(-s * 14)) * (1 - 0.12 * s) + 0.022 * sstep(0.78, 0.98, s) - 0.02 * sstep(0.97, 1.0, s);
    for (let j = 0; j <= N; j++) { const a = (j / N) * TAU; pos.push(cx + Math.cos(a) * r, y, Math.sin(a) * r); uv.push((j / N) * 3, y / 0.035); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const trunk = new THREE.BufferGeometry();
  trunk.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); trunk.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); trunk.setIndex(idx); trunk.computeVertexNormals();
  const top = new THREE.Vector3(lean, 0.86, 0);
  const fronds = [];
  const NF = 58;
  const C = new THREE.Vector3(lean, 0.84, 0);
  for (let f = 0; f < NF; f++) {
    const u = f / NF;
    const az = f * 2.39996 + R() * 0.3;
    const elev = lerp(1.15, -0.55, Math.pow(u, 0.85)) + (R() - 0.5) * 0.18;
    const len = (0.36 + 0.1 * R()) * (u < 0.15 ? 0.75 + u * 1.6 : 1);
    const wid = len * 0.34;
    const droop = lerp(0.18, 0.55, u) + R() * 0.1;
    const segs = 9, P = [], Ui = [], I = [];
    const dir = new THREE.Vector3(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az));
    const side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
    const twist = (R() - 0.5) * 0.5;
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const sp = top.clone().addScaledVector(dir, s * len); sp.y -= droop * len * s * s;
      const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + s * 0.92)), 0.6) * 0.5;
      const fold = 0.45 + 0.2 * s;
      const sd = side.clone().applyAxisAngle(dir, twist * s);
      for (const k of [-1, 0, 1]) {
        const p = sp.clone().addScaledVector(sd, k * w * Math.cos(fold)); p.y += Math.abs(k) * w * Math.sin(fold);
        P.push(p.x, p.y, p.z); Ui.push(0.5 + 0.5 * k, s);
      }
    }
    for (let i = 0; i < segs; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 3; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Ui, 2)); g.setIndex(I);
    g.computeVertexNormals();
    const Pn = g.attributes.position, Nn = g.attributes.normal, col = [];
    for (let i = 0; i < Pn.count; i++) {
      const v = new THREE.Vector3(Pn.getX(i), Pn.getY(i), Pn.getZ(i)).sub(C); const d = v.length(); v.normalize(); v.y += 0.35; v.normalize();
      const n0 = new THREE.Vector3(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); if (n0.dot(v) < 0) n0.negate();
      n0.lerp(v, 0.8).normalize(); Nn.setXYZ(i, n0.x, n0.y, n0.z);
      const ao = 0.55 + 0.45 * clamp(d / 0.3);
      const old = u > 0.82 ? 1 : 0;
      col.push(ao * (1 + 0.35 * old), ao * (1 - 0.1 * old), ao * (1 - 0.45 * old));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    fronds.push(g.toNonIndexed());
  }
  const crown = mergeGeometries(fronds, false);
  return { trunk, crown };
}

// ------------------------------------------------------------------------------------------------ the module
export default class ShoreB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'shore_b';
    ctx.scene.add(this.root);
    this.U = { uTime: { value: 0 }, uPower: { value: 0 } };
    this.M = makeMaterials(this.U);
    this.glowTex = glowTexture();
    this.halos = [];            // [x, y, z, size, r, g, b]
    this.pools = [];            // warm light pools on the ground: [x, z, radius]
    const B = this.B = new Batch();
    const step = (name, fn) => { try { fn(); } catch (e) { console.warn(`[shore_b] ${name} failed: ${String(e.stack || e).slice(0, 600)}`); } };
    step('beach', () => this.buildBeach(B));
    step('promenade', () => this.buildPromenade(B));
    step('river', () => this.buildRiver(B));
    step('road', () => this.buildRoad(B));
    step('moles', () => this.buildMoles(B));
    step('harbor', () => this.buildHarbor(B));
    step('amusement', () => this.buildAmusement(B));
    step('batch', () => B.build(this.M, this.root, ['mark', 'soil', 'sand', 'asph', 'pav']));
    step('lamps', () => this.buildLamps());
    step('benches', () => this.buildBenches());
    step('huts', () => this.buildHuts());
    step('tetrapods', () => this.buildTetrapods());
    step('lighthouses', () => this.buildLighthouses());
    step('foliage', () => this.buildFoliage());
    step('boats', () => this.buildBoats());
    step('glows', () => this.buildGlows());
  }

  async init() {
    const ids = { sand: 'coast_sand_01', wood: 'japanese_cedar_planks', pav: 'square_concrete_pavers', asph: 'asphalt_02', conc: 'rough_concrete', stone: 'rock_face', plaster: 'painted_plaster_wall', soil: 'excavated_soil_wall' };
    await Promise.all(Object.entries(ids).map(async ([k, id]) => {
      try { const t = await this.ctx.tex(id); const m = this.M[k]; m.map = t.diff; m.normalMap = t.nor; m.roughnessMap = t.rough; m.normalScale = new THREE.Vector2(0.8, 0.8); m.needsUpdate = true; }
      catch (e) { console.warn(`[shore_b] texture ${id} missing`); }
    }));
  }

  // ---------------------------------------------------------------- sand
  buildBeach(B) {
    const zs = [-150, -118, -95, -78, -64, -54, -46, -40, -36, -33, -31, -29.5, -28, -26, -23.5, -21, -18, -15, -12, -9, -6.5, -4, -2, -0.6, 0.4];
    const xs = []; for (let x = X0; x <= X1 + 0.1; x += 2.5) xs.push(x);
    const nx = xs.length, CH = 44;
    for (let i0 = 0; i0 < nx - 1; i0 += CH) {
      const i1 = Math.min(nx - 1, i0 + CH);
      const P = [], Ux = [], I = []; const w = i1 - i0 + 1;
      for (const z of zs) for (let i = i0; i <= i1; i++) { const x = xs[i]; P.push(x, sandY(x, z), z); Ux.push(x / 3.2, z / 3.2); }
      for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w; I.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Ux, 2)); g.setIndex(I); g.computeVertexNormals();
      B.add('sand', g, 0xf0dcc0, 0, (xs[i0] + xs[i1]) / 2);
    }
    // lifeguard chairs with a parasol
    for (const x of [-150, 125, 330, 560]) {
      const z = -15, y = sandY(x, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add('paint', rod([x + sx * 0.6, y, z + sz * 0.6], [x + sx * 0.35, y + 2.6, z + sz * 0.35], 0.06), 0xf2f0ea);
      B.add('paint', xf(rbox(1.0, 0.12, 0.9, 0.03), [x, y + 2.6, z]), 0xf2f0ea);
      B.add('paint', xf(rbox(0.9, 0.7, 0.08, 0.03), [x, y + 3.0, z + 0.42]), 0xe0402e);
      B.add('paint', xf(cyl(0.02, 0.02, 2.4, 5), [x + 0.55, y + 3.6, z]), 0xdedad2);
      B.add('matte', xf(new THREE.ConeGeometry(1.25, 0.6, 12, 1, true), [x + 0.55, y + 4.6, z]), 0xf7f2ea);
    }
  }

  // ---------------------------------------------------------------- seawall, parapet, railing, deck, strip, paving
  buildPromenade(B) {
    const spans = [[X0, RX - RW], [RX + RW, X1]];
    for (const [a, b] of spans) {
      const line = seawallLine(a, b);
      for (let i = 0; i < line.length - 1; i++) {
        const [x0, z0] = line[i], [x1, z1] = line[i + 1];
        const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;     // inland normal
        const mx = (x0 + x1) / 2;
        const o = 0.22, ax0 = x0 + nx * o, az0 = z0 + nz * o, ax1 = x1 + nx * o, az1 = z1 + nz * o;
        B.add('conc', seg(ax0, az0, ax1, az1, 0.25, 0.5, 0.45), 0xe8e0d4, 1.6, mx);
        B.add('conc', seg(ax0, az0, ax1, az1, 0.53, 0.06, 0.58), 0xf4eee4, 1.6, mx);
        B.add('conc', seg(x0 - nx * 0.2, z0 - nz * 0.2, x1 - nx * 0.2, z1 - nz * 0.2, -0.75, 1.5, 0.4), 0xb8b0a4, 1.6, mx);
        B.add('wood', seg(ax0, az0, ax1, az1, 1.16, 0.07, 0.14), 0xc89a6a, 0, mx);
        B.add('paint', seg(ax0, az0, ax1, az1, 0.86, 0.035, 0.035), 0xf4f2ec, 0, mx);
        B.add('paint', seg(ax0, az0, ax1, az1, 0.68, 0.03, 0.03), 0xf4f2ec, 0, mx);
        B.add('paint', xf(cyl(0.035, 0.04, 0.6, 8), [ax0, 0.86, az0]), 0xf4f2ec, 0, mx);
        B.add('paint', xf(new THREE.SphereGeometry(0.055, 8, 6), [ax0, 1.2, az0]), 0xf4f2ec, 0, mx);
        if (z0 === 0 && z1 === 0 && Math.abs((((x0 + 35) % 70) + 70) % 70 - 35) < 1.01 && !BAYS.some((bx) => Math.abs(bx - x0) < 12)) {
          for (let k = 0; k < 3; k++) B.add('conc', xf(rbox(3.2, 0.12, 0.5, 0.02), [x0 + 1, -0.06 - k * 0.08, -0.35 - k * 0.5]), 0xd8d0c4, 1.6, x0);
        }
      }
      for (let x = a; x < b - 0.01; x += 110) {
        const x1 = Math.min(b, x + 110), cxm = (x + x1) / 2;
        B.add('wood', planeUV(quadXZ(x, Z_DECK0, x1, Z_DECK1, 0.0), 2.4), 0xd6b896, 0, cxm);
        B.add('pav', planeUV(quadXZ(x, Z_STRIP1, x1, Z_PAVE1, 0.0), 3.0), 0xe2d6c8, 0, cxm);
        B.add('pav', planeUV(quadXZ(x, Z_DECK1, x1, Z_STRIP1, -0.005), 3.0), 0xcfc4b8, 0, cxm);
        B.add('pav', planeUV(quadXZ(x, Z_PAVE1, x1, Z_ROAD0, 0.0), 2.0), 0xd4c8bc, 0, cxm);
        for (const zb of [Z_DECK1, Z_STRIP1]) B.add('stone', xf(box(x1 - x, 0.05, 0.35), [cxm, 0.02, zb]), 0xb8b2aa, 1.2, cxm);
      }
    }
    for (const bx of BAYS) {
      const d = new THREE.CircleGeometry(BAY_R, 28, 0, Math.PI); xf(d, [bx, 0.0, 0.0], [-Math.PI / 2, 0, 0]); planeUV(d, 2.4); B.add('wood', d, 0xd6b896, 0, bx);
      const ring = new THREE.CylinderGeometry(BAY_R, BAY_R, 1.0, 28, 1, true, Math.PI / 2, Math.PI); xf(ring, [bx, -0.5, 0]); B.add('conc', ring, 0xc4bcb0, 1.6, bx);
      B.add('paint', xf(cyl(0.05, 0.07, 1.1, 8), [bx, 0.55, -BAY_R + 1.3]), 0x2f4a44, 0, bx);
      B.add('paint', xf(cyl(0.07, 0.11, 0.6, 10), [bx, 1.2, -BAY_R + 1.2], [Math.PI / 2 - 0.15, 0, 0]), 0x2f4a44, 0, bx);
    }
    this.beds = [];
    for (let x = X0 + 6; x < X1 - 6; x += 14) {
      const cx = x + 7;
      if (inRiver(cx, 7)) continue;
      const len = inPlaza(cx, 13) ? 8 : 6.2;
      B.add('stone', xf(rbox(len, 0.42, 3.0, 0.06), [cx, 0.21, 13]), 0xc2bab0, 1.2, cx);
      B.add('soil', xf(box(len - 0.3, 0.05, 2.7), [cx, 0.43, 13]), 0x9a7258, 1.5, cx);
      this.beds.push([cx - len / 2, cx + len / 2]);
    }
  }

  // ---------------------------------------------------------------- the river mouth and its vermilion footbridge
  buildRiver(B) {
    const xa = RX - RW, xb = RX + RW;
    for (const [xw, s] of [[xa, -1], [xb, 1]]) {
      B.add('stone', xf(box(0.8, 1.9, Z_END + 0.8), [xw + s * 0.4, -0.75, Z_END / 2 - 0.4]), 0xa8a094, 1.4, xw);
      B.add('stone', xf(box(1.0, 0.12, Z_END + 0.8), [xw + s * 0.45, 0.24, Z_END / 2 - 0.4]), 0xd0c8bc, 1.4, xw);
      for (let z = Z_DECK0; z < Z_ROAD0 - 0.4; z += 1.6) B.add('paint', xf(cyl(0.035, 0.035, 0.95, 6), [xw + s * 0.2, 0.75, z]), 0xf4f2ec, 0, xw);
      B.add('paint', xf(box(0.06, 0.06, Z_ROAD0 - Z_DECK0 - 0.4), [xw + s * 0.2, 1.22, (Z_DECK0 + Z_ROAD0 - 0.4) / 2]), 0xf4f2ec, 0, xw);
    }
    // culvert headwall under the road with a dark arch
    const hw = new THREE.Shape(); hw.moveTo(xa - 1, -1.8); hw.lineTo(xb + 1, -1.8); hw.lineTo(xb + 1, 0.3); hw.lineTo(xa - 1, 0.3); hw.closePath();
    const hole = new THREE.Path(); hole.moveTo(xa + 1.5, -1.8); hole.lineTo(xb - 1.5, -1.8); hole.lineTo(xb - 1.5, -0.9); hole.absarc(RX, -0.9, RW - 1.5, 0, Math.PI, false); hole.lineTo(xa + 1.5, -1.8);
    hw.holes.push(hole);
    const hg = new THREE.ExtrudeGeometry(hw, { depth: 0.8, bevelEnabled: false }); xf(hg, [0, 0, Z_END - 0.4]); B.add('stone', hg, 0xb4ac9e, 1.4, RX);
    B.add('matte', xf(box(RW * 2, 2.5, 0.2), [RX, -1.0, Z_END + 3]), 0x070708, 0, RX);
    // road bridge fascia + white railings
    B.add('conc', xf(box(RW * 2 + 2, 0.9, 0.5), [RX, -0.45, Z_ROAD0 - 0.1]), 0xd8d0c4, 1.6, RX);
    for (const zr of [Z_ROAD0 + 0.25, Z_ROAD1 - 0.25]) {
      for (let x = xa - 1; x <= xb + 1; x += 1.25) B.add('paint', xf(cyl(0.035, 0.035, 0.9, 6), [x, 0.45, zr]), 0xf4f2ec, 0, RX);
      B.add('paint', xf(box(RW * 2 + 2, 0.07, 0.07), [RX, 0.92, zr]), 0xf4f2ec, 0, RX);
      B.add('paint', xf(box(RW * 2 + 2, 0.04, 0.04), [RX, 0.6, zr]), 0xf4f2ec, 0, RX);
    }
    // water: channel + the mouth widening across the beach into the sea (shape x,y -> world x,-z)
    const sh = new THREE.Shape();
    sh.moveTo(xa, -Z_END); sh.lineTo(xa, 0);
    for (let z = 0; z >= -36; z -= 3) sh.lineTo(RX - (RW + 3 + (-z) * 0.42), -z);
    for (let z = -36; z <= 0; z += 3) sh.lineTo(RX + (RW + 3 + (-z) * 0.42), -z);
    sh.lineTo(xb, 0); sh.lineTo(xb, -Z_END); sh.closePath();
    const wg = new THREE.ShapeGeometry(sh, 4);
    const P = wg.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i), SEA + 0.08, -P.getY(i));
    const N = wg.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0);
    // fix winding (now facing down): flip index order
    const ix = wg.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); }
    const water = new THREE.Mesh(wg, this.M.water); water.receiveShadow = true; water.name = 'shore_b:river'; this.root.add(water);
    B.add('soil', quadXZ(xa, -1, xb, Z_END, -1.5), 0x4a3c30, 2, RX);
    // the taiko footbridge on the boardwalk line
    const span = RW * 2 + 4, zc = 5.6, wd = 3.2, rise = 2.1, n = 18;
    const yAt = (x) => rise * (1 - Math.pow((x - RX) / (span / 2), 2));
    const VER = 0xc8321e, VER2 = 0xa82614;
    for (let i = 0; i < n; i++) {
      const xa0 = RX - span / 2 + (i / n) * span, xa1 = RX - span / 2 + ((i + 1) / n) * span;
      const y0 = yAt(xa0), y1 = yAt(xa1);
      B.add('wood', beam([xa0, y0 + 0.04, zc], [xa1, y1 + 0.04, zc], 0.1, wd), 0x9a6a44, 0, RX);
      for (const s of [-1, 1]) {
        const zz = zc + s * (wd / 2 + 0.06);
        B.add('paint', beam([xa0, y0 - 0.12, zz], [xa1, y1 - 0.12, zz], 0.42, 0.14), VER2, 0, RX);
        B.add('paint', beam([xa0, y0 + 1.02, zz], [xa1, y1 + 1.02, zz], 0.1, 0.16), VER, 0, RX);
        B.add('paint', beam([xa0, y0 + 0.62, zz], [xa1, y1 + 0.62, zz], 0.06, 0.08), VER, 0, RX);
        B.add('paint', xf(box(0.1, 1.0, 0.1), [xa0, y0 + 0.55, zz]), VER, 0, RX);
      }
    }
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const x = RX + e * span / 2, z = zc + s * (wd / 2 + 0.05);
      B.add('paint', xf(box(0.22, 1.25, 0.22), [x, 0.62, z]), VER, 0, RX);
      B.add('metal', xf(new THREE.SphereGeometry(0.16, 10, 8), [x, 1.36, z], [0, 0, 0], [1, 1.25, 1]), 0x5d6a44, 0, RX);
      B.add('metal', xf(new THREE.ConeGeometry(0.06, 0.22, 8), [x, 1.62, z]), 0x5d6a44, 0, RX);
    }
    for (const s of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 14; i++) { const x = RX - (span / 2 - 1.2) + (i / 14) * (span - 2.4); pts.push([x, yAt(x) - 0.7, zc + s * (wd / 2 - 0.2)]); }
      for (let i = 0; i < pts.length - 1; i++) B.add('paint', beam(pts[i], pts[i + 1], 0.3, 0.2), VER2, 0, RX);
    }
    for (const e of [-1, 1]) B.add('stone', xf(rbox(1.6, 1.6, wd + 1.2, 0.08), [RX + e * (span / 2 - 0.4), -0.55, zc]), 0xb0a89c, 1.4, RX);
  }

  // ---------------------------------------------------------------- coastal road (all along, also past the harbour)
  buildRoad(B) {
    for (let x = HX0; x < X1 - 0.01; x += 100) {
      const x1 = Math.min(X1, x + 100), cxm = (x + x1) / 2;
      B.add('asph', planeUV(quadXZ(x, Z_ROAD0, x1, Z_ROAD1, 0.0), 6.0), 0x9a9894, 0, cxm);
      B.add('stone', xf(box(x1 - x, 0.16, 0.24), [cxm, 0.06, Z_ROAD0 - 0.02]), 0xc4beb6, 1.2, cxm);
      B.add('stone', xf(box(x1 - x, 0.16, 0.24), [cxm, 0.06, Z_ROAD1 + 0.02]), 0xc4beb6, 1.2, cxm);
      B.add('pav', planeUV(quadXZ(x, Z_ROAD1 + 0.14, x1, Z_END, 0.12), 2.0), 0xcfc4b8, 0, cxm);
      for (const zl of [Z_ROAD0 + 0.55, Z_ROAD1 - 0.55]) B.add('mark', quadXZ(x, zl - 0.075, x1, zl + 0.075, 0.018), 0xf2f0ea, 0, cxm);
      for (let d = x; d < x1; d += 10) B.add('mark', quadXZ(d, 34.75 - 0.075, d + 5, 34.75 + 0.075, 0.018), 0xf2f0ea, 0, d);
    }
    for (const xc of [-160, -88, 92, 210, 340, 470]) {
      for (let k = 0; k < 7; k++) B.add('mark', quadXZ(xc - 2, Z_ROAD0 + 1.0 + k * 1.15, xc + 2, Z_ROAD0 + 1.45 + k * 1.15, 0.02), 0xf2f0ea, 0, xc);
    }
  }

  // ---------------------------------------------------------------- harbour moles (breakwaters with a parapet)
  buildMoles(B) {
    const mole = (path, wTop, outSide) => {
      for (let i = 0; i < path.length - 1; i++) {
        const [x0, z0] = path[i], [x1, z1] = path[i + 1];
        const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ang = -Math.atan2(z1 - z0, x1 - x0);
        B.add('conc', xf(box(L + wTop * 0.6, 8.5, wTop), [cx, -2.25, cz], [0, ang, 0]), 0xc8c0b4, 2.4, cx);
        B.add('conc', xf(box(L + 1.2, 1.6, 1.4), [cx + nx * outSide * (wTop / 2 - 0.7), 2.8, cz + nz * outSide * (wTop / 2 - 0.7)], [0, ang, 0]), 0xd4ccc0, 2.4, cx);
        for (let k = 0.5; k < L; k += 14) { const t = k / L; B.add('metal', xf(cyl(0.22, 0.3, 0.6, 10), [lerp(x0, x1, t) - nx * outSide * (wTop / 2 - 0.8), 2.3, lerp(z0, z1, t) - nz * outSide * (wTop / 2 - 0.8)]), 0x2c2f33, 0, cx); }
      }
    };
    mole(MOLE_E.slice(1), 11, -1);
    mole(MOLE_W, 11, 1);
    this.detached = [[-70, 10, -138], [50, 130, -142], [170, 250, -136]];
    for (const [a, b, z] of this.detached) B.add('stone', xf(rbox(b - a, 2.6, 9, 0.8), [(a + b) / 2, -1.4, z]), 0x7a7268, 3, (a + b) / 2);
  }

  // ---------------------------------------------------------------- harbour: quays, piers, warehouses, containers, cranes
  buildHarbor(B) {
    B.add('conc', planeUV(quadXZ(HX0, 18, X0, Z_ROAD0, 0.0), 4), 0xc6beb2, 0, (HX0 + X0) / 2);
    for (let x = HX0; x < X0; x += 125) B.add('conc', xf(box(125, 3.2, 0.8), [x + 62.5, -1.6, 18.4]), 0x9c958a, 2, x + 62.5);
    B.add('conc', xf(box(1.2, 3.2, 52), [X0 - 0.4, -1.6, 8]), 0xa8a094, 2, X0);
    for (const [a, b, z0] of [[PIER_W[0], PIER_W[1], -200], [PIER_M[0], PIER_M[1], -160]]) {
      B.add('conc', planeUV(quadXZ(a, z0, b, 18, 0.6), 4), 0xc2baae, 0, (a + b) / 2);
      for (const xe of [a, b]) B.add('conc', xf(box(0.8, 3.6, 18 - z0), [xe, -1.2, (z0 + 18) / 2]), 0x958e84, 2, xe);
      B.add('conc', xf(box(b - a, 3.6, 0.8), [(a + b) / 2, -1.2, z0]), 0x958e84, 2, (a + b) / 2);
      for (let z = z0 + 6; z < 14; z += 9) for (const xe of [a - 0.45, b + 0.45]) B.add('matte', xf(rbox(0.35, 1.2, 1.6, 0.1), [xe, -0.1, z]), 0x1c1c1e, 0, xe);
      for (let z = z0 + 4; z < 14; z += 18) for (const xe of [a + 0.9, b - 0.9]) B.add('metal', xf(cyl(0.22, 0.3, 0.55, 10), [xe, 0.88, z]), 0x2c2f33, 0, xe);
    }
    const WH = [[-40, 0xb8c4c8, 0x6f8792], [-95, 0xd8cfbe, 0x8a5a48], [-148, 0xc9d2d6, 0x4f6f86]];
    for (const [cz, wall, roof] of WH) {
      const w = PIER_M[1] - PIER_M[0] - 12, d = 44, h = 11, cx = (PIER_M[0] + PIER_M[1]) / 2;
      B.add('plaster', xf(rbox(w, h, d, 0.15), [cx, 0.6 + h / 2, cz]), wall, 3, cx);
      const rf = new THREE.Shape(); rf.moveTo(-w / 2 - 0.6, 0); rf.lineTo(0, 3.6); rf.lineTo(w / 2 + 0.6, 0); rf.lineTo(w / 2 + 0.6, -0.25); rf.lineTo(0, 3.35); rf.lineTo(-w / 2 - 0.6, -0.25); rf.closePath();
      const rg = new THREE.ExtrudeGeometry(rf, { depth: d + 1.2, bevelEnabled: false }); xf(rg, [cx, 0.6 + h, cz - d / 2 - 0.6]); B.add('paint', rg, roof, 0, cx);
      const gb = new THREE.Shape(); gb.moveTo(-w / 2, 0); gb.lineTo(w / 2, 0); gb.lineTo(0, 3.4); gb.closePath();
      for (const e of [-1, 1]) { const gg = new THREE.ShapeGeometry(gb); if (e < 0) gg.rotateY(Math.PI); xf(gg, [cx, 0.6 + h, cz + e * (d / 2 + 0.01)]); B.add('plaster', gg, wall, 3, cx); }
      for (const e of [-1, 1]) {
        for (let k = 0; k < 3; k++) B.add('paint', xf(box(0.1, 6, 8), [cx + e * (w / 2 + 0.06), 3.6, cz - d / 2 + 8 + k * 14]), 0x5a6670, 0, cx);
        B.add('paint', xf(box(0.08, 1.0, d - 4), [cx + e * (w / 2 + 0.05), 9.2, cz]), 0x2e3a44, 0, cx);
      }
    }
    const crane = (x, z, col) => {
      const H = 38, legW = 1.1, sp = 16, gauge = 22;
      const xs = [x - 2, x - 2 - gauge], zs2 = [z - sp / 2, z + sp / 2];
      for (const xl of xs) for (const zl of zs2) B.add('paint', xf(box(legW, H, legW), [xl, 0.6 + H / 2, zl]), col, 0, x);
      for (const xl of xs) B.add('paint', xf(box(legW * 1.2, 1.4, sp + 2), [xl, 0.6 + H * 0.55, z]), col, 0, x);
      for (const zl of zs2) B.add('paint', xf(box(gauge + 2, 1.6, legW * 1.1), [x - 2 - gauge / 2, 0.6 + H * 0.55, zl]), col, 0, x);
      for (const zl of zs2) B.add('paint', beam([xs[0], 0.6 + 2, zl], [xs[1], 0.6 + H * 0.55, zl], 0.5), col, 0, x);
      for (const zl of [z - 1.6, z + 1.6]) B.add('paint', xf(box(70, 2.2, 1.2), [x - 2 - gauge + 35 + 8, 0.6 + H + 1.1, zl]), 0xf2f0ea, 0, x);
      for (let k = 0; k < 14; k++) B.add('paint', xf(box(0.3, 2.2, 3.2), [x - gauge + 4 + k * 5, 0.6 + H + 1.1, z]), 0xf2f0ea, 0, x);
      B.add('paint', xf(rbox(8, 4, 6, 0.2), [x - 2 - gauge / 2, 0.6 + H + 4.2, z]), 0xf2f0ea, 0, x);
      for (const zl of [z - 1.6, z + 1.6]) { B.add('paint', beam([x - 2, 0.6 + H, zl], [x - 2, 0.6 + H + 9, z], 0.6), col, 0, x); B.add('paint', rod([x - 2, 0.6 + H + 9, z], [x + 48, 0.6 + H + 2.2, zl], 0.12), 0x30343a, 0, x); }
      B.add('paint', xf(box(1.4, 1.6, 3.6), [x + 18, 0.6 + H - 0.8, z]), 0x30343a, 0, x);
    };
    crane(PIER_W[1], -40, 0xd8402e); crane(PIER_W[1], -110, 0xe9e4da);
    const pal = [0xb4442e, 0x2e5c8a, 0x2f7a52, 0xd27a2c, 0xe8e2d6, 0x6f747a, 0x8a3a5a, 0x1f6e7a, 0xc9a43a];
    const list = []; const R = rng(91);
    for (let row = 0; row < 7; row++) for (let col = 0; col < 13; col++) {
      const x = PIER_W[0] + 6 + row * 3.0 + (row > 3 ? 4 : 0), z = -185 + col * 13.2;
      if (z > 5) continue;
      const hgt = 1 + Math.floor(R() * 4);
      for (let k = 0; k < hgt; k++) list.push([x, 0.6 + 1.3 + k * 2.6, z, pal[Math.floor(R() * pal.length)]]);
    }
    const cm = new THREE.InstancedMesh(prep(rbox(2.44, 2.55, 12.1, 0.06, 1), 0xffffff), this.M.paint, list.length);
    list.forEach(([x, y, z, c], i) => { cm.setMatrixAt(i, _m.makeTranslation(x, y, z)); cm.setColorAt(i, _c.set(c).multiplyScalar(0.85 + 0.3 * R())); });
    cm.castShadow = cm.receiveShadow = true; cm.computeBoundingSphere(); this.root.add(cm);
    for (let x = HX0 + 20; x < X0 - 5; x += 45) { B.add('metal', xf(cyl(0.12, 0.18, 12, 8), [x, 6, 21]), 0x5a6068, 0, x); B.add('metal', xf(box(1.6, 0.25, 0.5), [x, 12, 21]), 0x5a6068, 0, x); this.halos.push([x, 11.8, 21, 3.2, 1.0, 0.6, 0.28]); }
  }

  // ---------------------------------------------------------------- amusement pier: Ferris wheel, carousel, stalls
  buildAmusement(B) {
    const x0 = -284, x1 = -207, z0 = -214, z1 = -136, y = WHEEL.y;
    B.add('wood', planeUV(quadXZ(x0, z0, x1, z1, y), 2.4), 0xc8a682, 0, (x0 + x1) / 2);
    B.add('wood', xf(box(x1 - x0, 0.5, z1 - z0), [(x0 + x1) / 2, y - 0.27, (z0 + z1) / 2]), 0x6a5040, 0, (x0 + x1) / 2);
    for (let x = x0 + 2; x < x1; x += 6) for (let z = z0 + 2; z < z1; z += 8) B.add('conc', xf(cyl(0.35, 0.35, 6, 8), [x, y - 3.2, z]), 0x5a544c, 0, x);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z0, x0, z1], [x0, z1, x1 - 14, z1]]) {
      const L = Math.hypot(bx - ax, bz - az);
      B.add('paint', seg(ax, az, bx, bz, y + 1.05, 0.07, 0.1), 0xf4f2ec, 0, ax);
      for (let k = 0; k <= L; k += 2) { const t = k / L; B.add('paint', xf(cyl(0.035, 0.035, 1.0, 6), [lerp(ax, bx, t), y + 0.55, lerp(az, bz, t)]), 0xf4f2ec, 0, ax); }
    }
    B.add('wood', planeUV(quadXZ(x1, -150, -195, -140, y), 2.4), 0xc8a682, 0, x1);
    const W = WHEEL, hubY = y + W.R + 4.5;
    for (const e of [-1, 1]) for (const s of [-1, 1]) B.add('paint', beam([W.x + s * 9, y, W.z + e * 4.2], [W.x, hubY, W.z + e * 1.9], 0.7), 0xf2f0ea, 0, W.x);
    for (const e of [-1, 1]) B.add('paint', beam([W.x - 6, y + 9, W.z + e * 3.4], [W.x + 6, y + 9, W.z + e * 3.4], 0.4), 0xf2f0ea, 0, W.x);
    B.add('paint', xf(rbox(10, 3.2, 7, 0.2), [W.x, y + 1.6, W.z]), 0x2e4a6a, 0, W.x);
    const cx = -266, cz = -198;
    B.add('paint', xf(cyl(6.5, 6.5, 0.6, 28), [cx, y + 0.3, cz]), 0xe8dcc8, 0, cx);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; B.add('metal', xf(cyl(0.1, 0.1, 4.2, 6), [cx + Math.cos(a) * 6, y + 2.6, cz + Math.sin(a) * 6]), 0xd8b25a, 0, cx); }
    const cone = new THREE.ConeGeometry(7.2, 3.4, 32, 1, true).toNonIndexed(); const ccol = []; const cp = cone.attributes.position;
    for (let i = 0; i < cp.count; i += 3) { const a = Math.atan2((cp.getZ(i) + cp.getZ(i + 1) + cp.getZ(i + 2)) / 3, (cp.getX(i) + cp.getX(i + 1) + cp.getX(i + 2)) / 3); const st = Math.floor(((a + Math.PI) / TAU) * 16) % 2; _c.set(st ? 0xd8372a : 0xf6f0e4); for (let j = 0; j < 3; j++) ccol.push(_c.r, _c.g, _c.b); }
    cone.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 3)); xf(cone, [cx, y + 6.4, cz]); B.add('paint', cone, 0xffffff, 0, cx);
    B.add('paint', xf(cyl(7.25, 7.25, 0.6, 32, true), [cx, y + 4.6, cz]), 0xd8372a, 0, cx);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; this.halos.push([cx + Math.cos(a) * 7.3, y + 4.6, cz + Math.sin(a) * 7.3, 0.9, 1.0, 0.78, 0.42]); }
    const sc = [0xf3b3c2, 0x8fd0e6, 0xffe08a, 0xa8e2c0, 0xf6a96b];
    for (let k = 0; k < 6; k++) {
      const sx = x0 + 6, sz = z0 + 28 + k * 8.5;
      B.add('plaster', xf(rbox(4, 2.8, 5, 0.08), [sx, y + 1.4, sz]), sc[k % 5], 2, sx);
      B.add('paint', xf(box(4.6, 0.18, 5.8), [sx + 0.4, y + 2.95, sz], [0, 0, -0.18]), 0xf6f0e4, 0, sx);
      this.halos.push([sx + 2.3, y + 2.3, sz, 1.2, 1.0, 0.66, 0.32]);
    }
    const wg = new THREE.Group(); wg.position.set(W.x, hubY, W.z); this.root.add(wg); this.wheel = wg;
    const parts = [];
    for (const e of [-1, 1]) {
      parts.push([xf(new THREE.TorusGeometry(W.R, 0.28, 6, 96), [0, 0, e * 1.6]), 0xf4f2ec]);
      parts.push([xf(new THREE.TorusGeometry(W.R * 0.42, 0.16, 6, 48), [0, 0, e * 1.6]), 0xf4f2ec]);
      for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; parts.push([rod([0, 0, e * 1.9], [Math.cos(a) * W.R, Math.sin(a) * W.R, e * 1.6], 0.07, 5), 0xe8e6e0]); }
    }
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; parts.push([rod([Math.cos(a) * W.R, Math.sin(a) * W.R, -1.6], [Math.cos(a) * W.R, Math.sin(a) * W.R, 1.6], 0.1, 5), 0xf4f2ec]); }
    parts.push([xf(cyl(0.9, 0.9, 4.4, 16), [0, 0, 0], [Math.PI / 2, 0, 0]), 0x9aa2aa]);
    const wm = new THREE.Mesh(proto(parts), this.M.paint); wm.castShadow = true; wg.add(wm);
    const bl = [];
    for (const e of [-1, 1]) for (let k = 0; k < 96; k++) { const a = (k / 96) * TAU; bl.push([Math.cos(a) * W.R, Math.sin(a) * W.R, e * 1.75, k]); }
    for (let k = 0; k < 12; k++) for (let j = 1; j < 7; j++) { const a = (k / 12) * TAU, r = (j / 7) * W.R; bl.push([Math.cos(a) * r, Math.sin(a) * r, 1.95, 200 + k]); }
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 4), this.M.bulb, bl.length);
    const hues = [[1, 0.35, 0.5], [1, 0.8, 0.3], [0.35, 0.8, 1], [0.6, 1, 0.5], [1, 0.55, 0.9]];
    bl.forEach(([x, yy, z, k], i) => { bm.setMatrixAt(i, _m.makeTranslation(x, yy, z)); const h = hues[k % 5]; bm.setColorAt(i, _c.setRGB(h[0] * 6, h[1] * 6, h[2] * 6)); });
    bm.frustumCulled = false; wg.add(bm);
    const gp = proto([[xf(new THREE.CapsuleGeometry(0.95, 0.9, 4, 10), [0, -1.9, 0]), 0xffffff], [xf(cyl(0.05, 0.05, 1.0, 5), [0, -0.5, 0]), 0x8a9098], [xf(box(1.5, 0.5, 1.2), [0, -1.6, 0]), 0xfff2c8]]);
    this.gond = new THREE.InstancedMesh(gp, this.M.paint, 24);
    const gc = [0xe8473a, 0xf4c43a, 0x3a8ee8, 0x4cc28a, 0xf07ab4, 0xf6f2ea];
    for (let k = 0; k < 24; k++) this.gond.setColorAt(k, _c.set(gc[k % 6]));
    this.gond.castShadow = true; this.gond.frustumCulled = false; this.root.add(this.gond);
    this.hubY = hubY;
  }

  // ---------------------------------------------------------------- lamps (park lanterns), bollards inside the plazas
  buildLamps() {
    const IRON = 0x24302c;
    const lantern = (s) => [
      [xf(cyl(0.2, 0.13, 0.08, 6), [s * 0.6, 4.2, 0]), IRON],
      [xf(new THREE.ConeGeometry(0.26, 0.2, 6), [s * 0.6, 4.72, 0]), IRON],
      [xf(new THREE.SphereGeometry(0.04, 6, 4), [s * 0.6, 4.85, 0]), IRON],
      ...[0, 1, 2, 3, 4, 5].map((k) => [xf(box(0.022, 0.42, 0.022), [s * 0.6 + Math.cos(k * TAU / 6) * 0.17, 4.42, Math.sin(k * TAU / 6) * 0.17]), IRON]),
    ];
    const lamp = proto([
      [xf(cyl(0.2, 0.26, 0.5, 12), [0, 0.25, 0]), IRON], [xf(cyl(0.12, 0.16, 0.18, 12), [0, 0.58, 0]), IRON],
      [xf(cyl(0.055, 0.075, 3.4, 10), [0, 2.35, 0]), IRON], [xf(new THREE.TorusGeometry(0.075, 0.025, 6, 12), [0, 1.2, 0], [Math.PI / 2, 0, 0]), IRON],
      [xf(cyl(0.09, 0.07, 0.16, 10), [0, 4.06, 0]), IRON],
      [xf(box(1.25, 0.06, 0.06), [0, 4.12, 0]), IRON],
      [xf(new THREE.TorusGeometry(0.2, 0.022, 5, 14, Math.PI), [-0.36, 3.92, 0], [0, 0, Math.PI]), IRON], [xf(new THREE.TorusGeometry(0.2, 0.022, 5, 14, Math.PI), [0.36, 3.92, 0], [0, 0, Math.PI]), IRON],
      ...lantern(-1), ...lantern(1),
      [xf(new THREE.SphereGeometry(0.06, 8, 6), [0, 4.3, 0]), IRON],
    ]);
    const glass = proto([-1, 1].map((s) => [xf(cyl(0.16, 0.12, 0.4, 6), [s * 0.6, 4.42, 0]), 0xffffff]));
    const pos = [];
    for (let x = X0 + 4; x < X1; x += 21) { if (inRiver(x, 3) || inPlaza(x, 11.3, 2)) continue; pos.push([x, 11.3, 0]); }
    for (let x = X0 + 10; x < X1; x += 33) { if (inRiver(x, 3) || inPlaza(x, 28.6, 2)) continue; pos.push([x, 28.6, Math.PI / 2]); }
    const lm = new THREE.InstancedMesh(lamp, this.M.paint, pos.length), gm = new THREE.InstancedMesh(glass, this.M.lamp, pos.length);
    pos.forEach(([x, z, r], i) => {
      _m.compose(_p.set(x, 0, z), _q.setFromAxisAngle(UPV, r), _s.set(1, 1, 1));
      lm.setMatrixAt(i, _m); gm.setMatrixAt(i, _m);
      for (const s of [-1, 1]) { const dx = Math.cos(r) * s * 0.6, dz = -Math.sin(r) * s * 0.6; this.halos.push([x + dx, 4.42, z + dz, 0.75, 1.0, 0.6, 0.28]); }
      this.pools.push([x, z, 3.6]);
    });
    lm.castShadow = true; lm.receiveShadow = true; lm.computeBoundingSphere(); gm.computeBoundingSphere();
    this.root.add(lm, gm);
    const bol = proto([[xf(cyl(0.11, 0.13, 0.9, 10), [0, 0.45, 0]), 0x2a3430], [xf(cyl(0.13, 0.13, 0.06, 10), [0, 0.93, 0]), 0x2a3430]]);
    const bglass = prep(xf(cyl(0.115, 0.115, 0.14, 10, true), [0, 0.8, 0]));
    const bp = [];
    for (let x = X0; x < X1; x += 7) { if (!inPlaza(x, 11.3, 2) || inRiver(x, 3)) continue; bp.push([x, 11.0]); }
    const bm = new THREE.InstancedMesh(bol, this.M.paint, bp.length), bg = new THREE.InstancedMesh(bglass, this.M.lamp, bp.length);
    bp.forEach(([x, z], i) => { _m.makeTranslation(x, 0, z); bm.setMatrixAt(i, _m); bg.setMatrixAt(i, _m); this.halos.push([x, 0.8, z, 0.45, 1.0, 0.6, 0.28]); this.pools.push([x, z, 1.4]); });
    bm.castShadow = true; bm.computeBoundingSphere(); bg.computeBoundingSphere(); this.root.add(bm, bg);
  }

  // ---------------------------------------------------------------- benches facing the sea
  buildBenches() {
    const parts = [];
    for (let k = 0; k < 4; k++) parts.push([xf(rbox(1.9, 0.05, 0.11, 0.015), [0, 0.45, -0.2 + k * 0.13]), 0xb0784c]);
    for (let k = 0; k < 3; k++) parts.push([xf(rbox(1.9, 0.11, 0.04, 0.015), [0, 0.62 + k * 0.14, 0.3], [-0.25, 0, 0]), 0xb0784c]);
    for (const s of [-1, 1]) {
      parts.push([xf(box(0.06, 0.45, 0.06), [s * 0.82, 0.22, -0.2]), 0x262a2c]);
      parts.push([xf(box(0.06, 0.95, 0.06), [s * 0.82, 0.47, 0.3], [-0.25, 0, 0]), 0x262a2c]);
      parts.push([xf(box(0.06, 0.05, 0.62), [s * 0.82, 0.42, 0.05]), 0x262a2c]);
      parts.push([xf(box(0.06, 0.04, 0.5), [s * 0.82, 0.66, -0.05]), 0x262a2c]);
    }
    const g = proto(parts);
    const pos = [];
    for (let x = X0 + 11; x < X1; x += 14) { if (inRiver(x, 4)) continue; pos.push([x - 2.2, 10.1], [x + 2.2, 10.1]); }
    const m = new THREE.InstancedMesh(g, this.M.paint, pos.length);
    pos.forEach(([x, z], i) => m.setMatrixAt(i, _m.makeTranslation(x, 0, z)));
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m);
  }

  // ---------------------------------------------------------------- pastel beach huts on the sand
  buildHuts() {
    const w = 2.2, d = 2.4, h = 2.15, peak = 0.75;
    const body = xf(rbox(w, h, d, 0.05, 2), [0, 0.2 + h / 2, 0]);
    const gab = new THREE.Shape(); gab.moveTo(-w / 2, 0); gab.lineTo(w / 2, 0); gab.lineTo(0, peak); gab.closePath();
    const gf = new THREE.ShapeGeometry(gab); gf.rotateY(Math.PI); xf(gf, [0, 0.2 + h, -d / 2]);
    const gb = xf(new THREE.ShapeGeometry(gab), [0, 0.2 + h, d / 2]);
    const bodyG = proto([[body, 0xffffff], [gf, 0xffffff], [gb, 0xffffff]]);
    const rl = Math.hypot(w / 2 + 0.2, peak + 0.12), ra = Math.atan2(peak, w / 2);
    const roofG = proto([-1, 1].map((s) => [xf(rbox(rl, 0.09, d + 0.5, 0.03), [s * (w / 4 + 0.05), 0.2 + h + peak / 2 + 0.04, 0], [0, 0, -s * ra]), 0xffffff]));
    const trim = proto([
      [xf(rbox(0.95, 1.85, 0.06, 0.02), [0, 0.2 + 0.93, -d / 2 - 0.03]), 0xf6f2ea],
      [xf(box(0.75, 0.06, 0.08), [0, 0.2 + 1.5, -d / 2 - 0.05]), 0x9a8a7a],
      ...[-1, 1].map((s) => [xf(box(0.08, h, 0.08), [s * (w / 2 + 0.01), 0.2 + h / 2, -d / 2 - 0.01]), 0xf6f2ea]),
      [xf(box(w + 0.3, 0.2, d + 0.3), [0, 0.1, 0]), 0x6a5444],
      ...[-1, 1].map((s) => [xf(box(rl, 0.12, 0.06), [s * (w / 4 + 0.03), 0.2 + h + peak / 2 - 0.02, -d / 2 - 0.27], [0, 0, -s * ra]), 0xf6f2ea]),
      [xf(box(w + 0.4, 0.06, 1.2), [0, 0.23, -d / 2 - 0.6]), 0xa88a6a],
    ]);
    const pal = [0xf6a9b9, 0x8fd0e8, 0xffdc7a, 0x9fe0bc, 0xf7f3ea, 0xf6a96b, 0xb7a5e8, 0x6aaef0, 0xff8a78, 0xc8ecf0];
    const roofPal = [0xf6f2ea, 0x3a6ea8, 0xd84a3a, 0x2f8a7a, 0xf6f2ea];
    const pos = []; const R = rng(33);
    const groups = [[-196, -128], [-92, -60], [64, 96], [118, 152], [182, 250], [290, 360], [404, 470], [520, 590]];
    for (const [a, b] of groups) for (let x = a; x <= b - 2.2; x += 3.1) { if (inPlaza(x + 1.1, -6.5, 2) || Math.abs(x + 1.1 - RX) < RW + 8) continue; pos.push([x + 1.1, -7.2 + (R() - 0.5) * 0.3]); }
    const bm = new THREE.InstancedMesh(bodyG, this.M.plaster, pos.length), rm = new THREE.InstancedMesh(roofG, this.M.paint, pos.length), tm = new THREE.InstancedMesh(trim, this.M.paint, pos.length);
    pos.forEach(([x, z], i) => {
      const y = sandY(x, z) - 0.02;
      _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UPV, (R() - 0.5) * 0.06), _s.set(1, 0.95 + R() * 0.1, 1));
      bm.setMatrixAt(i, _m); rm.setMatrixAt(i, _m); tm.setMatrixAt(i, _m);
      bm.setColorAt(i, _c.set(pal[(i * 7 + Math.floor(R() * 3)) % pal.length])); rm.setColorAt(i, _c.set(roofPal[Math.floor(R() * roofPal.length)]));
      tm.setColorAt(i, _c.set(0xffffff));
    });
    for (const m of [bm, rm, tm]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m); }
  }

  // ---------------------------------------------------------------- tetrapods (moles' sea side + detached breakwaters)
  buildTetrapods() {
    const dirs = [[0, 1, 0], [0.943, -0.333, 0], [-0.471, -0.333, 0.816], [-0.471, -0.333, -0.816]];
    const legs = dirs.map((dd) => { const g = cyl(0.2, 0.42, 1.25, 9); g.translate(0, 0.62, 0); _q.setFromUnitVectors(UPV, new THREE.Vector3(...dd)); g.applyQuaternion(_q); return [g, 0xffffff]; });
    legs.push([new THREE.SphereGeometry(0.46, 10, 8), 0xffffff]);
    const g = proto(legs);
    const P = []; const R = rng(57);
    const pile = (x, z, y0) => P.push([x, y0, z, R(), R(), R()]);
    const path = MOLE_E.slice(1);
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, z0] = path[i], [x1, z1] = path[i + 1]; const L = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / L, nz = -(x1 - x0) / L;
      for (let k = 0; k < L; k += 1.7) for (let r = 0; r < 3; r++) { const t = k / L, off = 6.8 + r * 2.0 + R() * 0.8; pile(lerp(x0, x1, t) - nx * off + (R() - 0.5), lerp(z0, z1, t) - nz * off + (R() - 0.5), 1.6 - r * 1.1 + R() * 0.5); }
    }
    for (let i = 0; i < MOLE_W.length - 1; i++) {
      const [x0, z0] = MOLE_W[i], [x1, z1] = MOLE_W[i + 1]; const L = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / L, nz = -(x1 - x0) / L;
      for (let k = 0; k < L; k += 1.9) for (let r = 0; r < 2; r++) { const t = k / L, off = 6.8 + r * 2.0; pile(lerp(x0, x1, t) + nx * off, lerp(z0, z1, t) + nz * off, 1.2 - r * 1.1 + R() * 0.5); }
    }
    for (const [a, b, z] of this.detached) for (let x = a + 1; x < b - 1; x += 1.5) for (let r = -2; r <= 2; r++) pile(x + (R() - 0.5) * 0.8, z + r * 1.9 + (R() - 0.5) * 0.6, 0.9 - Math.abs(r) * 0.7 + R() * 0.5 + (r === 0 ? 0.6 : 0));
    const m = new THREE.InstancedMesh(g, this.M.conc, P.length);
    const col = new THREE.Color();
    P.forEach(([x, y, z, a, b, c], i) => {
      _e.set(a * TAU, b * TAU, c * TAU); _q.setFromEuler(_e); const s = 1.55 + 0.25 * a;
      m.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(s, s, s)));
      const v = 0.72 + 0.28 * b; m.setColorAt(i, col.setRGB(v, v * 0.97, v * 0.93));
    });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m);
    const fm = new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
        float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float e = 1. - abs(vUv.y - 0.5) * 2.; float k = n(vW.xz * 0.7 + vec2(uTime * 0.3, -uTime * 0.5)) * 0.6 + n(vW.xz * 2.1 - uTime * 0.4) * 0.4;
          float a = smoothstep(0.35, 0.75, k * e + 0.15 * e) * 0.85; float fog = exp(-pow(0.00085 * length(vW - cameraPosition), 2.));
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.88) * 1.15 * fog + (1. - fog) * vec3(0.88, 0.58, 0.55), a); }`,
    });
    for (const [a, b, z] of this.detached) {
      const sh = new THREE.Shape(); const hw = (b - a) / 2 + 3, hd = 7.5;
      sh.absellipse(0, 0, hw + 3, hd + 3, 0, TAU, false); const hole = new THREE.Path(); hole.absellipse(0, 0, hw - 1, hd - 3, 0, TAU, true); sh.holes.push(hole);
      const fg = new THREE.ShapeGeometry(sh, 48); fg.rotateX(-Math.PI / 2);
      const P2 = fg.attributes.position, U2 = fg.attributes.uv;
      for (let i = 0; i < P2.count; i++) { const x = P2.getX(i), z2 = P2.getZ(i); const r = Math.hypot(x / (hw + 1), z2 / hd); U2.setXY(i, 0, clamp((r - 0.75) / 0.55)); }
      const f = new THREE.Mesh(fg, fm); f.position.set((a + b) / 2, SEA + 0.12, z); f.renderOrder = 2; this.root.add(f);
    }
  }

  // ---------------------------------------------------------------- lighthouses (red: east mole tip, white: west mole tip)
  buildLighthouses() {
    this.beacons = [];
    const make = (x, z, body, band, yBase) => {
      const parts = [];
      parts.push([xf(cyl(3.2, 3.6, 1.6, 20), [0, 0.8, 0]), 0xd4ccc0]);
      const prof = [[2.1, 0], [1.95, 4], [1.75, 8], [1.55, 12.2]].map(([r, y]) => new THREE.Vector2(r, y));
      parts.push([xf(new THREE.LatheGeometry(prof, 24), [0, 1.6, 0]), body]);
      parts.push([xf(cyl(1.88, 1.92, 0.9, 24), [0, 1.6 + 5.2, 0]), band]);
      parts.push([xf(cyl(2.35, 2.35, 0.25, 24), [0, 13.9, 0]), body]);
      for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; parts.push([xf(cyl(0.03, 0.03, 0.9, 4), [Math.cos(a) * 2.25, 14.45, Math.sin(a) * 2.25]), body]); }
      parts.push([xf(new THREE.TorusGeometry(2.25, 0.04, 4, 32), [0, 14.9, 0], [Math.PI / 2, 0, 0]), body]);
      parts.push([xf(cyl(1.15, 1.15, 0.3, 16), [0, 14.15, 0]), 0x2a2e30]);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; parts.push([xf(box(0.08, 1.6, 0.08), [Math.cos(a) * 1.08, 15.1, Math.sin(a) * 1.08]), 0x2a2e30]); }
      parts.push([xf(new THREE.SphereGeometry(1.25, 16, 8, 0, TAU, 0, Math.PI / 2), [0, 15.9, 0]), body]);
      parts.push([xf(cyl(0.04, 0.04, 1.2, 4), [0, 17.5, 0]), 0x2a2e30]);
      parts.push([xf(box(0.9, 1.9, 0.2), [0, 2.6, 2.0]), 0x3a4044]);
      for (const y of [6.5, 9.8]) parts.push([xf(box(0.45, 0.7, 0.2), [0, 1.6 + y, 1.88 - y * 0.03]), 0x2a2e30]);
      const g = proto(parts); xf(g, [x, yBase, z]);
      const m = new THREE.Mesh(g, this.M.paint); m.castShadow = m.receiveShadow = true; this.root.add(m);
      const lg = new THREE.Mesh(cyl(0.95, 0.95, 1.3, 16), this.M.lamp.clone()); lg.position.set(x, yBase + 15.1, z); this.root.add(lg);
      this.beacons.push({ mesh: lg, halo: this.halos.length }); this.halos.push([x, yBase + 15.1, z, 2.5, 1.0, 0.7, 0.4]);
    };
    const e = MOLE_E[MOLE_E.length - 1], w = MOLE_W[MOLE_W.length - 1];
    make(e[0] + 2, e[1] - 2, 0xd23a2c, 0xf2eee6, 2.0);
    make(w[0] + 2, w[1] - 2, 0xf4f1ea, 0xd8d2c6, 2.0);
  }

  // ---------------------------------------------------------------- palms, pines, flower beds
  buildFoliage() {
    const palms = [], pines = [], plants = [];
    const R = rng(4242);
    let k = 0;
    for (let x = X0 + 6; x < X1 - 4; x += 14, k++) {
      if (inRiver(x, 4) || inPlaza(x, 13, 3)) continue;
      const kind = [0, 1, 0, 0, 1, 0, 1][k % 7];
      if (kind === 0) palms.push([x + (R() - 0.5) * 1.2, 13 + (R() - 0.5) * 0.6, 9 + R() * 4.5, R(), 0]);
      else pines.push({ kind: 'pine', x: x + (R() - 0.5), z: 13 + (R() - 0.5) * 0.6, height: 6 + R() * 3, seed: 100 + k });
    }
    for (let x = X0 + 14; x < X1; x += 26) { if (inRiver(x, 5) || inPlaza(x, 25, 3)) continue; if (R() < 0.6) pines.push({ kind: 'pine', x, z: 25.2, height: 7 + R() * 3.5, seed: 300 + x }); else palms.push([x, 25.2, 10 + R() * 4, R(), 0]); }
    for (let i = 0; i < 14; i++) { const x = -196 + R() * 70, z = 16 + R() * 10; if (inRiver(x, 3)) continue; pines.push({ kind: 'pine', x, z, height: 6 + R() * 4, seed: 500 + i }); }
    for (const [x, z] of [[-212, -150], [-280, -142], [-212, -205], [-250, 24], [-330, 24], [-410, 24]]) palms.push([x, z, 10 + R() * 3, R(), z < 0 ? WHEEL.y : 0]);
    for (const [a, b] of this.beds) {
      for (let x = a + 0.5; x < b - 0.3; x += 0.6) {
        const z = 12.2 + R() * 1.6;
        if (R() < 0.55) plants.push({ kind: 'hydrangea', x, y: 0.45, z, size: 0.7 + R() * 0.35, color: ['pink', 'blue', 'purple', 'white', 'magenta'][Math.floor(R() * 5)], seed: Math.floor(x * 10) });
        else plants.push({ kind: 'bush', x, y: 0.45, z, size: 0.55 + R() * 0.3, seed: Math.floor(x * 7) });
      }
    }
    for (let x = X0 + 2; x < X1; x += 1.4) { if (inRiver(x, 1) || inPlaza(x, 28.6, 1)) continue; plants.push({ kind: 'bush', x, y: 0, z: 28.7 + (R() - 0.5) * 0.3, size: 0.75 + R() * 0.2, seed: Math.floor(x * 3), lod: 1 }); }
    for (let x = X0 + 1; x < X1; x += 2.3) { if (inRiver(x, 8) || BAYS.some((bb) => Math.abs(bb - x) < BAY_R + 1)) continue; if (R() < 0.6) { const z = -0.8 - R() * 1.2; plants.push({ kind: 'weeds', x, y: sandY(x, z), z, size: 0.3 + R() * 0.25, seed: Math.floor(x), lod: 1 }); } }
    try { this.root.add(scatter(pines, { variants: 4 })); } catch (e) { console.warn('[shore_b] pines failed ' + e.message); }
    try { this.root.add(scatter(plants, { variants: 4 })); } catch (e) { console.warn('[shore_b] plants failed ' + e.message); }
    const frondTex = frondTexture(), trunkTex = trunkTexture();
    const crownMat = new THREE.MeshStandardMaterial({ map: frondTex, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.72, alphaToCoverage: true });
    const trunkMat = new THREE.MeshStandardMaterial({ map: trunkTex, bumpMap: trunkTex, bumpScale: 2.5, roughness: 0.92 });
    const U = this.U;
    const sway = (mat, isCrown) => {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = U.uTime; sh.uniforms.uPower = U.uPower;
        sh.vertexShader = 'uniform float uTime;\nuniform float uPower;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            #ifdef USE_INSTANCING
            vec3 ip = instanceMatrix[3].xyz;
            #else
            vec3 ip = vec3(0.);
            #endif
            float hgt = clamp(position.y / 0.86, 0., 1.3);
            float ph = ip.x * 0.37 + ip.z * 0.21;
            float kk = hgt * hgt;
            transformed.x += kk * (0.006 * sin(uTime * 1.3 + ph) + 0.003 * sin(uTime * 2.9 + ph * 1.7));
            transformed.z += kk * 0.004 * sin(uTime * 1.1 + ph * 0.7);
            vec2 away = ip.xz - vec2(${LAYOUT.ape[0].toFixed(1)}, ${LAYOUT.ape[2].toFixed(1)});
            float dist = max(length(away), 1.);
            float blast = uPower * smoothstep(320., 70., dist);
            vec2 dirw = away / dist;
            transformed.xz += dirw * kk * blast * (0.09 + 0.012 * sin(uTime * 9. + ph));
            ${isCrown ? 'transformed.y -= kk * blast * 0.02;' : ''}
          }
`);
      };
    };
    sway(crownMat, true); sway(trunkMat, false);
    const NV = 3, protos = [0, 1, 2].map((v) => palmProto(9100 + v * 17));
    for (let v = 0; v < NV; v++) {
      const mine = palms.filter((p, i) => i % NV === v); if (!mine.length) continue;
      const tm = new THREE.InstancedMesh(protos[v].trunk, trunkMat, mine.length), cm = new THREE.InstancedMesh(protos[v].crown, crownMat, mine.length);
      mine.forEach(([x, z, H, r, y0], i) => {
        _m.compose(_p.set(x, y0, z), _q.setFromAxisAngle(UPV, r * TAU), _s.set(H, H, H));
        tm.setMatrixAt(i, _m); cm.setMatrixAt(i, _m);
        const tint = 0.85 + 0.3 * hashv(x * 0.37 + z); cm.setColorAt(i, _c.setRGB(tint * (0.95 + 0.1 * r), tint, tint * (0.9 + 0.1 * r)));
      });
      for (const m of [tm, cm]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m); }
    }
  }

  // ---------------------------------------------------------------- boats moored in the harbour, dinghies on the sand
  buildBoats() {
    const list = []; const R = rng(808);
    const hulls = [0xf2f0ea, 0x2e5c8a, 0xd8d2c4, 0x2f7a6a, 0xc84a3a, 0xf2f0ea];
    for (const [xe, s] of [[PIER_M[0] - 2.4, -1], [PIER_M[1] + 2.4, 1]]) for (let z = -150; z < 8; z += 12.5) { if (R() < 0.2) continue; list.push({ kind: 'fishing', x: xe + s * (R() * 0.3), y: SEA, z, rotY: Math.PI + (R() - 0.5) * 0.06, seed: Math.floor(R() * 1000), color: hulls[Math.floor(R() * hulls.length)], lights: 0.7 }); }
    for (let z = -140; z < 0; z += 12.5) if (R() < 0.55) list.push({ kind: 'fishing', x: PIER_M[1] + 5.6, y: SEA, z: z + 3, rotY: Math.PI, seed: Math.floor(R() * 1000), color: hulls[Math.floor(R() * hulls.length)], lights: 0.7 });
    for (let i = 0; i < 9; i++) list.push({ kind: 'yacht', x: -330 + (i % 3) * 6.5 + (R() - 0.5), y: SEA, z: -40 - Math.floor(i / 3) * 16, rotY: Math.PI * 0.5 + (R() - 0.5) * 0.1, seed: 50 + i, color: 0xf6f4ee });
    list.push({ kind: 'ferry', x: PIER_W[0] - 9, y: SEA, z: -90, rotY: 0, seed: 3, color: 0xf2f2ee, color2: 0x2e5c8a, lights: 0.8 });
    for (const [x, z, r] of [[-142, -20, 0.6], [-136, -22, 0.9], [-84, -24, -0.4]]) list.push({ kind: 'fishing', x, y: sandY(x, z) + 0.15, z, rotY: r, rotZ: 0.12, seed: 777 + x, color: 0xf0ece4, lights: 0, scale: 0.55 });
    try {
      const fleet = makeFleet(list, { blob: false });
      list.forEach((it, i) => fleet.set(i, it.x, it.y, it.z, it.rotY ?? 0, it.rotX ?? 0, it.rotZ ?? 0, it.scale ?? 1));
      fleet.commit();
      fleet.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.computeBoundingSphere?.(); } });
      this.root.add(fleet.root);
    } catch (e) { console.warn('[shore_b] boats failed ' + e.message); }
  }

  // ---------------------------------------------------------------- glows: camera-facing halos + warm pools of lamplight on the ground
  buildGlows() {
    const n = this.halos.length;
    const geo = new THREE.PlaneGeometry(1, 1);
    const hcol = new Float32Array(n * 4);
    this.halos.forEach(([x, y, z, s, r, g, b], i) => hcol.set([r, g, b, s], i * 4));
    geo.setAttribute('hcol', new THREE.InstancedBufferAttribute(hcol, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: this.glowTex }, uGain: { value: 1.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 hcol; varying vec2 vUv; varying vec3 vC; varying float vF;
        void main(){ vUv = uv; vec4 c = viewMatrix * modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
          float d = length(c.xyz); vC = hcol.rgb; vF = exp(-pow(0.00085 * d, 2.));
          float sz = hcol.w * (1. + d * 0.0025);
          c.xy += position.xy * sz; c.z += hcol.w * 0.6; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform sampler2D tex; uniform float uGain; varying vec2 vUv; varying vec3 vC; varying float vF;
        void main(){ float a = texture2D(tex, vUv).r; a *= a; gl_FragColor = vec4(vC * a * 0.9 * uGain * vF, 1.); }`,
    });
    const hm = new THREE.InstancedMesh(geo, mat, n);
    this.halos.forEach(([x, y, z], i) => hm.setMatrixAt(i, _m.makeTranslation(x, y, z)));
    hm.frustumCulled = false; hm.renderOrder = 5; this.root.add(hm); this.haloMesh = hm;
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    const pm = new THREE.ShaderMaterial({
      uniforms: { tex: { value: this.glowTex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vF = exp(-pow(0.00085 * length(w.xyz - cameraPosition), 2.)); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D tex; varying vec2 vUv; varying float vF; void main(){ float a = texture2D(tex, vUv).r; gl_FragColor = vec4(vec3(1.0, 0.6, 0.28) * a * a * 0.09 * vF, 1.); }',
    });
    const pl = new THREE.InstancedMesh(pg, pm, this.pools.length);
    this.pools.forEach(([x, z, r], i) => pl.setMatrixAt(i, _m.compose(_p.set(x, 0.03, z), _q.identity(), _s.set(r * 2, 1, r * 2))));
    pl.computeBoundingSphere(); pl.renderOrder = 1; this.root.add(pl);
  }

  update(t, S) {
    this.U.uTime.value = t;
    this.U.uPower.value = S?.power ?? 0;
    const ang = 0.045 * t + 0.4;
    if (this.wheel && this.gond) {
      this.wheel.rotation.z = ang;
      const W = WHEEL;
      for (let k = 0; k < 24; k++) {
        const a = ang + (k / 24) * TAU;
        const sw = 0.04 * Math.sin(t * 1.3 + k);
        _m.compose(_p.set(W.x + Math.cos(a) * W.R, this.hubY + Math.sin(a) * W.R, W.z), _q.setFromEuler(_e.set(0, 0, sw)), _s.set(1, 1, 1));
        this.gond.setMatrixAt(k, _m);
      }
      this.gond.instanceMatrix.needsUpdate = true;
    }
    if (this.beacons && this.haloMesh) {
      const attr = this.haloMesh.geometry.attributes.hcol;
      this.beacons.forEach((b, i) => {
        const per = i ? 5 : 4, ph = ((t + i * 1.3) % per) / per;
        const f = 0.35 + 0.65 * Math.exp(-Math.pow((ph - 0.12) / 0.06, 2));
        b.mesh.material.color.setRGB(5.5 * f, 0.7 * 5.5 * f, 0.4 * 5.5 * f);
        attr.setW(b.halo, 1.6 + 3.2 * f);
      });
      attr.needsUpdate = true;
    }
  }
}