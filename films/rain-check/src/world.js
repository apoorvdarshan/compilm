// The street, built piece by piece at real size: buildings with recessed windows, frames, sills, balconies,
// air-conditioners and drainpipes; shops with lit interiors, shutters, awnings and signboards; utility poles with
// transformers, insulators and sagging cables; lamps, vending machines, plants, bicycles, a corner mirror, cones.
// Photo surfaces (Poly Haven, CC0) are weathered in the shader: dirt at the base, rain streaks, wet darkening.
// Static parts are merged per material so the whole street draws in a few hundred calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROAD = 3.4, WALK = 5.4;
export const LAMPS = [new THREE.Vector3(-ROAD + 0.9, 5.5, 9), new THREE.Vector3(ROAD - 0.9, 5.5, 21), new THREE.Vector3(-ROAD + 0.9, 5.5, 33), new THREE.Vector3(ROAD - 0.9, 5.5, 45)];
export const NEON_AT = new THREE.Vector3(WALK - 0.75, 4.8, 8.5);
export const VENDING = new THREE.Vector3(-(WALK - 0.42), 1.06, 4.4);

const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
export const WET = { value: 0 };

// ---------- shader weathering shared by walls, pavements, poles ----------
const NOISE = /* glsl */`
  float wh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float wn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(wh(i), wh(i + vec2(1, 0)), u.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), u.x), u.y); }
  float wf(vec2 p){ return .5 * wn(p) + .25 * wn(p * 2.1 + 7.) + .125 * wn(p * 4.3 + 13.) + .0625 * wn(p * 8.7 + 3.); }
`;
function weather(mat, strength = 1) {
  mat.customProgramCacheKey = () => 'weather' + strength;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.wet = WET;
    sh.vertexShader = 'varying vec3 vWW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vWW;\nuniform float wet;\n' + NOISE + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gH = vWW.y; float along = vWW.x + vWW.z;
        float grime = 1. - smoothstep(.05, 1.1, gH);
        float streak = smoothstep(.5, .85, wf(vec2(along * 6., gH * .22))) * smoothstep(.0, 2., gH);
        float blotch = wf(vec2(along, gH) * .35);
        diffuseColor.rgb *= mix(1., (1. - .38 * grime) * (1. - .25 * streak) * (.8 + .4 * blotch), ${strength.toFixed(2)});`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wk = wet * mix(1., .55, smoothstep(.0, 4., gH)) * (.6 + .4 * streak);
        diffuseColor.rgb *= mix(1., .62, wk);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * .35, wk);`);
  };
  return mat;
}

// distant buildings: lit windows worked out in the shader from position
const FAR_LIT = { value: 1 };
function distantMaterial(TEX, tint) {
  const m = new THREE.MeshStandardMaterial({ map: TEX.concrete_wall_008.diff, color: tint, roughness: 0.9 });
  m.customProgramCacheKey = () => 'distant';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.lit = FAR_LIT;
    sh.vertexShader = 'varying vec3 vWW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vWW;\nuniform float lit;\n' + NOISE + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 q = vec2(vWW.x + vWW.z, vWW.y) / vec2(1.8, 3.0); vec2 c = floor(q), f = fract(q);
      float win = step(.18, f.x) * step(f.x, .82) * step(.3, f.y) * step(f.y, .85) * step(1.3, c.y);
      float r = wh(c + 3.1); vec3 wc = r < .5 ? vec3(1., .62, .32) : r < .8 ? vec3(1., .85, .65) : vec3(.6, .78, 1.);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .035, .045), win);
      totalEmissiveRadiance += win * step(wh(c + 9.7), .45) * wc * 2.2 * lit;`);
  };
  return m;
}

// ---------- canvas art ----------
function canvasTex(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// eight rooms seen through a window: warm lamps, curtains, blinds, a TV's blue light, shelves
function roomAtlas() {
  return canvasTex(2048, 256, (g) => {
    const R = rng(77);
    for (let k = 0; k < 8; k++) {
      const x0 = k * 256;
      const warm = [[255, 196, 120], [255, 214, 160], [255, 176, 100], [190, 215, 255], [255, 205, 150], [255, 160, 90], [240, 230, 210], [170, 200, 255]][k];
      const gr = g.createRadialGradient(x0 + 128 + (R() - .5) * 120, 60, 10, x0 + 128, 128, 240);
      gr.addColorStop(0, `rgb(${warm})`); gr.addColorStop(1, `rgb(${warm.map((v) => v * 0.25)})`);
      g.fillStyle = gr; g.fillRect(x0, 0, 256, 256);
      g.fillStyle = 'rgba(30,20,15,0.55)';                                    // furniture silhouettes
      for (let i = 0; i < 4; i++) g.fillRect(x0 + R() * 220, 150 + R() * 60, 30 + R() * 70, 120);
      g.fillStyle = 'rgba(255,240,210,0.9)'; g.beginPath(); g.arc(x0 + 40 + R() * 170, 30 + R() * 30, 9, 0, 7); g.fill();   // lamp
      if (k % 3 === 0) { g.fillStyle = 'rgba(40,25,20,0.8)'; for (let y = 0; y < 256; y += 14) g.fillRect(x0, y, 256, 6); }   // blinds
      if (k % 3 === 1) { const cg = g.createLinearGradient(x0, 0, x0 + 256, 0); cg.addColorStop(0, 'rgba(120,60,50,0.95)'); cg.addColorStop(0.3, 'rgba(180,110,90,0.6)'); cg.addColorStop(0.7, 'rgba(180,110,90,0.0)'); cg.addColorStop(1, 'rgba(120,60,50,0.9)');
        g.fillStyle = cg; g.fillRect(x0, 0, 256, 256); for (let x = 0; x < 256; x += 9) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x0 + x, 0, 3, 256); } }
      if (k === 3 || k === 7) { g.fillStyle = 'rgba(120,180,255,0.8)'; g.fillRect(x0 + 90, 140, 70, 45); }
    }
  });
}
function shopAtlas() {
  return canvasTex(2048, 512, (g) => {
    const R = rng(91);
    for (let k = 0; k < 4; k++) {
      const x0 = k * 512, tone = [[255, 244, 225], [255, 225, 180], [235, 245, 255], [255, 210, 160]][k];
      g.fillStyle = `rgb(${tone})`; g.fillRect(x0, 0, 512, 512);
      g.fillStyle = 'rgba(255,255,255,0.9)'; for (let x = 20; x < 512; x += 120) g.fillRect(x0 + x, 6, 80, 8);   // ceiling tubes
      for (let s = 0; s < 4; s++) {                                                                       // shelves full of goods
        const y = 120 + s * 85; g.fillStyle = 'rgba(70,60,55,0.9)'; g.fillRect(x0 + 10, y + 60, 492, 6);
        for (let x = 14; x < 500; x += 10 + R() * 8) { g.fillStyle = `hsl(${R() * 360},${50 + R() * 40}%,${40 + R() * 30}%)`; g.fillRect(x0 + x, y + 60 - (20 + R() * 35), 7 + R() * 6, 20 + R() * 35); }
      }
      g.fillStyle = 'rgba(40,35,35,0.85)'; g.fillRect(x0 + 300, 380, 200, 132);                          // counter
      for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(30,25,25,0.7)'; const px = x0 + 60 + R() * 380; g.beginPath(); g.ellipse(px, 330, 22, 28, 0, 0, 7); g.fill(); g.fillRect(px - 26, 350, 52, 162); }  // people
    }
  });
}
function signTex(text, fg, bg, glow, vertical = false, font = '800 {s}px "Helvetica Neue", Arial, sans-serif') {
  const W = vertical ? 256 : 1024, H = vertical ? 1024 : 256;
  return canvasTex(W, H, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.lineWidth = 6; g.globalAlpha = 0.8; g.strokeRect(12, 12, W - 24, H - 24); g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const draw = () => { if (vertical) { const st = (H - 60) / text.length; [...text].forEach((c, i) => g.fillText(c, W / 2, 30 + st * (i + 0.5))); } else g.fillText(text, W / 2, H / 2 + 4); };
    const size = vertical ? Math.min(190, (H - 60) / text.length * 0.92) : Math.min(170, 1700 / text.length);
    g.font = font.replace('{s}', Math.round(size));
    if (glow) for (const [b, a] of [[30, 0.55], [10, 0.9]]) { g.shadowColor = glow; g.shadowBlur = b; g.globalAlpha = a; g.fillStyle = fg; draw(); }
    g.shadowBlur = 0; g.globalAlpha = 1; g.fillStyle = glow ? '#ffffff' : fg; if (glow) { g.globalAlpha = 0.85; } draw();
    if (glow) { g.globalAlpha = 0.6; g.fillStyle = fg; draw(); }
  });
}
function stripeTex(a, b) { return canvasTex(256, 64, (g) => { for (let x = 0; x < 256; x += 32) { g.fillStyle = (x / 32) % 2 ? b : a; g.fillRect(x, 0, 32, 64); } g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 54, 256, 10); }); }
function leafTex(seed, cols) {
  const R = rng(seed);
  const t = canvasTex(512, 512, (c) => {
    const fork = (x, y, len, a, lv) => { const ex = x + Math.sin(a) * len, ey = y - Math.cos(a) * len;
      c.beginPath(); c.strokeStyle = '#3d3424'; c.lineWidth = lv * 1.4; c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      if (lv > 1) { for (const d of [-1, 0, 1]) fork(ex, ey, len * 0.64, a + (d + R() - 0.5) * 0.7, lv - 1); return; }
      for (let i = 0; i < 90; i++) { const r = Math.sqrt(R()) * 60, b = R() * 6.28; c.fillStyle = cols[Math.floor(R() * cols.length)];
        c.beginPath(); c.ellipse(ex + r * Math.sin(b), ey + r * Math.cos(b), 2 + R() * 4, 5 + R() * 8, R() * 3.14, 0, 7); c.fill(); } };
    for (const d of [-1, 0, 1]) fork(256, 460, 115, d * 0.55, 4);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function vendingTex(main) {
  return canvasTex(512, 1024, (g) => {
    const R = rng(main.length * 13);
    g.fillStyle = main; g.fillRect(0, 0, 512, 1024);
    g.fillStyle = '#f4f7fa'; g.fillRect(30, 60, 452, 560);                                   // the lit display
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
      const x = 46 + c * 54, y = 90 + r * 132, hue = Math.floor(R() * 360);
      g.fillStyle = `hsl(${hue},75%,50%)`; g.beginPath(); g.roundRect(x, y, 38, 86, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 6, y + 10, 6, 60);
      g.fillStyle = `hsl(${hue},60%,85%)`; g.fillRect(x + 4, y + 30, 30, 22);
      g.fillStyle = '#1b1f24'; g.fillRect(x, y + 96, 38, 14); g.fillStyle = r % 2 ? '#2ad15a' : '#ff4b3a'; g.beginPath(); g.arc(x + 19, y + 118, 5, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(30, 620); g.lineTo(200, 60); g.lineTo(280, 60); g.lineTo(110, 620); g.fill();
    g.fillStyle = '#20252b'; g.fillRect(70, 700, 120, 40); g.fillRect(320, 680, 110, 150); g.fillStyle = '#111'; g.fillRect(60, 880, 392, 90);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '800 54px "Helvetica Neue", Arial'; g.fillText('COLD DRINKS', 70, 655);
  });
}

// ---------- the builder: unit shapes placed by matrix, merged per material ----------
const U = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6), plane: new THREE.PlaneGeometry(1, 1), sph: new THREE.SphereGeometry(1, 20, 14) };
const roundCache = new Map();
function worldUV(g, s) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    if (ny > 0.7) uv.setXY(i, p.getX(i) / s, p.getZ(i) / s); else if (nx > nz) uv.setXY(i, p.getZ(i) / s, p.getY(i) / s); else uv.setXY(i, p.getX(i) / s, p.getY(i) / s);
  }
}
class Builder {
  constructor() { this.parts = new Map(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); }
  add(geo, mat, matrix, metric = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups(); g.applyMatrix4(matrix); if (metric) worldUV(g, metric);
    if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(g);
  }
  place(geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, metric = 0) {
    this.q.setFromEuler(this.e.set(rx, ry, rz)); this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(sx, sy, sz)); this.add(geo, mat, this.m, metric);
  }
  box(mat, x, y, z, w, h, d, o = {}) { this.place(U.box, mat, x, y, z, w, h, d, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, o.metric ?? 0); }
  rbox(mat, x, y, z, w, h, d, r, o = {}) { const k = [w, h, d, r].join('/'); if (!roundCache.has(k)) roundCache.set(k, new RoundedBoxGeometry(w, h, d, 2, r));
    this.place(roundCache.get(k), mat, x, y, z, 1, 1, 1, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, o.metric ?? 0); }
  rod(mat, ax, ay, az, bx, by, bz, r, six = false) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), v = b.clone().sub(a), L = v.length();
    this.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); this.m.compose(a.add(b).multiplyScalar(0.5), this.q, new THREE.Vector3(r, L, r)); this.add(six ? U.cyl6 : U.cyl, mat, this.m);
  }
  quad(mat, x, y, z, w, h, ry, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    const g = U.plane.clone(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    this.place(g, mat, x, y, z, w, h, 1, 0, ry, 0);
  }
  ball(mat, x, y, z, sx, sy, sz) { this.place(U.sph, mat, x, y, z, sx, sy, sz); }
  build(scene) {
    for (const [mat, gs] of this.parts) { const mesh = new THREE.Mesh(mergeGeometries(gs), mat); mesh.castShadow = !mat.transparent && !mat.userData.noShadow; mesh.receiveShadow = true; scene.add(mesh); }
  }
}

export class World {
  constructor(scene, TEX) {
    this.scene = scene; this.TEX = TEX; this.lights = []; this.glow = [];
    const B = this.B = new Builder();
    const pbr = (id, color, o = {}) => new THREE.MeshStandardMaterial({ map: TEX[id].diff, normalMap: TEX[id].nor, roughnessMap: TEX[id].rough, color, roughness: o.rough ?? 1, metalness: o.metal ?? 0, normalScale: new THREE.Vector2(o.n ?? 1, o.n ?? 1) });
    const paint = (color, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    const glowMat = (map, color = 0xffffff, kind = 'power', base = 1, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: color, emissiveIntensity: 0, roughness: 0.5, color: extra.color ?? 0x222222, ...extra.o }); if (!map) m.color.set(extra.color ?? 0x111111); m.userData.noShadow = true; this.glow.push([m, kind, base]); return m; };
    const M = this.M = {
      walls: [pbr('plastered_wall_04', 0xc9bfae), pbr('plastered_wall_04', 0x9aa7ad), pbr('beige_wall_001', 0xd4c4ae), pbr('concrete_wall_008', 0xb5afa4), pbr('brick_wall_001', 0xb08a78, { n: 1.2 }), pbr('beige_wall_001', 0xb8a492), pbr('concrete_wall_008', 0x989088)].map((m) => weather(m)),
      tile: weather(pbr('plastered_wall_04', 0x8e8a86)),
      curb: weather(pbr('concrete_floor_worn_001', 0xc9c6c0)), pave: weather(pbr('concrete_pavement_02', 0xb8b4ae), 0.6),
      alu: paint(0xa9adb2, 0.35, 0.8), dark: paint(0x22252a, 0.55, 0.2), black: paint(0x0c0d0f, 0.6), white: paint(0xe9e9e4, 0.45), ivory: paint(0xe2dccb, 0.6),
      pole: weather(pbr('concrete_floor_worn_001', 0x9a968e)), steel: paint(0x6d6f72, 0.45, 0.6), wire: paint(0x16171a, 0.6), insul: paint(0xb9bcae, 0.35),
      rust: weather(pbr('rusty_metal_04', 0xaa9a90, { metal: 0.3 })), shutter: weather(pbr('painted_metal_shutter', 0xd8d8d4, { metal: 0.4 })), iron: weather(pbr('corrugated_iron', 0xb0b0aa, { metal: 0.5 })),
      glass: new THREE.MeshStandardMaterial({ color: 0x0b1218, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.42, envMapIntensity: 1.4 }),
      ac: paint(0xdcdcd4, 0.5, 0.1), grille: paint(0x3a3c40, 0.7, 0.3), wood: paint(0x5a3a26, 0.7),
      frosted: new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.7 }),
      pot: paint(0xa65a3a, 0.85), styro: paint(0xf1f1ec, 0.9), soil: paint(0x2a1f17, 1),
      orange: paint(0xff6a14, 0.45, 0.1), mirror: new THREE.MeshStandardMaterial({ color: 0xdfe8f0, roughness: 0.02, metalness: 1 }),
    };
    M.glass.userData.noShadow = true; M.frosted.userData.noShadow = true;
    this.laundry = [0xe8e2d6, 0x8fb3d9, 0xd98f8f, 0xf2d27a, 0x9fcf9a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    const rooms = roomAtlas(), shops = shopAtlas();
    M.roomA = glowMat(rooms, 0xffffff, 'winA', 0.7); M.roomB = glowMat(rooms, 0xffffff, 'winB', 0.7);
    M.roomOff = new THREE.MeshStandardMaterial({ map: rooms, color: 0x15171c, roughness: 0.9 });
    M.panel = glowMat(null, 0xfff0d8, 'power', 2.2, { color: 0xffffff }); M.panelCool = glowMat(null, 0xf0f6ff, 'power', 2.8, { color: 0xffffff });
    M.roomWall = paint(0xd9d2c4, 0.8); M.person = paint(0x2a2a30, 0.8); M.skin = paint(0xc89a7a, 0.6);
    this.goods = ['#d8342a', '#f2c230', '#2f7fd0', '#3aa35a', '#f08a2a', '#e8e4da', '#7a4ac0', '#20262e', '#ff7aa8', '#8a5a3a'].map((c) => paint(c, 0.45, 0));
    M.lamp = glowMat(null, 0xfff1d6, 'power', 40, { color: 0xffffff });
    M.bulb = glowMat(null, 0xffc77a, 'power', 25, { color: 0xffffff });

    this.sky();
    this.street();
    const R = rng(4242);
    for (const s of [-1, 1]) { let z = s < 0 ? -7 : -9.5, i = 0; while (z < 78) { const w = 5 + R() * 4.2; this.building(s, z, w, Math.floor(R() * 1e6), i, R); z += w; i++; } }
    this.skyline(R);
    this.poles(R);
    this.lamps();
    this.signs();
    this.vending();
    this.props(R);
    B.build(scene);
  }

  // ---------- sky: three photographed skies (dusk, night, dawn) crossfaded through the film ----------
  sky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { dusk: { value: null }, night: { value: null }, dawn: { value: null }, w: { value: new THREE.Vector3(1, 0, 0) }, gain: { value: 1 }, rot: { value: new THREE.Vector3() }, flash: { value: 0 }, glow: { value: new THREE.Color() } },
      vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        uniform sampler2D dusk, night, dawn; uniform vec3 w, rot, glow; uniform float gain, flash; varying vec3 vD;
        vec3 pano(sampler2D t, vec3 d, float r){ float u = atan(d.z, d.x) / 6.2831853 + .5 + r; float v = asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5; return texture2D(t, vec2(u, max(v, .502))).rgb; }
        void main(){
          vec3 d = normalize(vD);
          vec3 c = vec3(0.);
          if (w.x > 0.) c += w.x * pano(dusk, d, rot.x);
          if (w.y > 0.) c += w.y * pano(night, d, rot.y);
          if (w.z > 0.) c += w.z * pano(dawn, d, rot.z);
          c = min(c * gain, vec3(4.)) + glow * (1. - smoothstep(0., .5, d.y)) + vec3(.7, .75, 1.) * flash * 2.;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 32), this.skyMat);
    this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = -100;
    this.skyMesh.onBeforeRender = (r, s, cam) => { this.skyMesh.position.setFromMatrixPosition(cam.matrixWorld); this.skyMesh.updateMatrixWorld(); };
    this.scene.add(this.skyMesh);
  }

  // ---------- kerbs, pavements, drains, manhole ----------
  street() {
    const { B, M } = this;
    for (const s of [-1, 1]) {
      B.box(M.curb, s * (ROAD + 0.09), 0.08, 40, 0.18, 0.16, 100, { metric: 1.2 });
      B.box(M.pave, s * (ROAD + 0.18 + (WALK - ROAD - 0.18) / 2), 0.07, 40, WALK - ROAD - 0.18, 0.14, 100, { metric: 1.6 });
      for (let z = 2; z < 70; z += 7.5) { B.box(M.steel, s * (ROAD - 0.2), 0.004, z, 0.32, 0.01, 0.8); for (let k = 0; k < 9; k++) B.box(M.black, s * (ROAD - 0.2), 0.008, z - 0.36 + k * 0.09, 0.26, 0.004, 0.035); }
    }
  }

  // ---------- one building, with its shop ----------
  building(s, z0, w, seed, idx, R) {
    const { B, M } = this; const r = rng(seed);
    const near = z0 < 45;
    const floors = near ? 2 + Math.floor(r() * 3) : 4 + Math.floor(r() * 5);
    const shopH = 3.6, fh = 3.0, H = shopH + floors * fh, depth = 12, zc = z0 + w / 2;
    const wall = M.walls[Math.floor(r() * M.walls.length)];
    const X = (d) => s * (WALK + d);                 // d metres back from the building line
    const ry = s < 0 ? Math.PI / 2 : -Math.PI / 2;    // faces the street
    // body, set back 0.28 so the windows sit in real openings
    B.box(wall, X(0.28 + depth / 2), (H + shopH - 0.6) / 2, zc, depth, H - shopH + 0.6, w - 0.02, { metric: 2.4 });
    // parapet and coping
    B.box(wall, X(0.14), H + 0.35, zc, 0.28, 0.7, w - 0.02, { metric: 2.4 });
    B.box(M.alu, X(0.1), H + 0.72, zc, 0.36, 0.05, w);
    // ---- shop ----
    const kinds = ['glass', 'glass', 'shutter', 'noren', 'konbini', 'glass'];
    const kind = kinds[Math.floor(r() * kinds.length)];
    const ow = w - 0.8, oz = zc;
    for (const e of [-1, 1]) B.box(M.tile, X(0.14), shopH / 2, zc + e * (w / 2 - 0.2), 0.28, shopH, 0.4, { metric: 0.6 });
    B.box(wall, X(0.14), 3.25, zc, 0.28, 0.7, w - 0.4, { metric: 2.4 });
    if (kind === 'shutter') {
      B.box(M.shutter, X(0.2), 1.45, oz, 0.04, 2.9, ow, { metric: 1.5 });
      B.box(M.steel, X(0.12), 2.92, oz, 0.22, 0.3, ow);
      B.box(wall, X(0.28 + depth / 2), 1.5, zc, depth, 3.0, w - 0.02);
    } else {
      // a real room behind the glass: floor, walls, ceiling lights, shelves of goods, a counter
      const deep = 4.4, zA = z0 + 0.3, zB = z0 + w - 0.3, wz = zB - zA;
      const konbini = kind === 'konbini', izakaya = kind === 'noren';
      const floorM = konbini ? M.white : izakaya ? M.wood : M.ivory, wallM = izakaya ? M.wood : konbini ? M.white : M.roomWall;
      B.box(floorM, X(0.28 + deep / 2), 0.03, zc, deep, 0.06, wz);
      B.box(wallM, X(0.28 + deep + 0.05), 1.5, zc, 0.1, 3.0, wz);
      for (const e of [zA - 0.05, zB + 0.05]) B.box(wallM, X(0.28 + deep / 2), 1.5, e, deep, 3.0, 0.1);
      B.box(M.ivory, X(0.28 + deep / 2), 3.0, zc, deep, 0.06, wz);
      for (let px = 0.8; px < deep; px += 1.3) for (let pz = zA + 0.7; pz < zB - 0.3; pz += 1.6) B.box(konbini ? M.panelCool : M.panel, X(0.28 + px), 2.965, pz, 0.35, 0.02, 1.2);
      const rows = izakaya ? [] : konbini ? [1.4, 2.6, deep - 0.25] : [1.7, deep - 0.25];
      for (const dx of rows) {
        const back = dx > deep - 0.5;
        const sh = back ? 2.1 : 1.5, d = back ? 0.4 : 0.6;
        for (const e of [zA + 0.4, zB - 0.4 - (back ? 0 : 0.8)]) B.box(M.steel, X(0.28 + dx), sh / 2, e, d, sh, 0.04);
        const za = zA + 0.4, zb = zB - 0.4 - (back ? 0 : 0.8);
        for (let k = 0; k < (back ? 5 : 4); k++) {
          const y = 0.15 + k * (sh - 0.2) / (back ? 5 : 4);
          B.box(M.ivory, X(0.28 + dx), y, (za + zb) / 2, d, 0.025, zb - za);
          for (const side of back ? [-1] : [-1, 1]) {
            let z = za + 0.03;
            while (z < zb - 0.08) { const iw = 0.05 + r() * 0.1, ih = 0.08 + r() * 0.22; B.box(this.goods[Math.floor(r() * this.goods.length)], X(0.28 + dx + side * d * 0.22), y + 0.013 + ih / 2, z + iw / 2, d * 0.4, ih, iw * 0.9); z += iw + 0.01; }
          }
        }
      }
      if (izakaya) { B.box(M.wood, X(0.28 + 2.6), 0.55, zc, 0.6, 1.1, wz - 1.2); for (let k = 0; k < 5; k++) { const sz = zA + 0.8 + k * (wz - 1.6) / 4; B.place(U.cyl, M.dark, X(0.28 + 1.9), 0.38, sz, 0.18, 0.76, 0.18); } B.box(M.ivory, X(0.28 + 3.1), 1.55, zc, 0.04, 0.7, wz - 1.5); }
      else B.box(M.dark, X(0.28 + 0.9), 0.5, zB - 0.6, 0.6, 1.0, 1.1);
      for (let k = 0; k < 2; k++) if (!izakaya && r() < 0.7) { const pz = zA + 0.8 + r() * (wz - 1.6), px = 0.28 + 1.0 + r() * 2.2; B.place(U.cyl, M.person, X(px), 0.55, pz, 0.17, 1.1, 0.17); B.ball(M.person, X(px), 1.35, pz, 0.21, 0.24, 0.21); B.ball(M.skin, X(px), 1.62, pz, 0.11, 0.13, 0.11); }
      this.lights.push({ pos: new THREE.Vector3(X(0.28 + deep * 0.45), 2.6, zc), color: konbini ? 0xf2f6ff : izakaya ? 0xffc890 : 0xffe4c0, power: konbini ? 5 : 3, kind: 'power', range: 7 });      B.quad(M.glass, X(0.1), 1.5, oz, ow, 2.8, ry);
      for (let k = 0; k <= Math.round(ow / 1.3); k++) B.box(M.alu, X(0.1), 1.45, oz - ow / 2 + k * ow / Math.round(ow / 1.3), 0.06, 2.9, 0.05);
      B.box(M.alu, X(0.1), 2.88, oz, 0.08, 0.05, ow); B.box(M.alu, X(0.1), 0.25, oz, 0.08, 0.5, ow);
      if (kind === 'noren') {
        const nt = signTex('  '.padEnd(1), '#ffffff', '#1d2a4a', null);
        const nm = new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (g) => { g.fillStyle = '#1b2846'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#f5efe0'; g.font = '800 120px "Helvetica Neue", Arial'; g.textAlign = 'center'; g.fillText('SAKE', 256, 170); g.fillStyle = 'rgba(0,0,0,0.4)'; for (let x = 170; x < 512; x += 170) g.fillRect(x - 3, 0, 6, 256); }), side: THREE.DoubleSide, roughness: 0.9 });
        B.quad(nm, X(-0.05), 2.45, oz, Math.min(2.6, ow), 0.75, ry);
        for (let k = 0; k < 3; k++) { const lz = oz - 1.2 + k * 1.2; this.lantern(X(-0.45), 2.95, lz); }
      }
    }
    // signboard on the fascia
    const names = ['RAMEN', 'BOOKS', 'LAUNDRY', 'FLOWERS', 'PHARMACY', 'SUSHI', 'RECORDS', 'BAKERY', 'TEA', 'IZAKAYA', 'GAMES', 'CURRY', 'BARBER', 'TOFU'];
    const pal = [['#fff7e8', '#c8321e'], ['#16324f', '#ffe9b0'], ['#ffffff', '#1d6b3a'], ['#2b1d16', '#ffcf6a'], ['#ffffff', '#1849a8']];
    const [bg, fg] = pal[Math.floor(r() * pal.length)];
    const word = kind === 'konbini' ? 'MART 24' : kind === 'noren' ? 'IZAKAYA' : names[Math.floor(r() * names.length)];
    const sm = glowMat0(this, signTex(word, fg, bg, null), 0.45);
    const sw = Math.min(w - 1.0, 1.6 + word.length * 0.28);
    B.box(M.dark, X(-0.02), 3.25, zc, 0.14, 0.62, sw + 0.08);
    B.quad(sm, X(-0.095), 3.25, zc, sw, 0.55, ry);
    if (kind === 'konbini') { const st = glowMat0(this, stripeTex('#2a9d4a', '#ffffff'), 0.7); B.quad(st, X(0.0), 2.98, zc, w - 0.5, 0.12, ry); }
    // awning
    if (kind !== 'konbini' && r() < 0.65) {
      const cols = [['#c8321e', '#f2e8d8'], ['#1f5c8a', '#eef2f4'], ['#2f6b3a', '#f1eadc'], ['#d98a1f', '#3a2a1f'], ['#7a2c5e', '#f4e6ee']][Math.floor(r() * 5)];
      const am = new THREE.MeshStandardMaterial({ map: stripeTex(cols[0], cols[1]), roughness: 0.8, side: THREE.DoubleSide });
      am.map.repeat.set(w / 2.0, 1);
      B.place(U.box, am, X(-0.55), 2.78, zc, 1.2, 0.03, w - 0.6, 0, 0, s * 0.33);
      B.place(U.plane, am, X(-1.12), 2.58, zc, w - 0.6, 0.22, 1, 0, ry, 0);
    }
    // ---- upper floors ----
    const cols = Math.max(2, Math.round((w - 0.6) / 2.0)), cw = (w - 0.4) / cols;
    const ww = Math.min(1.5, cw - 0.55), wh = 1.45, sill = 0.85;
    const apartment = r() < 0.55, balconies = apartment && r() < 0.6;
    for (let f = 0; f < floors; f++) {
      const y0 = shopH + f * fh;
      B.box(wall, X(0.14), y0 + sill / 2, zc, 0.28, sill, w - 0.02, { metric: 2.4 });
      B.box(wall, X(0.14), y0 + (sill + wh + fh) / 2, zc, 0.28, fh - sill - wh, w - 0.02, { metric: 2.4 });
      for (let c = 0; c <= cols; c++) {
        const zl = c === 0 ? z0 + 0.01 : zc - (w - 0.4) / 2 + (c - 0.5) * cw + ww / 2, zr = c === cols ? z0 + w - 0.01 : zc - (w - 0.4) / 2 + (c + 0.5) * cw - ww / 2;
        if (zr > zl) B.box(wall, X(0.14), y0 + sill + wh / 2, (zl + zr) / 2, 0.28, wh, zr - zl, { metric: 2.4 });
      }
      for (let c = 0; c < cols; c++) {
        const wz = zc - (w - 0.4) / 2 + (c + 0.5) * cw, wy = y0 + sill + wh / 2;
        const lit = r(); const tile = Math.floor(r() * 8);
        B.quad(lit < 0.3 ? M.roomA : lit < 0.62 ? M.roomB : M.roomOff, X(0.275), wy, wz, ww, wh, ry, tile / 8, (tile + 1) / 8, 0.1, 0.9);
        B.quad(M.glass, X(0.16), wy, wz, ww, wh, ry);
        B.box(M.alu, X(0.15), wy + wh / 2, wz, 0.07, 0.05, ww + 0.05); B.box(M.alu, X(0.15), wy - wh / 2, wz, 0.07, 0.05, ww + 0.05);
        B.box(M.alu, X(0.15), wy, wz - ww / 2, 0.07, wh, 0.05); B.box(M.alu, X(0.15), wy, wz + ww / 2, 0.07, wh, 0.05); B.box(M.alu, X(0.15), wy, wz + (r() < 0.5 ? 0.06 : -0.06), 0.06, wh, 0.04);
        B.box(M.ivory, X(-0.04), y0 + sill - 0.03, wz, 0.12, 0.06, ww + 0.2);
        if (balconies) {
          B.box(M.curb, X(-0.45), y0 - 0.02, wz, 0.9, 0.14, cw - 0.1);
          B.box(M.frosted, X(-0.86), y0 + 0.5, wz, 0.03, 0.8, cw - 0.14);
          B.box(M.alu, X(-0.86), y0 + 0.94, wz, 0.05, 0.05, cw - 0.1);
          for (const e of [-1, 1]) B.box(M.alu, X(-0.86), y0 + 0.47, wz + e * (cw / 2 - 0.08), 0.04, 0.94, 0.04);
          if (r() < 0.4) { for (let k = 0; k < 4; k++) B.box(this.laundry[Math.floor(r() * this.laundry.length)], X(-0.65), y0 + 1.75, wz - 0.5 + k * 0.32, 0.01, 0.55, 0.26); B.rod(M.steel, X(-0.65), y0 + 2.05, wz - 0.7, X(-0.65), y0 + 2.05, wz + 0.7, 0.012); }
        } else if (r() < 0.35) {
          const ay = y0 + 0.35; B.rbox(M.ac, X(-0.18), ay, wz + (r() < 0.5 ? -0.5 : 0.5), 0.3, 0.55, 0.75, 0.025);
          B.place(U.cyl, M.grille, X(-0.335), ay, wz + 0.0, 0.2, 0.01, 0.2, 0, 0, Math.PI / 2);
        }
      }
      // floor band
      B.box(M.ivory, X(-0.01), y0 - 0.05, zc, 0.06, 0.1, w - 0.02);
    }
    // drainpipe down one edge, meter boxes near the ground
    const pz = z0 + 0.25;
    B.rod(M.steel, X(-0.08), 0.15, pz, X(-0.08), H + 0.5, pz, 0.045);
    for (let k = 0; k < Math.floor(H / 2); k++) B.box(M.steel, X(-0.03), 1 + k * 2, pz, 0.1, 0.05, 0.12);
    if (r() < 0.6) { B.rbox(M.ivory, X(-0.08), 1.4, z0 + 0.6, 0.16, 0.4, 0.3, 0.02); B.rbox(M.grille, X(-0.08), 0.9, z0 + 0.6, 0.12, 0.3, 0.22, 0.02); }
    // roof: tank, condensers, antenna
    if (r() < 0.6) { B.place(U.cyl, M.ac, X(4 + r() * 3), H + 0.95, zc, 0.6, 1.3, 0.6); for (let k = 0; k < 4; k++) B.rod(M.steel, X(3.6 + r() * 3), H, zc - 0.5 + k * 0.3, X(3.6 + r() * 3), H + 0.3, zc - 0.5 + k * 0.3, 0.03, true); }
    for (let k = 0; k < 3; k++) if (r() < 0.5) B.rbox(M.ac, X(1.2 + k * 1.1), H + 0.3, zc + (r() - 0.5) * (w - 1.5), 0.75, 0.6, 0.3, 0.03);
    if (r() < 0.45) { const ax = X(2 + r() * 4); B.rod(M.steel, ax, H, zc, ax, H + 2.6, zc, 0.025); for (let k = 0; k < 5; k++) B.rod(M.steel, ax, H + 2 + k * 0.1, zc - 0.5 + k * 0.05, ax, H + 2 + k * 0.1, zc + 0.5 - k * 0.05, 0.008); }
  }

  skyline(R) {
    const { B } = this;
    const mats = [0x8f8a85, 0x7a8088, 0x9a9088].map((c) => distantMaterial(this.TEX, c));
    for (let i = 0; i < 14; i++) {
      const h = 22 + R() * 34, w = 7 + R() * 9, d = 9;
      B.box(mats[i % 3], -42 + i * 6.6 + R() * 2, h / 2, 82 + R() * 30, w, h, d, { metric: 3 });
      if (R() < 0.6) { const m = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2010, emissiveIntensity: 0 }); this.glow.push([m, 'power', 12]); B.ball(m, -42 + i * 6.6, h + 0.3, 82, 0.15, 0.15, 0.15); }
    }
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const h = 16 + R() * 26; B.box(mats[k % 3], s * (WALK + 16 + R() * 10), h / 2, 5 + k * 13, 10, h, 11, { metric: 3 }); }
  }

  // ---------- utility poles and the cables between them ----------
  poles(R) {
    const { B, M } = this;
    const tops = { '-1': [], '1': [] };
    for (const s of [-1, 1]) for (let z = s < 0 ? 4 : 13; z < 85; z += 18 + R() * 4) {
      const x = s * (ROAD + 0.42), h = 9 + R() * 1.2;
      B.rod(M.pole, x, 0, z, x, h, z, 0.15, false);
      B.box(M.steel, x - s * 0.3, h - 0.25, z, 2.2, 0.1, 0.09);
      B.box(M.steel, x - s * 0.1, h - 1.6, z, 1.6, 0.09, 0.09);
      for (const e of [-0.95, -0.3, 0.35, 0.95]) B.rod(M.insul, x - s * 0.3 + e, h - 0.2, z, x - s * 0.3 + e, h + 0.02, z, 0.04);
      if (R() < 0.6) { const tx = x + s * 0.45; B.place(U.cyl, M.steel, tx, h - 2.6, z, 0.3, 0.95, 0.3); B.place(U.cyl, M.dark, tx, h - 2.1, z, 0.33, 0.06, 0.33); for (const e of [-0.12, 0.12]) B.rod(M.insul, tx + e, h - 2.05, z, tx + e, h - 1.85, z, 0.035); }
      for (let k = 0; k < 14; k++) B.box(M.steel, x + (k % 2 ? 0.13 : -0.13), 2.2 + k * 0.42, z, 0.24, 0.03, 0.03);
      const plate = new THREE.MeshStandardMaterial({ map: canvasTex(128, 512, (g) => { g.fillStyle = '#1a4aa0'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#fff'; g.font = '700 48px Arial'; g.textAlign = 'center'; ['K', 'O', 'E', 'N', 'J', 'I'].forEach((c, i) => g.fillText(c, 64, 70 + i * 72)); g.font = '700 30px Arial'; g.fillText((z | 0) + '', 64, 495); }), roughness: 0.5 });
      B.quad(plate, x - s * 0.155, 2.6, z, 0.18, 0.7, s < 0 ? Math.PI / 2 : -Math.PI / 2);
      tops[s].push([x, h, z]);
    }
    const span = (a, b, dx, dy, sag, r) => { const n = 12; let p = null; for (let k = 0; k <= n; k++) { const u = k / n; const q = [a[0] + dx + (b[0] - a[0]) * u, a[1] + dy + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; if (p) this.B.rod(M.wire, ...p, ...q, r, true); p = q; } };
    for (const s of [-1, 1]) { const t = tops[s]; for (let i = 0; i < t.length - 1; i++) for (const [dx, dy, sg, rr] of [[-s * 1.25, 0, 0.55, 0.014], [-s * 0.6, 0, 0.6, 0.013], [s * 0.05, 0, 0.58, 0.014], [s * 0.65, 0, 0.62, 0.013], [0, -1.4, 0.75, 0.03], [s * 0.2, -2.0, 0.8, 0.022], [-s * 0.25, -3.1, 0.9, 0.03]]) span(t[i], t[i + 1], dx, dy, sg, rr); }
    for (let i = 0; i < Math.min(tops['-1'].length, tops['1'].length); i += 1) { const a = tops['-1'][i], b = tops['1'][i]; span(a, b, 0.1, -1.6, 0.6, 0.016); span(a, [b[0], b[1], b[2]], 0.1, -2.4, 0.7, 0.02); }
  }

  lamps() {
    const { B, M } = this;
    for (const L of LAMPS) {
      const s = Math.sign(L.x), bx = s * (ROAD + 0.25);
      B.rod(M.steel, bx, 0, L.z, bx, L.y + 0.3, L.z, 0.075);
      B.rod(M.steel, bx, L.y + 0.3, L.z, L.x + s * 0.25, L.y + 0.12, L.z, 0.04);
      B.rbox(M.dark, L.x, L.y + 0.05, L.z, 0.7, 0.14, 0.32, 0.05);
      B.box(M.lamp, L.x, L.y - 0.025, L.z, 0.6, 0.02, 0.24);
    }
  }

  // ---------- neon signs sticking out from the walls ----------
  signs() {
    const { B, M } = this;
    const list = [[1, NEON_AT.z, NEON_AT.y, 'NOODLES', '#ff5fb8', 'neon'], [-1, 11.5, 5.2, 'KARAOKE', '#b49bff', 'power'], [1, 17.5, 6.6, 'HOTEL', '#ffc86a', 'power'],
      [-1, 23, 4.9, 'BAR', '#6ff2ff', 'power'], [1, 29, 5.4, 'CAFE', '#ff8fd0', 'power'], [-1, 36, 6.0, '24H', '#8dff8a', 'power'], [1, 41, 5.0, 'SNACK', '#ffb36a', 'power']];
    for (const [s, z, y, word, col, kind] of list) {
      const len = Math.max(1.6, word.length * 0.42), x = s * (WALK - 0.62);
      const tex = signTex(word, col, '#0a0910', col, true);
      const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.4 }); m.userData.noShadow = true;
      this.glow.push([m, kind, 2.6]);
      B.rbox(M.black, x, y, z, 0.62, len + 0.12, 0.16, 0.03);
      for (const side of [-1, 1]) B.quad(m, x, y, z + side * 0.085, 0.56, len, side > 0 ? 0 : Math.PI);
      for (const e of [-0.35, 0.35]) B.rod(M.steel, x + s * 0.3, y + e * len, z, s * WALK, y + e * len, z, 0.02);
      this.lights.push({ pos: new THREE.Vector3(x, y, z), color: new THREE.Color(col).getHex(), power: 3.5, kind });
    }
  }

  vending() {
    const { B, M } = this;
    [['#c8202a', 0], ['#1d5fbf', 1]].forEach(([col, k]) => {
      const z = VENDING.z + (k - 0.5) * 1.0, x = VENDING.x;
      const t = vendingTex(col); const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 }); this.glow.push([m, 'power', 0.2]);
      const body = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2 });
      B.rbox(body, x - 0.02, 0.14 + 0.92, z, 0.72, 1.84, 0.96, 0.04);
      B.quad(m, x + 0.345, 0.14 + 0.92, z, 0.9, 1.78, Math.PI / 2);
      B.box(M.dark, x + 0.36, 0.14 + 0.42, z + 0.22, 0.04, 0.16, 0.22);
      this.lights.push({ pos: new THREE.Vector3(x + 0.8, 1.4, z), color: 0xe8f0ff, power: 0.7, kind: 'power' });
    });
  }

  lantern(x, y, z) {
    const { B, M } = this;
    if (!this.lanternMat) { const t = canvasTex(256, 256, (g) => { g.fillStyle = '#e8321f'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(90,0,0,0.45)'; for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 256, 4); g.fillStyle = '#1b0a06'; g.font = '800 90px "Helvetica Neue"'; g.textAlign = 'center'; g.fillText('O', 128, 160); });
      this.lanternMat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.8 }); this.lanternMat.userData.noShadow = true; this.glow.push([this.lanternMat, 'power', 1.3]); }
    B.ball(this.lanternMat, x, y - 0.32, z, 0.22, 0.3, 0.22);
    B.place(U.cyl, M.black, x, y - 0.05, z, 0.12, 0.05, 0.12); B.place(U.cyl, M.black, x, y - 0.6, z, 0.12, 0.05, 0.12);
    B.rod(M.black, x, y - 0.03, z, x, y + 0.25, z, 0.006);
    this.lights.push({ pos: new THREE.Vector3(x, y - 0.32, z), color: 0xff5530, power: 0.6, kind: 'power' });
  }

  // ---------- street things ----------
  props(R) {
    const { B, M } = this;
    // plants: cut-out leaf cards in terracotta pots and styrofoam boxes along the walls
    const leaves = [leafTex(3, ['#5c8a3a', '#3f6a2c', '#6f9a44', '#2f5a2a', '#88a84a']), leafTex(5, ['#4f7f3a', '#2e5c35', '#7a9a3f', '#3c6b2f'])].map((map) => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 }); return m; });
    for (let i = 0; i < 26; i++) {
      const s = R() < 0.5 ? -1 : 1, z = 1 + R() * 46, x = s * (WALK - 0.35 - R() * 0.25), h = 0.6 + R() * 1.1;
      if (Math.abs(z - VENDING.z) < 1.4 && s < 0) continue;
      if (R() < 0.6) B.place(U.cyl, M.pot, x, 0.14 + 0.18, z, 0.2, 0.36, 0.2); else B.rbox(M.styro, x, 0.14 + 0.15, z, 0.45, 0.3, 0.35, 0.02);
      const lm = leaves[i % 2];
      for (let k = 0; k < 4; k++) B.place(U.plane, lm, x, 0.4 + h / 2, z, h * 0.9, h, 1, 0, k * Math.PI / 4 + R(), 0);
    }
    // bicycles parked against the left wall
    const frames = [M.white, new THREE.MeshStandardMaterial({ color: 0x2c6bd6, roughness: 0.35, metalness: 0.3 }), new THREE.MeshStandardMaterial({ color: 0xc8322a, roughness: 0.35, metalness: 0.3 })], tyre = M.black;
    for (let i = 0; i < 4; i++) {
      const f = frames[i % 3], g = new THREE.Group();
      const tor = new THREE.TorusGeometry(0.32, 0.022, 10, 36);
      for (const dz of [-0.5, 0.5]) { const m = new THREE.Mesh(tor, tyre); m.position.set(0, 0.34, dz); m.rotation.y = Math.PI / 2; g.add(m); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.005, 24), new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 1, roughness: 0.3, transparent: true, opacity: 0.25 })); hub.rotation.z = Math.PI / 2; hub.position.set(0, 0.34, dz); g.add(hub); }
      const P = (y, z) => new THREE.Vector3(0, y, z);
      const tube = (a, b, r = 0.018) => { const v = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 8), f); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); };
      tube(P(0.34, -0.5), P(0.66, -0.12)); tube(P(0.66, -0.12), P(0.34, 0.02)); tube(P(0.34, 0.02), P(0.34, -0.5)); tube(P(0.66, -0.12), P(0.7, 0.36)); tube(P(0.34, 0.02), P(0.7, 0.36)); tube(P(0.7, 0.36), P(0.34, 0.5)); tube(P(0.7, 0.36), P(0.95, 0.4));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 8), M.dark); bar.position.set(0, 0.96, 0.4); bar.rotation.z = Math.PI / 2; g.add(bar);
      const seat = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.05, 0.24, 2, 0.02), tyre); seat.position.set(0, 0.72, -0.14); g.add(seat);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.26), M.steel); basket.position.set(0, 0.92, 0.6); g.add(basket);
      g.position.set(-(WALK - 0.8), 0.14, 6.4 + i * 0.62); g.rotation.y = Math.PI / 2 - 0.3 + 0.07 * i; g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); this.scene.add(g);
    }
    // the corner mirror
    const mx = ROAD + 0.32, mz = 15;
    B.rod(M.orange, mx, 0, mz, mx, 3.0, mz, 0.04);
    B.place(new THREE.TorusGeometry(0.4, 0.05, 10, 40), M.orange, mx, 3.1, mz, 1, 1, 1, 0, -2.4, 0);
    B.place(new THREE.SphereGeometry(0.4, 32, 12, 0, Math.PI * 2, 0, 0.5), M.mirror, mx, 3.1, mz, 1, 1, 1, Math.PI / 2, 0, 0.85);
    // traffic cones and a guard rail
    for (const [x, z] of [[-ROAD - 0.35, 14], [-ROAD - 0.35, 14.8], [ROAD + 0.45, 26]]) { B.place(new THREE.ConeGeometry(0.16, 0.6, 20), M.orange, x, 0.14 + 0.33, z, 1, 1, 1); B.place(new THREE.CylinderGeometry(0.117, 0.13, 0.08, 20), M.white, x, 0.14 + 0.34, z, 1, 1, 1); B.box(M.black, x, 0.14 + 0.02, z, 0.38, 0.04, 0.38); }
    for (let z = 18; z < 50; z += 2.0) B.rod(M.white, ROAD + 0.3, 0.14, z, ROAD + 0.3, 0.95, z, 0.03);
    for (const y of [0.55, 0.9]) B.rod(M.white, ROAD + 0.3, y, 18, ROAD + 0.3, y, 48, 0.025);
    // a string of bulbs across the street
    for (const z of [12.5, 27]) { let p = null; for (let k = 0; k <= 24; k++) { const u = k / 24, x = -WALK + 0.3 + u * (2 * WALK - 0.6), y = 6.4 - 1.0 * 4 * u * (1 - u); if (p) B.rod(M.wire, p[0], p[1], z, x, y, z, 0.006, true); if (k % 2) B.ball(M.bulb, x, y - 0.07, z, 0.045, 0.06, 0.045); p = [x, y]; } }
    // the manhole
    const mh = new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (g) => { g.fillStyle = '#3a3a3c'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill(); g.strokeStyle = '#1e1e20'; g.lineWidth = 8; for (let r = 60; r < 250; r += 45) { g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); } for (let a = 0; a < 6.28; a += 0.39) { g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * 240, 256 + Math.sin(a) * 240); g.stroke(); } }), roughness: 0.45, metalness: 0.6, transparent: true, alphaTest: 0.5 });
    B.place(new THREE.CircleGeometry(0.33, 40), mh, 1.1, 0.005, 9.5, 1, 1, 1, -Math.PI / 2, 0, 0);
  }

  update(s) {
    const u = this.skyMat.uniforms; u.flash.value = s.flash;
    const winB = Math.min(1, Math.max(0, (s.windows - 0.12) / 0.4));
    for (const [m, kind, base] of this.glow) {
      const k = kind === 'neon' ? s.neon : kind === 'winA' ? s.power : kind === 'winB' ? winB * s.power : s.power;
      m.emissiveIntensity = base * k;
    }
    FAR_LIT.value = s.power * (0.4 + 0.6 * (1 - s.sky.day));
    WET.value = s.wet;
  }
}
function glowMat0(world, map, base) { const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.5 }); m.userData.noShadow = true; world.glow.push([m, 'power', base]); return m; }