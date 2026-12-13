// Shot A — the lane. A narrow seaside residential street at magic hour: x = -10, z 140..310, 5.5 m wide, its north end
// opening toward the promenade and the ape. Built once (merged per material); update() only feeds the wire width and the
// puddle mirror. Our own lane: 2-storey tiled houses, block walls with vent blocks, cedar fences, gates with lanterns,
// concrete poles with tangled wires, a vending machine, a red post box, bicycles, AC units, a U-ditch, wet asphalt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scatter } from './foliage.js';

const NL = 32;            // lamp slots in the custom light loop (only street materials pay for them)
const ROAD_Y = 0.06;      // asphalt top = mirror plane

// ---------- small helpers ----------
function rng(a) { a = (a * 2654435761 + 1013904223) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const jit = (c, r, k = 0.08) => { const f = 1 - k + 2 * k * r(); return c.map((v) => v * f); };
const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function M(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ');
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e).clone(), new THREE.Vector3(sx, sy, sz));
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1);
const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
const PLANE = new THREE.PlaneGeometry(1, 1);
const rbCache = new Map();
function rbox(w, h, d, r = 0.02) {
  const k = [w, h, d, r].map((v) => v.toFixed(3)).join(',');
  if (!rbCache.has(k)) rbCache.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05)));
  return rbCache.get(k);
}
const _up = new THREE.Vector3(0, 1, 0);
// a cylinder from a to b (world or local), radius r
function rodM(a, b, r) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(_up, d.clone().normalize());
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r));
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- geometry accumulator: everything merges into one mesh per material ----------
class Acc {
  constructor(uvScale) { this.g = {}; this.uvScale = uvScale; }
  add(key, geo, m, col = [1, 1, 1], uv = null) {
    const g = geo.clone();
    if (m) g.applyMatrix4(m);
    const keep = uv !== null;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color' && !(keep && k === 'uv')) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.index) { const n = g.attributes.position.count; const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
    const n = g.attributes.position.count;
    const old = g.attributes.color;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const o = old ? [old.getX(i), old.getY(i), old.getZ(i)] : [1, 1, 1]; c[i * 3] = col[0] * o[0]; c[i * 3 + 1] = col[1] * o[1]; c[i * 3 + 2] = col[2] * o[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (!keep) g.setAttribute('uv', boxUV(g, this.uvScale[key] ?? 1));
    else if (Array.isArray(uv)) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * uv[2], uv[1] + a.getY(i) * uv[3]); }
    (this.g[key] ??= []).push(g);
  }
  build(mats, parent, shadows = {}) {
    const out = {};
    for (const [key, list] of Object.entries(this.g)) {
      if (!mats[key]) { console.log('[street] no material ' + key); continue; }
      const geo = mergeGeometries(list, false);
      if (!geo) { console.log('[street] merge failed ' + key); continue; }
      const mesh = new THREE.Mesh(geo, mats[key]);
      mesh.castShadow = shadows[key]?.cast ?? true; mesh.receiveShadow = shadows[key]?.receive ?? true;
      mesh.name = 'street-' + key; parent.add(mesh); out[key] = mesh;
    }
    return out;
  }
}
function boxUV(g, s) {
  const p = g.attributes.position, nn = g.attributes.normal, n = p.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax >= ay && ax >= az) { uv[i * 2] = z * s; uv[i * 2 + 1] = y * s; } else if (ay >= az) { uv[i * 2] = x * s; uv[i * 2 + 1] = z * s; } else { uv[i * 2] = x * s; uv[i * 2 + 1] = y * s; }
  }
  return new THREE.BufferAttribute(uv, 2);
}

// ---------- canvas textures ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, srgb = true, rep = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
function noiseDots(g, w, h, n, a0, a1, cols) { const r = rng(n); for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = a0 + (a1 - a0) * r(); const s = 0.5 + r() * 1.8; g.fillRect(r() * w, r() * h, s, s); } g.globalAlpha = 1; }
function blockTexture() {      // 1.6 m x 1.6 m of 390x190 concrete blocks, running bond, weathered bottom
  const [c, g] = canvas(512, 512); const r = rng(7);
  g.fillStyle = '#8f8b84'; g.fillRect(0, 0, 512, 512);
  const bw = 128, bh = 64;
  for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh;
    const v = 168 + r() * 26; g.fillStyle = `rgb(${v + 6},${v + 2},${v - 6})`; g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
  }
  noiseDots(g, 512, 512, 9000, 0.05, 0.25, ['#6d6a64', '#d8d4cc', '#5a5852']);
  const gr = g.createLinearGradient(0, 512, 0, 300); gr.addColorStop(0, 'rgba(40,52,36,0.55)'); gr.addColorStop(1, 'rgba(40,52,36,0)'); g.fillStyle = gr; g.fillRect(0, 300, 512, 212);
  for (let i = 0; i < 26; i++) { const x = r() * 512, l = 40 + r() * 160; const gg = g.createLinearGradient(0, 0, 0, l); gg.addColorStop(0, 'rgba(50,48,44,0.35)'); gg.addColorStop(1, 'rgba(50,48,44,0)'); g.fillStyle = gg; g.fillRect(x, 0, 3 + r() * 9, l); }
  return ctex(c);
}
function ventTexture() {       // one decorative vent block with cut-outs (alpha)
  const [c, g] = canvas(128, 64);
  g.fillStyle = '#c4beb2'; g.fillRect(0, 0, 128, 64);
  noiseDots(g, 128, 64, 500, 0.1, 0.3, ['#8a867e', '#e0dbd2']);
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(12, 10); g.lineTo(58, 32); g.lineTo(12, 54); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(116, 10); g.lineTo(70, 32); g.lineTo(116, 54); g.closePath(); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#8f8b84'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 64);
  return ctex(c);
}
function stripeTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#16140f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e8b818';
  for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 128); g.lineTo(i * 64 + 32, 128); g.lineTo(i * 64 + 32 + 128, 0); g.lineTo(i * 64 + 128, 0); g.closePath(); g.fill(); }
  noiseDots(g, 128, 128, 900, 0.05, 0.3, ['#000', '#776']);
  return ctex(c);
}
function windowAtlas() {       // 2x2: lit aluminium sash w/ curtains | shoji | frosted entrance door | dark glass
  const [c, g] = canvas(1024, 1024); const r = rng(3);
  // top-left: lit aluminium sliding window, two panes, curtains
  { const x0 = 0, y0 = 0; const gr = g.createLinearGradient(0, y0, 0, y0 + 512); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(1, '#ffb066'); g.fillStyle = gr; g.fillRect(x0, y0, 512, 512);
    for (const cx of [40, 300]) { const cg = g.createLinearGradient(cx, 0, cx + 170, 0); cg.addColorStop(0, 'rgba(190,120,70,0.85)'); cg.addColorStop(0.5, 'rgba(230,170,110,0.45)'); cg.addColorStop(1, 'rgba(190,120,70,0.8)'); g.fillStyle = cg; g.fillRect(cx, 20, 170, 470);
      for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(120,60,30,0.18)'; g.fillRect(cx + 10 + k * 24, 20, 8, 470); } }
    g.fillStyle = 'rgba(80,50,40,0.35)'; g.fillRect(150, 300, 60, 140); g.fillRect(360, 260, 90, 190);
    g.fillStyle = '#5b5a58'; g.fillRect(x0 + 250, y0, 12, 512); }
  // top-right: shoji, warm paper behind a wooden lattice
  { const x0 = 512; const gr = g.createRadialGradient(x0 + 256, 256, 30, x0 + 256, 256, 380); gr.addColorStop(0, '#fff0c8'); gr.addColorStop(1, '#f2b46a'); g.fillStyle = gr; g.fillRect(x0, 0, 512, 512);
    g.fillStyle = '#4a2e1c'; for (let i = 0; i <= 6; i++) g.fillRect(x0 + i * 84, 0, 9, 512); for (let j = 0; j <= 8; j++) g.fillRect(x0, j * 64, 512, 7); }
  // bottom-left: frosted glass entrance door with vertical bars
  { const y0 = 512; const gr = g.createLinearGradient(0, y0, 0, 1024); gr.addColorStop(0, '#ffe2b0'); gr.addColorStop(1, '#f5a85c'); g.fillStyle = gr; g.fillRect(0, y0, 512, 512);
    noiseDots(g, 512, 1024, 3000, 0.04, 0.12, ['#fff', '#c87']);
    g.fillStyle = '#3d2a1e'; for (let i = 0; i <= 8; i++) g.fillRect(i * 63, y0, 7, 512); g.fillRect(0, y0 + 250, 512, 10); g.fillRect(250, y0, 14, 512); }
  // bottom-right: dark glass, faint curtain and sky reflection streak
  { const x0 = 512, y0 = 512; const gr = g.createLinearGradient(0, y0, 0, 1024); gr.addColorStop(0, '#5d6a86'); gr.addColorStop(1, '#262a36'); g.fillStyle = gr; g.fillRect(x0, y0, 512, 512);
    g.fillStyle = 'rgba(200,190,220,0.12)'; g.beginPath(); g.moveTo(x0 + 60, y0); g.lineTo(x0 + 220, y0); g.lineTo(x0 + 120, 1024); g.lineTo(x0 - 40, 1024); g.fill();
    g.fillStyle = 'rgba(120,110,100,0.35)'; g.fillRect(x0 + 300, y0 + 20, 160, 470); g.fillStyle = '#3c3b3a'; g.fillRect(x0 + 250, y0, 12, 512); }
  return ctex(c, true, false);
}
function vendTexture() {
  const [c, g] = canvas(256, 512); const r = rng(11);
  g.fillStyle = '#eef3f8'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#1f5fbf'; g.fillRect(0, 0, 256, 40); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('COLD  DRINK', 52, 28);
  const cols = ['#d6262e', '#f2f2f2', '#1b8f3e', '#f4b400', '#1d4fa8', '#7a3b1e', '#e56fa0', '#28b7c7', '#222'];
  for (let row = 0; row < 4; row++) {
    const y = 52 + row * 70;
    g.fillStyle = '#dfe8f0'; g.fillRect(8, y + 56, 240, 10);
    for (let k = 0; k < 7; k++) {
      const x = 14 + k * 34, cc = pick(cols, r), tall = r() < 0.5;
      const h = tall ? 50 : 40; g.fillStyle = cc; g.beginPath(); g.roundRect(x, y + 56 - h, 24, h, tall ? [9, 9, 2, 2] : 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + 4, y + 58 - h, 4, h - 6);
      g.fillStyle = pick(['#ffffff', '#ffd400', '#ff4040'], r); g.fillRect(x + 4, y + 18, 16, 6);
      g.fillStyle = r() < 0.85 ? '#18e070' : '#ff3030'; g.fillRect(x + 8, y + 59, 8, 5);
    }
  }
  g.fillStyle = '#c8d2dc'; g.fillRect(0, 336, 256, 176);
  g.fillStyle = '#2a2f36'; g.fillRect(24, 350, 120, 60); g.fillStyle = '#ffcc33'; g.fillRect(168, 352, 60, 22); g.fillStyle = '#111'; g.fillRect(176, 384, 44, 10);
  g.fillStyle = '#20252b'; g.fillRect(30, 440, 196, 50); g.fillStyle = '#3a414a'; g.fillRect(38, 448, 180, 34);
  return ctex(c, true, false);
}
function plateTexture() {      // address plates (common surnames, vertical)
  const [c, g] = canvas(512, 256); const names = ['佐藤', '鈴木', '高橋', '田中', '山本', '中村', '小林', '加藤'];
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * 128, y = Math.floor(i / 4) * 128;
    g.fillStyle = i % 3 === 0 ? '#2c2a28' : '#d9cdb4'; g.fillRect(x + 4, y + 4, 120, 120);
    g.fillStyle = i % 3 === 0 ? '#e8e0cc' : '#2a1d12'; g.font = '700 46px "Hiragino Mincho ProN", "Yu Mincho", serif'; g.textAlign = 'center';
    g.fillText(names[i][0], x + 64, y + 58); g.fillText(names[i][1], x + 64, y + 108);
  }
  return ctex(c, true, false);
}
function signTexture() {      // 0: no parking, 1: speed 30, 2: school route (blue plate), 3: pole ad plate
  const [c, g] = canvas(512, 128);
  g.fillStyle = '#c8202a'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#1d4fa8'; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill();
  g.strokeStyle = '#c8202a'; g.lineWidth = 12; g.beginPath(); g.moveTo(32, 32); g.lineTo(96, 96); g.stroke();
  g.fillStyle = '#c8202a'; g.beginPath(); g.arc(192, 64, 60, 0, 7); g.fill(); g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(192, 64, 46, 0, 7); g.fill();
  g.fillStyle = '#1d4fa8'; g.font = '900 58px sans-serif'; g.textAlign = 'center'; g.fillText('30', 192, 84);
  g.fillStyle = '#1d4fa8'; g.fillRect(260, 8, 120, 112); g.fillStyle = '#fff'; g.font = '700 30px "Hiragino Sans", sans-serif'; g.fillText('通学路', 320, 76);
  g.fillStyle = '#f2efe6'; g.fillRect(388, 4, 120, 120); g.fillStyle = '#1b6b3a'; g.fillRect(388, 4, 120, 26); g.fillStyle = '#222'; g.font = '700 22px "Hiragino Sans", sans-serif'; g.fillText('内科医院', 448, 70); g.fillText('この先50m', 448, 104);
  return ctex(c, true, false);
}
function stopTexture() {       // 止まれ painted on the asphalt, stretched along the lane
  const [c, g] = canvas(256, 1024);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 1024); g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '900 230px "Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif';
  ['止', 'ま', 'れ'].forEach((ch, i) => { g.save(); g.translate(128, 300 + i * 320); g.scale(1, 1.35); g.fillText(ch, 0, 0); g.restore(); });
  return ctex(c, false, false);
}

// ---------- shader patch: our own lamp light (street lamps, lanterns, vending machine), only on street materials ----------
const LAMPU = { uLampPos: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -100, 0, 0.01)) }, uLampCol: { value: Array.from({ length: NL }, () => new THREE.Vector3()) } };
const VHEAD = `varying vec3 vWPos;\n`;
const VBODY = `
  #ifdef USE_INSTANCING
    vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif
`;
const FHEAD = `varying vec3 vWPos;\nuniform vec4 uLampPos[NLAMP];\nuniform vec3 uLampCol[NLAMP];\n`;
const LAMPS = `
  {
    vec3 wN = inverseTransformDirection(normal, viewMatrix);
    for (int i = 0; i < NLAMP; i++) {
      vec3 lv = uLampPos[i].xyz - vWPos; float d2 = dot(lv, lv); float rr = uLampPos[i].w;
      float fall = clamp(1.0 - d2 / (rr * rr), 0.0, 1.0); fall *= fall;
      float ndl = clamp(dot(wN, lv * inversesqrt(d2 + 1e-4)) * 0.8 + 0.2, 0.0, 1.0);
      reflectedLight.directDiffuse += uLampCol[i] * (ndl * fall / (1.0 + d2)) * BRDF_Lambert(material.diffuseColor);
    }
  }
`;
const GRIME_HEAD = `
float gh21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
float gvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }
`;
const GRIME = `
  { float hz = vWPos.x * 0.7 + vWPos.z * 0.7;
    float streak = gvn(vec2(hz * 3.1, vWPos.y * 0.25)) * gvn(vec2(hz * 0.9, 3.0));
    float foot = 1.0 - smoothstep(0.0, 1.1, vWPos.y);
    diffuseColor.rgb *= (1.0 - 0.32 * foot) * (1.0 - 0.22 * smoothstep(0.35, 0.8, streak)) * (0.92 + 0.12 * gvn(vec2(hz, vWPos.y) * 1.7));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.86, 0.72), foot * 0.5); }
`;
function patch(m, variant, ext = {}) {
  m.defines = { ...(m.defines ?? {}), NLAMP: NL, ...(ext.defines ?? {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, LAMPU, ext.uniforms ?? {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VHEAD + (ext.vhead ?? ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VBODY + (ext.vbody ?? ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FHEAD + (ext.fhead ?? ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LAMPS);
    if (ext.frag) sh.fragmentShader = ext.frag(sh.fragmentShader);
    if (ext.vert) sh.vertexShader = ext.vert(sh.vertexShader);
  };
  m.customProgramCacheKey = () => 'street-v1-' + variant;
  return m;
}

// ---------- the wet road: asphalt + paint + manholes + puddles + planar mirror ----------
const ROAD_FHEAD = `
uniform sampler2D tRefl; uniform sampler2D tStop; varying vec4 vRefl;
float sh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float svn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(sh21(i), sh21(i + vec2(1., 0.)), f.x), mix(sh21(i + vec2(0., 1.)), sh21(i + vec2(1., 1.)), f.x), f.y); }
float sfbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * svn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
`;
function roadFrag(fs) {
  return fs
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 wp = vWPos.xz;
      float lx = vWPos.x - (${(-10).toFixed(1)});
      // puddles: big, elongated along the lane, more of them in the wheel ruts and along the edges
      float pn = sfbm(wp * vec2(0.36, 0.13) + vec2(3.1, 0.0)) + 0.075 * smoothstep(289.0, 283.0, vWPos.z) * smoothstep(240.0, 250.0, vWPos.z) * smoothstep(2.3, 0.8, abs(lx + 0.2));
      float rut = 0.06 * (smoothstep(1.6, 0.6, abs(abs(lx) - 0.95)) ) + 0.05 * smoothstep(1.7, 2.3, abs(lx));
      float pud = smoothstep(0.475, 0.50, pn + rut);
      float wetK = 0.6 + 0.4 * smoothstep(0.36, 0.50, pn + rut);
      // asphalt patches (newer, darker) and tone breakup
      float patchN = step(0.72, svn(floor(wp * vec2(0.5, 0.18)) + 7.0)) * step(abs(lx), 2.1);
      diffuseColor.rgb *= 0.78 * mix(1.0, 0.72, patchN) * (0.86 + 0.28 * sfbm(wp * 0.7));
      // white edge lines and the stop line / 止まれ near the end of the lane
      float paint = (1.0 - smoothstep(0.065, 0.085, abs(abs(lx) - 2.18))) * step(140.0, vWPos.z);
      paint = max(paint, (1.0 - smoothstep(0.2, 0.24, abs(vWPos.z - 141.6))) * step(abs(lx), 2.05));
      vec2 suv = vec2((lx + 1.15) / 2.3, (vWPos.z - 143.4) / 5.2);
      if (suv.x > 0. && suv.x < 1. && suv.y > 0. && suv.y < 1.) paint = max(paint, texture2D(tStop, vec2(suv.x, suv.y)).r);
      paint *= 0.75 + 0.25 * svn(wp * 9.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.78, 0.74), paint * 0.9);
      // manholes
      float mh = 0.0; vec2 mc[3]; mc[0] = vec2(-9.4, 258.0); mc[1] = vec2(-10.6, 221.0); mc[2] = vec2(-9.6, 184.0);
      for (int k = 0; k < 3; k++){ vec2 dd = wp - mc[k]; float rr = length(dd);
        if (rr < 0.33){ mh = 1.0; float ring = step(0.29, rr) + step(abs(rr - 0.18), 0.012);
          float pat = step(0.5, fract(atan(dd.y, dd.x) * 3.18)) * step(rr, 0.27) * step(0.07, rr);
          diffuseColor.rgb = vec3(0.13, 0.12, 0.11) * (0.8 + 0.5 * ring + 0.25 * pat); } }
      // wet asphalt is darker; under water darker still
      diffuseColor.rgb *= mix(1.0, 0.58, wetK) * mix(1.0, 0.7, pud);
    `)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor * mix(1.0, 0.55, wetK), 0.03, pud);
      roughnessFactor = mix(roughnessFactor, 0.55, paint * (1.0 - pud));
    `)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, pud * 0.96));
    `)
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.indirectSpecular *= mix(0.45, 0.05, pud);
    `)
    .replace('#include <opaque_fragment>', `
      {
        vec3 Vw = normalize(cameraPosition - vWPos);
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float F = 0.02 + 0.98 * pow(1.0 - clamp(Vw.y, 0.0, 1.0), 5.0);
        vec2 ruv = vRefl.xy / vRefl.w + wn.xz * mix(0.035, 0.003, pud);
        vec3 rc;
        if (pud > 0.98) rc = textureLod(tRefl, ruv, 0.25).rgb;
        else {   // wet asphalt: light smears into vertical streaks, as on a rainy road
          vec3 acc = vec3(0.0);
          for (int k = 0; k < 6; k++) { float o = (float(k) - 2.5) / 2.5; acc += textureLod(tRefl, ruv + vec2(0.0, o * 0.035), 2.2).rgb; }
          rc = mix(acc / 6.0, textureLod(tRefl, ruv, 0.25).rgb, pud);
        }
        float rk = mix(F * 0.62 * wetK * (1.0 - paint * 0.6), mix(0.48, 1.0, F), pud);
        outgoingLight = mix(outgoingLight, rc, clamp(rk, 0.0, 1.0));
      }
      #include <opaque_fragment>`);
}

// ---------- tiled roof slope (kawara): corrugated across, stepped courses down the slope ----------
// local frame: x along the eave (centred), the slope starts at (y 0, z 0) and rises toward -z
function roofSlope(len, run, pitch, seed, coarse = false) {
  const S = run / Math.cos(pitch), P = coarse ? 0.6 : 0.28, CC = 0.3;
  const per = coarse ? 2 : 4;
  const nx = Math.max(4, Math.round(len / P) * per), courses = Math.max(2, Math.round(S / CC));
  const us = [0, 0.55, 0.9], rows = courses * 3 + 1;
  const sA = Math.sin(pitch), cA = Math.cos(pitch);
  const pos = new Float32Array((nx + 1) * rows * 3), col = new Float32Array((nx + 1) * rows * 3);
  const r = rng(seed);
  const tileTone = []; for (let k = 0; k < 64; k++) tileTone.push(0.82 + r() * 0.3);
  let p = 0;
  for (let j = 0; j < rows; j++) {
    const last = j === rows - 1, ci = Math.min(courses - 1, Math.floor(j / 3)), k = j % 3;
    const s = last ? S : (ci + us[k]) * (S / courses);
    const step = last ? 0 : (us[k] / 0.9) * 0.032;
    for (let i = 0; i <= nx; i++) {
      const x = -len / 2 + (len * i) / nx;
      const ph = (x / P) * Math.PI * 2;
      const wv = (coarse ? 0.03 : 0.045) * (0.5 - 0.5 * Math.cos(ph)) + step;
      pos[p] = x; pos[p + 1] = s * sA + wv * cA; pos[p + 2] = -s * cA + wv * sA;
      const tone = tileTone[(Math.floor(x / P + 100) * 7 + ci * 13) & 63] * (0.92 + 0.12 * (0.5 - 0.5 * Math.cos(ph)));
      col[p] = col[p + 1] = col[p + 2] = tone; p += 3;
    }
  }
  const idx = [];
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- wires: catenaries as thin tubes that never get thinner than ~1 px ----------
class Wires {
  constructor() { this.pos = []; this.cen = []; this.nor = []; this.idx = []; }
  add(a, b, sag, r, seg = 20) {
    const base = this.pos.length / 3, T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg; p.lerpVectors(a, b, t); p.y -= 4 * sag * t * (1 - t);
      const t2 = Math.min(1, t + 0.01), t1 = Math.max(0, t - 0.01);
      q.lerpVectors(a, b, t2); q.y -= 4 * sag * t2 * (1 - t2); T.lerpVectors(a, b, t1); T.y -= 4 * sag * t1 * (1 - t1); T.subVectors(q, T).normalize();
      N.crossVectors(T, Math.abs(T.y) > 0.95 ? V(1, 0, 0) : _up).normalize(); B.crossVectors(T, N).normalize();
      for (let k = 0; k < 4; k++) {
        const an = (k / 4) * Math.PI * 2, dx = N.x * Math.cos(an) + B.x * Math.sin(an), dy = N.y * Math.cos(an) + B.y * Math.sin(an), dz = N.z * Math.cos(an) + B.z * Math.sin(an);
        this.pos.push(p.x + dx * r, p.y + dy * r, p.z + dz * r); this.nor.push(dx, dy, dz); this.cen.push(p.x, p.y, p.z);
      }
      if (i < seg) for (let k = 0; k < 4; k++) { const a0 = base + i * 4 + k, a1 = base + i * 4 + ((k + 1) % 4), b0 = a0 + 4, b1 = a1 + 4; this.idx.push(a0, b0, a1, a1, b0, b1); }
    }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aCenter', new THREE.Float32BufferAttribute(this.cen, 3)); g.setIndex(this.idx);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; return m;
  }
}

// ---------- the module ----------
export default class Street {
  constructor(ctx) {
    this.ctx = ctx; this.root = new THREE.Group(); this.root.name = 'street'; ctx.scene.add(this.root);
    this.L = ctx.LAYOUT.street; this.X0 = this.L.x; this.HW = this.L.width / 2;
    this.lamps = []; this.foliage = []; this.uPix = { value: 0.0005 };
  }

  async init() {
    const t0 = performance.now();
    const ctx = this.ctx;
    const safe = async (id) => { try { return await ctx.tex(id); } catch (e) { console.log('[street] texture missing ' + id); return null; } };
    const [asph, plas, cedar] = await Promise.all([safe('asphalt_02'), safe('painted_plaster_wall'), safe('japanese_cedar_planks')]);
    this.tx = { asph, plas, cedar, block: blockTexture(), vent: ventTexture(), stripe: stripeTexture(), win: windowAtlas(), vend: vendTexture(), plate: plateTexture(), stop: stopTexture(), sign: signTexture() };
    this.makeMaterials();
    const acc = this.acc = new Acc({ plaster: 1 / 2.4, concrete: 1 / 2.4, wood: 1 / 1.4, block: 1 / 1.6, ground: 1 / 2.0 });
    this.wires = new Wires();
    this.buildRoad();
    this.buildLots();
    this.buildPoles();
    this.buildProps();
    this.meshes = acc.build(this.mats, this.root, { glow: { cast: false, receive: false }, winLit: { cast: false }, vendFace: { cast: false, receive: false } });
    this.root.add(this.wires.mesh(this.mats.wire));
    if (this.foliage.length) { try { const f = scatter(this.foliage); f.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); this.root.add(f); } catch (e) { console.log('[street] foliage failed ' + e.message); } }
    this.setLamps();
    this.buildMs = performance.now() - t0;
    let tris = 0; this.root.traverse((o) => { if (o.isMesh && o.geometry.index) tris += o.geometry.index.count / 3; });
    console.log(`[street] built in ${(this.buildMs / 1000).toFixed(1)}s, ${Object.keys(this.meshes).length} merged meshes, ${(tris / 1e6).toFixed(2)}M tris, ${this.lamps.length} lamps, ${this.foliage.length} plants`);
  }

  makeMaterials() {
    const t = this.tx, std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    const tmap = (m, set, ns = 0.8) => { if (!set) return m; m.map = set.diff; m.normalMap = set.nor; m.normalScale = new THREE.Vector2(ns, ns); m.roughnessMap = set.rough; return m; };
    const M = {};
    M.plaster = patch(tmap(std({ roughness: 0.95 }), t.plas, 0.7), 'plaster', { fhead: GRIME_HEAD, frag: (fs) => fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + GRIME) });
    M.concrete = patch(tmap(std({ roughness: 0.92 }), t.plas, 1.0), 'concrete');
    M.wood = patch(tmap(std({ roughness: 0.85 }), t.cedar, 0.9), 'wood');
    M.block = patch(std({ roughness: 0.95, map: t.block, bumpMap: t.block, bumpScale: 1.5 }), 'block');
    M.vent = patch(std({ roughness: 0.95, map: t.vent, alphaTest: 0.5, side: THREE.DoubleSide }), 'vent');
    M.roof = patch(std({ roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 1.3 }), 'roof');
    M.metal = patch(std({ roughness: 0.38, metalness: 0.65 }), 'metal');
    M.dark = patch(std({ roughness: 0.6, metalness: 0.1 }), 'dark');
    M.paint = patch(std({ roughness: 0.32, metalness: 0.05 }), 'paint');
    M.ground = patch(tmap(std({ roughness: 0.95 }), t.plas, 1.2), 'ground');
    M.stripe = patch(std({ roughness: 0.5, map: t.stripe }), 'stripe');
    M.plate = patch(std({ roughness: 0.6, map: t.plate }), 'plate');
    M.sign = patch(std({ roughness: 0.45, map: t.sign, side: THREE.DoubleSide }), 'sign');
    M.winDark = patch(std({ roughness: 0.06, metalness: 0.0, map: t.win, envMapIntensity: 1.6 }), 'windark');
    M.winLit = patch(std({ roughness: 0.3, map: t.win, emissiveMap: t.win, emissive: new THREE.Color(1.0, 0.7, 0.42), emissiveIntensity: 3.2 }), 'winlit',
      { frag: (fs) => fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb * vColor.rgb;') });
    M.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.5).multiplyScalar(7), vertexColors: true });
    M.vendFace = new THREE.MeshBasicMaterial({ map: t.vend, color: new THREE.Color(1, 1, 1).multiplyScalar(2.4) });
    M.wire = new THREE.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.5, metalness: 0.3 });
    M.wire.onBeforeCompile = (sh) => {
      sh.uniforms.uPix = this.uPix;
      sh.vertexShader = 'attribute vec3 aCenter;\nuniform float uPix;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        { float r0 = length(position - aCenter); vec4 mvc = modelViewMatrix * vec4(aCenter, 1.0); float dd = max(-mvc.z, 0.1);
          float rr = max(r0, uPix * dd); transformed = aCenter + (position - aCenter) * (rr / max(r0, 1e-5)); }`);
    };
    M.wire.customProgramCacheKey = () => 'street-wire-v1';
    // the road
    this.reflRT = new THREE.WebGLRenderTarget(Math.round(this.ctx.W / 2), Math.round(this.ctx.H / 2), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.uRefl = { value: new THREE.Matrix4() };
    const road = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0.0 });
    if (t.asph) { road.map = t.asph.diff; road.normalMap = t.asph.nor; road.normalScale = new THREE.Vector2(1.2, 1.2); road.roughnessMap = t.asph.rough; }
    M.road = patch(road, 'road', {
      uniforms: { tRefl: { value: this.reflRT.texture }, tStop: { value: t.stop }, uReflMat: this.uRefl },
      vhead: 'uniform mat4 uReflMat; varying vec4 vRefl;\n', vbody: 'vRefl = uReflMat * vec4(vWPos, 1.0);\n',
      fhead: ROAD_FHEAD, frag: roadFrag,
    });
    this.mats = M;
  }

  lamp(x, y, z, range, col, k, pri = 0) { this.lamps.push({ p: [x, y, z], range, col: col.map((v) => v * k), pri }); }
  setLamps() {
    const ref = V(this.X0, 1.6, 262);
    const L = this.lamps.slice().sort((a, b) => (V(...a.p).distanceTo(ref) - a.pri * 40) - (V(...b.p).distanceTo(ref) - b.pri * 40)).slice(0, NL);
    L.forEach((l, i) => { LAMPU.uLampPos.value[i].set(l.p[0], l.p[1], l.p[2], l.range); LAMPU.uLampCol.value[i].set(...l.col); });
    this.lampsUsed = L.length;
  }

  // ---------- road, U-ditch, curbs ----------
  buildRoad() {
    const { X0, HW } = this, z0 = 134, z1 = 314, len = z1 - z0, aw = (HW - 0.35) * 2;
    const g = new THREE.PlaneGeometry(aw, len, 1, 1); g.rotateX(-Math.PI / 2); g.translate(X0, ROAD_Y, (z0 + z1) / 2);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4.3 + 0.37, p.getZ(i) / 4.3);
    this.road = new THREE.Mesh(g, this.mats.road); this.road.receiveShadow = true; this.road.name = 'street-road'; this.root.add(this.road);
    this.setupMirror();
    // U-ditch along both edges: concrete lids with gaps, steel gratings every few metres, the channel walls
    const acc = this.acc, r = rng(5);
    for (const s of [-1, 1]) {
      const xc = X0 + s * (HW - 0.175);
      acc.add('concrete', BOX, M(X0 + s * (HW - 0.355), 0.02, (z0 + z1) / 2, 0, 0.03, 0.12, len), C('#8d8a84'));   // curb lip
      for (let z = z0; z < z1;) {
        const grate = r() < 0.12, l = grate ? 0.9 : 0.5;
        if (grate) {
          acc.add('dark', BOX, M(xc, 0.075, z + l / 2, 0, 0.34, 0.02, l - 0.02), C('#2a2826'));
          for (let k = 0; k < 14; k++) acc.add('metal', BOX, M(xc, 0.09, z + 0.04 + k * (l - 0.08) / 13, 0, 0.32, 0.018, 0.012), C('#3c3a36'));
        } else acc.add('concrete', rbox(0.34, 0.07, l - 0.025, 0.012), M(xc, 0.07, z + l / 2), jit(C('#a29e96'), r, 0.1));
        z += l;
      }
      acc.add('dark', BOX, M(xc, -0.15, (z0 + z1) / 2, 0, 0.3, 0.3, len), C('#1a1917'));
    }
  }

  setupMirror() {
    const rc = this.reflCam = new THREE.PerspectiveCamera();
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(ROAD_Y - 0.005));
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    const f = new THREE.Vector3(), u = new THREE.Vector3();
    this.road.onBeforeRender = (renderer, scene, camera) => {
      if (camera !== this.ctx.camera || this._busy) return;
      this._busy = true;
      camera.updateMatrixWorld();
      f.set(0, 0, -1).applyQuaternion(camera.quaternion); u.set(0, 1, 0).applyQuaternion(camera.quaternion);
      rc.position.set(camera.position.x, 2 * ROAD_Y - camera.position.y, camera.position.z);
      rc.up.set(u.x, -u.y, u.z);
      rc.lookAt(rc.position.x + f.x, rc.position.y - f.y, rc.position.z + f.z);
      rc.fov = camera.fov; rc.aspect = camera.aspect; rc.near = camera.near; rc.far = camera.far;
      rc.updateProjectionMatrix(); rc.updateMatrixWorld();
      this.uRefl.value.copy(bias).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
      const prevRT = renderer.getRenderTarget(), prevXr = renderer.xr.enabled, prevSh = renderer.shadowMap.autoUpdate, prevClip = renderer.clippingPlanes;
      this.road.visible = false;
      renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [this.clipPlane];
      renderer.setRenderTarget(this.reflRT); renderer.state.buffers.depth.setMask(true);
      renderer.clear();
      renderer.render(scene, rc);
      renderer.clippingPlanes = prevClip; renderer.xr.enabled = prevXr; renderer.shadowMap.autoUpdate = prevSh;
      renderer.setRenderTarget(prevRT);
      this.road.visible = true; this._busy = false;
    };
  }

  // ---------- the houses, walls, gates, yards ----------
  buildLots() {
    for (const s of [-1, 1]) {
      let z = 314, i = 0;
      while (z > 141) {
        const r = rng(1000 + (s + 1) * 777 + i * 31);
        let w = 7.2 + r() * 3.8; if (z - w < 140) w = z - 140; if (w < 4.5) break;
        this.lot(s, z - w / 2, w, i, r); z -= w; i++;
      }
    }
  }

  lot(s, zc, w, i, r) {
    const acc = this.acc, X0 = this.X0, HW = this.HW;
    const lm = M(X0 + s * HW, 0, zc, -s * Math.PI / 2);
    const add = (key, geo, local, col, uv = null) => acc.add(key, geo, local ? lm.clone().multiply(local) : lm, col, uv);
    const box = (key, x, y, z, bw, bh, bd, col, ry = 0) => add(key, BOX, M(x, y, z, ry, bw, bh, bd), col);
    const rb = (key, x, y, z, bw, bh, bd, col, rad = 0.02, ry = 0) => add(key, rbox(bw, bh, bd, rad), M(x, y, z, ry), col);
    const world = (x, y, z) => V(x, y, z).applyMatrix4(lm);
    const plant = (kind, x, z, size, y = 0) => { const p = world(x, y, z); this.foliage.push(kind === 'tree' || kind === 'pine' ? { kind: kind === 'tree' ? 'broadleaf' : 'pine', x: p.x, y: p.y, z: p.z, height: size, seed: Math.floor(r() * 1e6), rotY: r() * 6.28 } : { kind, x: p.x, y: p.y, z: p.z, size, seed: Math.floor(r() * 1e6), rotY: r() * 6.28 }); };
    // where the ape must stay visible: east lots north of z 222 keep their fronts low and set back
    const farEast = s === 1 && zc < 222;
    const vend = s === 1 && Math.abs(zc - 243.5) < w / 2 + 1.0;
    let type = r() < 0.42 ? 'block' : r() < 0.6 ? 'fence' : 'open';
    if (vend) type = 'open';
    const strip = 0.5;                                      // planting strip in front of walls / houses
    // ground of the lot (strip + yard)
    add('ground', BOX, M(0, 0.04, -6, 0, w, 0.08, 12), jit(C('#7d7a73'), r, 0.12));
    const sb = type === 'open' ? (vend ? 1.6 : 0.95 + r() * 0.5) : farEast ? 4.3 + r() * 1.2 : 1.9 + r() * 1.3;
    const gap = 0.45 + r() * 0.5, hw = w - gap * 2, D = 7.5 + r() * 2.0;
    const wallPal = ['#ece3d2', '#f2ede4', '#d9d2c3', '#e6d6bd', '#cfd3d2', '#e9dccb', '#d8cbb7', '#c9c2b4', '#efe6d8'];
    const wallCol = jit(C(pick(wallPal, r)), r, 0.04);
    const roofCol = C(pick(['#3b4250', '#2f3a4c', '#454a52', '#2c3442', '#4d4038', '#373d47'], r));
    const trim = jit(C(pick(['#3a2a1e', '#2e2620', '#4a3626', '#5a5248'], r)), r, 0.1);
    const woodGround = r() < (type === 'open' ? 0.65 : 0.35);
    const gableFront = r() < 0.4;
    const twoStorey = r() < 0.86;
    const eave = twoStorey ? 5.6 + r() * 0.4 : 3.3;
    const pitch = 0.42 + r() * 0.12, tanP = Math.tan(pitch);
    const x0 = (r() - 0.5) * 0.4;
    const fz = -sb;                                         // facade plane (local z)
    // --- house body (extruded profile with gable walls)
    const shape = new THREE.Shape();
    if (!gableFront) {
      const rh = eave + (D / 2) * tanP;
      shape.moveTo(0, 0); shape.lineTo(D, 0); shape.lineTo(D, eave); shape.lineTo(D / 2, rh); shape.lineTo(0, eave); shape.closePath();
      add('plaster', new THREE.ExtrudeGeometry(shape, { depth: hw, bevelEnabled: false }), M(x0 - hw / 2, 0, fz, Math.PI / 2), wallCol);
    } else {
      const rh = eave + (hw / 2) * tanP;
      shape.moveTo(-hw / 2, 0); shape.lineTo(hw / 2, 0); shape.lineTo(hw / 2, eave); shape.lineTo(0, rh); shape.lineTo(-hw / 2, eave); shape.closePath();
      add('plaster', new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false }), M(x0, 0, fz - D), wallCol);
    }
    box('concrete', x0, 0.2, fz + 0.012, hw + 0.03, 0.4, 0.03, C('#8e8a83'));          // foundation band
    for (const sx of [-1, 1]) box('wood', x0 + sx * (hw / 2 - 0.05), eave / 2, fz + 0.02, 0.1, eave, 0.04, trim); // corner boards
    if (woodGround) box('wood', x0, 1.65, fz + 0.02, hw - 0.2, 2.5, 0.03, jit(C('#6a4a32'), r, 0.15));
    if (twoStorey) {
      // a little tiled pent roof between floors on older houses, else a trim band
      if (r() < 0.55) {
        const pr = roofSlope(hw + 0.3, 0.75, 0.32, Math.floor(r() * 1e5));
        add('roof', pr, M(x0, 2.78, fz + 0.75), roofCol);
        box('wood', x0, 2.74, fz + 0.75, hw + 0.3, 0.12, 0.05, trim);
        box('plaster', x0, 2.72, fz + 0.375, hw + 0.3, 0.03, 0.75, mix3(wallCol, [0.5, 0.45, 0.4], 0.4));
      } else box('wood', x0, 2.95, fz + 0.04, hw, 0.12, 0.08, trim);
    }
    const boards = twoStorey && r() < 0.4;
    if (boards) {
      const bc = jit(C(pick(['#5a4434', '#6b5a4c', '#8a8378', '#4b4d52', '#9a8c7a'], r)), r, 0.08);
      for (let yy = 3.05; yy < eave - 0.1; yy += 0.19) box('wood', x0, yy, fz + 0.025, hw - 0.12, 0.2, 0.03, jit(bc, r, 0.05), 0);
    }
    // --- windows and doors on the lane face
    const win = (cx, cy, ww, wh, kind, lit, opt = {}) => {
      const z = fz + 0.02 + (cy > 2.9 ? (boards ? 0.04 : 0) : (woodGround ? 0.04 : 0));
      const cell = { alu: [0, 0.5, 0.5, 0.5], shoji: [0.5, 0.5, 0.5, 0.5], door: [0, 0, 0.5, 0.5], dark: [0.5, 0, 0.5, 0.5] }[lit ? kind : 'dark'];
      const warm = lit ? jit(mix3([1, 0.92, 0.85], [1, 0.75, 0.6], r()), r, 0.12) : [1, 1, 1];
      add(lit ? 'winLit' : 'winDark', PLANE, M(cx, cy, z + 0.005, 0, ww, wh, 1), warm, cell);
      const fc = opt.frame ?? (kind === 'alu' ? C('#8f9296') : trim), fk = kind === 'alu' ? 'metal' : 'wood';
      box(fk, cx, cy + wh / 2 + 0.03, z + 0.03, ww + 0.1, 0.06, 0.07, fc); box(fk, cx, cy - wh / 2 - 0.03, z + 0.03, ww + 0.1, 0.06, 0.07, fc);
      box(fk, cx - ww / 2 - 0.03, cy, z + 0.03, 0.06, wh, 0.07, fc); box(fk, cx + ww / 2 + 0.03, cy, z + 0.03, 0.06, wh, 0.07, fc);
      if (kind === 'alu') box('metal', cx, cy, z + 0.02, 0.035, wh, 0.04, fc);
      if (opt.lattice) { const n = Math.floor(ww / 0.06); for (let k = 0; k <= n; k++) box('wood', cx - ww / 2 + (k * ww) / n, cy, z + 0.075, 0.026, wh, 0.035, mix3(trim, [0.3, 0.2, 0.12], 0.3)); box('wood', cx, cy + wh / 2 - 0.12, z + 0.08, ww, 0.04, 0.04, trim); box('wood', cx, cy - wh / 2 + 0.15, z + 0.08, ww, 0.04, 0.04, trim); }
      if (opt.sill !== false) box('metal', cx, cy - wh / 2 - 0.07, z + 0.06, ww + 0.14, 0.03, 0.1, C('#9a9894'));
      if (lit && opt.spill) this.lamp(...world(cx, cy - 0.2, z + 0.9).toArray(), 5.5, [1.0, 0.62, 0.32], opt.spill, 0.2);
    };
    const litP = farEast ? 0.8 : 0.74;
    // ground floor: door + window(s)
    const doorX = x0 + (r() < 0.5 ? -1 : 1) * (hw / 2 - 1.3);
    win(doorX, 1.45, 1.6, 2.0, 'door', r() < 0.8, { sill: false, spill: type === 'open' ? 5 : 2.5 });
    box('concrete', doorX, 0.12, fz + 0.45, 2.0, 0.16, 0.9, C('#a8a49c'));                                    // step
    rb('wood', doorX, 2.62, fz + 0.4, 2.1, 0.07, 0.8, trim, 0.02);                                            // door canopy
    const gwx = doorX > x0 ? x0 - hw / 4 + 0.1 : x0 + hw / 4 - 0.1;
    if (hw > 5) win(gwx, 1.55, Math.min(2.6, hw / 2 - 0.8), 1.25, woodGround ? 'shoji' : 'alu', r() < litP, { lattice: woodGround || r() < 0.3, spill: type === 'open' ? 3 : 0 });
    // second floor
    let balcony = null;
    if (twoStorey) {
      const n2 = hw > 6.2 ? 2 : 1;
      for (let k = 0; k < n2; k++) {
        const cx = n2 === 1 ? x0 : x0 + (k === 0 ? -1 : 1) * hw * 0.24;
        const lit = r() < litP, big = r() < 0.4;
        win(cx, 4.25, big ? 2.2 : 1.6, big ? 1.5 : 1.1, r() < 0.25 ? 'shoji' : 'alu', lit, { lattice: r() < 0.25 });
        if (big && !balcony && r() < 0.6) balcony = cx;
      }
      if (balcony !== null) {
        const bw = 2.8;
        box('concrete', balcony, 3.05, fz + 0.45, bw, 0.14, 0.9, C('#b4afa6'));
        box('metal', balcony, 4.0, fz + 0.88, bw, 0.05, 0.05, C('#5d5b57'));
        box('metal', balcony, 3.2, fz + 0.88, bw, 0.035, 0.035, C('#5d5b57'));
        for (let k = 0; k <= 22; k++) box('metal', balcony - bw / 2 + (k * bw) / 22, 3.6, fz + 0.88, 0.02, 0.8, 0.02, C('#6d6b67'));
        for (const sx of [-1, 1]) box('metal', balcony + sx * bw / 2, 3.6, fz + 0.45, 0.04, 0.8, 0.9, C('#5d5b57'));
        if (r() < 0.6) { box('metal', balcony, 4.7, fz + 0.6, bw - 0.2, 0.03, 0.03, C('#bbbbbb'));        // laundry pole + towels
          for (let k = 0; k < 4; k++) if (r() < 0.75) box('paint', balcony - bw / 2 + 0.4 + k * 0.62, 4.35, fz + 0.6, 0.42, 0.62, 0.015, C(pick(['#e8e4dc', '#9fc0d8', '#e8b0a0', '#f0e6b0', '#b8d8b0'], r))); }
        if (r() < 0.5) this.acUnit(add, balcony + bw / 2 - 0.55, 3.12, fz + 0.3, r);
      }
    }
    // gable vents / small window on the gable face
    if (gableFront && twoStorey) win(x0, eave + 0.9, 0.9, 0.5, 'alu', r() < 0.3, { sill: false });
    // --- roof
    const ov = 0.6, ovS = 0.42, th = 0.16;
    const Ey = eave + th - ov * tanP;
    const seed = Math.floor(r() * 1e6);
    if (!gableFront) {
      const run = D / 2 + ov, len = hw + 2 * ovS, g = roofSlope(len, run, pitch, seed);
      add('roof', g, M(x0, Ey, fz + ov), roofCol); add('roof', g, M(x0, Ey, fz - D - ov, Math.PI), roofCol);
      const ry = eave + th + (D / 2) * tanP;
      add('roof', CYL, M(x0, ry + 0.07, fz - D / 2, 0, 0.13, len + 0.1, 0.13, 0, Math.PI / 2), mix3(roofCol, [0.6, 0.6, 0.62], 0.15));
      box('roof', x0, ry - 0.02, fz - D / 2, len, 0.2, 0.26, roofCol);
      for (const sx of [-1, 1]) rb('roof', x0 + sx * (len / 2 + 0.05), ry + 0.12, fz - D / 2, 0.22, 0.42, 0.34, mix3(roofCol, [0.1, 0.1, 0.1], 0.3), 0.05);
      for (const zz of [fz + ov, fz - D - ov]) {
        box('wood', x0, Ey - 0.06, zz, len, 0.2, 0.05, trim);                                                // fascia
        add('metal', CYL, M(x0, Ey - 0.13, zz + Math.sign(zz - fz + D / 2) * 0.07, 0, 0.065, len, 0.065, 0, Math.PI / 2), C('#7b7268'));  // gutter
      }
      box('plaster', x0, eave - 0.02, fz + ov / 2, hw, 0.04, ov, mix3(wallCol, [0.4, 0.35, 0.3], 0.5));       // soffit
      box('plaster', x0, eave - 0.02, fz - D - ov / 2, hw, 0.04, ov, mix3(wallCol, [0.4, 0.35, 0.3], 0.5));
      // verge boards on the gables
      for (const sx of [-1, 1]) for (const sz of [1, -1]) {
        const a = V(x0 + sx * (len / 2), Ey - 0.05, sz > 0 ? fz + ov : fz - D - ov), b = V(x0 + sx * (len / 2), ry - 0.05, fz - D / 2);
        add('wood', CYL6, rodM(a, b, 0.06), trim);
      }
      add('metal', CYL, rodM(V(x0 + (hw / 2 - 0.15) * (doorX > x0 ? -1 : 1), 0.1, fz + 0.1), V(x0 + (hw / 2 - 0.15) * (doorX > x0 ? -1 : 1), Ey - 0.1, fz + 0.1), 0.04), C('#7b7268')); // downpipe
    } else {
      const run = hw / 2 + ov, len = D + 2 * ovS, g = roofSlope(len, run, pitch, seed), zm = fz - D / 2;
      add('roof', g, M(x0 - hw / 2 - ov, Ey, zm, -Math.PI / 2), roofCol); add('roof', g, M(x0 + hw / 2 + ov, Ey, zm, Math.PI / 2), roofCol);
      const ry = eave + th + (hw / 2) * tanP;
      add('roof', CYL, M(x0, ry + 0.07, zm, 0, 0.13, len + 0.1, 0.13, Math.PI / 2, 0), mix3(roofCol, [0.6, 0.6, 0.62], 0.15));
      box('roof', x0, ry - 0.02, zm, 0.26, 0.2, len, roofCol);
      rb('roof', x0, ry + 0.12, fz + ovS + 0.05, 0.34, 0.42, 0.22, mix3(roofCol, [0.1, 0.1, 0.1], 0.3), 0.05);
      for (const sx of [-1, 1]) {
        const a = V(x0 + sx * (hw / 2 + ov), Ey - 0.05, fz + ovS), b = V(x0, ry - 0.02, fz + ovS);
        add('wood', BOX, (() => { const d = b.clone().sub(a); const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.clone().normalize()); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(d.length(), 0.24, 0.06)); })(), trim);
        box('wood', x0 + sx * (hw / 2 + ov), Ey - 0.06, zm, 0.05, 0.2, len, trim);
        add('metal', CYL, M(x0 + sx * (hw / 2 + ov + 0.07), Ey - 0.13, zm, 0, 0.065, len, 0.065, Math.PI / 2, 0), C('#7b7268'));
        box('plaster', x0 + sx * (hw / 2 + ov / 2), eave - 0.02, zm, ov, 0.04, D, mix3(wallCol, [0.4, 0.35, 0.3], 0.5));
      }
      add('metal', CYL, rodM(V(x0 + hw / 2 + 0.08, 0.1, fz + 0.1), V(x0 + hw / 2 + 0.08, Ey - 0.1, fz + 0.1), 0.04), C('#7b7268'));
    }
    // TV antenna on some ridges: a thin silhouette against the sky
    if (r() < 0.45) {
      const ax = x0 + (r() - 0.5) * hw * 0.5, az = gableFront ? fz - D * 0.6 : fz - D / 2, ay = eave + th + (gableFront ? hw / 2 : D / 2) * tanP;
      add('metal', CYL6, rodM(V(ax, ay, az), V(ax, ay + 2.4, az), 0.02), C('#8a8a8a'));
      for (let k = 0; k < 3; k++) { const yy = ay + 1.5 + k * 0.4; add('metal', CYL6, rodM(V(ax - 0.05, yy, az - 0.7), V(ax - 0.05, yy, az + 0.7), 0.012), C('#9a9a9a'));
        for (let e = 0; e < 6; e++) add('metal', CYL6, rodM(V(ax - 0.3, yy, az - 0.6 + e * 0.24), V(ax + 0.3, yy, az - 0.6 + e * 0.24), 0.007), C('#9a9a9a')); }
    }
    // AC unit on the ground by the facade (pipe cover up the wall)
    if (r() < 0.55) {
      const ax = x0 + (doorX > x0 ? -1 : 1) * (hw / 2 - 0.6);
      this.acUnit(add, ax, 0.12, fz + 0.2, r);
      box('paint', ax + 0.3, 1.3, fz + 0.05, 0.08, 2.3, 0.07, C('#d8d2c4'));
    }
    // meter box
    box('paint', x0 + hw / 2 - 0.35, 1.5, fz + 0.06, 0.28, 0.38, 0.1, C('#c9c6be'));
    // --- the boundary
    const gateW = 1.6 + r() * 1.0, gx = Math.max(-w / 2 + gateW / 2 + 0.4, Math.min(w / 2 - gateW / 2 - 0.4, doorX));
    const segs = [[-w / 2 + 0.05, gx - gateW / 2], [gx + gateW / 2, w / 2 - 0.05]];
    const wz = -strip - 0.075;
    const pots = [];
    if (type === 'block') {
      const H = farEast ? 1.2 + r() * 0.2 : 1.2 + Math.floor(r() * 4) * 0.2, vents = r() < 0.65;
      for (const [a, b] of segs) {
        const l = b - a; if (l < 0.3) continue; const cx = (a + b) / 2;
        if (vents && l > 1.2) {
          const vy = H - 0.4;
          box('block', cx, vy / 2, wz, l, vy, 0.15, [1, 1, 1]);
          add('vent', PLANE, M(cx, vy + 0.1, wz + 0.074, 0, l, 0.2, 1), [1, 1, 1], [0, 0, l / 0.4, 1]);
          add('vent', PLANE, M(cx, vy + 0.1, wz - 0.074, Math.PI, l, 0.2, 1), [1, 1, 1], [0, 0, l / 0.4, 1]);
          for (const ex of [a + 0.1, b - 0.1]) box('block', ex, vy + 0.1, wz, 0.2, 0.2, 0.15, [1, 1, 1]);
          box('block', cx, H - 0.1, wz, l, 0.2, 0.15, [1, 1, 1]);
        } else box('block', cx, H / 2, wz, l, H, 0.15, [1, 1, 1]);
        rb('concrete', cx, H + 0.025, wz, l + 0.02, 0.05, 0.2, C('#9c978e'), 0.012);
      }
      this.gate(add, box, rb, gx, gateW, wz, H, r, trim, world);
    } else if (type === 'fence') {
      const H = farEast ? 1.5 : 1.6 + r() * 0.3, fc = jit(C(pick(['#7a5536', '#5e4029', '#8a6644', '#4a3424'], r)), r, 0.1);
      for (const [a, b] of segs) {
        const l = b - a; if (l < 0.3) continue; const cx = (a + b) / 2;
        box('block', cx, 0.2, wz, l, 0.4, 0.15, [1, 1, 1]);
        const n = Math.floor(l / 0.112);
        for (let k = 0; k < n; k++) box('wood', a + (k + 0.5) * (l / n), 0.4 + (H - 0.4) / 2, wz + 0.03, 0.09, H - 0.4, 0.018, jit(fc, r, 0.08));
        for (const yy of [0.62, H - 0.18]) box('wood', cx, yy, wz - 0.02, l, 0.06, 0.04, mix3(fc, [0, 0, 0], 0.3));
        for (let px = a; px <= b + 0.01; px += 1.8) box('wood', Math.min(px, b - 0.045), 0.4 + (H - 0.4) / 2, wz - 0.04, 0.09, H - 0.38, 0.09, mix3(fc, [0, 0, 0], 0.35));
      }
      this.gate(add, box, rb, gx, gateW, wz, Math.max(1.3, H - 0.2), r, trim, world);
    } else {
      // open frontage: pots and a low curb, the house close to the lane
      box('concrete', 0, 0.1, -strip - 0.05, w, 0.12, 0.1, C('#9a968e'));
    }
    // plants on the strip (pots, hydrangeas) and in the yard (a garden tree that leans over the wall)
    const nPots = type === 'open' ? 3 + Math.floor(r() * 4) : Math.floor(r() * 4);
    for (let k = 0; k < nPots; k++) {
      const px = -w / 2 + 0.4 + r() * (w - 0.8); if (Math.abs(px - gx) < gateW / 2 && type !== 'open') continue;
      if (vend && px > -1.4 && px < 1.4) continue;
      const kind = r() < 0.35 ? 'hydrangea' : 'potted';
      plant(kind, px, -0.28 - r() * 0.12, kind === 'hydrangea' ? 0.7 + r() * 0.4 : 0.45 + r() * 0.5);
    }
    if (r() < 0.6) plant('weeds', -w / 2 + r() * w, -0.12, 0.25 + r() * 0.2);
    if (type !== 'open') {
      if (r() < 0.55) plant('hydrangea', -w / 2 + 0.8 + r() * (w - 1.6), wz - 0.6, 0.9 + r() * 0.5);
      if (r() < 0.8) {
        const tx = (r() - 0.5) * (w - 2), tz = wz - 1.1 - r() * 0.6, p = world(tx, 0, tz);
        let h = 5 + r() * 3.2;
        const lim = this.sightLimit(p.x, p.z); h = Math.min(h, lim - 0.8);
        if (h > 2.5) plant(r() < 0.3 ? 'pine' : 'tree', tx, tz, h);
      }
    } else if (r() < 0.4) plant('bush', x0 + (r() - 0.5) * hw, fz + 0.5, 0.9 + r() * 0.4);
    // back row: a plainer house behind, so gaps and rooftops read as a dense town
    const bz = fz - D - 1.5 - r() * 2, bD = 7 + r() * 2, bw = w - 0.6 - r() * 1.0, bEave = r() < 0.7 ? 5.8 : 3.3, bp = 0.45, bT = Math.tan(bp);
    const bshape = new THREE.Shape(); const brh = bEave + (bD / 2) * bT;
    bshape.moveTo(0, 0); bshape.lineTo(bD, 0); bshape.lineTo(bD, bEave); bshape.lineTo(bD / 2, brh); bshape.lineTo(0, bEave); bshape.closePath();
    add('plaster', new THREE.ExtrudeGeometry(bshape, { depth: bw, bevelEnabled: false }), M(-bw / 2, 0, bz, Math.PI / 2), jit(C(pick(wallPal, r)), r, 0.05));
    const bg = roofSlope(bw + 0.8, bD / 2 + 0.5, bp, seed + 7, true), bEy = bEave + 0.15 - 0.5 * bT;
    add('roof', bg, M(0, bEy, bz + 0.5), C(pick(['#3b4250', '#2f3a4c', '#454a52', '#4d4038'], r))); add('roof', bg, M(0, bEy, bz - bD - 0.5, Math.PI), roofCol);
    if (r() < 0.6) win(0, 4.2, 1.4, 1.0, 'alu', r() < 0.5, { sill: false });
  }

  sightLimit(x, z) {   // keep the line from the camera to the ape's chest clear (plan distance < 3 m -> height cap)
    const ax = -10, az = 285, bx = 0, bz = 30;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, d = Math.hypot(x - px, z - pz);
    if (d > 3.2 || z > 268) return Infinity;
    return 1.7 + 18.3 * t;
  }

  acUnit(add, x, y, z, r) {
    const col = C(pick(['#e4e0d6', '#d6d2c8', '#cfcabe'], r));
    add('paint', rbox(0.8, 0.56, 0.28, 0.025), M(x, y + 0.28, z), col);
    add('dark', CYL, M(x - 0.1, y + 0.29, z + 0.141, 0, 0.2, 0.01, 0.2, Math.PI / 2, 0), C('#2a2a2a'));
    for (let k = 0; k < 4; k++) add('metal', new THREE.TorusGeometry(0.05 + k * 0.045, 0.006, 4, 24), M(x - 0.1, y + 0.29, z + 0.15), C('#9a9890'));
    add('dark', BOX, M(x, y + 0.03, z, 0, 0.7, 0.06, 0.26), C('#3a3a3a'));
  }

  gate(add, box, rb, gx, gw, wz, H, r, trim, world) {
    const pc = jit(C(pick(['#b9b2a6', '#8f8a82', '#c7c0b2', '#6e6a64'], r)), r, 0.06);
    const ph = H + 0.25;
    for (const sx of [-1, 1]) {
      rb('concrete', gx + sx * (gw / 2 + 0.17), ph / 2, wz, 0.34, ph, 0.34, pc, 0.025);
      rb('concrete', gx + sx * (gw / 2 + 0.17), ph + 0.03, wz, 0.4, 0.06, 0.4, mix3(pc, [0, 0, 0], 0.2), 0.015);
    }
    const lx = gx - (gw / 2 + 0.17), rx = gx + (gw / 2 + 0.17);
    // address plate + intercom + letter slot on one pillar
    add('plate', PLANE, M(rx, ph - 0.45, wz + 0.172, 0, 0.13, 0.3, 1), [1, 1, 1], [(Math.floor(r() * 4)) * 0.25, r() < 0.5 ? 0 : 0.5, 0.25, 0.5]);
    box('dark', rx, ph - 0.85, wz + 0.18, 0.1, 0.16, 0.03, C('#2b2b2b'));
    box('metal', rx, ph - 1.15, wz + 0.18, 0.24, 0.1, 0.03, C('#8c8a86'));
    // a gate lantern on the other pillar
    if (r() < 0.8) {
      const top = r() < 0.6;
      const p = top ? [lx, ph + 0.2, wz] : [lx, ph - 0.35, wz + 0.26];
      add('dark', BOX, M(p[0], p[1] + 0.16, p[2], 0, 0.22, 0.04, 0.22), C('#2a2622'));
      add('glow', BOX, M(p[0], p[1], p[2], 0, 0.16, 0.26, 0.16), [0.9, 0.8, 0.7]);
      add('dark', BOX, M(p[0], p[1] - 0.15, p[2], 0, 0.2, 0.04, 0.2), C('#2a2622'));
      const wp = world(p[0], p[1], p[2] + 0.3);
      this.lamp(wp.x, wp.y, wp.z, 4.5, [1.0, 0.66, 0.36], 3.2);
    }
    // the gate leaves: dark aluminium lattice
    if (r() < 0.75) {
      const gh = Math.min(1.25, H - 0.1), gc = C(pick(['#3b3530', '#4a4540', '#2f2c2a'], r));
      box('metal', gx, gh, wz + 0.02, gw, 0.05, 0.05, gc); box('metal', gx, 0.12, wz + 0.02, gw, 0.05, 0.05, gc);
      const n = Math.floor(gw / 0.11);
      for (let k = 0; k <= n; k++) box('metal', gx - gw / 2 + (k * gw) / n, gh / 2 + 0.06, wz + 0.02, 0.02, gh - 0.1, 0.03, gc);
    }
  }

  // ---------- utility poles, transformers, wires, the curved street lamp ----------
  buildPoles() {
    const { X0, HW } = this, acc = this.acc, W = this.wires, r = rng(91);
    const west = X0 - HW + 0.18, east = X0 + HW - 0.18;
    const poles = [
      { x: east, z: 301 }, { x: west, z: 281 }, { x: east, z: 262, lamp: false }, { x: west, z: 247, lamp: true }, { x: west, z: 214, lamp: true },
      { x: west, z: 182, lamp: true }, { x: west, z: 151, lamp: true },
    ];
    const tops = [];
    for (const p of poles) {
      const H = 12.2 + r() * 0.8;
      acc.add('concrete', new THREE.CylinderGeometry(0.125, 0.19, H, 16, 1), M(p.x, H / 2, p.z), jit(C('#b5b0a6'), r, 0.06));
      acc.add('stripe', new THREE.CylinderGeometry(0.205, 0.205, 1.9, 20, 1, true), M(p.x, 1.0, p.z), [1, 1, 1], [0, 0, 3, 2]);
      acc.add('concrete', new THREE.CylinderGeometry(0.24, 0.26, 0.12, 16, 1), M(p.x, 0.06, p.z), C('#8a867e'));
      acc.add('paint', BOX, M(p.x + (p.x < X0 ? 0.2 : -0.2), 2.3, p.z, 0, 0.01, 0.36, 0.14), C('#e9ecef'));          // pole number plate
      for (let k = 0; k < 18; k++) { const yy = 2.6 + k * 0.45, a = (k % 2 ? 1 : -1); acc.add('metal', BOX, M(p.x, yy, p.z + a * 0.25, 0, 0.025, 0.025, 0.24), C('#55524c')); }
      // crossarms (across the wire direction) with insulators
      const ys = [H - 0.4, H - 1.25];
      for (const y of ys) {
        acc.add('metal', BOX, M(p.x, y, p.z, 0, 1.9, 0.08, 0.08), C('#6a675f'));
        acc.add('metal', CYL6, rodM(V(p.x - 0.6, y - 0.6, p.z), V(p.x - 0.05, y - 0.02, p.z), 0.018), C('#6a675f'));
        for (const ox of [-0.8, 0, 0.8]) acc.add('paint', CYL, M(p.x + ox, y + 0.1, p.z, 0, 0.045, 0.14, 0.045), C('#d8d6cf'));
      }
      if (r() < 0.6) {                                                                                     // pole transformer
        acc.add('paint', CYL, M(p.x + (p.x < X0 ? -0.42 : 0.42), H - 3.1, p.z, 0, 0.27, 0.95, 0.27), C('#9da3a6'));
        acc.add('metal', BOX, M(p.x + (p.x < X0 ? -0.2 : 0.2), H - 3.1, p.z, 0, 0.4, 0.06, 0.12), C('#55524c'));
      }
      acc.add('dark', CYL, M(p.x, 6.7, p.z - 0.5, 0, 0.07, 0.7, 0.07, Math.PI / 2, 0), C('#1c1b1a'));                // cable closure
      tops.push({ ...p, H, ys });
      if (p.lamp) this.streetLamp(p.x, p.z, p.x < X0 ? 1 : -1);
    }
    // a free-standing curved lamp post on the west side near the camera
    this.lampPost(X0 - HW + 0.25, 268.5);
    // wires between consecutive poles (same side or crossing the lane)
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i], b = tops[i + 1];
      for (const [k, y] of a.ys.entries()) for (const ox of [-0.8, 0, 0.8]) W.add(V(a.x + ox, y + 0.16, a.z), V(b.x + ox, b.ys[k] + 0.16, b.z), 0.35 + r() * 0.25, 0.011);
      for (const ox of [-0.25, 0.25]) W.add(V(a.x + ox, a.H - 2.3, a.z), V(b.x + ox, b.H - 2.3, b.z), 0.5 + r() * 0.3, 0.013);
      for (const [y, rr] of [[7.0, 0.028], [6.7, 0.02], [6.35, 0.034], [6.0, 0.018]]) W.add(V(a.x + 0.12, y, a.z), V(b.x + 0.12, y - (r() - 0.5) * 0.3, b.z), 0.55 + r() * 0.5, rr);
    }
    // service drops from each pole to the houses on both sides, and a few strays
    for (const p of tops) {
      for (let k = 0; k < 4; k++) {
        const side = k % 2 ? 1 : -1, tz = p.z + (r() - 0.6) * 22, tx = X0 + side * (HW + 1.2 + r() * 2.5), ty = 4.6 + r() * 1.2;
        W.add(V(p.x, p.H - 2.6 - r() * 1.2, p.z), V(tx, ty, tz), 0.25 + r() * 0.4, 0.009);
        if (r() < 0.6) W.add(V(p.x, 6.5, p.z), V(tx, ty - 0.4, tz + 0.3), 0.3 + r() * 0.3, 0.012);
      }
    }
    // north end: lines continue out of the lane toward the promenade
    const last = tops[tops.length - 1];
    for (const ox of [-0.8, 0, 0.8]) W.add(V(last.x + ox, last.ys[0] + 0.16, last.z), V(last.x + ox + 3, last.ys[0] - 0.5, 118), 0.6, 0.011);
    for (const y of [7.0, 6.35]) W.add(V(last.x, y, last.z), V(last.x + 6, y - 0.4, 120), 0.7, 0.026);
  }

  streetLamp(x, z, dir) {     // pole-mounted curved arm reaching over the lane
    const acc = this.acc;
    const a = V(x, 6.6, z), c = V(x + dir * 0.35, 7.6, z), b = V(x + dir * 1.45, 7.45, z);
    const curve = new THREE.QuadraticBezierCurve3(a, c, b);
    acc.add('metal', new THREE.TubeGeometry(curve, 14, 0.035, 6, false), null, C('#8b8a86'));
    acc.add('paint', rbox(0.5, 0.11, 0.24, 0.04), M(b.x + dir * 0.18, b.y - 0.02, z, 0, 1, 1, 1, 0, -dir * 0.12), C('#7d7c78'));
    acc.add('glow', BOX, M(b.x + dir * 0.18, b.y - 0.085, z, 0, 0.4, 0.02, 0.18, 0, -dir * 0.12), [1, 0.95, 0.85]);
    this.lamp(b.x + dir * 0.18, b.y - 0.4, z, 15, [1.0, 0.8, 0.55], 55, 1);
  }

  lampPost(x, z) {            // slim post with a swan-neck top
    const acc = this.acc;
    acc.add('metal', new THREE.CylinderGeometry(0.06, 0.09, 4.6, 12), M(x, 2.3, z), C('#5c5a56'));
    acc.add('concrete', CYL, M(x, 0.1, z, 0, 0.16, 0.2, 0.16), C('#7a776f'));
    const curve = new THREE.CubicBezierCurve3(V(x, 4.55, z), V(x, 5.4, z), V(x + 0.3, 5.75, z), V(x + 1.05, 5.55, z));
    acc.add('metal', new THREE.TubeGeometry(curve, 18, 0.05, 8, false), null, C('#5c5a56'));
    acc.add('paint', new THREE.CylinderGeometry(0.08, 0.26, 0.2, 16), M(x + 1.1, 5.45, z), C('#4e4c48'));
    acc.add('glow', new THREE.SphereGeometry(0.12, 12, 8), M(x + 1.1, 5.33, z, 0, 1, 0.6, 1), [1, 0.95, 0.85]);
    this.lamp(x + 1.1, 5.0, z, 13, [1.0, 0.78, 0.5], 40, 1);
  }

  // ---------- street props ----------
  buildProps() {
    const { X0, HW } = this, acc = this.acc, r = rng(123);
    // the vending machine (east side, facing the lane) with recycling bins
    {
      const x = X0 + HW + 0.42, z = 243.5;
      acc.add('paint', rbox(0.74, 1.83, 1.02, 0.03), M(x, 0.95, z), C('#e8eef4'));
      acc.add('paint', BOX, M(x - 0.01, 1.93, z, 0, 0.74, 0.1, 1.04), C('#1f5fbf'));
      const face = new THREE.PlaneGeometry(0.96, 1.72);
      acc.add('vendFace', face, M(x - 0.375, 0.98, z, -Math.PI / 2), [1, 1, 1], true);
      acc.add('dark', BOX, M(x, 0.04, z, 0, 0.76, 0.08, 1.04), C('#333'));
      for (const dz of [0.75, 1.15]) { acc.add('paint', rbox(0.4, 0.75, 0.36, 0.05), M(x - 0.1, 0.42, z + dz, 0, 1, 1, 1), C(dz < 1 ? '#2a6fd0' : '#d0d6dc')); acc.add('dark', CYL, M(x - 0.3, 0.68, z + dz, 0, 0.06, 0.02, 0.06, 0, Math.PI / 2), C('#111')); }
      this.lamp(x - 1.3, 1.2, z, 7.0, [0.78, 0.9, 1.0], 9, 1);
    }
    // the red post box (west side)
    {
      const x = X0 - HW - 0.27, z = 264.6;
      acc.add('paint', rbox(0.42, 0.95, 0.5, 0.05), M(x, 0.95, z), C('#c8161d'));
      acc.add('paint', rbox(0.48, 0.08, 0.56, 0.03), M(x, 1.45, z), C('#b01218'));
      acc.add('dark', BOX, M(x + 0.212, 1.22, z, 0, 0.01, 0.04, 0.28), C('#1a0a0a'));
      acc.add('paint', BOX, M(x + 0.212, 0.95, z, 0, 0.005, 0.12, 0.2), C('#f1efe8'));
      acc.add('dark', CYL, M(x, 0.24, z, 0, 0.06, 0.48, 0.06), C('#2a2a2a'));
      acc.add('concrete', BOX, M(x, 0.03, z, 0, 0.36, 0.06, 0.36), C('#8a867e'));
    }
    // bicycles leaning by walls
    this.bike(X0 + HW + 0.28, 229.3, 0.0, C('#d9d4c8'));
    this.bike(X0 - HW - 0.3, 214.2, Math.PI, C('#6f8fa8'));
    this.bike(X0 + HW + 0.3, 196.5, 0.08, C('#a8322d'));
    // traffic mirror (convex, orange post) at a driveway
    {
      const x = X0 - HW + 0.15, z = 199;
      acc.add('paint', new THREE.CylinderGeometry(0.038, 0.038, 3.2, 10), M(x, 1.6, z), C('#e46a1a'));
      acc.add('paint', new THREE.CylinderGeometry(0.42, 0.42, 0.06, 28), M(x + 0.12, 3.1, z + 0.1, Math.PI / 4 + Math.PI, 1, 1, 1, Math.PI / 2, 0), C('#e46a1a'));
      acc.add('winDark', new THREE.CircleGeometry(0.37, 28), M(x + 0.12 + 0.026, 3.1, z + 0.1 + 0.026, Math.PI / 4), [1.4, 1.4, 1.5], [0.5, 0, 0.5, 0.5]);
    }
    // signs on poles (facing the camera, south)
    const sign = (x, y, z, cell, w = 0.6, h = 0.6) => { acc.add('sign', PLANE, M(x, y, z + 0.03, 0, w, h, 1), [1, 1, 1], [cell * 0.25, 0, 0.25, 1]); acc.add('metal', BOX, M(x, y, z, 0, 0.05, h * 0.8, 0.04), C('#777')); };
    sign(X0 - HW + 0.18, 2.9, 214.25, 0); sign(X0 - HW + 0.18, 3.0, 182.25, 1); sign(X0 - HW + 0.18, 2.3, 247.25, 2, 0.5, 0.5); sign(X0 - HW + 0.18, 1.9, 182.25, 3, 0.36, 0.42);
    // garbage station: bags under a green net
    for (let k = 0; k < 7; k++) { const bx = X0 - HW - 0.35 + (r() - 0.5) * 0.3, bz = 226.5 + (k - 3) * 0.32 + (r() - 0.5) * 0.1; acc.add('paint', new THREE.SphereGeometry(0.24, 12, 8), M(bx, 0.22 + (k % 3 === 0 ? 0.12 : 0), bz, r() * 3, 1, 0.85, 0.9), C(pick(['#e9eef0', '#cfe0ea', '#f0f0e6', '#dfe9c8'], r))); }
    acc.add('paint', BOX, M(X0 - HW - 0.35, 0.47, 226.5, 0, 0.6, 0.03, 2.1), C('#2e6b3a'));
    // beer crates and a watering can by an open frontage
    for (let k = 0; k < 3; k++) acc.add('paint', rbox(0.34, 0.28, 0.45, 0.02), M(X0 + HW + 0.3, 0.22 + k * 0.29, 255.6, 0.1 * k), C(k === 1 ? '#d9a21a' : '#b8282c'));
    acc.add('paint', new THREE.CylinderGeometry(0.09, 0.11, 0.22, 12), M(X0 - HW - 0.3, 0.19, 270.4), C('#3f8f5a'));
    // a few traffic cones near the gates
    for (const [x, z] of [[X0 + HW + 0.25, 271.3], [X0 - HW - 0.25, 241.8]]) {
      acc.add('paint', new THREE.ConeGeometry(0.14, 0.5, 12), M(x, 0.33, z), C('#e05a1a'));
      acc.add('paint', new THREE.CylinderGeometry(0.105, 0.115, 0.08, 12), M(x, 0.25, z), C('#f0f0f0'));
      acc.add('dark', BOX, M(x, 0.1, z, 0, 0.3, 0.04, 0.3), C('#222'));
    }
  }

  bike(x, z, ry, col) {
    const acc = this.acc, m = M(x, 0, z, ry), P = (a, b, c) => V(a, b, c).applyMatrix4(m);
    for (const wz of [-0.52, 0.52]) {
      acc.add('dark', new THREE.TorusGeometry(0.31, 0.022, 6, 28), m.clone().multiply(M(0, 0.33, wz, Math.PI / 2)), C('#151515'));
      acc.add('metal', new THREE.TorusGeometry(0.27, 0.008, 4, 24), m.clone().multiply(M(0, 0.33, wz, Math.PI / 2)), C('#b0b0b0'));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI; acc.add('metal', CYL6, rodM(P(0, 0.33 + Math.sin(a) * 0.27, wz + Math.cos(a) * 0.27), P(0, 0.33 - Math.sin(a) * 0.27, wz - Math.cos(a) * 0.27), 0.003), C('#b8b8b8')); }
    }
    const fr = [[[0, 0.33, -0.52], [0, 0.45, 0.05]], [[0, 0.45, 0.05], [0, 0.9, -0.12]], [[0, 0.45, 0.05], [0, 0.82, 0.42]], [[0, 0.82, 0.42], [0, 0.33, 0.52]], [[0, 0.9, -0.12], [0, 0.33, -0.52]], [[0, 0.82, 0.42], [0, 1.05, 0.38]]];
    for (const [a, b] of fr) acc.add('paint', CYL6, rodM(P(...a), P(...b), 0.022), col);
    acc.add('metal', CYL6, rodM(P(-0.28, 1.05, 0.36), P(0.28, 1.05, 0.36), 0.013), C('#c0c0c0'));
    acc.add('dark', rbox(0.14, 0.06, 0.26, 0.03), m.clone().multiply(M(0, 0.98, -0.15)), C('#1e1a18'));
    acc.add('metal', BOX, m.clone().multiply(M(0, 0.86, 0.66, 0, 0.36, 0.24, 0.3)), C('#9a9a9a'));
    acc.add('paint', new THREE.TorusGeometry(0.33, 0.02, 4, 16, Math.PI), m.clone().multiply(M(0, 0.33, -0.52, Math.PI / 2)), col);
  }

  update(t, S) {
    const cam = this.ctx.camera;
    this.uPix.value = 0.55 * 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / this.ctx.H;
  }
}