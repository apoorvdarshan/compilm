// fx/lightning_b.js — lightning, take B: ANIME lightning.
//
// Thick, flat, zig-zag bolts drawn like cel animation: a hard white core inside a saturated coloured band with a deeper
// rim (cyan-white before the gold transformation, gold-white after), a tight glow, pointed tips, branching forks and
// impact stars. Everything is "drawn on twos": the shapes change 15 times a second (frame pairs share one drawing,
// and motion-blur sub-frames never straddle two drawings), while their anchor points stay glued to the moving ape.
//
//   2.15–2.55 (tail to ~3.0)  a burst of short arcs crackling around the crystal where the meteor hit
//   power > 0.25 → T.hit      arcs crawling over the ape (along limbs, hopping joint to joint, looping out of the fur,
//                             jumping the gap between arm and body), arcs from his feet/hands to the ground,
//                             big branching bolts from the cloud vortex (~(0,600,30)) to his head, the ground and the
//                             floating debris, arcs from him to the floating cars, sparks, impact stars, ground glows
//   8.4 (T.gold)              a ring of huge gold bolts radiating out of him with the flash
//   two PointLights flash the scene at the strongest strike and around his body
//
// Deterministic: every event is chosen by an integer hash of (family, slot, cycle) over 1/15 s windows; nothing is
// carried between frames. Debris targets come from debris.pose(item, t) (a pure function) when that module is loaded.
import * as THREE from 'three';
import { T, clamp, smooth, state as storyState } from '../story.js';

const RATE = 15;                                         // drawings per second (on twos at 30 fps)
const winOf = (t) => Math.floor(t * RATE + 0.25);        // frames 2k+1 and 2k+2 share a drawing
const winT = (w) => (w + 0.25) / RATE;                   // the time a drawing is "about"
const VORTEX = new THREE.Vector3(0, 600, 30);
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- deterministic hashing
function ih(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x632be5ab, 0x165667b1) ^ Math.imul((c | 0) + 0x5bd1e995, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function rng(seed) {
  let a = (Math.floor(seed * 4294967296) ^ 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const powerAt = (t) => (t >= T.hit ? 0 : storyState(t).power);

// ---------------------------------------------------------------- shaders
const PALETTE = `
vec3 coreCol(float h) { return mix(vec3(0.80, 0.97, 1.00), vec3(1.00, 0.95, 0.78), h); }
vec3 bandCol(float h) { return mix(vec3(0.16, 0.78, 1.00) * 1.0, vec3(1.00, 0.56, 0.06) * 0.74, h); }
vec3 rimCol(float h)  { return mix(vec3(0.03, 0.12, 0.95), vec3(0.95, 0.16, 0.015), h); }
vec3 glowCol(float h) { return mix(vec3(0.12, 0.50, 1.00), vec3(1.00, 0.45, 0.10), h); }
`;

const RIBBON_VS = `
attribute vec3 aPrev;
attribute vec3 aNext;
attribute vec4 aA;      // side, world width, taper (min-px scale), brightness
attribute vec4 aB;      // hue (0 cyan .. 1 gold), depth bias toward the camera (m), u along the stroke, spare
uniform vec2 uRes;
uniform float uWidthK, uMinPx, uPx, uMaxPx;
varying float vSide, vBright, vHue, vU;
vec4 toClip(vec3 p) {
  vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0);
  float d = length(v.xyz);
  v.xyz -= v.xyz / max(d, 1e-3) * min(aB.y, d * 0.5);
  return projectionMatrix * v;
}
void main() {
  vec4 c = toClip(position), a = toClip(aPrev), b = toClip(aNext);
  vSide = aA.x; vBright = aA.w; vHue = aB.x; vU = aB.z;
  if (c.w < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 h = uRes * 0.5;
  vec2 sc = c.xy / c.w * h, sa = a.xy / max(a.w, 0.05) * h, sb = b.xy / max(b.w, 0.05) * h;
  vec2 d1 = sc - sa, d2 = sb - sc;
  if (dot(d1, d1) < 1e-8) d1 = d2;
  if (dot(d2, d2) < 1e-8) d2 = d1;
  d1 = normalize(d1 + 1e-6); d2 = normalize(d2 + 1e-6);
  vec2 tg = d1 + d2;
  tg = dot(tg, tg) < 1e-6 ? d1 : normalize(tg);
  vec2 nrm = vec2(-tg.y, tg.x);
  float mit = 1.0 / max(dot(nrm, vec2(-d1.y, d1.x)), 0.4);
  float px = aA.y * uWidthK * projectionMatrix[1][1] * h.y / c.w;
  px = clamp(px, uMinPx * uPx * aA.z * uWidthK, uMaxPx * uPx * uWidthK);
  c.xy += nrm * aA.x * px * 0.5 * min(mit, 2.5) / h * c.w;
  gl_Position = c;
}
`;

const RIBBON_FS = `
uniform float uLayer, uCore, uBand, uGlow, uRim;
varying float vSide, vBright, vHue, vU;
${PALETTE}
void main() {
  float s = abs(vSide);
  float aa = max(fwidth(vSide), 1e-4) * 1.25;
  if (uLayer < 0.5) {                                    // tight glow, additive
    float g = exp(-s * s * 3.5) * (1.0 - s * s);
    gl_FragColor = vec4(glowCol(vHue) * g * uGlow * vBright, 1.0);
    return;
  }
  float edge = 1.0 - smoothstep(1.0 - aa, 1.0, s);
  if (uLayer < 1.5) {                                    // the coloured band with a deeper rim
    vec3 col = mix(bandCol(vHue) * uBand, rimCol(vHue) * uRim, smoothstep(0.68 - aa, 0.68 + aa, s));
    gl_FragColor = vec4(col * (0.55 + 0.45 * vBright), edge);
    return;
  }
  gl_FragColor = vec4(coreCol(vHue) * uCore * (0.35 + 0.65 * vBright), edge);   // white core
}
`;

const FX_VS = `
attribute vec3 iPos;
attribute vec3 iDir;
attribute vec4 iA;      // kind (0 spark, 1 star, 2 glow), size (m), length (m), rotation
attribute vec4 iB;      // brightness, hue, seed, depth bias (m)
uniform vec2 uRes;
uniform float uPx;
varying vec2 vUv;
varying float vKind, vBright, vHue, vSeed;
vec4 toClip(vec3 p) {
  vec4 v = viewMatrix * vec4(p, 1.0);
  float d = length(v.xyz);
  v.xyz -= v.xyz / max(d, 1e-3) * min(iB.w, d * 0.5);
  return projectionMatrix * v;
}
void main() {
  vUv = position.xy; vKind = iA.x; vBright = iB.x; vHue = iB.y; vSeed = iB.z;
  vec4 c = toClip(iPos);
  if (c.w < 0.05 || iB.x <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 h = uRes * 0.5;
  float pxm = projectionMatrix[1][1] * h.y / c.w;
  if (iA.x < 0.5) {
    vec4 c2 = toClip(iPos + iDir * iA.z);
    vec2 s1 = c.xy / c.w * h, s2 = c2.xy / max(c2.w, 0.05) * h;
    vec2 d = s1 - s2; float L = length(d);
    vec2 dn = L > 1e-3 ? d / L : vec2(1.0, 0.0), nn = vec2(-dn.y, dn.x);
    float w = max(iA.y * pxm, 1.5 * uPx);
    L = max(L, w * 2.5);
    vec2 sp = s1 - dn * L * 0.5 + dn * position.x * (L * 0.5 + w * 0.5) + nn * position.y * w * 0.5;
    gl_Position = vec4(sp / h * c.w, c.z, c.w);
  } else {
    float r = max(iA.y * pxm, (iA.x < 1.5 ? 7.0 : 5.0) * uPx);
    float cs = cos(iA.w), sn = sin(iA.w);
    vec2 q = vec2(cs * position.x - sn * position.y, sn * position.x + cs * position.y);
    gl_Position = c + vec4(q * r / h * c.w, 0.0, 0.0);
  }
}
`;

const FX_FS = `
uniform float uCore;
varying vec2 vUv;
varying float vKind, vBright, vHue, vSeed;
${PALETTE}
float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main() {
  if (vKind < 0.5) {                                     // spark: hot head, tapering tail (x = +1 is the head)
    float x = vUv.x, y = abs(vUv.y);
    float along = smoothstep(-1.0, 0.7, x) * (1.0 - smoothstep(0.85, 1.0, x));
    float across = 1.0 - smoothstep(0.4, 1.0, y);
    float core = 1.0 - smoothstep(0.0, 0.5, y);
    vec3 col = mix(bandCol(vHue) * 2.2, coreCol(vHue) * uCore * 0.8, core * along);
    gl_FragColor = vec4(col * across * along * vBright, 1.0);
    return;
  }
  float r = length(vUv);
  if (vKind < 1.5) {                                     // impact star: a hard disc with pointed rays, white inside a coloured band
    float N = 9.0;
    float ang = atan(vUv.y, vUv.x) / 6.2831853 * N + vSeed * 17.0;
    float id = floor(ang), f = abs(fract(ang) - 0.5);
    float len = 0.42 + 0.58 * h1(id + floor(vSeed * 97.0));
    float rr = r / len;
    float wedge = 0.5 * pow(max(1.0 - rr, 0.0), 1.6) / max(r * 2.2 + 0.25, 0.25);
    float dRay = wedge - f;
    float dDisc = 0.2 - r;
    float m = max(dRay * 0.6, dDisc);
    float aa = max(fwidth(m), 1e-4);
    float outer = smoothstep(-aa, aa, m);
    float inner = smoothstep(-aa, aa, m - 0.05);
    vec3 col = mix(bandCol(vHue) * 2.0, coreCol(vHue) * uCore, inner);
    float halo = exp(-r * r * 6.0) * 0.6;
    gl_FragColor = vec4((col * outer + glowCol(vHue) * halo) * vBright, 1.0);
    return;
  }
  float g = exp(-r * r * 3.0) * (1.0 - smoothstep(0.75, 1.0, r));   // soft ground glow
  gl_FragColor = vec4(glowCol(vHue) * g * vBright * 1.6, 1.0);
}
`;

// ---------------------------------------------------------------- the ribbon buffer (every stroke of a drawing)
class Strokes {
  constructor(cap) {
    this.cap = cap; this.capIdx = cap * 6;
    const g = this.geo = new THREE.BufferGeometry();
    const att = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(cap * 2 * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; };
    this.pos = att('position', 3); this.prv = att('aPrev', 3); this.nxt = att('aNext', 3); this.A = att('aA', 4); this.B = att('aB', 4);
    this.idx = new Uint32Array(this.capIdx);
    g.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.np = 0; this.ni = 0;
  }
  begin() { this.np = 0; this.ni = 0; }
  // P: flat xyz points, W: world widths, K: tapers (0..1, also scales the minimum pixel width)
  push(P, W, K, bright, hue, bias) {
    const n = P.length / 3;
    if (n < 2 || this.np + n > this.cap) return;
    const { pos, prv, nxt, A, B } = this;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const x = P[i3], y = P[i3 + 1], z = P[i3 + 2];
      let px, py, pz, qx, qy, qz;
      if (i > 0) { px = P[i3 - 3]; py = P[i3 - 2]; pz = P[i3 - 1]; } else { px = 2 * x - P[3]; py = 2 * y - P[4]; pz = 2 * z - P[5]; }
      if (i < n - 1) { qx = P[i3 + 3]; qy = P[i3 + 4]; qz = P[i3 + 5]; } else { qx = 2 * x - P[i3 - 3]; qy = 2 * y - P[i3 - 2]; qz = 2 * z - P[i3 - 1]; }
      for (let s = 0; s < 2; s++) {
        const v = (this.np + i) * 2 + s, v3 = v * 3, v4 = v * 4;
        pos[v3] = x; pos[v3 + 1] = y; pos[v3 + 2] = z;
        prv[v3] = px; prv[v3 + 1] = py; prv[v3 + 2] = pz;
        nxt[v3] = qx; nxt[v3 + 1] = qy; nxt[v3 + 2] = qz;
        A[v4] = s ? 1 : -1; A[v4 + 1] = W[i]; A[v4 + 2] = K[i]; A[v4 + 3] = bright;
        B[v4] = hue; B[v4 + 1] = bias; B[v4 + 2] = i / (n - 1); B[v4 + 3] = 0;
      }
    }
    const idx = this.idx;
    for (let i = 0; i < n - 1; i++) { const v = (this.np + i) * 2; idx[this.ni++] = v; idx[this.ni++] = v + 1; idx[this.ni++] = v + 2; idx[this.ni++] = v + 1; idx[this.ni++] = v + 3; idx[this.ni++] = v + 2; }
    this.np += n;
  }
  end() {
    const g = this.geo, nv = this.np * 2;
    for (const n of ['position', 'aPrev', 'aNext', 'aA', 'aB']) { const a = g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, nv) * a.itemSize); a.needsUpdate = true; }
    g.index.clearUpdateRanges(); g.index.addUpdateRange(0, Math.max(1, this.ni)); g.index.needsUpdate = true;
    g.setDrawRange(0, this.ni);
  }
}

// ---------------------------------------------------------------- sparks, impact stars, ground glows (instanced quads)
class Sprites {
  constructor(cap, uniforms) {
    this.cap = cap; this.n = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const att = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; };
    this.P = att('iPos', 3); this.D = att('iDir', 3); this.A = att('iA', 4); this.B = att('iB', 4);
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms, vertexShader: FX_VS, fragmentShader: FX_FS,
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 64;
  }
  begin() { this.n = 0; }
  add(kind, p, size, len, rot, bright, hue, seed, bias, dir) {
    if (this.n >= this.cap || bright <= 0.003) return;
    const i = this.n++, i3 = i * 3, i4 = i * 4;
    this.P[i3] = p.x; this.P[i3 + 1] = p.y; this.P[i3 + 2] = p.z;
    this.D[i3] = dir ? dir.x : 0; this.D[i3 + 1] = dir ? dir.y : 0; this.D[i3 + 2] = dir ? dir.z : 0;
    this.A[i4] = kind; this.A[i4 + 1] = size; this.A[i4 + 2] = len; this.A[i4 + 3] = rot;
    this.B[i4] = bright; this.B[i4 + 1] = hue; this.B[i4 + 2] = seed; this.B[i4 + 3] = bias;
  }
  end() {
    const g = this.geo;
    for (const n of ['iPos', 'iDir', 'iA', 'iB']) { const a = g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, this.n) * a.itemSize); a.needsUpdate = true; }
    g.instanceCount = this.n;
  }
}

// ---------------------------------------------------------------- event scheduling over drawing windows
// A family has `slots`; each slot repeats a cycle of C windows (C fixed per slot) and, with probability prob(t), holds
// one event of `life` windows somewhere inside each cycle. `extra` keeps events listed after they die (for sparks).
function famEvents(F, win, extra, out) {
  for (let s = 0; s < F.slots; s++) {
    const C = F.cmin + Math.floor(ih(F.id, s, 1) * (F.cmax - F.cmin + 1));
    const o = Math.floor(ih(F.id, s, 2) * C);
    const cNow = Math.floor((win + o) / C);
    for (let c = cNow; c >= cNow - 2; c--) {
      const L = F.lmin + Math.floor(ih(F.id, s * 7919 + 3, c) * (F.lmax - F.lmin + 1));
      const d = Math.floor(ih(F.id, s * 7919 + 4, c) * Math.max(1, C - L + 1));
      const start = c * C - o + d, age = win - start;
      if (age < 0 || age >= L + extra) continue;
      if (ih(F.id, s * 7919 + 5, c) >= F.prob(winT(start))) continue;
      out.push({ fam: F.id, slot: s, start, age, life: L, alive: age < L, seed: ih(F.id, s * 7919 + 6, c), r: ih(F.id, s * 7919 + 7, c) });
    }
  }
}

// brightness of a drawing `age` windows into a bolt of `life` windows: strike, flicker, re-strike, fade
function flick(age, life, seed) {
  if (age >= life) return 0;
  if (age === 0) return 1;
  const last = age === life - 1;
  const k = ih(Math.floor(seed * 1e6), age, 99);
  return last ? 0.35 + 0.25 * k : (k < 0.45 ? 0.5 + 0.2 * k : 0.85 + 0.15 * k);
}

// hero strikes from the vortex, timed to the beats (on top of the random ones): [time, target, seed]
const HERO = [
  [5.92, 'ground', 0.13], [6.62, 'ape', 0.71], [7.05, 'debris', 0.37], [7.38, 'ground', 0.52], [7.92, 'ape', 0.29],
  [8.85, 'debris', 0.83], [9.48, 'ground', 0.61], [9.98, 'ape', 0.47], [10.42, 'debris', 0.19], [10.9, 'ground', 0.91],
  [11.38, 'ape', 0.07], [11.8, 'debris', 0.44], [12.2, 'ground', 0.66],
];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();

export default class LightningB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'lightning_b';
    ctx.scene.add(this.root);
    const pxScale = ctx.H / 1920;
    this.res = new THREE.Vector2(ctx.W, ctx.H);
    this.strokes = new Strokes(16000);
    // layer: 0 glow (additive, wide), 1 coloured band, 2 white core
    const LAYERS = [
      { layer: 0, widthK: 3.2, minPx: 4.5, blending: THREE.AdditiveBlending },
      { layer: 1, widthK: 1.0, minPx: 4.5, blending: THREE.NormalBlending },
      { layer: 2, widthK: 0.4, minPx: 4.5, blending: THREE.NormalBlending },
    ];
    this.uni = { uCore: { value: 6.5 }, uBand: { value: 2.1 }, uGlow: { value: 0.24 }, uRim: { value: 1.0 } };
    this.layers = LAYERS.map((L) => {
      const m = new THREE.Mesh(this.strokes.geo, new THREE.ShaderMaterial({
        uniforms: {
          uRes: { value: this.res }, uPx: { value: pxScale }, uLayer: { value: L.layer }, uWidthK: { value: L.widthK }, uMinPx: { value: L.minPx }, uMaxPx: { value: 34 },
          uCore: this.uni.uCore, uBand: this.uni.uBand, uGlow: this.uni.uGlow, uRim: this.uni.uRim,
        },
        vertexShader: RIBBON_VS, fragmentShader: RIBBON_FS,
        transparent: true, depthWrite: false, depthTest: true, blending: L.blending, side: THREE.DoubleSide,
      }));
      m.frustumCulled = false; m.renderOrder = 60 + L.layer;
      this.root.add(m);
      return m;
    });
    this.sprites = new Sprites(1400, { uRes: { value: this.res }, uPx: { value: pxScale }, uCore: this.uni.uCore });
    this.root.add(this.sprites.mesh);
    // flashes: always in the scene (a changing light count would recompile every material); intensity 0 when idle
    this.lightA = new THREE.PointLight(0xffffff, 0, 900, 2);
    this.lightB = new THREE.PointLight(0xffffff, 0, 500, 2);
    this.root.add(this.lightA, this.lightB);
    this.camPos = new THREE.Vector3(); this.camFwd = new THREE.Vector3();
    this.J = {};
    this.FAM = {
      body: { id: 11, slots: 36, cmin: 3, cmax: 6, lmin: 1, lmax: 3, prob: (t) => { const p = powerAt(t); return smooth(0.22, 0.28, p) * (0.45 + 0.55 * clamp((p - 0.25) / 0.45)); } },
      ground: { id: 23, slots: 7, cmin: 5, cmax: 9, lmin: 2, lmax: 3, prob: (t) => { const p = powerAt(t); return smooth(0.24, 0.3, p) * (0.35 + 0.55 * clamp((p - 0.25) / 0.5)); } },
      sky: { id: 37, slots: 3, cmin: 11, cmax: 17, lmin: 3, lmax: 4, prob: (t) => { const p = powerAt(t); return smooth(0.3, 0.4, p) * (0.3 + 0.45 * clamp((p - 0.3) / 0.6)); } },
      chain: { id: 41, slots: 4, cmin: 7, cmax: 12, lmin: 2, lmax: 4, prob: (t) => { const p = powerAt(t); return t < 6.3 ? 0 : smooth(0.3, 0.4, p) * (0.4 + 0.5 * clamp((p - 0.3) / 0.6)); } },
      crystal: { id: 53, slots: 11, cmin: 2, cmax: 4, lmin: 1, lmax: 2, prob: (t) => (t < T.impact ? 0 : 0.95 * (1 - smooth(2.45, 3.05, t))) },
    };
  }

  // ---------------------------------------------------------------- where the body is (this drawing)
  readBody() {
    const ape = this.ctx.get('ape');
    if (!ape?.joint) return false;
    const J = this.J, v = (n) => (J[n] ??= new THREE.Vector3());
    for (const n of ['head', 'hairTop', 'chest', 'back', 'shoulderL', 'shoulderR', 'handL', 'handR', 'footL', 'footR', 'crystal']) ape.joint(n, v(n));
    v('center').copy(J.chest).add(J.back).multiplyScalar(0.5);
    v('fwd').copy(J.chest).sub(J.back).setY(0); if (J.fwd.lengthSq() < 1e-4) J.fwd.set(0, 0, 1); J.fwd.normalize();
    v('neck').copy(J.center).lerp(J.head, 0.62);
    v('feet').copy(J.footL).add(J.footR).multiplyScalar(0.5);
    v('hips').copy(J.center).lerp(J.feet, 0.45);
    for (const s of ['L', 'R']) {
      const out = _a.copy(J['shoulder' + s]).sub(J.center).setY(0).normalize();
      v('elbow' + s).copy(J['shoulder' + s]).add(J['hand' + s]).multiplyScalar(0.5).addScaledVector(out, 3.2);
      v('knee' + s).copy(J.hips).lerp(J['foot' + s], 0.5).addScaledVector(J.fwd, 2.2).addScaledVector(out, 1.2);
    }
    const B = (a, b, r, w) => ({ a: J[a], b: J[b], na: a, nb: b, r, w });
    this.bones = [
      B('hips', 'center', 12.5, 2.2), B('center', 'neck', 12, 2.4), B('neck', 'head', 8, 0.7), B('head', 'hairTop', 5.5, 0.9),
      B('shoulderL', 'elbowL', 5.6, 1.3), B('elbowL', 'handL', 4.8, 1.2), B('shoulderR', 'elbowR', 5.6, 1.3), B('elbowR', 'handR', 4.8, 1.2),
      B('hips', 'kneeL', 6.2, 0.8), B('kneeL', 'footL', 5.2, 0.7), B('hips', 'kneeR', 6.2, 0.8), B('kneeR', 'footR', 5.2, 0.7),
      B('shoulderL', 'shoulderR', 6.5, 1.0),
    ];
    this.boneW = this.bones.reduce((s, b) => s + b.w, 0);
    return true;
  }

  pickBone(r) {
    let x = r * this.boneW;
    for (const b of this.bones) { x -= b.w; if (x <= 0) return b; }
    return this.bones[0];
  }

  // a point on the surface of bone b at u (0..1), angle th around the axis (0 = facing the camera)
  surf(b, u, th, lift, out) {
    const ax = _c.copy(b.b).sub(b.a); const len = ax.length() || 1; ax.divideScalar(len);
    const p = out.copy(b.a).addScaledVector(ax, u * len);
    const e1 = _d.copy(this.camPos).sub(p); e1.addScaledVector(ax, -e1.dot(ax));
    if (e1.lengthSq() < 1e-6) e1.set(0, 0, 1); e1.normalize();
    const e2 = _e.crossVectors(ax, e1);
    return p.addScaledVector(e1, Math.cos(th) * b.r * lift).addScaledVector(e2, Math.sin(th) * b.r * lift);
  }

  // ---------------------------------------------------------------- stroke geometry
  // a jagged polyline from A to B (flat array): a bowed base curve, then midpoint displacement with an anime zig-zag rhythm
  jag(A, B, o, r) {
    const nb = o.base ?? 2;
    let P = new Array((nb + 1) * 3);
    const bul = o.bulge;
    for (let i = 0; i <= nb; i++) {
      const s = i / nb, w = 4 * s * (1 - s);
      P[i * 3] = A.x + (B.x - A.x) * s + (bul ? bul.x * w : 0);
      P[i * 3 + 1] = A.y + (B.y - A.y) * s + (bul ? bul.y * w : 0);
      P[i * 3 + 2] = A.z + (B.z - A.z) * s + (bul ? bul.z * w : 0);
    }
    const cam = this.camPos, amps = o.amps;
    for (let l = 0; l < amps.length; l++) {
      const n = P.length / 3, Q = new Array((2 * n - 1) * 3);
      const amp = amps[l], alt = l < 2 ? 0.55 : 0.25, flip = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < n - 1; i++) {
        const ax = P[i * 3], ay = P[i * 3 + 1], az = P[i * 3 + 2], bx = P[i * 3 + 3], by = P[i * 3 + 4], bz = P[i * 3 + 5];
        let dx = bx - ax, dy = by - ay, dz = bz - az; const len = Math.hypot(dx, dy, dz) || 1e-6; dx /= len; dy /= len; dz /= len;
        const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
        // screen-plane perpendicular (the zig-zag reads best across the view) mixed with a random one
        const vx = mx - cam.x, vy = my - cam.y, vz = mz - cam.z;
        let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
        const rx = r() - 0.5, ry = r() - 0.5, rz = r() - 0.5;
        let px = dy * rz - dz * ry, py = dz * rx - dx * rz, pz = dx * ry - dy * rx; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
        const kx = sx * 0.85 + px * 0.5, ky = sy * 0.85 + py * 0.5, kz = sz * 0.85 + pz * 0.5; const kl = Math.hypot(kx, ky, kz) || 1;
        const sign = ((i & 1) ? 1 : -1) * flip;
        const k = (alt * sign + (1 - alt) * (r() * 2 - 1)) * amp * len / kl;
        const sh = (r() - 0.5) * 0.35 * len;
        Q[i * 6] = ax; Q[i * 6 + 1] = ay; Q[i * 6 + 2] = az;
        Q[i * 6 + 3] = mx + kx * k + dx * sh; Q[i * 6 + 4] = my + ky * k + dy * sh; Q[i * 6 + 5] = mz + kz * k + dz * sh;
      }
      const e = (n - 1) * 3; Q[(2 * n - 2) * 3] = P[e]; Q[(2 * n - 2) * 3 + 1] = P[e + 1]; Q[(2 * n - 2) * 3 + 2] = P[e + 2];
      P = Q;
    }
    return P;
  }

  // draw one bolt (plus forks). o: { w (world width), tipA, tipB (taper lengths, fraction), bright, hue, bias, forks, forkLen, forkAmps }
  bolt(A, B, o, r) {
    const P = this.jag(A, B, o, r);
    const n = P.length / 3, W = new Array(n), K = new Array(n);
    const ta = o.tipA ?? 0.12, tb = o.tipB ?? 0.12, wTop = o.wA ?? o.w, wEnd = o.w;
    const sb = 0.55 + 0.45 * Math.sqrt(o.bright);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const tap = Math.min(1, ta > 0 ? u / ta : 1, tb > 0 ? (1 - u) / tb : 1);
      const k = Math.pow(Math.max(0, tap), 0.7);
      W[i] = (wTop + (wEnd - wTop) * u) * k * (0.78 + 0.44 * r()) * sb;
      K[i] = k;
    }
    this.strokes.push(P, W, K, o.bright, o.hue, o.bias ?? 0);
    // forks
    const nf = o.forks ?? 0;
    for (let f = 0; f < nf; f++) {
      const u0 = (o.forkFrom ?? 0.1) + r() * ((o.forkTo ?? 0.75) - (o.forkFrom ?? 0.1));
      const i0 = Math.min(n - 2, Math.floor(u0 * (n - 1)));
      const Ss = new THREE.Vector3(P[i0 * 3], P[i0 * 3 + 1], P[i0 * 3 + 2]);
      const dir = _b.set(B.x - A.x, B.y - A.y, B.z - A.z).normalize();
      const rnd = _c.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      rnd.addScaledVector(dir, -rnd.dot(dir)).normalize();
      const ang = 0.35 + 0.55 * r();
      dir.multiplyScalar(Math.cos(ang)).addScaledVector(rnd, Math.sin(ang)).normalize();
      if (o.forkDown) dir.y = Math.min(dir.y, -0.15);
      const L = A.distanceTo(B) * (o.forkLen ?? 0.25) * (0.5 + 0.7 * r()) * (1 - 0.5 * u0);
      const Es = Ss.clone().addScaledVector(dir, L);
      const Pf = this.jag(Ss, Es, { amps: o.forkAmps ?? [0.3, 0.25, 0.18], base: 1, bulge: null }, r);
      const m = Pf.length / 3, Wf = new Array(m), Kf = new Array(m);
      const w0 = W[i0] * (o.forkW ?? 0.55);
      for (let i = 0; i < m; i++) { const u = i / (m - 1); const k = Math.pow(Math.max(0, Math.min(1, (1 - u) / 0.9)), 0.8); Wf[i] = w0 * k * (0.8 + 0.4 * r()); Kf[i] = k * 0.8; }
      this.strokes.push(Pf, Wf, Kf, o.bright * 0.9, o.hue, o.bias ?? 0);
      if (o.subForks && r() < 0.55) {
        const j0 = Math.floor((0.25 + 0.4 * r()) * (m - 1));
        const S2 = new THREE.Vector3(Pf[j0 * 3], Pf[j0 * 3 + 1], Pf[j0 * 3 + 2]);
        const d2 = Es.clone().sub(Ss).normalize().add(_c.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.2)).normalize();
        if (o.forkDown) d2.y = Math.min(d2.y, -0.1);
        const E2 = S2.clone().addScaledVector(d2, L * (0.3 + 0.3 * r()));
        const P2 = this.jag(S2, E2, { amps: [0.3, 0.2], base: 1 }, r);
        const q = P2.length / 3, W2 = new Array(q), K2 = new Array(q);
        for (let i = 0; i < q; i++) { const u = i / (q - 1); const k = Math.max(0, 1 - u); W2[i] = Wf[j0] * 0.7 * k; K2[i] = k * 0.6; }
        this.strokes.push(P2, W2, K2, o.bright * 0.8, o.hue, o.bias ?? 0);
      }
    }
    return P;
  }

  sparks(p, normal, n, age, seed, hue, bright, speed = 1, size = 1) {
    const r = rng(seed);
    const pos = new THREE.Vector3(), vel = new THREE.Vector3(), dir = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const life = 0.22 + 0.4 * r();
      dir.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.95).add(normal).normalize();
      const sp = (14 + 26 * r()) * speed;
      const a = age + 0.5 / RATE * r();
      const br = r(), sd = r();
      if (a > life) continue;
      const g = 26;
      pos.copy(p).addScaledVector(dir, sp * a); pos.y -= 0.5 * g * a * a;
      if (pos.y < 0.05) continue;
      vel.copy(dir).multiplyScalar(sp); vel.y -= g * a;
      const vl = vel.length() || 1;
      const tail = vel.multiplyScalar(-1 / vl);
      const len = (vl * 0.075 + 0.8) * size;
      const k = Math.pow(1 - a / life, 1.3);
      this.sprites.add(0, pos, 0.32 * size, len, 0, bright * k * (0.6 + 0.4 * br), hue, sd, 1.0, tail);
    }
  }

  star(p, size, bright, hue, seed, bias = 2) {
    this.sprites.add(1, p, size, 0, seed * 6.283, bright, hue, seed, bias, null);
  }

  // ---------------------------------------------------------------- update
  update(t, S) {
    const st = this.strokes, sp = this.sprites;
    st.begin(); sp.begin();
    this.lightA.intensity = 0; this.lightB.intensity = 0;
    const win = winOf(t);
    const cam = this.ctx.camera;
    cam.getWorldPosition(this.camPos); cam.getWorldDirection(this.camFwd);
    this.camTan = Math.tan((cam.fov * Math.PI) / 360); this.camAspect = cam.aspect;
    const crystalOn = t >= T.impact && t < 3.1;
    const powerOn = t < T.hit && (S.power ?? 0) > 0.2;
    let any = false;
    if ((crystalOn || powerOn) && this.readBody()) {
      any = true;
      const gold = S.gold ?? 0;
      // keep the drawn line weight steady from close-ups to wides (an animator draws the same pen, not the same metres)
      this.wK = clamp(this.camPos.distanceTo(this.J.center) / 72, 1, 2.6);
      this.flashBest = null;
      if (crystalOn) this.drawCrystal(t, S, win);
      if (powerOn) {
        this.drawBody(t, S, win, gold);
        this.drawGround(t, S, win, gold);
        this.drawSky(t, S, win, gold);
        this.drawChain(t, S, win, gold);
        this.drawBurst(t, S, win);
      }
      if (this.flashBest) {
        const f = this.flashBest, L = this.lightA;
        L.position.copy(f.p).addScaledVector(_a.copy(this.camPos).sub(f.p).normalize(), 6); L.position.y = Math.max(L.position.y + 6, 10);
        if (f.hue > 0.5) L.color.setRGB(1.0, 0.78, 0.4); else L.color.setRGB(0.55, 0.85, 1.0);
        const dc = L.position.distanceTo(this.camPos), da = L.position.distanceTo(this.J.center);
        L.intensity = Math.min(f.k, 2.2 * dc * dc, 5 * da * da);
      }
      if (powerOn) {
        const L = this.lightB, J = this.J;
        const fl = 0.6 + 0.4 * ih(win, 5, 5);
        L.position.copy(J.center).addScaledVector(_a.copy(this.camPos).sub(J.center).setY(0).normalize(), 42); L.position.y += 12;
        if (gold > 0.5) L.color.setRGB(1.0, 0.8, 0.45); else L.color.setRGB(0.5, 0.85, 1.0);
        L.intensity = 3600 * smooth(0.22, 0.5, S.power) * fl;
      }
    }
    st.end(); sp.end();
    for (const m of this.layers) m.visible = any && st.ni > 0;
    sp.mesh.visible = any && sp.n > 0;
  }

  flash(p, k, hue) { if (!this.flashBest || k > this.flashBest.k) this.flashBest = { p: p.clone(), k, hue }; }
  hueFor(gold, seed) { return gold > seed * 0.98 + 0.01 ? 1 : 0; }

  // ---- crawling arcs over the body
  drawBody(t, S, win, gold) {
    const ev = []; famEvents(this.FAM.body, win, 0, ev);
    const p = S.power;
    for (const e of ev) {
      if (!e.alive) continue;
      const r = rng(ih(win, e.slot, 777) * 0.5 + e.seed * 0.5);
      const rk = rng(e.seed);                                   // stable across the event's life (where it lives)
      const b = this.pickBone(rk());
      const bright = flick(e.age, e.life, e.seed);
      let hue = this.hueFor(gold, rk());
      if (gold > 0.5 && rk() < 0.16) hue = 0;                   // a few cyan crystal sparks stay in the gold storm
      const type = rk();
      const A = new THREE.Vector3(), B = new THREE.Vector3();
      // keep the screaming face clear: arcs on the head and neck run round its sides, not across the mouth
      const faceSide = b === this.bones[2] || b === this.bones[3];
      const th0 = faceSide ? (rk() < 0.5 ? -1 : 1) * (1.3 + 0.55 * rk()) : (rk() * 2 - 1) * 1.9;
      const u0 = 0.1 + 0.8 * rk();
      let bulgeAmt, base = 2, amps = [0.28, 0.3, 0.22];
      if (type < 0.4) {                                         // crawl along the limb, creeping each drawing
        const du = (0.25 + 0.35 * rk()) * (rk() < 0.5 ? -1 : 1);
        const creep = e.age * 0.12 * Math.sign(du);
        this.surf(b, clamp(u0 + creep, 0, 1), th0, 1.05, A);
        this.surf(b, clamp(u0 + du + creep, 0, 1), th0 + (rk() - 0.5) * 1.2, 1.05, B);
        bulgeAmt = 1.2 + 0.1 * A.distanceTo(B);
      } else if (type < 0.65) {                                 // a loop jumping out of the fur and back
        this.surf(b, u0, th0, 1.0, A);
        this.surf(b, clamp(u0 + (rk() - 0.5) * 0.35, 0, 1), th0 + (rk() - 0.5) * 0.9, 1.0, B);
        bulgeAmt = b.r * (0.5 + 0.6 * rk());
        amps = [0.3, 0.28, 0.2];
      } else if (type < 0.85) {                                 // joint to joint
        const nb = this.bones.filter((o) => o !== b && (o.a === b.a || o.a === b.b || o.b === b.a || o.b === b.b));
        const c = nb.length ? nb[Math.floor(rk() * nb.length)] : b;
        const shared = c.a === b.a || c.b === b.a ? 0 : 1;
        this.surf(b, shared ? 0.35 + 0.4 * rk() : 0.25 + 0.4 * rk(), th0, 1.05, A);
        const sc = c.a === b.a || c.a === b.b ? 1 : 0;
        this.surf(c, sc ? 0.3 + 0.45 * rk() : 0.25 + 0.45 * rk(), th0 + (rk() - 0.5) * 1.0, 1.05, B);
        bulgeAmt = 2 + 0.15 * A.distanceTo(B);
        base = 3;
      } else {                                                  // across a gap (arm to body, leg to leg, head to shoulder)
        const pairs = [[4, 1], [5, 0], [6, 1], [7, 0], [9, 11], [8, 10], [4, 12], [6, 12], [5, 8], [7, 10]];
        const [i, j] = pairs[Math.floor(rk() * pairs.length)];
        const bi = this.bones[i], bj = this.bones[j];
        this.surf(bi, 0.2 + 0.6 * rk(), th0 * 0.6, 1.0, A);
        this.surf(bj, 0.2 + 0.6 * rk(), th0 * 0.6, 1.0, B);
        bulgeAmt = 1.5 + 0.1 * A.distanceTo(B);
        base = 3;
      }
      // bow outward, away from the body centre line and toward the camera a little
      const mid = _a.copy(A).add(B).multiplyScalar(0.5);
      const out = _b.copy(mid).sub(this.J.center); out.y *= 0.3; out.normalize();
      out.addScaledVector(_c.copy(this.camPos).sub(mid).normalize(), 0.35).normalize();
      const outDir = out.clone();
      const bulge = out.multiplyScalar(bulgeAmt).clone();
      const len = A.distanceTo(B);
      const w = (0.48 + 0.34 * rk()) * (0.75 + 0.45 * p) * clamp(len / 14, 0.6, 1.3) * this.wK;
      this.bolt(A, B, { amps, base, bulge, w, tipA: 0.15, tipB: 0.15, bright, hue, bias: 2.0, forks: len > 10 && r() < 0.6 ? 1 + Math.floor(r() * 2) : 0, forkLen: 0.3, forkAmps: [0.3, 0.2] }, r);
      if (e.age === 0 && rk() < 0.5) this.sparks(A, outDir, 3, 0.03, e.seed, hue, 0.8, 0.5, 0.6);
    }
  }

  // ---- arcs from his feet and hands to the ground
  drawGround(t, S, win, gold) {
    const ev = []; famEvents(this.FAM.ground, win, 6, ev);
    for (const e of ev) {
      const rk = rng(e.seed), r = rng(ih(win, e.slot, 555) * 0.5 + e.seed * 0.5);
      const side = rk() < 0.5 ? 'L' : 'R';
      const kind = rk();
      const b = kind < 0.55 ? this.bones[side === 'L' ? 9 : 11] : kind < 0.8 ? this.bones[side === 'L' ? 5 : 7] : this.bones[side === 'L' ? 8 : 10];
      const crawler = rk() < 0.35;
      const A = this.surf(b, 0.4 + 0.5 * rk(), (rk() * 2 - 1) * 1.6, 1.05, new THREE.Vector3());
      if (crawler) { A.copy(this.J['foot' + side]); A.x += (rk() - 0.5) * 6; A.z += (rk() - 0.5) * 6; A.y = 0.3; }
      const out = _a.copy(A).sub(this.J.center).setY(0).normalize();
      const ang = (rk() - 0.5) * 1.6; out.applyAxisAngle(UP, ang);
      const dist = 7 + 24 * rk();
      const G = new THREE.Vector3(A.x + out.x * dist, 0.25, A.z + out.z * dist);
      if (G.z < 3) G.z = 3 + rk() * 4;
      const hue = this.hueFor(gold, rk());
      const age = e.age;
      const s1 = rk(), s2 = rk(), s3 = rk(), s4 = rk();
      if (e.alive) {
        const bright = flick(age, e.life, e.seed);
        const bulge = crawler ? new THREE.Vector3(0, 0.8 + 0.06 * dist, 0) : new THREE.Vector3(out.x * 2, 3 + 0.18 * dist, out.z * 2);
        this.bolt(A, G, { amps: [0.3, 0.28, 0.22], base: 2, bulge, w: (0.55 + 0.3 * s1) * this.wK, tipA: 0.12, tipB: 0.04, bright, hue, bias: 1.5, forks: 1 + Math.floor(r() * 2), forkLen: 0.3, forkDown: true }, r);
        this.star(_b.copy(G).setY(1.2), 2.6 + 1.5 * s2, bright * 1.1, hue, s3, 3);
        this.sprites.add(2, _b.copy(G).setY(0.6), 6 + 4 * s4, 0, 0, bright * 0.6, hue, s4, 2, null);
        this.flash(G, 1400 * bright, hue);
      }
      this.sparks(G, UP, 10, age / RATE, e.seed, hue, 1.0, 0.8, 0.8);
    }
  }

  // ---- strike targets
  // a ground point picked in screen space (sx, sy in -1..1) so strikes land in frame, kept in a ring around his feet
  groundTarget(rk, near = 18, far = 125) {
    const J = this.J, m = this.ctx.camera.matrixWorld.elements;
    const side = rk() < 0.5 ? -1 : 1, sx = side * (0.28 + 0.5 * rk()), sy = -0.35 - 0.5 * rk();
    const tx = this.camTan * this.camAspect, ty = this.camTan;
    const dir = _a.set(-m[8] + m[0] * sx * tx + m[4] * sy * ty, -m[9] + m[1] * sx * tx + m[5] * sy * ty, -m[10] + m[2] * sx * tx + m[6] * sy * ty).normalize();
    const G = new THREE.Vector3();
    if (dir.y < -0.01) G.copy(this.camPos).addScaledVector(dir, (this.camPos.y - 0.25) / -dir.y);
    else G.set(J.feet.x + dir.x * far, 0.25, J.feet.z + dir.z * far);
    const dx = G.x - J.feet.x, dz = G.z - J.feet.z, d = Math.hypot(dx, dz) || 1, dc = clamp(d, near, far);
    G.set(J.feet.x + dx / d * dc, 0.25, J.feet.z + dz / d * dc);
    if (G.z < 4) G.z = 4;
    // keep it at least most of the way out to his depth, so the bolt lands beside him rather than across the lens
    const v = _b.copy(G).sub(this.camPos); v.y = 0;
    const dcam = v.length(), dmin = Math.max(26, 0.75 * Math.hypot(J.feet.x - this.camPos.x, J.feet.z - this.camPos.z));
    if (dcam < dmin) G.addScaledVector(v.normalize(), dmin - dcam);
    if (G.z < 4) G.z = 4;
    return G;
  }

  // floating pieces (cars, the bus, houses) that are well up in the air at time tPick; each is posed at time t
  debrisTargets(tPick, t) {
    const deb = this.ctx.get('debris');
    if (!deb || !Array.isArray(deb.items) || typeof deb.pose !== 'function') return [];
    const out = [];
    const P = new THREE.Vector3(), Q = new THREE.Quaternion();
    for (const it of deb.items) {
      if (!(tPick > (it.tl ?? 1e9) + 0.6) || it.hidden > 0) continue;
      try { deb.pose(it, tPick, P, Q); } catch (e) { continue; }
      const h = it.half ? it.half.y : 2;
      if (P.y < h + 6 || Math.hypot(P.x - this.J.feet.x, P.z - this.J.feet.z) > 110) continue;
      try { deb.pose(it, t, P, Q); } catch (e) { continue; }
      out.push({ p: P.clone(), q: Q.clone(), half: it.half ? it.half.clone() : new THREE.Vector3(2, 2, 2) });
    }
    return out;
  }

  pointOn(d, rk) {
    const lp = new THREE.Vector3((rk() - 0.5) * d.half.x * 1.4, d.half.y * (0.4 + 0.6 * rk()), (rk() - 0.5) * d.half.z * 1.4);
    return lp.applyQuaternion(d.q).add(d.p);
  }

  // ---- big branching bolts from the vortex
  drawSky(t, S, win, gold) {
    const ev = []; famEvents(this.FAM.sky, win, 7, ev);
    for (const [t0, target, seed] of HERO) {
      const w0 = winOf(t0), age = win - w0;
      if (age < 0 || age >= 4 + 7 || t0 >= T.hit) continue;
      ev.push({ fam: 99, slot: 100 + Math.floor(seed * 1000), start: w0, age, life: 4, alive: age < 4, seed, r: 0, target });
    }
    let deb = null;
    const J = this.J;
    for (const e of ev) {
      const rk = rng(e.seed), r = rng(ih(win, e.slot, 333) * 0.5 + e.seed * 0.5);
      let target = e.target;
      const tx = rk();
      if (!target) target = tx < 0.35 ? 'ape' : tx < 0.7 ? 'ground' : 'debris';
      // where it lands: evaluated at the strike's first drawing so it stays put
      let G;
      if (target === 'debris') {
        deb = this.debrisTargets(winT(e.start), t);
        if (deb.length) { const d = deb[Math.floor(rk() * deb.length)]; G = this.pointOn(d, rk); } else target = 'ground';
      }
      if (target === 'ape') {
        const pick = rk();
        const n = pick < 0.5 ? 'hairTop' : pick < 0.75 ? 'shoulderL' : 'shoulderR';
        G = J[n].clone(); G.y += n === 'hairTop' ? 1 : 3;
      }
      if (target === 'ground') G = this.groundTarget(rk);
      const top = VORTEX.clone().add(new THREE.Vector3((rk() - 0.5) * 140, (rk() - 0.5) * 40, (rk() - 0.5) * 140));
      const hue = this.hueFor(gold, rk());
      const kink = new THREE.Vector3((rk() - 0.5) * 70, 0, (rk() - 0.5) * 70);
      const s1 = rk(), s2 = rk(), s3 = rk();
      const age = e.age;
      if (e.alive) {
        const bright = flick(age, e.life, e.seed);
        this.bolt(top, G, { amps: [0.14, 0.27, 0.33, 0.3, 0.22, 0.14], base: 2, bulge: kink, w: 2.4 * Math.sqrt(this.wK), wA: 6.5, tipA: 0.02, tipB: 0.015, bright, hue, bias: 3,
          forks: 4 + Math.floor(r() * 4), forkFrom: 0.05, forkTo: 0.8, forkLen: 0.22, forkW: 0.5, forkAmps: [0.25, 0.25, 0.2, 0.15], forkDown: true, subForks: true }, r);
        this.star(G, target === 'ape' ? 7 : 6.5 + 3 * s1, bright * 1.2, hue, s2, 4);
        if (target === 'ground') this.sprites.add(2, _b.copy(G).setY(0.8), 13 + 6 * s3, 0, 0, bright * 0.7, hue, s3, 3, null);
        this.flash(G, 16000 * bright, hue);
        // a strike on the ape sets his whole body crackling for this drawing
        if (target === 'ape' && age <= 1) this.extraCrackle(win, e.seed, hue, bright);
      }
      const nrm = target === 'ground' ? UP : _c.copy(G).sub(J.center).normalize().clone();
      this.sparks(G, nrm, 18, age / RATE, e.seed + 0.17, hue, 1.2, 1.1, 1.1);
    }
  }

  extraCrackle(win, seed, hue, bright) {
    const r = rng(ih(win, 4242, Math.floor(seed * 1e5)));
    for (let k = 0; k < 6; k++) {
      let b = this.pickBone(r());
      if (b === this.bones[2] || b === this.bones[3]) b = this.bones[1];          // never across the face
      const A = this.surf(b, 0.1 + 0.4 * r(), (r() * 2 - 1) * 1.7, 1.05, new THREE.Vector3());
      const B = this.surf(b, 0.5 + 0.45 * r(), (r() * 2 - 1) * 1.7, 1.05, new THREE.Vector3());
      const out = _b.copy(A).add(B).multiplyScalar(0.5).sub(this.J.center).normalize().multiplyScalar(2 + 0.15 * A.distanceTo(B)).clone();
      this.bolt(A, B, { amps: [0.3, 0.28, 0.2], base: 2, bulge: out, w: 0.5 * this.wK, tipA: 0.15, tipB: 0.15, bright: bright * 0.9, hue, bias: 2 }, r);
    }
  }

  // ---- arcs jumping from him to the floating cars and houses (chain lightning)
  drawChain(t, S, win, gold) {
    const ev = []; famEvents(this.FAM.chain, win, 6, ev);
    if (!ev.length) return;
    let deb = null;
    const J = this.J;
    for (const e of ev) {
      deb = this.debrisTargets(winT(e.start), t);
      const rk = rng(e.seed), r = rng(ih(win, e.slot, 444) * 0.5 + e.seed * 0.5);
      const hue = this.hueFor(gold, rk());
      const from = [J.handL, J.handR, J.shoulderL, J.shoulderR, J.head][Math.floor(rk() * 5)];
      let G;
      if (deb.length) {
        const d = deb[Math.floor(rk() * deb.length)];
        G = this.pointOn(d, rk);
        if (G.distanceTo(from) > 95) continue;
      } else {
        // no debris module: arc out into the air and fork (still reads as a discharge)
        const dir = _a.set(rk() - 0.5, 0.2 + 0.5 * rk(), rk() - 0.5).normalize();
        G = from.clone().addScaledVector(dir, 25 + 25 * rk());
      }
      const A = from.clone().add(_b.copy(G).sub(from).normalize().multiplyScalar(4));
      const L = A.distanceTo(G);
      const bulge = new THREE.Vector3((rk() - 0.5) * L * 0.25, L * 0.12, (rk() - 0.5) * L * 0.25);
      const s1 = rk(), s2 = rk(), s3 = rk();
      const age = e.age;
      if (e.alive) {
        const bright = flick(age, e.life, e.seed);
        this.bolt(A, G, { amps: [0.22, 0.28, 0.24, 0.16], base: 2, bulge, w: (0.8 + 0.35 * s1) * this.wK, tipA: 0.06, tipB: deb.length ? 0.03 : 0.25, bright, hue, bias: 2, forks: 2 + Math.floor(r() * 2), forkLen: 0.25 }, r);
        if (deb.length) { this.star(G, 3.5 + 2 * s2, bright, hue, s3, 3); this.flash(G, 5000 * bright, hue); }
      }
      if (deb.length) this.sparks(G, _c.copy(G).sub(A).normalize().clone(), 10, age / RATE, e.seed + 0.31, hue, 1.0, 0.8, 0.8);
    }
  }

  // ---- the gold transformation: a ring of huge bolts radiating from him
  drawBurst(t, S, win) {
    const w0 = winOf(T.gold), age = win - w0, life = 6;
    if (age < 0 || age >= life + 6) return;
    const J = this.J;
    const r0 = rng(0.777);
    for (let k = 0; k < 13; k++) {
      const seed = r0();
      const rk = rng(seed), r = rng(ih(win, 9000 + k, 1) * 0.5 + seed * 0.5);
      const az = (k / 13) * Math.PI * 2 + (rk() - 0.5) * 0.4;
      const el = -0.55 + 1.35 * rk();
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const from = [J.center, J.shoulderL, J.shoulderR, J.neck, J.hips][k % 5];
      const A = from.clone().addScaledVector(dir, 9);
      let len = 55 + 90 * rk();
      // never let a bolt pass right by the lens: shorten it to stop well short of the camera
      { const tc = _a.copy(this.camPos).sub(A); const along = tc.dot(dir); if (along > 0) { const perp = tc.addScaledVector(dir, -along).length(); if (perp < 40) len = Math.min(len, Math.max(18, along - 45)); } }
      let G = A.clone().addScaledVector(dir, len), hitGround = false;
      if (G.y < 0.3) { const s = (A.y - 0.3) / Math.max(1e-3, A.y - G.y); G = A.clone().lerp(G, s); G.y = 0.3; hitGround = true; }
      const bulge = new THREE.Vector3((rk() - 0.5) * 18, 6 + 10 * rk(), (rk() - 0.5) * 18);
      const s1 = rk();
      const bright = age < life ? (age === 0 ? 1 : flick(age, life, seed) * (1 - age / (life + 1)) + 0.25) : 0;
      if (bright > 0) {
        this.bolt(A, G, { amps: [0.18, 0.26, 0.26, 0.2, 0.14], base: 2, bulge, w: 1.1 * this.wK, wA: 1.6 * this.wK, tipA: 0.04, tipB: hitGround ? 0.03 : 0.2, bright, hue: 1, bias: 3, forks: 2 + Math.floor(r() * 3), forkLen: 0.3, forkW: 0.5, subForks: true }, r);
        if (hitGround) { this.star(G, 6, bright, 1, s1, 3); this.sprites.add(2, _b.copy(G).setY(0.8), 12, 0, 0, bright * 0.7, 1, s1, 3, null); }
      }
      if (hitGround) this.sparks(G, UP, 10, age / RATE, seed + 0.5, 1, 1.1, 1.0, 1.0);
    }
    if (age < life) this.flash(J.center, 30000 * (1 - age / life), 1);
  }

  // ---- the meteor hit: short arcs crackling around the crystal
  drawCrystal(t, S, win) {
    const ev = []; famEvents(this.FAM.crystal, win, 0, ev);
    const C = this.J.crystal;
    const k = smooth(T.impact, T.impact + 0.04, t);
    const env = k * (1 - smooth(2.5, 3.05, t));
    if (env <= 0) return;
    const fromCenter = _a.copy(C).sub(this.J.center).normalize().clone();
    const toCam = _c.copy(this.camPos).sub(C).normalize().clone();
    for (const e of ev) {
      if (!e.alive) continue;
      const rk = rng(e.seed), r = rng(ih(win, e.slot, 222) * 0.5 + e.seed * 0.5);
      const far = clamp(this.camPos.distanceTo(C) / 90, 1, 2.6);
      const big = (t < 2.55 ? 1 : 0.55) * far;
      const dir = new THREE.Vector3(rk() - 0.5, rk() - 0.5, rk() - 0.5).normalize().addScaledVector(fromCenter, 0.9).addScaledVector(toCam, 0.5).normalize();
      const A = C.clone().addScaledVector(dir, 1.2);
      const G = C.clone().addScaledVector(dir, (5 + 8 * rk()) * big);
      const bright = flick(e.age, e.life, e.seed) * env;
      const bulge = new THREE.Vector3(rk() - 0.5, rk() - 0.5, rk() - 0.5).multiplyScalar(4 * big);
      this.bolt(A, G, { amps: [0.32, 0.3, 0.2], base: 2, bulge, w: 0.5 * big + 0.15, tipA: 0.1, tipB: 0.3, bright, hue: 0, bias: 2.5, forks: r() < 0.6 ? 1 : 0, forkLen: 0.4 }, r);
    }
    if (t < 2.6) {
      const a = (t - T.impact) * RATE;
      const far = clamp(this.camPos.distanceTo(C) / 90, 1, 2.6);
      this.star(C, (4.5 * (1 - smooth(T.impact, 2.5, t)) + 2.5) * far, env * (0.6 + 0.4 * ih(win, 1, 1)), 0, ih(win, 2, 2), 3);
      this.sparks(C, fromCenter, 16, (win - winOf(T.impact)) / RATE, 0.4242, 0, 1.0, 0.7, 0.7);
      this.flash(C, 6000 * env * Math.exp(-a * 0.15), 0);
    }
  }
}