// src/env/street_c.js — DIRECTION C for the shot-A lane: a narrow canal lane at magic hour.
// LAYOUT.street (x = -10, z 140..310, 5.5 m wide) runs north toward the ape. Along its east side a stone-walled canal
// (water 1.9 m below the street) mirrors the sky; wooden houses back onto it with balconies and paper lanterns over
// the water, an arched stone bridge with vermilion rails crosses it at the z = 262 cross street, a flat road bridge at
// z = 196. Weeping willows and maples overhang the water; concrete poles with yellow/black guards carry a tangle of
// wires; lamps, glowing windows, potted plants, bikes and a vending machine fill the west side. The asphalt is wet,
// with puddles: both the puddles and the canal are planar reflections (two mirror cameras, rendered only while the
// lane is on screen, from the main camera, inside the mesh's onBeforeRender so every other module is posed).
// Everything is built once; update(t) only drives water ripples / willow sway uniforms (pure functions of t).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeTree, makeBush, scatter } from './foliage.js';
import { LAYOUT } from '../story.js';

const V3 = THREE.Vector3;
const LX = LAYOUT.street.x, Z0 = LAYOUT.street.z0, Z1 = LAYOUT.street.z1, LW = LAYOUT.street.width;
const LANE_W = LX - LW / 2, LANE_E = LX + LW / 2;            // -12.75 .. -7.25
// the canal's coping takes the lane's east 0.75 m so the water shows past the lip from eye height in the narrow 9:16 frame
const COPE_W = -8.0, CANAL_W = -7.6, CANAL_E = -1.5, COPE_E = -1.05;
const WATER_Y = -1.35, BED_Y = -2.4;                         // ~1.4 m below the coping
const EAST_X0 = -1.0, EAST_X1 = 5.0;                          // east-bank houses
const PROP_X = -13.4;                                        // west property line
const CROSS = [[192, 200], [258, 266]];                      // the city's z=196 / z=262 cross streets run through the strip
const inCross = (a, b, pad = 0) => CROSS.some(([c0, c1]) => b > c0 - pad && a < c1 + pad);
const BRIDGE = { z0: 260.3, z1: 263.7 };

function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ canvas textures
function canvasTex(w, h, paint, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}
// ibushi kawara roof tiles: u along the ridge, v down the slope; one repeat = 1.2 m x 1.2 m (4 columns x 5 rows)
function roofTex() {
  return canvasTex(512, 512, (g, W, H) => {
    const R = rng(7);
    g.fillStyle = '#2b3036'; g.fillRect(0, 0, W, H);
    const cols = 4, rows = 5, cw = W / cols, rh = H / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw, y = r * rh, v = 0.85 + 0.3 * R();
      const gr = g.createLinearGradient(x, 0, x + cw, 0);
      const L = (k) => `rgb(${(78 * v * k) | 0},${(86 * v * k) | 0},${(98 * v * k) | 0})`;
      gr.addColorStop(0, L(0.55)); gr.addColorStop(0.28, L(1.25)); gr.addColorStop(0.42, L(1.55)); gr.addColorStop(0.62, L(0.95)); gr.addColorStop(0.86, L(0.5)); gr.addColorStop(1, L(0.42));
      g.fillStyle = gr; g.fillRect(x, y, cw, rh);
      const lg = g.createLinearGradient(0, y, 0, y + rh);
      lg.addColorStop(0, 'rgba(0,0,0,0.45)'); lg.addColorStop(0.12, 'rgba(0,0,0,0)'); lg.addColorStop(0.86, 'rgba(255,255,255,0.0)'); lg.addColorStop(0.93, 'rgba(255,255,255,0.18)'); lg.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = lg; g.fillRect(x, y, cw, rh);
    }
  });
}
// windows atlas 2x2: 0 shoji lattice, 1 aluminium sash with frosted glass + curtain, 2 koshi slats, 3 frosted panes
function windowTex() {
  return canvasTex(512, 512, (g) => {
    const S = 256;
    const paper = (x, y, a, b) => { const gr = g.createRadialGradient(x + S / 2, y + S * 0.55, 10, x + S / 2, y + S / 2, S * 0.75); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(x, y, S, S); };
    // 0 shoji
    paper(0, 0, '#fff2d2', '#e8b878');
    g.fillStyle = '#3a2618';
    for (let i = 1; i < 4; i++) g.fillRect(i * S / 4 - 3, 0, 6, S);
    for (let j = 1; j < 6; j++) g.fillRect(0, j * S / 6 - 3, S, 6);
    g.fillRect(0, 0, S, 12); g.fillRect(0, S - 12, S, 12); g.fillRect(0, 0, 12, S); g.fillRect(S - 12, 0, 12, S);
    // 1 sash + curtain
    paper(S, 0, '#fff0d8', '#d9a066');
    g.fillStyle = 'rgba(150,90,60,0.55)'; g.fillRect(S + 14, 10, 60, S - 20); g.fillRect(S + S - 74, 10, 60, S - 20);
    g.fillStyle = 'rgba(255,255,255,0.12)'; for (let k = 0; k < 7; k++) g.fillRect(S + 18 + k * 8, 10, 3, S - 20);
    g.fillStyle = '#8b8d90'; g.fillRect(S, 0, S, 10); g.fillRect(S, S - 10, S, 10); g.fillRect(S, 0, 10, S); g.fillRect(2 * S - 10, 0, 10, S); g.fillRect(S + S / 2 - 5, 0, 10, S);
    // 2 koshi
    paper(0, S, '#ffe2b0', '#c9803e');
    g.fillStyle = '#2e1d12'; for (let i = 0; i < 22; i++) g.fillRect(i * S / 22, S, 7, S);
    g.fillRect(0, S + S * 0.3, S, 6); g.fillRect(0, S, S, 10); g.fillRect(0, 2 * S - 10, S, 10);
    // 3 frosted panes
    paper(S, S, '#fbe7c6', '#c69060');
    g.fillStyle = '#5b5550'; g.fillRect(S, S, S, 9); g.fillRect(S, 2 * S - 9, S, 9); g.fillRect(S, S, 9, S); g.fillRect(2 * S - 9, S, 9, S); g.fillRect(S + S / 2 - 4, S, 8, S); g.fillRect(S, S + S / 2 - 4, S, 8);
  }, { repeat: false });
}
function glowTex() {
  return canvasTex(128, 128, (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }, { srgb: false, repeat: false });
}
function stripeTex() {
  return canvasTex(128, 128, (g, W, H) => {
    g.fillStyle = '#f2c21b'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#141210';
    for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 32, 0); g.lineTo(k * 64 + 32 + 64, H); g.lineTo(k * 64 + 64, H); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  });
}
function blockTex() {   // concrete block wall: 2.0 m x 1.0 m per repeat, blocks 0.4 x 0.2
  return canvasTex(512, 256, (g, W, H) => {
    const R = rng(3);
    g.fillStyle = '#6f6b66'; g.fillRect(0, 0, W, H);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
      const x = c * W / 5 - (r % 2) * W / 10, y = r * H / 5, v = 150 + R() * 40;
      g.fillStyle = `rgb(${v | 0},${(v - 3) | 0},${(v - 8) | 0})`; g.fillRect(x + 3, y + 3, W / 5 - 6, H / 5 - 6);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.08})`; g.fillRect(x + R() * W / 5, y + R() * H / 5, 2 + R() * 4, 2 + R() * 3); }
    }
    const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, 'rgba(40,50,30,0.35)'); gr.addColorStop(0.35, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
}
function strandTex() {   // a hanging willow strand: twig + narrow leaves, transparent background
  return canvasTex(64, 512, (g, W, H) => {
    const R = rng(11);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(90,80,40,1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, 0); g.bezierCurveTo(W / 2 + 4, H * 0.3, W / 2 - 4, H * 0.7, W / 2 + 1, H); g.stroke();
    for (let y = 6; y < H - 4; y += 7) {
      for (const s of [-1, 1]) {
        if (R() < 0.15) continue;
        const len = 20 + R() * 16 * (1 - y / H * 0.4), wid = 3 + R() * 2.2, ang = s * (0.35 + R() * 0.35);
        const x0 = W / 2 + Math.sin(y * 0.02) * 2;
        g.save(); g.translate(x0, y); g.rotate(ang);
        const l = 28 + R() * 26, h = 78 + R() * 26;
        const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, `hsl(${h},45%,${l * 0.7}%)`); gr.addColorStop(1, `hsl(${h - 8},55%,${l}%)`);
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid, len * 0.45, 0, len); g.quadraticCurveTo(-wid, len * 0.45, 0, 0); g.fill();
        g.restore();
      }
    }
  }, { repeat: false });
}
function lanternTex() {   // chochin: red paper, ribs, black caps
  return canvasTex(128, 128, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#b0221a'); gr.addColorStop(0.5, '#ff6a3a'); gr.addColorStop(1, '#b0221a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(60,0,0,0.35)'; for (let y = 14; y < H - 10; y += 7) g.fillRect(0, y, W, 2);
    g.fillStyle = '#1a1210'; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 12, W, 12);
    g.fillStyle = 'rgba(20,10,5,0.75)'; g.font = 'bold 44px serif'; g.textAlign = 'center'; g.fillText('祭', W / 2, H / 2 + 16);
  }, { repeat: false });
}
function vendTex() {   // vending machine front: rows of drinks + bright panel
  return canvasTex(256, 512, (g, W, H) => {
    const R = rng(5);
    g.fillStyle = '#e9eef2'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d6e4f0'; g.fillRect(12, 20, W - 24, H * 0.55);
    const C = ['#d8261e', '#1f5fbf', '#f2a81d', '#2a9d4a', '#f4f4f4', '#7a3fb0', '#111111', '#e85d9a'];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
      const x = 20 + c * ((W - 40) / 8), y = 34 + r * 66;
      g.fillStyle = C[(R() * C.length) | 0]; g.fillRect(x + 2, y, (W - 40) / 8 - 6, 44);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 4, y + 2, 3, 40);
      g.fillStyle = '#3b8f3b'; g.fillRect(x + 4, y + 50, (W - 40) / 8 - 10, 6);
    }
    g.fillStyle = '#2b2f36'; g.fillRect(12, H * 0.62, W - 24, 40);
    g.fillStyle = '#9aa3ad'; g.fillRect(30, H * 0.82, W - 60, 50);
  }, { repeat: false });
}

// ------------------------------------------------------------------ geometry bins
const KEEP = ['position', 'normal', 'uv', 'color'];
function worldUV(g, s) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ny >= nx && ny >= nz) uv.setXY(i, x * s, z * s);
    else if (nx >= nz) uv.setXY(i, z * s, y * s);
    else uv.setXY(i, x * s, y * s);
  }
  uv.needsUpdate = true;
}
class Bins {
  constructor() { this.b = {}; }
  put(key, geo, m, col = [1, 1, 1], uvs = 0.5) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (m) g.applyMatrix4(m);
    if (uvs) worldUV(g, uvs);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    (this.b[key] ??= []).push(g);
  }
  mesh(key, mat, shadow = true) {
    const L = this.b[key]; if (!L?.length) return null;
    const m = new THREE.Mesh(mergeGeometries(L, false), mat);
    m.castShadow = shadow; m.receiveShadow = true; m.name = 'street_c-' + key;
    return m;
  }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
const BOX = new THREE.BoxGeometry(1, 1, 1);
const RB = new Map();
function rbox(w, h, d, r = 0.03) {
  const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r}`;
  if (!RB.has(k)) RB.set(k, new RoundedBoxGeometry(Math.max(w, 2.2 * r), Math.max(h, 2.2 * r), Math.max(d, 2.2 * r), 2, r));
  return RB.get(k);
}
const CYL = new Map();
function cyl(rt, rb, h, seg = 12) { const k = `${rt}|${rb}|${h}|${seg}`; if (!CYL.has(k)) CYL.set(k, new THREE.CylinderGeometry(rt, rb, h, seg, 1)); return CYL.get(k); }

// ------------------------------------------------------------------ shared GLSL
const NOISE = /* glsl */`
float cH1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float cH2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cVN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cH2(i), cH2(i + vec2(1.0, 0.0)), f.x), mix(cH2(i + vec2(0.0, 1.0)), cH2(i + vec2(1.0, 1.0)), f.x), f.y); }
float cFbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * cVN(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

// ------------------------------------------------------------------ the planar mirror (reversed-depth aware)
class Mirror {
  constructor(renderer, w, h, y, samples) {
    this.y = y;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    this.rt.texture.generateMipmaps = false;
    this.cam = new THREE.PerspectiveCamera();
    this.cam._reversedDepth = true;          // so the renderer doesn't rebuild (and wipe) our oblique projection
    this.tm = new THREE.Matrix4();
    this.tex = { value: this.rt.texture };
  }
  render(renderer, scene, camera, hide) {
    const c = this.cam, Y = this.y;
    camera.updateMatrixWorld();
    const cp = new V3().setFromMatrixPosition(camera.matrixWorld);
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const fwd = new V3(0, 0, -1).applyMatrix4(rot), up = new V3(0, 1, 0).applyMatrix4(rot);
    c.position.set(cp.x, 2 * Y - cp.y, cp.z);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(c.position.x + fwd.x, c.position.y - fwd.y, c.position.z + fwd.z);
    c.fov = camera.fov; c.aspect = camera.aspect; c.near = camera.near; c.far = camera.far;
    c.updateMatrixWorld(); c.updateProjectionMatrix();
    this.tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // oblique near plane = the mirror plane (Lengyel), written for reversed depth: 0 <= z_clip <= w_clip
    const pl = new THREE.Plane(new V3(0, 1, 0), -(Y - 0.01)).applyMatrix4(c.matrixWorldInverse);
    const cv = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const e = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cv.x) + e[8]) / e[0], (Math.sign(cv.y) + e[9]) / e[5], -1, e[10] / e[14]);
    const a = 1 / cv.dot(q);
    e[2] = -a * cv.x; e[6] = -a * cv.y; e[10] = -1 - a * cv.z; e[14] = -a * cv.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    const prevRT = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.autoUpdate, prevXR = renderer.xr.enabled;
    renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear(true, true, true);
    renderer.render(scene, c);
    renderer.setRenderTarget(prevRT);
    renderer.shadowMap.autoUpdate = prevShadow; renderer.xr.enabled = prevXR;
    hide.forEach((o, i) => { o.visible = vis[i]; });
  }
}

// ------------------------------------------------------------------ the module
export default class StreetC {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'street_c';
    ctx.scene.add(this.root);
    this.uT = { value: 0 };
    this.inMirror = false;
    const sc = Math.min(1, Math.max(0.35, ctx.W / 1080));
    this.mirA = new Mirror(ctx.renderer, Math.round(ctx.W * 0.5), Math.round(ctx.H * 0.5), 0.0, 4);     // puddles
    this.mirW = new Mirror(ctx.renderer, Math.round(ctx.W * 0.5), Math.round(ctx.H * 0.5), WATER_Y, 4);  // canal
    void sc;
  }

  async init() {
    const ctx = this.ctx;
    const tx = async (id) => { try { return await ctx.tex(id); } catch { return null; } };
    const [asph, cedar, plaster, white, conc, rock, pavers] = await Promise.all(['asphalt_02', 'japanese_cedar_planks', 'painted_plaster_wall', 'white_plaster_rough_01', 'rough_concrete', 'rock_face', 'square_concrete_pavers'].map(tx));
    this.T = { asph, cedar, plaster, white, conc, rock, pavers };
    this.buildMaterials();
    this.build();
  }

  buildMaterials() {
    const T = this.T, uT = this.uT;
    const std = (o, t) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.55, ...(t ? { map: t.diff, normalMap: t.nor, roughnessMap: t.rough, roughness: 1 } : {}), ...o });
    const roof = roofTex();
    this.mat = {
      wood: std({ envMapIntensity: 0.4, normalScale: new THREE.Vector2(0.7, 0.7) }, T.cedar),
      plaster: std({ envMapIntensity: 0.5 }, T.white ?? T.plaster),
      conc: std({ envMapIntensity: 0.45 }, T.conc),
      stone: std({ envMapIntensity: 0.45 }, T.rock),
      paver: std({ envMapIntensity: 0.45 }, T.pavers),
      roof: new THREE.MeshStandardMaterial({ map: roof, bumpMap: roof, bumpScale: 2.5, vertexColors: true, roughness: 0.42, metalness: 0.15, envMapIntensity: 0.9 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.8 }),
      paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.0, envMapIntensity: 0.6 }),
      block: new THREE.MeshStandardMaterial({ map: blockTex(), vertexColors: true, roughness: 0.9, envMapIntensity: 0.4 }),
      guard: new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.5, envMapIntensity: 0.6 }),
      bark: new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.95, envMapIntensity: 0.3 }),
      win: new THREE.MeshBasicMaterial({ map: windowTex(), vertexColors: true }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      lantern: new THREE.MeshBasicMaterial({ map: lanternTex(), vertexColors: true }),
      vend: new THREE.MeshBasicMaterial({ map: vendTex(), color: new THREE.Color(2.2, 2.2, 2.3) }),
      pool: new THREE.MeshBasicMaterial({ map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    };
    if (this.mat.stone.map) this.mat.stone.color.setRGB(1, 1, 1);
    // ishigaki: an irregular coursed block pattern over the rock texture, wet + mossy near the water line
    this.mat.stone.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWPc;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWPc = (modelMatrix * vec4(transformed, 1.0)).xyz;\n');
      sh.fragmentShader = 'varying vec3 vWPc;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    float ax = abs(vNormal.x) > 0.0 ? 1.0 : 0.0;
    vec2 sp = vec2(vWPc.z + vWPc.x * 0.37, vWPc.y);
    float rowH = 0.36 + 0.06 * cH1(floor(sp.y / 0.42 + 20.0));
    float r = floor(sp.y / rowH + 20.0);
    float w = 0.48 + 0.4 * cH1(r * 3.1 + 1.0);
    float off = cH1(r) * 2.3;
    float cx = floor((sp.x + off) / w);
    vec2 f = vec2(fract((sp.x + off) / w), fract(sp.y / rowH + 20.0));
    float dx = min(f.x, 1.0 - f.x) * w, dy = min(f.y, 1.0 - f.y) * rowH;
    float d = min(dx, dy) + 0.012 * (cVN(sp * 9.0) - 0.5);
    float mortar = 1.0 - smoothstep(0.008, 0.03, d);
    float cell = cH1(cx * 7.13 + r * 3.7);
    vec3 tone = mix(vec3(0.92, 0.88, 0.80), vec3(0.66, 0.68, 0.70), cell) * (0.75 + 0.45 * cH1(cx * 1.3 + r * 9.1));
    diffuseColor.rgb *= mix(tone, vec3(0.16, 0.15, 0.13), mortar);
    diffuseColor.rgb *= 0.82 + 0.18 * smoothstep(0.0, 0.08, d);
    float wl = vWPc.y - (${WATER_Y.toFixed(2)});
    diffuseColor.rgb *= mix(0.38, 1.0, smoothstep(0.0, 0.9, wl));
    float moss = (1.0 - smoothstep(0.05, 0.55, wl)) * smoothstep(-0.25, 0.05, wl) * (0.6 + 0.4 * cVN(sp * 3.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.12, 0.045), 0.7 * moss);
    float streak = smoothstep(0.55, 0.9, cVN(vec2(sp.x * 3.0, sp.y * 0.25))) * smoothstep(-0.6, 0.0, vWPc.y - 0.0);
    diffuseColor.rgb *= 1.0 - 0.25 * streak;
  }
`);
    };
    this.mat.stone.customProgramCacheKey = () => 'street_c-ishigaki';
    // wet asphalt + puddles: the puddle mirror (mirA) shows through by Fresnel, sharp in puddles, streaky where only wet
    const A = this.mat.asph = new THREE.MeshStandardMaterial({ map: T.asph?.diff ?? null, normalMap: T.asph?.nor ?? null, roughnessMap: T.asph?.rough ?? null, roughness: 1, color: 0xb8b0a8, envMapIntensity: 0.35, normalScale: new THREE.Vector2(0.9, 0.9) });
    const mirA = this.mirA;
    A.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tRefl: mirA.tex, uRM: { value: mirA.tm }, uT });
      sh.vertexShader = 'uniform mat4 uRM;\nvarying vec3 vWPc;\nvarying vec4 vRPc;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWPc = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vRPc = uRM * vec4(vWPc, 1.0);\n');
      sh.fragmentShader = 'uniform sampler2D tRefl;\nuniform float uT;\nvarying vec3 vWPc;\nvarying vec4 vRPc;\n' + NOISE + `
float cPuddle(vec2 p){
  float n = cFbm(p * 0.19) * 0.72 + cFbm(p * 0.85 + 7.3) * 0.28;
  float ruts = exp(-pow((p.x - (${(LX - 0.85).toFixed(2)})) / 0.42, 2.0)) + exp(-pow((p.x - (${(LX + 0.85).toFixed(2)})) / 0.42, 2.0));
  float v = n + 0.09 * ruts * step(${LANE_W.toFixed(2)}, p.x) * step(p.x, ${COPE_W.toFixed(2)});
  vec2 hq = (p - vec2(-10.3, 278.0)) / vec2(1.85, 13.0);
  float hero = 1.0 - smoothstep(0.55, 1.0, length(hq) + 0.35 * (cFbm(p * 0.7) - 0.5));
  v += 0.11 * hero;
  return smoothstep(0.52, 0.536, v);
}
` + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  float cPud = cPuddle(vWPc.xz);
  float cWet = 0.6 + 0.4 * cVN(vWPc.xz * 0.5);
  diffuseColor.rgb *= mix(1.0, 0.7, cWet);
  diffuseColor.rgb *= mix(1.0, 0.2, cPud);
`)
        .replace('#include <opaque_fragment>', `
  {
    vec3 cV = normalize(cameraPosition - vWPc);
    float cCos = clamp(cV.y, 0.0, 1.0);
    float cF = 0.02 + 0.98 * pow(1.0 - cCos, 5.0);
    vec2 ruv = vRPc.xy / vRPc.w;
    vec2 cN = vec2(0.0);
#ifdef USE_NORMALMAP
    cN = texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0;
#endif
    float cRip = cVN(vWPc.xz * 6.0 + vec2(uT * 0.7, 0.0)) - 0.5;
    vec2 cOff = cN * mix(0.022, 0.0, cPud) + vec2(cRip * 0.0015 * cPud, 0.0);
    vec3 cS = vec3(0.0); float cWs = 0.0;
    for (int i = 0; i < 7; i++) { float k = float(i) / 6.0; float w = 1.0 - 0.6 * k; cS += texture2D(tRefl, ruv + cOff + vec2(0.0, (k - 0.3) * 0.06)).rgb * w; cWs += w; }
    cS /= cWs;
    vec3 cP = texture2D(tRefl, ruv + cOff).rgb;
    vec3 cRef = mix(cS, cP, cPud);
    float cAmt = mix(cF * cWet * 0.4, max(cF, 0.55) * 0.97, cPud);     // puddles: a stylised floor so near ones still mirror the sky
    outgoingLight = outgoingLight * (1.0 - cAmt) + cRef * cAmt;
  }
  #include <opaque_fragment>`);
    };
    A.customProgramCacheKey = () => 'street_c-asphalt';
    // canal water
    const mirW = this.mirW;
    this.mat.water = new THREE.ShaderMaterial({
      uniforms: { tRefl: mirW.tex, uRM: { value: mirW.tm }, uT, uDeep: { value: new THREE.Color(0.018, 0.045, 0.042) }, uDbg: { value: 0 } },
      vertexShader: `uniform mat4 uRM; varying vec3 vWPc; varying vec4 vRPc;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWPc = wp.xyz; vRPc = uRM * wp; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform sampler2D tRefl; uniform float uT; uniform vec3 uDeep; uniform float uDbg; varying vec3 vWPc; varying vec4 vRPc;
${NOISE}
float cWave(vec2 p){ return cFbm(p * vec2(1.1, 0.35) + vec2(0.0, uT * 0.45)) + 0.35 * cVN(p * vec2(4.5, 2.0) + vec2(uT * 0.6, uT * 1.3)); }
void main(){
  vec2 p = vWPc.xz;
  float e = 0.06, h0 = cWave(p);
  vec2 g = vec2(cWave(p + vec2(e, 0.0)) - h0, cWave(p + vec2(0.0, e)) - h0) / e;
  vec3 V = normalize(cameraPosition - vWPc);
  float dist = length(cameraPosition - vWPc);
  vec3 N = normalize(vec3(-g.x * 0.08, 1.0, -g.y * 0.08));
  float cosT = clamp(dot(V, N), 0.0, 1.0);
  float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
  vec2 ruv = vRPc.xy / vRPc.w + g * 0.009 * (10.0 / (dist + 6.0));
  vec3 refl = texture2D(tRefl, ruv).rgb;
  float dw = min(vWPc.x - (${CANAL_W.toFixed(2)}), (${CANAL_E.toFixed(2)}) - vWPc.x);
  vec3 col = mix(uDeep, refl, clamp(0.18 + F * 1.25, 0.0, 1.0));
  float crest = smoothstep(0.55, 1.0, -g.y * 0.5) * smoothstep(4.0, 30.0, dist);
  col += vec3(1.0, 0.55, 0.38) * crest * 0.35;
  col *= mix(0.6, 1.0, smoothstep(0.0, 0.45, dw));
  if (uDbg > 0.5) col = refl + vec3(0.0, 0.02, 0.0);
  gl_FragColor = vec4(col, 1.0);
}`,
    });
    // willow strands: alpha-tested ribbons, swaying (pure function of uT), back-lit translucency
    const W = this.mat.willow = new THREE.MeshStandardMaterial({ map: strandTex(), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.7, envMapIntensity: 0.5, alphaToCoverage: true });
    W.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uT });
      sh.vertexShader = 'uniform float uT;\nattribute vec2 aHang;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    float h = aHang.x, ph = aHang.y;
    float s = sin(uT * 1.05 + ph * 6.2831) * 0.6 + sin(uT * 2.3 + ph * 17.0) * 0.25;
    transformed.x += s * h * h * 0.035 + 0.02 * h * h;
    transformed.z += cos(uT * 0.8 + ph * 9.0) * h * h * 0.025;
  }
`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
#if ( NUM_DIR_LIGHTS > 0 )
  {
    float fBack = saturate(dot(-geometryViewDir, directLight.direction));
    reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.4, 1.5, 0.5) * (pow(fBack, 4.0) * 1.3 + 0.2);
  }
#endif
`);
    };
    W.customProgramCacheKey = () => 'street_c-willow';
    // wires: screen-space ribbons, never thinner than ~0.8 px (alpha takes over below that)
    this.mat.wire = new THREE.ShaderMaterial({
      uniforms: { uRes: { value: new THREE.Vector2(1080, 1920) }, uCol: { value: new THREE.Color(0.012, 0.012, 0.014) } },
      transparent: true, depthWrite: true, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aDir; attribute float aSide; attribute float aRad; uniform vec2 uRes; varying float vA;
void main(){
  vec4 v0 = modelViewMatrix * vec4(position, 1.0);
  vec4 v1 = modelViewMatrix * vec4(position + aDir * 0.25, 1.0);
  vec4 c0 = projectionMatrix * v0, c1 = projectionMatrix * v1;
  vec2 s0 = c0.xy / c0.w, s1 = c1.xy / c1.w;
  vec2 d = (s1 - s0) * uRes; float L = length(d); d = L > 1e-5 ? d / L : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  float px = aRad * projectionMatrix[1][1] * uRes.y * 0.5 / max(-v0.z, 1e-3);
  float w = max(px, 0.55);
  vA = clamp(px / 0.55, 0.25, 1.0);
  c0.xy += n * aSide * w / uRes * 2.0 * c0.w;
  gl_Position = c0;
}`,
      fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA); }`,
    });
  }

  // ------------------------------------------------------------------ build
  build() {
    const B = this.B = new Bins();
    const R = rng(20251213);
    this.lights = [];      // [x, y, z, r, g, b, size] glow pools on the ground
    this.wallPools = [];   // [x, y, z, nx, nz, r, g, b, size]
    this.lanterns = [];    // [x, y, z, s, r, g, b]
    this.wins = [];        // window quads
    this.plants = [];      // foliage scatter items
    this.poles = [];
    this.buildGround(B, R);
    this.buildCanal(B, R);
    this.buildBridges(B, R);
    this.buildWest(B, R);
    this.buildEast(B, R);
    this.buildPoles(B, R);
    this.buildProps(B, R);
    // merge
    const add = (k, mat, sh = true) => { const m = B.mesh(k, mat, sh); if (m) this.root.add(m); return m; };
    add('wood', this.mat.wood); add('plaster', this.mat.plaster); add('conc', this.mat.conc); add('stone', this.mat.stone);
    add('paver', this.mat.paver); add('roof', this.mat.roof); add('metal', this.mat.metal); add('paint', this.mat.paint); add('block', this.mat.block);
    add('guard', this.mat.guard); add('bark', this.mat.bark);
    const g = add('glow', this.mat.glow, false); if (g) g.castShadow = false;
    const v = add('vend', this.mat.vend, false);
    void v;
    this.buildWindows();
    this.buildLanterns();
    this.buildPools();
    this.buildWires();
    this.buildFoliage(R);
    // the two mirrors
    const asphalt = B.mesh('asph', this.mat.asph, false);
    asphalt.receiveShadow = true; this.root.add(asphalt);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(CANAL_E - CANAL_W, Z1 - Z0 + 4).rotateX(-Math.PI / 2), this.mat.water);
    water.position.set((CANAL_W + CANAL_E) / 2, WATER_Y, (Z0 + Z1) / 2); water.name = 'street_c-water';
    this.root.add(water);
    this.asphalt = asphalt; this.water = water;
    const hide = [asphalt, water];
    const self = this;
    const hook = (mir) => function (renderer, scene, camera) {
      if (self.inMirror || camera !== self.ctx.camera) return;
      self.inMirror = true;
      try { mir.render(renderer, scene, camera, hide); } finally { self.inMirror = false; }
    };
    asphalt.onBeforeRender = hook(this.mirA);
    water.onBeforeRender = hook(this.mirW);
  }

  buildGround(B, R) {
    // asphalt: the lane, the cross streets west of it, and their east ends beyond the canal
    const P = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const rect = (x0, x1, z0, z1, y = 0) => B.put('asph', P, M((x0 + x1) / 2, y, (z0 + z1) / 2, 0, 0, 0, x1 - x0, 1, z1 - z0), [1, 1, 1], 0.28);
    rect(LANE_W, COPE_W, Z0, Z1);
    for (const [a, b] of CROSS) { rect(-25, LANE_W, a, b); rect(COPE_E, 5, a, b); }
    // gutter lids along the west edge (concrete slabs with finger holes), the U-ditch beneath
    for (let z = Z0; z < Z1; z += 0.62) {
      if (inCross(z, z + 0.6)) continue;
      const v = 0.78 + R() * 0.16;
      B.put('conc', rbox(0.56, 0.08, 0.6, 0.02), M(LANE_W - 0.33, 0.02, z + 0.31), [v, v * 0.98, v * 0.95], 0.8);
    }
    // west sidewalk strip of the cross streets & the east-bank paths: pavers
    const pv = (x0, x1, z0, z1) => B.put('paver', P, M((x0 + x1) / 2, 0.03, (z0 + z1) / 2, 0, 0, 0, x1 - x0, 1, z1 - z0), [0.8, 0.78, 0.74], 0.5);
    pv(LANE_W - 0.62, PROP_X + 0.05, Z0, Z1);
  }

  buildCanal(B, R) {
    // ishigaki walls (both faces) and the bed
    const P = new THREE.PlaneGeometry(1, 1);
    const L = Z1 - Z0 + 4, zc = (Z0 + Z1) / 2, hh = 0 - BED_Y;
    B.put('stone', P, M(CANAL_W, BED_Y + hh / 2, zc, 0, Math.PI / 2, 0, L, hh, 1), [1, 1, 1], 0.45);
    B.put('stone', P, M(CANAL_E, BED_Y + hh / 2, zc, 0, -Math.PI / 2, 0, L, hh, 1), [1, 1, 1], 0.45);
    // granite coping blocks along both edges
    for (const [x0, x1, s] of [[COPE_W, CANAL_W, 1], [CANAL_E, COPE_E, -1]]) {
      let z = Z0 - 2;
      while (z < Z1 + 2) {
        const l = 0.9 + R() * 0.8, v = 0.72 + R() * 0.18, t = R() * 0.03;
        if (!(x0 > -2 && inCross(z, z + l, 0.2))) B.put('conc', rbox(Math.abs(x1 - x0) + 0.06, 0.24, l - 0.025, 0.035), M((x0 + x1) / 2 + s * 0.01, -0.06 + t, z + l / 2), [v, v * 0.98, v * 0.94], 0.9);
        z += l;
      }
    }
    // canal ends: culvert walls with a dark arch at the north end, a plain wall behind the camera
    const cw = CANAL_E - CANAL_W;
    B.put('stone', P, M((CANAL_W + CANAL_E) / 2, (BED_Y + 0.1) / 2, Z0 - 1.6, 0, 0, 0, cw, -BED_Y + 0.1, 1), [0.9, 0.9, 0.9], 0.45);
    B.put('glow', new THREE.CircleGeometry(1.4, 24, 0, Math.PI), M((CANAL_W + CANAL_E) / 2, WATER_Y, Z0 - 1.55), [0.004, 0.004, 0.005], 0);
    B.put('stone', P, M((CANAL_W + CANAL_E) / 2, (BED_Y + 0.1) / 2, Z1 + 1.8, 0, Math.PI, 0, cw, -BED_Y + 0.1, 1), [0.9, 0.9, 0.9], 0.45);
    // stone steps down to the water on the east bank, mooring posts, a small boat
    for (const z of [281, 232, 171]) {
      for (let k = 0; k < 6; k++) B.put('conc', rbox(0.5, 0.2, 1.3, 0.02), M(CANAL_E - 0.25 - k * 0.0, -0.3 - k * 0.3, z + k * 0.28), [0.7, 0.69, 0.66], 0.8);
    }
    for (const z of [276, 229, 168]) B.put('wood', cyl(0.07, 0.08, 2.6, 8), M(CANAL_E - 0.25, -0.9, z), [0.5, 0.42, 0.36], 1);
    this.boat(B, -2.6, 271.5, 0.1);
    this.boat(B, -2.9, 214, -0.06);
    this.boat(B, -5.4, 243, 0.05);
    // drain pipes spilling into the canal
    for (const z of [300, 288, 247, 223, 205, 160]) B.put('metal', cyl(0.08, 0.08, 0.5, 10), M(CANAL_E + 0.02, -0.9, z, 0, 0, Math.PI / 2), [0.25, 0.25, 0.26], 0);
  }

  boat(B, x, z, rot) {
    // a little wooden boat: hull (two tapered boxes), seats
    const hull = new THREE.CylinderGeometry(0.62, 0.45, 3.6, 10, 1, false, Math.PI, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
    hull.scale(1, 0.55, 1);
    B.put('wood', hull, M(x, WATER_Y + 0.33, z, 0, rot, 0), [0.45, 0.33, 0.24], 1.2);
    for (const k of [-0.9, 0, 0.9]) B.put('wood', rbox(1.0, 0.05, 0.22, 0.015), M(x, WATER_Y + 0.25, z + k, 0, rot, 0), [0.6, 0.48, 0.35], 1.2);
  }

  buildBridges(B, R) {
    // 1) the arched stone bridge at the z = 262 cross street
    const z0 = BRIDGE.z0, z1 = BRIDGE.z1, xa = COPE_W - 0.6, xb = COPE_E + 0.6;
    const deckY = (x) => { const u = (x - xa) / (xb - xa); return 0.12 + 0.78 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.8; };
    const sh = new THREE.Shape();
    sh.moveTo(xa, 0.0);
    for (let i = 0; i <= 24; i++) { const x = lerp(xa, xb, i / 24); sh.lineTo(x, deckY(x)); }
    sh.lineTo(xb, 0.0); sh.lineTo(xb - 0.6, BED_Y); sh.lineTo(xa + 0.6, BED_Y); sh.lineTo(xa, 0.0);
    const hole = new THREE.Path();
    const ha = CANAL_W + 0.35, hb = CANAL_E - 0.35, hc = (ha + hb) / 2, hr = (hb - ha) / 2;
    hole.moveTo(ha, BED_Y + 0.05);
    for (let i = 0; i <= 28; i++) { const a = Math.PI - (i / 28) * Math.PI; hole.lineTo(hc + Math.cos(a) * hr, WATER_Y - 0.1 + Math.sin(a) * 1.85); }
    hole.lineTo(hb, BED_Y + 0.05); hole.lineTo(ha, BED_Y + 0.05);
    sh.holes.push(hole);
    const ex = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 4 });
    B.put('stone', ex, M(0, 0, z0), [1.02, 1.0, 0.97], 0.45);
    // voussoir ring + keystone (slightly proud of the faces)
    for (const zf of [z0 - 0.05, z1 + 0.05]) for (let i = 0; i < 15; i++) {
      const a = Math.PI - ((i + 0.5) / 15) * Math.PI, rr = hr + 0.22;
      const x = hc + Math.cos(a) * rr, y = WATER_Y - 0.1 + Math.sin(a) * (1.85 + 0.22);
      const v = 0.5 + R() * 0.12;
      B.put('conc', rbox(0.42, 0.34, 0.12, 0.03), M(x, y, zf, 0, 0, a - Math.PI / 2), [v, v * 0.97, v * 0.92], 0.8);
    }
    // deck paving (granite) following the curve
    for (let i = 0; i < 16; i++) {
      const x = lerp(xa + 0.2, xb - 0.2, (i + 0.5) / 16), y = deckY(x), dy = (deckY(x + 0.05) - deckY(x - 0.05)) / 0.1;
      B.put('conc', rbox((xb - xa - 0.4) / 16 + 0.02, 0.08, z1 - z0 - 0.1, 0.02), M(x, y + 0.03, (z0 + z1) / 2, 0, 0, Math.atan(dy)), [0.62, 0.61, 0.6], 0.8);
    }
    // vermilion rails: posts with gilt caps, two rails following the arch
    const red = [0.62, 0.07, 0.035];
    for (const zr of [z0 + 0.12, z1 - 0.12]) {
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const x = lerp(xa + 0.15, xb - 0.15, i / n), y = deckY(x), end = i === 0 || i === n;
        const h = end ? 1.15 : 0.95;
        B.put('paint', rbox(end ? 0.16 : 0.11, h, end ? 0.16 : 0.11, 0.02), M(x, y + h / 2, zr), red, 0);
        if (end) B.put('metal', new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), M(x, y + h + 0.02, zr, 0, 0, 0, 1, 1.5, 1), [0.75, 0.55, 0.22], 0);
      }
      for (const hy of [0.9, 0.5]) for (let i = 0; i < 20; i++) {
        const xa2 = lerp(xa + 0.15, xb - 0.15, i / 20), xb2 = lerp(xa + 0.15, xb - 0.15, (i + 1) / 20);
        const ya = deckY(xa2) + hy, yb = deckY(xb2) + hy, l = Math.hypot(xb2 - xa2, yb - ya);
        B.put('paint', BOX, M((xa2 + xb2) / 2, (ya + yb) / 2, zr, 0, 0, Math.atan2(yb - ya, xb2 - xa2), l + 0.01, hy > 0.7 ? 0.09 : 0.06, hy > 0.7 ? 0.12 : 0.06), red, 0);
      }
    }
    // a bridge lamp + two lanterns hung from it
    this.lanterns.push([xa + 0.15, deckY(xa) + 1.45, z0 + 0.12, 0.32, 3.0, 1.4, 0.7], [xb - 0.15, deckY(xb) + 1.45, z1 - 0.12, 0.32, 3.0, 1.4, 0.7]);
    // 2) the flat road bridge at z = 196 (concrete slab, steel rails)
    const fz0 = CROSS[0][0], fz1 = CROSS[0][1];
    B.put('conc', rbox(CANAL_E - CANAL_W + 0.9, 0.55, fz1 - fz0, 0.03), M((CANAL_W + CANAL_E) / 2, -0.22, (fz0 + fz1) / 2), [0.72, 0.71, 0.69], 0.5);
    B.put('asph', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), M((COPE_W + COPE_E) / 2, 0.06, (fz0 + fz1) / 2, 0, 0, 0, COPE_E - COPE_W, 1, fz1 - fz0), [1, 1, 1], 0.28);
    for (const zr of [fz0 + 0.1, fz1 - 0.1]) {
      for (let x = CANAL_W - 0.2; x <= CANAL_E + 0.25; x += 0.9) B.put('metal', cyl(0.025, 0.025, 1.0, 6), M(x, 0.56, zr), [0.55, 0.57, 0.6], 0);
      for (const hy of [1.05, 0.55]) B.put('metal', cyl(0.03, 0.03, CANAL_E - CANAL_W + 0.6, 8), M((CANAL_W + CANAL_E) / 2, hy, zr, 0, 0, Math.PI / 2), [0.55, 0.57, 0.6], 0);
    }
  }

  // a two-storey house; face = +1: facade on the east (x1) side (west-side houses), -1: on the west (x0) side (east bank)
  house(B, R, o) {
    const { x0, x1, z0, z1, face } = o;
    const h1 = o.h1 ?? 2.9 + R() * 0.3, h2 = o.h2 ?? 2.6 + R() * 0.25, H = h1 + h2;
    const fx = face > 0 ? x1 : x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
    const tone = o.tone ?? [1.25 + R() * 0.1, 1.2 + R() * 0.08, 1.08 + R() * 0.1];
    const lowerWood = o.lowerWood ?? R() < 0.5;
    const woodC = [0.36 + R() * 0.1, 0.29 + R() * 0.07, 0.24 + R() * 0.05];
    // body
    B.put(lowerWood ? 'wood' : 'plaster', BOX, M(cx, h1 / 2, cz, 0, 0, 0, wx, h1, wz), lowerWood ? woodC : tone, 0.5);
    const set = o.upperSet ?? (R() < 0.4 ? 0.35 : 0);
    const ux0 = face > 0 ? x0 : x0 + set, ux1 = face > 0 ? x1 - set : x1;
    B.put(o.upperWood ? 'wood' : 'plaster', BOX, M((ux0 + ux1) / 2, h1 + h2 / 2, cz, 0, 0, 0, ux1 - ux0, h2, wz), o.upperWood ? woodC : tone, 0.5);
    // corner posts + floor band on the facade
    const ufx = face > 0 ? ux1 : ux0;
    for (const z of [z0 + 0.06, z1 - 0.06]) B.put('wood', BOX, M(fx + face * 0.02, h1 / 2, z, 0, 0, 0, 0.14, h1, 0.14), [0.3, 0.22, 0.17], 1);
    B.put('wood', BOX, M(fx + face * 0.03, h1 - 0.05, cz, 0, 0, 0, 0.12, 0.16, wz), [0.32, 0.24, 0.18], 1);
    // pent roof (hisashi) between the storeys on the facade
    const hd = 0.85;
    this.slope(B, fx, h1 + 0.35, z0 - 0.15, z1 + 0.15, face, hd, 0.42);
    // main roof: ridge along z (gable ends to the camera) or a hip
    const ov = 0.55, pitch = 0.42 + R() * 0.12;
    const rx0 = ux0 - ov, rx1 = ux1 + ov, rz0 = z0 - ov, rz1 = z1 + ov, rcx = (ux0 + ux1) / 2;
    const half = (rx1 - rx0) / 2, rise = half * Math.tan(pitch);
    this.slope(B, rx1, H - ov * Math.tan(pitch) + 0.05, rz0, rz1, 1, half, pitch, true);
    this.slope(B, rx0, H - ov * Math.tan(pitch) + 0.05, rz0, rz1, -1, half, pitch, true);
    // ridge cap + gable walls
    B.put('roof', rbox(0.34, 0.26, rz1 - rz0 + 0.1, 0.08), M(rcx, H + rise - ov * Math.tan(pitch) + 0.12, cz), [0.55, 0.58, 0.62], 0);
    for (const z of [z0, z1]) {
      const tri = new THREE.Shape(); tri.moveTo(-(ux1 - ux0) / 2, 0); tri.lineTo((ux1 - ux0) / 2, 0); tri.lineTo(0, (ux1 - ux0) / 2 * Math.tan(pitch)); tri.lineTo(-(ux1 - ux0) / 2, 0);
      B.put('plaster', new THREE.ShapeGeometry(tri), M(rcx, H, z + (z === z1 ? 0.001 : -0.001), 0, z === z1 ? 0 : Math.PI, 0), tone, 0.5);
      // bargeboards
      for (const s of [-1, 1]) {
        const l = Math.hypot(half, rise);
        B.put('wood', BOX, M(rcx + s * half / 2, H - ov * Math.tan(pitch) + rise / 2 + 0.05, z + (z === z1 ? ov : -ov), 0, 0, -s * pitch, l + 0.1, 0.22, 0.06), [0.22, 0.17, 0.13], 1);
      }
    }
    // windows (upper + lower) on the facade and the south (camera-facing) end
    const nUp = Math.max(1, Math.floor(wz / 2.6));
    for (let i = 0; i < nUp; i++) {
      const z = lerp(z0, z1, (i + 0.5) / nUp), lit = R() < 0.72;
      this.window(B, ufx + face * 0.03, h1 + 1.35, z, face, 1.5 + R() * 0.4, 1.05, lit ? (R() < 0.5 ? 1 : 3) : 3, lit ? 1.0 + R() * 0.9 : 0.05, R);
    }
    if (o.door !== false) {
      const z = lerp(z0 + 1.2, z1 - 1.2, R());
      this.window(B, fx + face * 0.03, 1.05, z, face, 1.7, 1.9, R() < 0.5 ? 0 : 2, 0.9 + R() * 0.8, R);
      this.wallPools.push([fx + face * 0.06, 2.3, z, face, 0, 2.6, 1.7, 0.9, 2.6]);
      this.lanterns.push([fx + face * 0.22, 2.35, z + 1.05, 0.16, 3.2, 2.2, 1.1, 'box']);
      // small door canopy
      B.put('roof', rbox(0.7, 0.06, 2.2, 0.02), M(fx + face * 0.35, 2.25, z, 0, 0, face * -0.25), [0.6, 0.6, 0.62], 0);
    }
    if (o.southWin !== false) {
      const lit = R() < 0.75;
      this.window(B, ufx - face * (ux1 - ux0) * 0.3, h1 + 1.3, z1 + 0.03, 0, 1.2, 0.95, 1, lit ? 0.8 + R() * 0.8 : 0.05, R, true);
    }
    // balcony on the upper storey (some)
    if (o.balcony) {
      const bz0 = z0 + 0.4, bz1 = z1 - 0.4, depth = o.balcony;
      const bx = ufx + face * depth / 2;
      B.put('wood', BOX, M(bx, h1 + 0.12, (bz0 + bz1) / 2, 0, 0, 0, depth, 0.12, bz1 - bz0), [0.42, 0.32, 0.24], 1);
      for (let z = bz0; z <= bz1 + 0.01; z += 0.16) B.put('wood', BOX, M(ufx + face * (depth - 0.05), h1 + 0.6, z, 0, 0, 0, 0.04, 0.9, 0.04), [0.35, 0.26, 0.19], 0);
      B.put('wood', BOX, M(ufx + face * (depth - 0.05), h1 + 1.07, (bz0 + bz1) / 2, 0, 0, 0, 0.09, 0.06, bz1 - bz0), [0.35, 0.26, 0.19], 0);
      for (const z of [bz0, bz1]) B.put('wood', BOX, M(ufx + face * depth * 0.5, h1 - 0.45, z, 0, 0, face * 0.9, 0.08, depth * 1.3, 0.08), [0.3, 0.22, 0.16], 0);
      this.plants.push({ kind: 'potted', x: ufx + face * (depth - 0.3), y: h1 + 0.18, z: bz0 + 0.5, size: 0.55, seed: R() * 999 });
      if (R() < 0.6) this.plants.push({ kind: 'potted', x: ufx + face * (depth - 0.35), y: h1 + 0.18, z: bz1 - 0.6, size: 0.45, seed: R() * 999 });
    }
    // AC outdoor unit
    if (R() < 0.6) {
      const z = lerp(z0 + 0.6, z1 - 0.6, R());
      B.put('paint', rbox(0.3, 0.6, 0.8, 0.03), M(fx + face * 0.17, 0.32, z), [0.86, 0.86, 0.84], 0);
      B.put('glow', new THREE.CircleGeometry(0.21, 20), M(fx + face * 0.33, 0.34, z, 0, face * Math.PI / 2, 0), [0.03, 0.03, 0.035], 0);
    }
    return H + rise;
  }
  // a sloped roof plane hanging off edge x = ex (eave) rising inward (toward -face) by depth d at pitch p
  slope(B, ex, ey, z0, z1, face, d, p, main = false) {
    const l = d / Math.cos(p), cx = ex - face * d / 2, cy = ey + Math.tan(p) * d / 2;
    const g = new THREE.PlaneGeometry(z1 - z0, l);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (z1 - z0) / 1.2, uv.getY(i) * l / 1.2);
    // local X along z, local Y up the slope (toward -face), normal outward
    const Y = new V3(-face * Math.cos(p), Math.sin(p), 0), N = new V3(face * Math.sin(p), Math.cos(p), 0), X = new V3().crossVectors(Y, N);
    const m = new THREE.Matrix4().makeBasis(X, Y, N).setPosition(cx, cy, (z0 + z1) / 2);
    const tint = 0.85 + 0.25 * ((Math.sin(ex * 12.9 + z0 * 3.1) * 0.5 + 0.5));
    B.put('roof', g, m, [tint, tint, tint * 1.03], 0);
    // underside + fascia
    const ug = new THREE.PlaneGeometry(z1 - z0, l);
    const mU = new THREE.Matrix4().makeBasis(X.clone().negate(), Y, N.clone().negate()).setPosition(cx - N.x * 0.07, cy - N.y * 0.07, (z0 + z1) / 2);
    B.put('wood', ug, mU, [0.4, 0.31, 0.24], 0.5);
    B.put('wood', BOX, M(ex, ey - 0.02, (z0 + z1) / 2, 0, 0, 0, 0.06, main ? 0.2 : 0.14, z1 - z0), [0.2, 0.16, 0.12], 1);
    if (main) B.put('metal', cyl(0.055, 0.055, z1 - z0, 8), M(ex + face * 0.05, ey - 0.08, (z0 + z1) / 2, Math.PI / 2, 0, 0), [0.3, 0.3, 0.3], 0);
  }
  window(B, x, y, z, face, w, h, style, glow, R, south = false) {
    this.wins.push({ x, y, z, face, w, h, style, glow, south, warm: R() });
    // frame
    const fc = [0.26, 0.2, 0.15];
    if (south) {
      B.put('wood', BOX, M(x, y + h / 2 + 0.04, z, 0, 0, 0, w + 0.14, 0.07, 0.08), fc, 0);
      B.put('wood', BOX, M(x, y - h / 2 - 0.04, z + 0.03, 0, 0, 0, w + 0.18, 0.06, 0.14), fc, 0);
    } else {
      B.put('wood', BOX, M(x, y + h / 2 + 0.04, z, 0, 0, 0, 0.08, 0.07, w + 0.14), fc, 0);
      B.put('wood', BOX, M(x + face * 0.03, y - h / 2 - 0.04, z, 0, 0, 0, 0.14, 0.06, w + 0.18), fc, 0);
    }
  }

  buildWest(B, R) {
    // lots from the south end to the north end; cross streets stay open
    let z = Z1 + 4;
    let i = 0;
    while (z > Z0 - 2) {
      const len = 7.5 + R() * 4.5, za = z - len, zb = z;
      z = za - (R() < 0.3 ? 0.6 + R() * 1.2 : 0.15);
      i++;
      if (inCross(za, zb, 0.6)) { const c = CROSS.find(([a, b]) => zb > a - 0.6 && za < b + 0.6); z = c[0] - 0.8; continue; }
      const type = R();
      const setback = type < 0.4 ? 0.2 : 1.7 + R() * 1.2;     // shop-houses on the lane / houses behind gardens
      const x1 = PROP_X - setback, x0 = Math.max(-25, x1 - (7.5 + R() * 2));
      const H = this.house(B, R, { x0, x1, z0: za + 0.3, z1: zb - 0.3, face: 1, balcony: R() < 0.55 ? 0.9 : 0, upperWood: R() < 0.25 });
      void H;
      if (setback > 1) {
        // boundary: block wall, wooden fence or hedge, with a gate gap
        const kind = R();
        const gz = lerp(za + 1.4, zb - 1.4, R()), gw = 1.2;
        const segs = [[za + 0.1, gz - gw / 2], [gz + gw / 2, zb - 0.1]];
        for (const [a, b] of segs) {
          if (b - a < 0.3) continue;
          if (kind < 0.45) {
            const h = 1.2 + R() * 0.4;
            B.put('block', BOX, M(PROP_X - 0.08, h / 2, (a + b) / 2, 0, 0, 0, 0.15, h, b - a), [1, 1, 1], 0.5);
            B.put('conc', rbox(0.22, 0.06, b - a, 0.02), M(PROP_X - 0.08, h + 0.03, (a + b) / 2), [0.82, 0.8, 0.77], 0.8);
          } else if (kind < 0.8) {
            const h = 1.5 + R() * 0.4;
            B.put('block', BOX, M(PROP_X - 0.08, 0.2, (a + b) / 2, 0, 0, 0, 0.15, 0.4, b - a), [1, 1, 1], 0.5);
            for (let zz = a + 0.06; zz < b; zz += 0.13) B.put('wood', BOX, M(PROP_X - 0.08, 0.4 + h / 2, zz, 0, 0, 0, 0.03, h, 0.09), [0.55, 0.4, 0.28], 1.2);
            B.put('wood', BOX, M(PROP_X - 0.12, 0.4 + h * 0.85, (a + b) / 2, 0, 0, 0, 0.05, 0.06, b - a), [0.4, 0.3, 0.21], 1.2);
          } else {
            for (let zz = a + 0.4; zz < b - 0.3; zz += 0.8) this.plants.push({ kind: 'bush', x: PROP_X - 0.35, z: zz, size: 1.1 + R() * 0.3, seed: R() * 999 });
          }
        }
        // gate posts + lamp + mailbox
        for (const s of [-1, 1]) B.put('conc', rbox(0.3, 1.6, 0.3, 0.03), M(PROP_X - 0.08, 0.8, gz + s * (gw / 2 + 0.15)), [0.78, 0.76, 0.72], 0.8);
        this.lanterns.push([PROP_X + 0.05, 1.75, gz - gw / 2 - 0.15, 0.13, 3.2, 2.3, 1.2, 'box']);
        this.wallPools.push([PROP_X + 0.02, 1.4, gz - gw / 2 - 0.15, 1, 0, 2.2, 1.5, 0.8, 1.8]);
        // front garden: a maple or shrubs, bikes
        if (R() < 0.7) this.plants.push({ kind: R() < 0.7 ? 'broadleaf' : 'pine', x: PROP_X - 1.4 - R() * 0.6, z: lerp(za + 1.5, zb - 1.5, R()), height: 5.5 + R() * 2.5, seed: R() * 999, tree: true });
      }
      // pots along the frontage
      for (let zz = za + 0.5; zz < zb - 0.4; zz += 0.55 + R() * 0.9) {
        if (R() < 0.45) this.plants.push({ kind: R() < 0.25 ? 'hydrangea' : 'potted', x: PROP_X + 0.15 + R() * 0.1, z: zz, size: 0.5 + R() * 0.45, seed: R() * 999 });
      }
    }
  }

  buildEast(B, R) {
    let z = Z1 + 4;
    while (z > Z0 - 2) {
      const len = 6 + R() * 4, za = z - len, zb = z;
      z = za - 0.2;
      if (inCross(za, zb, 0.4)) { const c = CROSS.find(([a, b]) => zb > a - 0.4 && za < b + 0.4); z = c[0] - 0.4; continue; }
      const balcony = R() < 0.7 ? 1.1 + R() * 0.4 : 0;
      this.house(B, R, { x0: EAST_X0, x1: EAST_X1, z0: za + 0.15, z1: zb - 0.15, face: -1, balcony, h1: 2.7 + R() * 0.3, h2: 2.5 + R() * 0.2, lowerWood: R() < 0.7, upperWood: R() < 0.4, door: R() < 0.5 });
      // paper lanterns along the eaves over the water
      if (R() < 0.75) {
        const n = 1 + Math.floor(R() * 3);
        for (let k = 0; k < n; k++) this.lanterns.push([EAST_X0 - 0.45 - R() * 0.3, 2.45 + R() * 0.2, lerp(za + 1, zb - 1, (k + 0.5) / n), 0.2 + R() * 0.06, 3.4, 1.2, 0.55]);
      }
    }
    // the little plaza at the bridge's east end: stone lantern + tree
    const zc = (CROSS[1][0] + CROSS[1][1]) / 2;
    const tx = 2.6;
    B.put('conc', rbox(0.7, 0.18, 0.7, 0.03), M(tx, 0.09, zc - 2.5), [0.66, 0.65, 0.62], 0.8);
    B.put('conc', cyl(0.14, 0.18, 0.9, 10), M(tx, 0.63, zc - 2.5), [0.62, 0.61, 0.58], 0.8);
    B.put('conc', rbox(0.62, 0.38, 0.62, 0.05), M(tx, 1.27, zc - 2.5), [0.64, 0.63, 0.6], 0.8);
    B.put('roof', new THREE.ConeGeometry(0.62, 0.42, 6), M(tx, 1.67, zc - 2.5), [0.62, 0.62, 0.6], 0);
    B.put('glow', BOX, M(tx, 1.27, zc - 2.5, 0, 0, 0, 0.66, 0.2, 0.3), [3.0, 1.8, 0.8], 0);
    this.plants.push({ kind: 'broadleaf', x: 3.2, z: zc + 2.4, height: 6.5, seed: 77, tree: true, tint: [1.15, 0.85, 0.55] });
  }

  buildPoles(B, R) {
    const west = [303, 274, 246, 217, 186, 157].map((z) => [LANE_W - 0.25, z, 1]);
    const east = [296, 238, 178, 148].map((z) => [COPE_E - 0.15, z, -1]);
    for (const [x, z, side] of [...west, ...east]) {
      const H = side > 0 ? 11.2 + R() * 0.6 : 9.4 + R() * 0.5;
      const v = 0.68 + R() * 0.1;
      B.put('conc', cyl(0.15, 0.2, H, 14), M(x, H / 2, z), [v, v * 0.99, v * 0.96], 0.6);
      B.put('guard', cyl(0.235, 0.235, 2.0, 18), M(x, 1.0, z), [1, 1, 1], 0);
      B.put('conc', cyl(0.21, 0.24, 0.1, 14), M(x, 0.05, z), [0.5, 0.5, 0.5], 0.6);
      // crossarms + insulators
      const arms = side > 0 ? [[H - 0.5, 1.5], [H - 1.9, 1.1]] : [[H - 0.5, 1.0]];
      for (const [y, w] of arms) {
        B.put('metal', rbox(w, 0.09, 0.09, 0.015), M(x, y, z), [0.5, 0.5, 0.52], 0);
        for (const dx of [-w / 2 + 0.08, 0, w / 2 - 0.08]) B.put('paint', cyl(0.04, 0.05, 0.14, 8), M(x + dx, y + 0.11, z), [0.82, 0.83, 0.84], 0);
      }
      // transformer + step bolts
      if (side > 0 && R() < 0.55) {
        B.put('paint', cyl(0.3, 0.3, 0.95, 16), M(x + 0.42, H - 3.4, z), [0.62, 0.64, 0.66], 0);
        B.put('paint', cyl(0.32, 0.32, 0.06, 16), M(x + 0.42, H - 2.9, z), [0.5, 0.52, 0.54], 0);
      }
      for (let y = 2.4; y < H - 1.5; y += 0.45) B.put('metal', cyl(0.012, 0.012, 0.26, 5), M(x, y, z, 0, (y * 7.0) % 3.14, Math.PI / 2), [0.3, 0.3, 0.3], 0);
      // a little sign band on the pole
      B.put('paint', cyl(0.205, 0.205, 0.5, 14), M(x, 3.2, z), [0.12, 0.33, 0.62], 0);
      // street lamp on an arm over the lane
      const ly = side > 0 ? 5.4 : 4.6, dir = side;
      B.put('metal', cyl(0.035, 0.035, 0.95, 6), M(x + dir * 0.45, ly + 0.1, z, 0, 0, Math.PI / 2 - dir * 0.15), [0.55, 0.56, 0.58], 0);
      B.put('paint', rbox(0.48, 0.12, 0.22, 0.03), M(x + dir * 0.95, ly + 0.02, z), [0.7, 0.7, 0.72], 0);
      B.put('glow', BOX, M(x + dir * 0.95, ly - 0.05, z, 0, 0, 0, 0.42, 0.03, 0.16), [9, 7, 4.2], 0);
      this.lights.push([x + dir * 1.9, 0.0, z, 1.0, 0.72, 0.42, 4.6]);
      this.poles.push({ x, z, H, side });
    }
  }

  buildProps(B, R) {
    // vending machine by the bridge on the west side (its glow is the brightest thing on the lane)
    const vz = CROSS[1][1] + 1.6, vx = PROP_X - 0.45;
    B.put('paint', rbox(0.75, 1.83, 1.05, 0.03), M(vx, 0.92, vz), [0.88, 0.9, 0.93], 0);
    const vf = new THREE.PlaneGeometry(0.98, 1.76).rotateY(Math.PI / 2);
    B.put('vend', vf, M(vx + 0.38, 0.92, vz), [1, 1, 1], 0);
    this.wallPools.push([vx + 0.5, 0.05, vz, 0, 0, 1.4, 1.6, 1.9, 3.2]);
    this.lights.push([vx + 1.2, 0.0, vz, 0.45, 0.55, 0.7, 2.2]);
    // bikes leaning on walls
    for (const [x, z, ry, c] of [[PROP_X + 0.38, 282.6, 0.12, [0.75, 0.88, 0.85]], [PROP_X + 0.38, 237.4, -0.1, [0.85, 0.25, 0.2]], [PROP_X + 0.4, 289.8, 0.05, [0.9, 0.9, 0.88]], [COPE_E + 0.55 + 0.9, 255.2, Math.PI / 2, [0.2, 0.3, 0.5]]]) this.bike(B, x, z, ry, c);
    // a parked kei car in an open lot? (kept off the lane so the view stays clear)
  }
  bike(B, x, z, ry, col) {
    const m0 = M(x, 0, z, 0, ry, 0);
    const P = (a, b, c) => new V3(a, b, c).applyMatrix4(m0);
    const wheel = new THREE.TorusGeometry(0.31, 0.022, 6, 24);
    for (const dz of [-0.52, 0.52]) {
      const p = P(0, 0.33, dz);
      B.put('metal', wheel, M(p.x, p.y, p.z, 0, ry + Math.PI / 2, 0), [0.08, 0.08, 0.09], 0);
      B.put('metal', cyl(0.035, 0.035, 0.06, 8), M(p.x, p.y, p.z, 0, ry, Math.PI / 2), [0.6, 0.6, 0.62], 0);
    }
    const tube = (a, b, r = 0.022) => { const d = new V3().subVectors(b, a), l = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()); B.put('paint', cyl(r, r, l, 6), new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, new V3(1, 1, 1)), col, 0); };
    const rear = P(0, 0.33, 0.52), front = P(0, 0.33, -0.52), seatB = P(0, 0.82, 0.25), head = P(0, 0.9, -0.38), crank = P(0, 0.3, 0.05);
    tube(rear, seatB); tube(seatB, crank); tube(crank, rear); tube(crank, head, 0.026); tube(head, front); tube(seatB, head);
    B.put('metal', rbox(0.14, 0.06, 0.26, 0.02), M(seatB.x, seatB.y + 0.06, seatB.z, 0, ry, 0), [0.1, 0.09, 0.08], 0);
    const hb = P(0, 1.0, -0.42); B.put('metal', cyl(0.015, 0.015, 0.55, 6), M(hb.x, hb.y, hb.z, 0, ry, Math.PI / 2), [0.5, 0.5, 0.5], 0);
    const bk = P(0, 0.88, -0.66); B.put('metal', rbox(0.34, 0.22, 0.26, 0.02), M(bk.x, bk.y, bk.z, 0, ry, 0), [0.25, 0.25, 0.27], 0);
  }

  buildWindows() {
    // one merged mesh of glowing window quads; uv picks the atlas cell
    const pos = [], uv = [], col = [], idx = [];
    let n = 0;
    for (const w of this.wins) {
      const u0 = (w.style % 2) * 0.5, v0 = w.style < 2 ? 0.5 : 0.0;   // canvas row 0 = top = v 0.5..1 (flipY)
      const warm = w.warm, g = w.glow;
      const c = g < 0.2 ? [0.02, 0.025, 0.035] : [g * (2.4 + 0.4 * warm), g * (1.45 + 0.35 * warm), g * (0.62 + 0.3 * warm)];
      const corners = w.south
        ? [[w.x - w.w / 2, w.y - w.h / 2, w.z], [w.x + w.w / 2, w.y - w.h / 2, w.z], [w.x + w.w / 2, w.y + w.h / 2, w.z], [w.x - w.w / 2, w.y + w.h / 2, w.z]]
        : (w.face > 0
          ? [[w.x, w.y - w.h / 2, w.z + w.w / 2], [w.x, w.y - w.h / 2, w.z - w.w / 2], [w.x, w.y + w.h / 2, w.z - w.w / 2], [w.x, w.y + w.h / 2, w.z + w.w / 2]]
          : [[w.x, w.y - w.h / 2, w.z - w.w / 2], [w.x, w.y - w.h / 2, w.z + w.w / 2], [w.x, w.y + w.h / 2, w.z + w.w / 2], [w.x, w.y + w.h / 2, w.z - w.w / 2]]);
      const uvs = [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v0 + 0.5], [u0, v0 + 0.5]];
      for (let k = 0; k < 4; k++) { pos.push(...corners[k]); uv.push(...uvs[k]); col.push(...c); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.mat.win); m.name = 'street_c-windows';
    this.root.add(m);
  }

  buildLanterns() {
    const box = this.lanterns.filter((l) => l[7] === 'box'), round = this.lanterns.filter((l) => l[7] !== 'box');
    if (round.length) {
      const geo = new THREE.SphereGeometry(1, 16, 12); geo.scale(0.82, 1.15, 0.82);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: this.mat.lantern.map }), round.length);
      round.forEach((l, i) => { im.setMatrixAt(i, M(l[0], l[1], l[2], 0, 0.3 * i, 0, l[3], l[3], l[3])); im.setColorAt(i, new THREE.Color(l[4], l[5], l[6])); });
      im.name = 'street_c-lanterns'; this.root.add(im);
      for (const l of round) this.wallPools.push([l[0], l[1] - 0.3, l[2], 0, 0, l[4] * 0.35, l[5] * 0.35, l[6] * 0.35, 1.6]);
    }
    if (box.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.3, 1), new THREE.MeshBasicMaterial(), box.length);
      box.forEach((l, i) => { im.setMatrixAt(i, M(l[0], l[1], l[2], 0, 0, 0, l[3], l[3], l[3])); im.setColorAt(i, new THREE.Color(l[4], l[5], l[6])); });
      im.name = 'street_c-wall-lamps'; this.root.add(im);
    }
  }

  buildPools() {
    // additive light pools: ground discs under lamps, vertical wall washes by lanterns and doors
    const pos = [], uv = [], col = [], idx = []; let n = 0;
    const quad = (c, ax, ay, rgb) => {
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [a, b] of P) { pos.push(c[0] + ax[0] * a + ay[0] * b, c[1] + ax[1] * a + ay[1] * b, c[2] + ax[2] * a + ay[2] * b); uv.push((a + 1) / 2, (b + 1) / 2); col.push(...rgb); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    };
    for (const [x, , z, r, g, b, s] of this.lights) quad([x, 0.02, z], [s * 0.75, 0, 0], [0, 0, -s * 0.9], [r * 0.09, g * 0.09, b * 0.09]);
    for (const [x, y, z, nx, , r, g, b, s] of this.wallPools) {
      if (nx === 0) quad([x, 0.025, z], [s * 0.4, 0, 0], [0, 0, -s * 0.4], [r * 0.04, g * 0.04, b * 0.04]);
      else quad([x, y, z], [0, 0, s * 0.6], [0, s * 0.55, 0], [r * 0.06, g * 0.06, b * 0.06]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, this.mat.pool); m.renderOrder = 5; m.name = 'street_c-pools';
    this.root.add(m);
  }

  buildWires() {
    const R = rng(4242);
    const pos = [], dir = [], side = [], rad = [], idx = []; let n = 0;
    const wire = (a, b, sag, r = 0.012, seg = 28) => {
      const pts = [];
      for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push(new V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t) - sag * 4 * t * (1 - t), lerp(a.z, b.z, t))); }
      for (let i = 0; i <= seg; i++) {
        const p = pts[i], d = new V3().subVectors(pts[Math.min(seg, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); dir.push(d.x, d.y, d.z); side.push(s); rad.push(r); }
        if (i < seg) { const k = n + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      n += (seg + 1) * 2;
    };
    const W = this.poles.filter((p) => p.side > 0).sort((a, b) => b.z - a.z), E = this.poles.filter((p) => p.side < 0).sort((a, b) => b.z - a.z);
    const run = (L, slots) => {
      for (let i = 0; i < L.length - 1; i++) {
        const p = L[i], q = L[i + 1];
        for (const s of slots) {
          const a = new V3(p.x + s.dx, p.H + s.dy, p.z), b = new V3(q.x + s.dx, q.H + s.dy, q.z);
          wire(a, b, s.sag * (0.85 + 0.3 * R()), s.r);
        }
      }
      // run on beyond the strip ends so the wires don't stop in mid-air
      const f = L[0], l = L[L.length - 1];
      for (const s of slots) {
        wire(new V3(f.x + s.dx, f.H + s.dy, f.z), new V3(f.x + s.dx + 0.4, f.H + s.dy - 0.3, f.z + 30), s.sag, s.r);
        wire(new V3(l.x + s.dx, l.H + s.dy, l.z), new V3(l.x + s.dx + 1.5, l.H + s.dy - 0.4, l.z - 32), s.sag, s.r);
      }
    };
    run(W, [
      { dx: -0.67, dy: -0.4, sag: 0.45, r: 0.011 }, { dx: 0, dy: -0.4, sag: 0.42, r: 0.011 }, { dx: 0.67, dy: -0.4, sag: 0.47, r: 0.011 },
      { dx: -0.47, dy: -1.8, sag: 0.6, r: 0.013 }, { dx: 0.0, dy: -1.8, sag: 0.65, r: 0.013 }, { dx: 0.47, dy: -1.8, sag: 0.58, r: 0.013 },
      { dx: 0.22, dy: -4.6, sag: 0.9, r: 0.022 }, { dx: 0.3, dy: -4.75, sag: 1.0, r: 0.03 }, { dx: -0.2, dy: -5.0, sag: 1.1, r: 0.026 }, { dx: 0.18, dy: -5.3, sag: 1.25, r: 0.018 },
    ]);
    run(E, [
      { dx: -0.4, dy: -0.4, sag: 0.5, r: 0.011 }, { dx: 0.0, dy: -0.4, sag: 0.5, r: 0.011 }, { dx: 0.4, dy: -0.4, sag: 0.55, r: 0.011 },
      { dx: -0.15, dy: -3.4, sag: 0.95, r: 0.024 }, { dx: 0.1, dy: -3.6, sag: 1.1, r: 0.02 },
    ]);
    // service drops: from the west poles to the west houses and across the lane + canal to the east bank, and pole to pole
    for (const p of W) {
      const nd = 3 + Math.floor(R() * 3);
      for (let k = 0; k < nd; k++) {
        const toEast = R() < 0.55;
        const a = new V3(p.x + 0.15, p.H - 4.4 - R() * 1.2, p.z + (R() - 0.5) * 0.3);
        const b = toEast ? new V3(EAST_X0 - 0.05, 5.0 + R() * 0.8, p.z + (R() - 0.5) * 16) : new V3(PROP_X - 2.5 - R() * 1.5, 4.9 + R() * 0.8, p.z + (R() - 0.5) * 12);
        wire(a, b, 0.25 + R() * 0.5, 0.009 + R() * 0.006, 24);
      }
    }
    for (let i = 0; i < W.length; i++) {
      const p = W[i], e = E[Math.min(E.length - 1, Math.floor(i * E.length / W.length))];
      wire(new V3(p.x, p.H - 1.9, p.z), new V3(e.x, e.H - 0.5, e.z), 0.7 + R() * 0.5, 0.012, 32);
      if (R() < 0.6) wire(new V3(p.x + 0.2, p.H - 4.8, p.z), new V3(e.x, e.H - 3.5, e.z), 1.0 + R() * 0.6, 0.02, 32);
    }
    // a few coils / slack loops hanging near poles (the tangle)
    for (const p of W) {
      if (R() < 0.4) continue;
      const cy = p.H - 5.6 - R() * 0.6, cz = p.z + (R() < 0.5 ? -1 : 1) * (0.8 + R() * 0.8);
      const pts = [];
      for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2 * 2.5; pts.push(new V3(p.x + 0.25 + Math.cos(a) * 0.32, cy + Math.sin(a) * 0.32 - i * 0.004, cz + i * 0.006)); }
      for (let i = 0; i < pts.length - 1; i++) wire(pts[i], pts[i + 1], 0, 0.012, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    g.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 1));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.mat.wire); m.frustumCulled = false; m.name = 'street_c-wires'; m.renderOrder = 3;
    const vp = new THREE.Vector4();
    m.onBeforeRender = (renderer) => { renderer.getCurrentViewport(vp); this.mat.wire.uniforms.uRes.value.set(vp.z, vp.w); };
    this.root.add(m);
  }

  buildFoliage(R) {
    // weeping willows along the canal (crowns kept over the water, out of the sightline to the ape)
    const wil = [[COPE_W + 0.15, 283.5, 6.2], [COPE_W + 0.15, 252.5, 5.4], [COPE_W + 0.15, 229, 5.8], [COPE_W + 0.15, 168, 5.6], [COPE_E - 0.1, 205, 5.6], [COPE_W + 0.15, 151, 5.2]];
    const pos = [], nor = [], uv = [], col = [], hang = [], idx = []; let n = 0;
    const trunk = [];
    for (const [tx, tz, th] of wil) {
      const r = rng(Math.floor(tx * 100 + tz * 7));
      const lean = tx < -4 ? 1 : -1;
      const top = new V3(tx + lean * 1.6, th, tz);
      const curve = new THREE.CatmullRomCurve3([new V3(tx, -0.3, tz), new V3(tx + lean * 0.25, 1.6, tz + 0.1), new V3(tx + lean * 0.9, 3.4, tz - 0.15), top]);
      trunk.push(new THREE.TubeGeometry(curve, 16, 0.2, 8, false));
      for (let k = 0; k < 5; k++) {
        const a = r() * Math.PI * 2, end = top.clone().add(new V3(Math.cos(a) * 1.6 + lean * 0.6, 0.4 + r() * 0.9, Math.sin(a) * 1.6));
        trunk.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([top.clone().add(new V3(0, -0.6, 0)), top.clone().lerp(end, 0.5).add(new V3(0, 0.3, 0)), end]), 8, 0.07, 6, false));
      }
      const crownC = new V3(tx + lean * 2.2, th + 0.3, tz);
      const N = 260;
      for (let s = 0; s < N; s++) {
        // anchor on a dome; strands hang to ~0.4 m above the water (or street)
        const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 3.0;
        const ax = crownC.x + Math.cos(a) * rr * 1.05, az = crownC.z + Math.sin(a) * rr;
        const ay = crownC.y + 0.9 * Math.sqrt(Math.max(0, 1 - (rr / 3.1) ** 2)) - 0.2 + r() * 0.3;
        const floorY = ax > CANAL_W + 0.2 && ax < CANAL_E - 0.2 ? WATER_Y + 0.5 : 0.9;
        const len = Math.min(ay - floorY, (1.6 + r() * 3.8) * (0.55 + 0.45 * (rr / 3.1)));
        if (len < 0.5) continue;
        const outx = Math.cos(a) * 0.35, outz = Math.sin(a) * 0.35, w = 0.2 + r() * 0.12, ph = r();
        const tint = 0.85 + r() * 0.35, hue = r();
        const c = [tint * (0.95 + 0.15 * hue), tint, tint * (0.75 + 0.2 * hue)];
        for (const rot of [0, Math.PI / 2]) {
          const ang = a + rot + r() * 0.5;
          const px = Math.cos(ang) * w / 2, pz = Math.sin(ang) * w / 2;
          const nx = -Math.sin(ang), nz = Math.cos(ang);
          const segs = 8;
          for (let i = 0; i <= segs; i++) {
            const t = i / segs, y = ay - len * t, bow = Math.sin(t * Math.PI * 0.5);
            const cx2 = ax + outx * bow, cz2 = az + outz * bow;
            for (const sd of [-1, 1]) {
              pos.push(cx2 + sd * px, y, cz2 + sd * pz); nor.push(nx * 0.6, 0.5, nz * 0.6); uv.push(sd < 0 ? 0 : 1, 1 - t * Math.min(1, len / 4.5)); col.push(...c); hang.push(t * len, ph);
            }
            if (i < segs) { const k = n + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
          }
          n += (segs + 1) * 2;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aHang', new THREE.Float32BufferAttribute(hang, 2));
    g.setIndex(idx);
    const wm = new THREE.Mesh(g, this.mat.willow); wm.castShadow = true; wm.receiveShadow = true; wm.name = 'street_c-willows';
    wm.customDepthMaterial = new THREE.MeshDepthMaterial({ map: this.mat.willow.map, alphaTest: 0.45 });
    this.root.add(wm);
    const tm = new THREE.Mesh(mergeGeometries(trunk.map((t) => { const q = t.toNonIndexed(); q.deleteAttribute('uv'); return q; })), this.mat.bark);
    tm.castShadow = true; tm.receiveShadow = true; this.root.add(tm);
    // maples on the east bank between houses / over the water, extra garden trees
    this.plants.push({ kind: 'broadleaf', x: COPE_E + 0.8, z: 300.5, height: 7.0, seed: 311, tree: true });
    this.plants.push({ kind: 'broadleaf', x: COPE_E + 1.2, z: 189.0, height: 7.5, seed: 523, tree: true });
    this.plants.push({ kind: 'broadleaf', x: COPE_E + 1.0, z: 268.4, height: 6.4, seed: 147, tree: true, tint: [1.1, 0.95, 0.7] });
    // trees: one makeTree each (unique shapes); plants: one scatter
    for (const p of this.plants.filter((q) => q.tree)) {
      const t = makeTree({ kind: p.kind, height: p.height, seed: Math.floor(p.seed), tint: p.tint });
      t.position.set(p.x, p.y ?? 0, p.z); t.rotation.y = (p.seed * 0.37) % 6.28; this.root.add(t);
    }
    const small = this.plants.filter((q) => !q.tree);
    // weeds along the wall bases and the canal coping
    for (let z = Z0; z < Z1; z += 1.3) {
      if (R() < 0.5) small.push({ kind: 'weeds', x: PROP_X + 0.08, z: z + R(), size: 0.3 + R() * 0.2, seed: R() * 999 });
      if (R() < 0.35) small.push({ kind: 'weeds', x: COPE_W - 0.08, z: z + R(), size: 0.25 + R() * 0.15, seed: R() * 999 });
    }
    // potted plants on the east bank coping by the doors, hydrangeas at the canal edge
    for (let z = Z0 + 3; z < Z1; z += 3 + R() * 5) if (!inCross(z, z + 1, 1)) small.push({ kind: R() < 0.4 ? 'hydrangea' : 'potted', x: EAST_X0 - 0.25, y: 0.12, z, size: 0.55 + R() * 0.3, seed: R() * 999 });
    this.root.add(scatter(small, { variants: 6 }));
  }

  update(t, S) {
    this.uT.value = t;
  }
}