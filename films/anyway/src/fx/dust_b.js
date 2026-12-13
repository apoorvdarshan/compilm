// fx/dust_b.js — DIRECTION B: painted dust and smoke, in the Ghibli manner.
//
// Every puff is a camera-facing card shaded as a little cumulus: a cluster of 6 sphere-cap lobes gives a lumpy
// cauliflower silhouette with its own per-lobe normals, lit in three painted tones (warm sun side, lavender sky-fill
// shadow, a deeper core shadow) with a brush-noised terminator, a hot silver lining where the low sun is behind it,
// and dry-brush streaks around the contour. Old puffs are eaten away by coarse noise into wisps instead of fading.
// Shockwaves are crisp white condensation rings (anti-aliased bands with a thin second ring, breaking into dashes).
//
//   1. meteor impact at the crystal (2.15–4.6): a white impact ring, a burst of blue-grey smoke lit cyan from below,
//      and a plume that rolls up and drifts off the shoulder, away from the B close-up camera.
//   2. shockwaves from the ape's feet at T.auraIgnite (5.0) and the gold flash (8.4, bigger): a ground ring, halo rings
//      around the body, a rolling wave of dust that billows up and curls outward, skimming streaks at its front.
//   3. the power-up (S.power, 5.0–12.6): dust streams blown outward along the ground in a slow vortex.
//   4. the hit (12.6): a white ring across the flight line, a burst of steam-white smoke, a trail of puffs behind him.
//   5. debris landing (13.6–14.6): pomfs of dust around the plaza and a big one where the house lands.
//
// Deterministic: every puff is a closed-form function of film time t (seeded integer hashes, continuous emitters are
// periodic slots), nothing is carried between frames. Cost: 2 draw calls, ≤1800 instanced cards, CPU sort per frame.
import * as THREE from 'three';
import { T, LAYOUT, keys, apeFlight, state as stateAt } from '../story.js';

const TAU = Math.PI * 2;
const AX = LAYOUT.ape[0], AZ = LAYOUT.ape[2];
const MAXP = 1800, MAXR = 40;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const eout = (x, k) => 1 - Math.exp(-k * Math.max(0, x));
const mix = (a, b, k) => a + (b - a) * k;
const POWER = [[T.roar, 0], [T.auraIgnite, 0.15], [7.2, 0.5], [T.gold, 0.78], [11.5, 1.0], [T.hit, 1.0], [T.hit + 1.0, 0.0]];
const powerAt = (t) => (t < T.roar ? 0 : keys(POWER, t));

// integer hash → [0,1)
function hh(a, b = 0, c = 0) {
  let x = Math.imul((a | 0) ^ 0x2c9277b5, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

// palettes (linear albedo)
const DUST = [0.52, 0.43, 0.35], DUST_G = [0.47, 0.43, 0.41], DUST_W = [0.60, 0.51, 0.43], SAND = [0.70, 0.57, 0.42];
const SMOKE = [0.60, 0.64, 0.74], STEAM = [0.90, 0.88, 0.86];
const dustCol = (h) => (h < 0.45 ? DUST : h < 0.8 ? DUST_G : DUST_W);

// ---------------------------------------------------------------- a tileable noise texture (R value, G fbm, B fine streak noise)
function noiseTexture(N = 256) {
  const lattice = (P, seed) => { const L = new Float32Array(P * P); for (let i = 0; i < P * P; i++) L[i] = hh(seed, i, 7); return L; };
  const q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const vnoise = (L, P, x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = q(x - xi), fy = q(y - yi);
    const i0 = ((xi % P) + P) % P, j0 = ((yi % P) + P) % P, i1 = (i0 + 1) % P, j1 = (j0 + 1) % P;
    const a = L[j0 * P + i0], b = L[j0 * P + i1], c = L[j1 * P + i0], d = L[j1 * P + i1];
    return mix(mix(a, b, fx), mix(c, d, fx), fy);
  };
  const Ls = [8, 16, 32, 64, 128].map((P, k) => ({ P, L: lattice(P, 100 + k) }));
  const L32 = lattice(32, 7), L64 = lattice(64, 9);
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    const r = vnoise(L32, 32, u * 32, v * 32);
    let f = 0, a = 0.5, s = 0;
    for (const { P, L } of Ls) { f += a * vnoise(L, P, u * P, v * P); s += a; a *= 0.5; }
    f /= s; f = clamp01((f - 0.5) * 1.6 + 0.5);
    const b = 0.65 * vnoise(L64, 64, u * 64, v * 64) + 0.35 * vnoise(Ls[4].L, 128, u * 128, v * 128);
    const o = (y * N + x) * 4;
    data[o] = r * 255; data[o + 1] = f * 255; data[o + 2] = b * 255; data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- shaders
const NOISE_GLSL = /* glsl */`
uniform sampler2D tNoise;
float nR(vec2 p) { return textureLod(tNoise, p, 0.0).r; }
float nG(vec2 p) { return textureLod(tNoise, p, 0.0).g; }
float nB(vec2 p) { return textureLod(tNoise, p, 0.0).b; }
`;

const PUFF_VS = /* glsl */`
attribute vec4 iPR;   // centre xyz, radius
attribute vec4 iQ;    // alpha, age, seed, softness
attribute vec4 iC;    // albedo rgb, glow share
attribute vec4 iX;    // stretch axis (world), stretch amount
uniform float uPush;
varying vec2 vQ;
varying vec3 vW, vA, vB, vF;
varying vec4 vI, vC;
varying float vNear, vR;
void main() {
  vec3 C = iPR.xyz; float R = iPR.w;
  vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 F = normalize(cameraPosition - C);
  vec3 A = normalize(cross(camU, F));
  vec3 B = cross(F, A);
  float st = 1.0;
  vec3 ax = iX.xyz - F * dot(iX.xyz, F);
  float al = length(ax);
  if (iX.w > 0.0 && al > 0.06) { A = ax / al; B = cross(F, A); st = 1.0 + iX.w * al; }
  vec2 q = position.xy * 1.22;
  vec3 P = C + (A * q.x * st + B * q.y) * R;
  float dc = length(C - cameraPosition);
  float k = max(0.02, (dc - uPush * R) / dc);
  vec3 Pp = cameraPosition + (P - cameraPosition) * k;
  vQ = q; vW = P; vA = A; vB = B; vF = F; vI = iQ; vC = iC; vR = R;
  vNear = smoothstep(0.9 * R, 2.6 * R + 3.0, dc);
  gl_Position = projectionMatrix * viewMatrix * vec4(Pp, 1.0);
}
`;

const PUFF_FS = /* glsl */`
${NOISE_GLSL}
uniform vec3 uSunDir, uSunCol, uSky, uGround, uFogCol, uGlowPos, uGlowCol;
uniform float uFogD, uGlowR;
varying vec2 vQ;
varying vec3 vW, vA, vB, vF;
varying vec4 vI, vC;
varying float vNear, vR;
float h11(float n) { return fract(sin(n) * 43758.5453123); }
void main() {
  vec2 p = vQ;
  float alpha = vI.x, age = vI.y, seed = vI.z, soft = vI.w;
  // ---- a cumulus cluster: a main body and five lobes (union of discs; each lobe a sphere cap for shading)
  float cov = -10.0; vec2 cB = vec2(0.0); float rB = 1.0;
  vec3 nsum = vec3(0.0); float wsum = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a1 = h11(seed * 12.9898 + fi * 78.233), a2 = h11(seed * 39.3468 + fi * 11.135), a3 = h11(seed * 73.156 + fi * 52.235);
    float ang = fi * 2.39996 + seed * 6.2831 + age * (a3 - 0.5) * 2.4;
    float dist = i == 0 ? 0.03 : 0.36 + 0.2 * a1;
    vec2 c = dist * vec2(cos(ang), 0.8 * sin(ang) + 0.18);
    float r = i == 0 ? 0.68 : 0.33 + 0.17 * a2;
    vec2 d = p - c;
    float l = length(d);
    float cv = r - l;
    if (cv > cov) { cov = cv; cB = c; rB = r; }
    float z = sqrt(max(r * r - l * l, 0.0)) + (i == 0 ? 0.0 : 0.10 * a1);
    float w = exp(10.0 * (z - 0.6));
    nsum += w * vec3(d / r, max(z, 0.0) / r);
    wsum += w;
  }
  vec3 n = normalize(nsum / max(wsum, 1e-6) + vec3(0.0, 0.0, 0.05));
  // ---- coverage with a dry-brush contour and age erosion
  vec2 dB = p - cB;
  float angU = atan(dB.y, dB.x) * 0.15915494 + 0.5;
  float radB = length(dB) / rB;
  float streak = nB(vec2(angU * 2.0 + seed * 0.37, radB * 0.9 + seed * 0.71 + age * 0.12));
  float coarse = nR(p * 0.085 + vec2(seed * 0.53, seed * 0.29 + age * 0.04));
  float e = smoothstep(0.32, 1.0, age);
  float c = cov / 0.68;
  c += (streak - 0.5) * 0.065 * (1.0 - 0.5 * soft);
  c -= e * (1.05 * coarse + 0.18);
  float aa = fwidth(c) * 1.1 + 0.008 + 0.30 * soft;
  float a = smoothstep(0.0, aa, c);
  a *= (0.80 + 0.20 * smoothstep(0.0, 0.45, c)) * (1.0 - 0.15 * e);
  // ---- painted light
  vec3 nW = normalize(vA * n.x + vB * n.y + vF * n.z);
  vec3 L = uSunDir;
  float paint = nG(p * 0.55 + vec2(seed * 1.37, seed * 0.61)) - 0.5;
  float ndl = dot(nW, L) + paint * 0.42;
  float lit = smoothstep(0.08, 0.32, ndl);
  float core = smoothstep(-0.62, -0.22, ndl);
  vec3 alb = vC.rgb;
  vec3 amb = mix(uGround, uSky, 0.55 + 0.45 * nW.y);
  vec3 col = alb * amb * mix(0.68, 1.0, core);
  col += alb * uSunCol * lit;
  vec3 V = normalize(cameraPosition - vW);
  float behind = max(dot(-V, L), 0.0);
  float edge = 1.0 - smoothstep(0.0, 0.22, c);
  float rimEdge = pow(clamp(1.0 - n.z, 0.0, 1.0), 3.0) * (0.35 + 0.65 * edge);
  float rimFace = smoothstep(0.05, 0.55, dot(nW, L));
  col += uSunCol * rimEdge * rimFace * (0.12 + 1.1 * behind * behind) * mix(0.6, 1.0, alb.r);
  col += uSunCol * edge * smoothstep(-0.1, 0.5, dot(nW, L)) * pow(behind, 3.0) * 0.3;
  vec3 toG = uGlowPos - vW; float dg = length(toG) + 1e-3;
  float gf = smoothstep(-0.08, 0.3, dot(nW, toG / dg) + paint * 0.35) * 0.85 + 0.15;
  col += alb * uGlowCol * gf * (0.25 + vC.a) / (1.0 + dg * dg / (uGlowR * uGlowR));
  col *= 0.94 + 0.12 * nR(p * 0.45 + seed * 0.77);
  float dist = length(vW - cameraPosition);
  float fz = uFogD * dist;
  col = mix(col, uFogCol, 1.0 - exp(-fz * fz));
  a *= smoothstep(0.0, max(0.6, 0.22 * vR), vW.y + 0.15) * vNear * alpha;
  if (a < 0.002) discard;
  gl_FragColor = vec4(col, a);
}
`;

const RING_VS = /* glsl */`
attribute vec4 iP;    // centre xyz, radius
attribute vec4 iN;    // normal xyz, band thickness (relative)
attribute vec4 iQ;    // age, alpha, seed, haze
attribute vec4 iC;    // radiance rgb, softness
varying vec2 vL;
varying vec3 vW;
varying vec4 vQ, vC;
varying float vTh;
void main() {
  vec3 N = normalize(iN.xyz);
  vec3 ref = abs(N.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T1 = normalize(cross(N, ref));
  vec3 T2 = cross(N, T1);
  vec3 P = iP.xyz + (T1 * position.x + T2 * position.y) * iP.w;
  vL = position.xy; vW = P; vQ = iQ; vC = iC; vTh = iN.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}
`;

const RING_FS = /* glsl */`
${NOISE_GLSL}
uniform vec3 uFogCol;
uniform float uFogD;
varying vec2 vL;
varying vec3 vW;
varying vec4 vQ, vC;
varying float vTh;
void main() {
  float rho = length(vL);
  float age = vQ.x, seed = vQ.z;
  float th = vTh;
  float fw = fwidth(rho) * 1.2 + 1e-4;
  float angU = atan(vL.y, vL.x) * 0.15915494 + 0.5;
  float d = rho - 1.0;
  float outer = 1.0 - smoothstep(-fw, fw, d);
  float trail = smoothstep(-th * 1.8, 0.0, d);
  float core = smoothstep(-th * 0.32 - fw, -th * 0.32 + fw, d);
  float band = outer * (0.42 * trail * trail + 0.58 * core);
  float d2 = rho - (1.0 - th * 2.6);
  float band2 = (1.0 - smoothstep(-fw, fw, d2)) * smoothstep(-0.42 * th - fw, -0.42 * th + fw, d2);
  float haze = outer * smoothstep(-0.32, 0.0, d) * vQ.w;
  float n1 = nB(vec2(angU * 5.0 + seed, rho * 2.5 + age * 0.3));
  float n2 = nR(vec2(angU * 13.0 + seed * 1.7, rho * 6.0));
  float er = smoothstep(0.15, 1.0, age);
  float keep = smoothstep(er * 0.85 - 0.06, er * 0.85 + 0.06, 0.72 * n1 + 0.28 * n2 + 0.08);
  float a = (band + 0.55 * band2) * keep + haze * (1.0 - er) * (0.6 + 0.4 * n1);
  a *= vQ.y;
  vec3 col = vC.rgb * (0.72 + 0.38 * core * outer) * (0.92 + 0.16 * n2);
  float fz = uFogD * length(vW - cameraPosition);
  col = mix(col, uFogCol, 1.0 - exp(-fz * fz));
  if (a < 0.002) discard;
  gl_FragColor = vec4(col, a);
}
`;

// ---------------------------------------------------------------- the module
export default class DustB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'dust_b';
    ctx.scene.add(this.root);
    this.noise = noiseTexture(256);
    this.crystal = new THREE.Vector3(...LAYOUT.crystal);
    this.chest = new THREE.Vector3(...LAYOUT.apeChest);
    this.feet = new THREE.Vector3(AX, 0, AZ);
    this.shoulderN = new THREE.Vector3(-0.78, 0.6, -0.12).normalize();
    this.hitDir = new THREE.Vector3(LAYOUT.splash[0] - AX, 0, LAYOUT.splash[2] - AZ).normalize().add(new THREE.Vector3(0, 0.25, 0)).normalize();
    this.U = {
      tNoise: { value: this.noise }, uPush: { value: 0.45 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
      uFogCol: { value: new THREE.Color() }, uFogD: { value: 0 },
      uGlowPos: { value: new THREE.Vector3() }, uGlowCol: { value: new THREE.Color(0, 0, 0) }, uGlowR: { value: 10 },
    };
    const quad = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    this.pBuf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAXP * 16), 16, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPR', new THREE.InterleavedBufferAttribute(this.pBuf, 4, 0));
    g.setAttribute('iQ', new THREE.InterleavedBufferAttribute(this.pBuf, 4, 4));
    g.setAttribute('iC', new THREE.InterleavedBufferAttribute(this.pBuf, 4, 8));
    g.setAttribute('iX', new THREE.InterleavedBufferAttribute(this.pBuf, 4, 12));
    g.instanceCount = 0;
    this.puffMat = new THREE.ShaderMaterial({
      uniforms: this.U, vertexShader: PUFF_VS, fragmentShader: PUFF_FS,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, toneMapped: false,
    });
    this.puffs = new THREE.Mesh(g, this.puffMat); this.puffs.frustumCulled = false; this.puffs.renderOrder = 2;
    this.root.add(this.puffs);
    const ring = new THREE.RingGeometry(0.62, 1.035, 192, 1);
    const rg = new THREE.InstancedBufferGeometry();
    rg.index = ring.index; rg.setAttribute('position', ring.attributes.position);
    this.rBuf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAXR * 16), 16, 1).setUsage(THREE.DynamicDrawUsage);
    rg.setAttribute('iP', new THREE.InterleavedBufferAttribute(this.rBuf, 4, 0));
    rg.setAttribute('iN', new THREE.InterleavedBufferAttribute(this.rBuf, 4, 4));
    rg.setAttribute('iQ', new THREE.InterleavedBufferAttribute(this.rBuf, 4, 8));
    rg.setAttribute('iC', new THREE.InterleavedBufferAttribute(this.rBuf, 4, 12));
    rg.instanceCount = 0;
    this.ringMat = new THREE.ShaderMaterial({
      uniforms: { tNoise: this.U.tNoise, uFogCol: this.U.uFogCol, uFogD: this.U.uFogD }, vertexShader: RING_VS, fragmentShader: RING_FS,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, toneMapped: false,
    });
    this.rings = new THREE.Mesh(rg, this.ringMat); this.rings.frustumCulled = false; this.rings.renderOrder = 6;
    this.root.add(this.rings);
    this.P = new Float32Array(MAXP * 16); this.n = 0;
    this.R = new Float32Array(MAXR * 16); this.nr = 0;
    this.order = new Uint16Array(MAXP); this.depth = new Float32Array(MAXP);
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this.landings = this.makeLandings();
  }

  async init() {
    try { const L = this.detectLandings(); if (L && L.length >= 3) this.landings = L; } catch (e) { /* keep the scattered set */ }
    try {
      const ape = this.ctx.get('ape');
      if (ape?.joint) {
        const v = new THREE.Vector3();
        const ok = (a, b, d) => Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z) && a.distanceTo(b) < d;
        ape.update?.(T.impact + 0.02, stateAt(T.impact + 0.02));
        ape.joint('crystal', v); if (ok(v, this.crystal, 14)) this.crystal.copy(v);
        ape.update?.(T.hit, stateAt(T.hit));
        ape.joint('chest', v); if (ok(v, this.chest, 14)) this.chest.copy(v);
        ape.update?.(T.auraIgnite, stateAt(T.auraIgnite));
        const a = ape.joint('footL', new THREE.Vector3()), b = ape.joint('footR', new THREE.Vector3());
        v.copy(a).add(b).multiplyScalar(0.5); v.y = 0; if (ok(v, this.feet, 12)) this.feet.copy(v);
      }
    } catch (e) { /* keep the layout defaults */ }
  }

  add(x, y, z, r, alpha, age, seed, soft, col, glow = 0, sx = 0, sy = 0, sz = 0, st = 0) {
    if (this.n >= MAXP || alpha <= 0.004 || r <= 0.05) return;
    const o = this.n++ * 16, d = this.P;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r;
    d[o + 4] = alpha; d[o + 5] = age; d[o + 6] = seed; d[o + 7] = soft;
    d[o + 8] = col[0]; d[o + 9] = col[1]; d[o + 10] = col[2]; d[o + 11] = glow;
    d[o + 12] = sx; d[o + 13] = sy; d[o + 14] = sz; d[o + 15] = st;
  }
  ring(x, y, z, R, nx, ny, nz, th, age, alpha, seed, haze, rgb, soft = 0) {
    if (this.nr >= MAXR || alpha <= 0.004 || R <= 0.05) return;
    const o = this.nr++ * 16, d = this.R;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = R;
    d[o + 4] = nx; d[o + 5] = ny; d[o + 6] = nz; d[o + 7] = th;
    d[o + 8] = age; d[o + 9] = alpha; d[o + 10] = seed; d[o + 11] = haze;
    d[o + 12] = rgb[0]; d[o + 13] = rgb[1]; d[o + 14] = rgb[2]; d[o + 15] = soft;
  }

  meteorSmoke(t) {
    const tau = t - T.impact; if (tau < 0 || tau > 3.0) return;
    const C = this.crystal, N = this.shoulderN;
    const toLane = this._v.set(LAYOUT.street.x - C.x, 1.6 - C.y, 278 - C.z).normalize();
    for (let k = 0; k < 2; k++) {
      const tt = tau - 0.06 * k; if (tt < 0 || tt > 0.6) continue;
      const age = tt / 0.6;
      this.ring(C.x, C.y, C.z, 1.5 + (k ? 16 : 24) * eout(tt, 9), toLane.x, toLane.y, toLane.z, k ? 0.05 : 0.08, age, (1 - sstep(0.45, 1, age)) * (k ? 0.7 : 1), 3 + k, 0.25, [1.75, 1.85, 1.95]);
    }
    const e1 = new THREE.Vector3(toLane.z, 0, -toLane.x).normalize(), e2 = new THREE.Vector3().crossVectors(toLane, e1).normalize();
    for (let i = 0; i < 46; i++) {
      const h = (k) => hh(11, i, k);
      const life = 0.85 + 0.75 * h(1); const age = tau / life; if (age >= 1) continue;
      const ph = ((i + 0.8 * h(3)) / 46) * TAU;
      const ca = Math.cos(ph), sa = Math.sin(ph);
      const out = -0.35 - 0.5 * h(2);                                                     // and away from the lens (behind the shoulder)
      const dx = e1.x * ca + e2.x * sa + toLane.x * out + N.x * 0.35, dy = e1.y * ca + e2.y * sa + toLane.y * out + N.y * 0.35, dz = e1.z * ca + e2.z * sa + toLane.z * out + N.z * 0.35;
      const travel = 3 + (13 + 17 * h(4)) * eout(tau, 5.0);
      const Rp = (2.4 + 3.8 * Math.pow(h(5), 1.3)) * (0.45 + 1.0 * eout(tau, 3.0));
      const x = C.x + dx * travel - 1.4 * tau, y = C.y + dy * travel + 2.0 * tau, z = C.z + dz * travel - 3.0 * tau;
      const a = 0.92 * sstep(0, 0.03, tau) * (1 - sstep(0.5, 1, age));
      this.add(x, y, z, Rp, a, age, 11 + i * 0.137, 0, SMOKE, 1.0);
    }
    for (let j = 0; j < 30; j++) {
      const tb = T.impact + 0.035 * j; const tt = t - tb; if (tt < 0) continue;
      const h = (k) => hh(12, j, k);
      const life = 1.3 + 0.9 * h(1); const age = tt / life; if (age >= 1) continue;
      const x = C.x + N.x * 2.2 + (h(2) - 0.5) * 2.5 - 1.6 * tt - 1.0 * tt * h(3);
      const y = C.y + N.y * 2.2 + 1.0 + 9 * eout(tt, 0.9) + 1.5 * h(4);
      const z = C.z + N.z * 2.2 - 1.5 - 3.6 * tt + (h(5) - 0.5) * 2.0;
      const Rp = (1.0 + 0.9 * h(6)) * (0.6 + 3.2 * eout(tt, 0.8));
      const a = 0.88 * Math.exp(-(tb - T.impact) * 1.9) * sstep(0, 0.06, tt) * (1 - sstep(0.5, 1, age));
      this.add(x, y, z, Rp, a, age, 12 + j * 0.173, 0.05, SMOKE, 0.7);
    }
  }

  shockwave(t, t0, s, seed) {
    const tau = t - t0; if (tau < 0 || tau > 3.4 * Math.sqrt(s)) return;
    const F = this.feet;
    const Rmax = 70 * Math.pow(s, 0.65), k = 2.4 / Math.sqrt(s);
    const front = (tt) => 6 + Rmax * eout(tt, k);
    const rgb = [1.75, 1.7, 1.62];
    for (let j = 0; j < 1; j++) {
      const tt = tau - 0.05 * j, life = 1.5 * Math.sqrt(s); if (tt < 0 || tt > life) continue;
      const age = tt / life;
      this.ring(F.x, 1.1 + 0.4 * j, F.z, front(tt) * (j ? 0.93 : 1.04), 0, 1, 0, j ? 0.022 : 0.04, age, (1 - sstep(0.4, 1, age)) * (j ? 0.6 : 1), seed + j, 0.3, rgb);
    }
    const halos = s > 1.2 ? [[44, 1.15, 0.06, 0.045, 0.0], [26, 0.9, -0.07, 0.03, 0.07]] : [[22, 0.85, 0.07, 0.045, 0.02]];
    halos.forEach(([y, rk, tilt, th, delay], j) => {
      const tt = tau - delay, life = 0.9 * Math.sqrt(s); if (tt < 0 || tt > life) return;
      const age = tt / life;
      this.ring(F.x, y, F.z, 8 + Rmax * rk * eout(tt, 3.2), Math.sin(tilt), Math.cos(tilt), Math.sin(tilt * 0.6), th, age, (1 - sstep(0.35, 1, age)) * 0.95, seed + 5 + j, 0.18, rgb);
    });
    const N = Math.round(80 * s);
    for (let i = 0; i < N; i++) {
      const h = (q) => hh(seed, i, q);
      const tt = tau - 0.05 * h(1); if (tt <= 0) continue;
      const layer = h(5);
      const life = (1.2 + 1.5 * h(2)) * Math.sqrt(s) * (0.65 + 0.5 * layer); const age = tt / life; if (age >= 1) continue;
      const ang = ((i + 0.7 * h(3)) / N) * TAU + (h(4) - 0.5) * 0.25 * tt;
      const D = Rmax * mix(1.0, 0.58, layer) * (0.88 + 0.12 * h(6));
      const r = 5 + D * eout(tt, k * mix(1.05, 0.8, layer));
      const Rp = (2.2 + 4.6 * Math.pow(h(7), 1.5)) * Math.pow(s, 0.75) * (0.5 + 1.0 * eout(tt, 2.0)) * (1 + 0.8 * layer);
      const y = Rp * 0.5 + layer * (2 + 5 * s) * eout(tt, 1.5) + Rp * 0.2 * layer;
      const a = 0.93 * sstep(0, 0.05, tt) * (1 - sstep(0.7, 1, age));
      this.add(F.x + Math.cos(ang) * r, y, F.z + Math.sin(ang) * r, Rp, a, age, seed + i * 0.0731, 0, dustCol(h(8)), 0.5);
    }
    const M = Math.round(24 * s);
    for (let i = 0; i < M; i++) {
      const h = (q) => hh(seed + 50, i, q);
      const tt = tau - 0.04 * h(1); if (tt <= 0) continue;
      const life = (1.5 + 1.0 * h(2)) * Math.sqrt(s); const age = tt / life; if (age >= 1) continue;
      const ang = ((i + h(3)) / M) * TAU;
      const r = (11 + 9 * h(4)) * (1 + 0.35 * s * eout(tt, 1.6)) + 8 * s * eout(tt, 1.0);
      const Rp = (3.6 + 3.6 * h(5)) * Math.pow(s, 0.8) * (0.55 + 0.9 * eout(tt, 1.6));
      const y = Rp * 0.45 + (0.5 + 3 * h(6)) * s * eout(tt, 1.2);
      const a = 0.9 * sstep(0, 0.06, tt) * (1 - sstep(0.45, 1, age));
      this.add(F.x + Math.cos(ang) * r, y, F.z + Math.sin(ang) * r, Rp, a, age, seed + 50 + i * 0.113, 0, dustCol(h(7)), 0.8);
    }
    const K = Math.round(40 * s);
    for (let i = 0; i < K; i++) {
      const h = (q) => hh(seed + 90, i, q);
      const tt = tau - 0.02 * h(1); if (tt <= 0) continue;
      const life = 0.6 + 0.6 * h(2); const age = tt / life; if (age >= 1) continue;
      const ang = ((i + h(3)) / K) * TAU;
      const r = front(tt) * (0.94 + 0.08 * h(4));
      const Rp = (1.2 + 1.4 * h(5)) * Math.pow(s, 0.6);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const a = 0.75 * sstep(0, 0.05, tt) * (1 - sstep(0.3, 1, age));
      this.add(F.x + ca * r, Rp * 0.45 + 0.3, F.z + sa * r, Rp, a, age * 0.6, seed + 90 + i * 0.191, 0.35, dustCol(h(6)), 0.4, ca, 0, sa, 2.6 + 2.0 * h(7));
    }
  }

  powerDust(t) {
    if (t < T.auraIgnite - 0.1 || t > T.hit + 4.5) return;
    const F = this.feet;
    const M = 260;
    for (let i = 0; i < M; i++) {
      const life = 1.7 + 1.6 * hh(77, i, 1), ph = hh(77, i, 2);
      const cyc = Math.floor(t / life - ph);
      const tb = (cyc + ph) * life, age = (t - tb) / life;
      if (tb < T.auraIgnite || tb > T.hit) continue;
      const P = powerAt(tb); if (P < 0.02) continue;
      const h = (q) => hh(i * 7919 + 13, cyc, q);
      const streak = false;
      const ang0 = TAU * h(1);
      const r0 = 6 + 10 * h(2);
      const travel = (12 + 28 * h(3)) * (0.55 + 0.6 * P);
      const rr = r0 + travel * eout(age, 2.0) / eout(1, 2.0);
      const ang = ang0 + (h(4) - 0.5) * 0.2 + 0.32 * age * (0.5 + P);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      let Rp = (2.5 + 4.0 * Math.pow(h(5), 1.3)) * (0.6 + 0.7 * P) * (0.45 + 1.1 * age);
      if (streak) Rp *= 0.55;
      const y = Rp * 0.42 + (0.3 + 4 * h(6) * P) * age;
      const a = (streak ? 0.42 : 0.8) * Math.min(1, 0.3 + P) * sstep(0, 0.12, age) * (1 - sstep(0.7, 1, age)) * (1 - sstep(T.hit, T.hit + 1.6, t));
      if (streak) this.add(F.x + ca * rr, y, F.z + sa * rr, Rp, a, age * 0.7, 300 + i * 0.37 + cyc * 0.011, 0.5, dustCol(h(7)), 0.2, -sa * 0.35 + ca, 0, ca * 0.35 + sa, 2.2 + 2.5 * h(8));
      else this.add(F.x + ca * rr, y, F.z + sa * rr, Rp, a, age, 300 + i * 0.37 + cyc * 0.011, 0, dustCol(h(7)), 0.4);
    }
  }

  apeBody(t) {
    const fly = Math.min(1, Math.max(0, (t - T.hit) / (T.splash - T.hit)));
    const f = apeFlight(fly);
    const off = new THREE.Vector3(0, 32, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), f.spin * 0.5);
    return new THREE.Vector3(...f.pos).add(new THREE.Vector3(0, 16, 0)).add(off.multiplyScalar(0.5));
  }
  hitBurst(t) {
    const tau = t - T.hit; if (tau < 0 || tau > 3.2) return;
    const C = this.chest, D = this.hitDir;
    for (let k = 0; k < 3; k += 2) {
      const tt = tau - 0.045 * k, life = k === 2 ? 0.9 : 0.55; if (tt < 0 || tt > life) continue;
      const age = tt / life;
      const R = k === 2 ? 4 + 70 * eout(tt, 3.5) : 2 + (k ? 30 : 44) * eout(tt, 8);
      const off = k === 2 ? 0 : -3 * k;
      this.ring(C.x + D.x * off, C.y + D.y * off, C.z + D.z * off, R, D.x, D.y, D.z, k === 2 ? 0.018 : k ? 0.05 : 0.07, age, (1 - sstep(0.4, 1, age)) * (k === 2 ? 0.45 : 1), 20 + k, 0.2, [1.95, 1.95, 1.95]);
    }
    for (let i = 0; i < 60; i++) {
      const h = (q) => hh(31, i, q);
      const life = 1.3 + 1.4 * h(1); const age = tau / life; if (age >= 1) continue;
      const u = h(2) * 2 - 1, ph = TAU * h(3), s = Math.sqrt(1 - u * u);
      let dx = s * Math.cos(ph), dy = s * Math.sin(ph) * 0.7, dz = u;
      const along = dx * D.x + dy * D.y + dz * D.z;
      const bias = h(4) < 0.55 ? 1.1 : -0.5;
      dx += D.x * bias; dy += D.y * bias + 0.15; dz += D.z * bias;
      const travel = (10 + 24 * h(5)) * eout(tau, 5.0) * (along > 0 ? 1.2 : 0.9);
      const Rp = (3.5 + 4.5 * Math.pow(h(6), 1.3)) * (0.4 + 1.0 * eout(tau, 3.0));
      const a = 0.95 * sstep(0, 0.02, tau) * (1 - sstep(0.5, 1, age));
      this.add(C.x + dx * travel, C.y + dy * travel + 1.5 * tau, C.z + dz * travel, Rp, a, age, 31 + i * 0.217, 0, STEAM, 0.6);
    }
    for (let j = 0; j < 30; j++) {
      const tb = T.hit + 0.02 + 0.014 * j; const tt = t - tb; if (tt < 0) continue;
      const h = (q) => hh(32, j, q);
      const life = 0.9 + 0.8 * h(1); const age = tt / life; if (age >= 1) continue;
      const p = this.apeBody(tb);
      const Rp = (2.5 + 2.5 * h(2)) * (0.5 + 1.2 * eout(tt, 2.5)) * (1 + 0.04 * j);
      const a = 0.85 * (1 - j / 34) * sstep(0, 0.03, tt) * (1 - sstep(0.4, 1, age));
      this.add(p.x + (h(3) - 0.5) * 6, p.y + (h(4) - 0.5) * 6 + 1.2 * tt, p.z + (h(5) - 0.5) * 6, Rp, a, age, 32 + j * 0.31, 0.05, STEAM, 0.2);
    }
  }

  // Watch the debris module fall (it is a pure function of t too): every top-level piece whose drop stops between
  // 13.3 and 15.0 s is a landing, at its own place and time, sized by its bounds. Falls back to a scattered set.
  detectLandings() {
    const deb = this.ctx.film?.mods?.debris;
    if (!deb?.root || !deb.update) return null;
    const objs = deb.root.children.filter((o) => o.isObject3D && !o.isLight);
    if (objs.length < 3 || objs.length > 600) return null;
    const dt = 1 / 30, ts = [];
    for (let t = 12.9; t <= 15.2; t += dt) ts.push(t);
    const Y = objs.map(() => new Float32Array(ts.length)), X = objs.map(() => new Float32Array(ts.length)), Z = objs.map(() => new Float32Array(ts.length));
    const p = new THREE.Vector3();
    ts.forEach((t, k) => {
      deb.update(t, stateAt(t));
      objs.forEach((o, i) => { o.updateWorldMatrix(true, false); p.setFromMatrixPosition(o.matrixWorld); X[i][k] = p.x; Y[i][k] = p.y; Z[i][k] = p.z; });
    });
    const box = new THREE.Box3(), sz = new THREE.Vector3(), out = [];
    objs.forEach((o, i) => {
      for (let k = 2; k < ts.length - 2; k++) {
        const vin = (Y[i][k - 1] - Y[i][k]) / dt, vout = (Y[i][k] - Y[i][k + 1]) / dt;
        if (vin > 6 && vout < 0.6 * vin && Y[i][k] < 25 && ts[k] > 13.3 && ts[k] < 15.0) {
          if (!o.visible) return;
          box.setFromObject(o); box.getSize(sz);
          const r = Math.max(sz.x, sz.z);
          if (!Number.isFinite(r) || r < 0.5 || r > 60) return;
          const x = X[i][k], z = Z[i][k];
          const house = Math.hypot(x - LAYOUT.house[0], z - LAYOUT.house[2]) < 10;
          out.push({ x, z, t: ts[k] - 0.01, size: house ? 2.1 : Math.min(1.9, 0.45 + 0.16 * r), seed: 400 + i * 17, sand: z < -2, house });
          return;
        }
      }
    });
    out.sort((a, b) => b.size - a.size);
    return out.slice(0, 40);
  }
  makeLandings() {
    const L = [];
    for (let k = 0; k < 14; k++) {
      const ang = TAU * hh(91, k, 1), rho = 24 + 66 * hh(91, k, 2);
      const x = AX + Math.cos(ang) * rho, z = AZ + 6 + Math.sin(ang) * rho * 0.85;
      if (Math.hypot(x - LAYOUT.house[0], z - LAYOUT.house[2]) < 12) continue;
      L.push({ x, z, t: 13.55 + 1.0 * hh(91, k, 3), size: 0.55 + 1.1 * Math.pow(hh(91, k, 4), 1.6), seed: 400 + k * 17, sand: z < -2 });
    }
    L.push({ x: LAYOUT.house[0], z: LAYOUT.house[2], t: 14.37, size: 2.1, seed: 4040, sand: false, house: true });
    return L;
  }
  landingPuffs(t) {
    for (const E of this.landings) {
      const tau = t - E.t; if (tau < 0 || tau > 2.6) continue;
      const s = E.size, col = E.sand ? SAND : null;
      if (E.house || s > 1.2) {
        const life = E.house ? 0.55 : 0.4, age = tau / life;
        if (age < 1) this.ring(E.x, 0.45, E.z, 1 + (E.house ? 15 : 6 * s) * eout(tau, 7), 0, 1, 0, 0.07, age, 1 - sstep(0.35, 1, age), E.seed, 0.25, [1.6, 1.55, 1.48]);
      }
      const n = Math.round(9 + 6 * s);
      for (let j = 0; j < n; j++) {
        const h = (q) => hh(E.seed, j, q);
        const life = 1.0 + 0.9 * s * (0.5 + 0.5 * h(1)); const age = tau / life; if (age >= 1) continue;
        const ang = ((j + 0.6 * h(2)) / n) * TAU;
        const travel = (2.2 + 5.0 * s) * (0.6 + 0.4 * h(3));
        const r = 0.6 * s + travel * eout(tau, 5.5);
        const Rp = (0.8 + 1.4 * s) * (0.6 + 0.4 * h(4)) * (0.5 + 0.8 * eout(tau, 3.0));
        const y = Rp * 0.4 + 0.5 * tau * h(5);
        const a = 0.9 * sstep(0, 0.03, tau) * (1 - sstep(0.45, 1, age));
        this.add(E.x + Math.cos(ang) * r, y, E.z + Math.sin(ang) * r, Rp, a, age, E.seed + j * 0.29, 0, col ?? dustCol(h(6)), 0);
      }
      for (let j = 0; j < (E.house ? 5 : 2); j++) {
        const h = (q) => hh(E.seed + 1, j, q);
        const life = 1.3 + 0.8 * s * h(1); const age = tau / life; if (age >= 1) continue;
        const Rp = (1.0 + 1.5 * s) * (0.5 + 0.7 * eout(tau, 2.0));
        const y = Rp * 0.6 + (1.5 + 2.2 * s) * eout(tau, 2.5) + j * 0.8;
        const a = 0.85 * sstep(0, 0.05, tau) * (1 - sstep(0.4, 1, age));
        this.add(E.x + (h(2) - 0.5) * 3 * s, y, E.z + (h(3) - 0.5) * 3 * s, Rp, a, age, E.seed + 1 + j * 0.41, 0, col ?? dustCol(h(4)), 0);
      }
    }
  }

  glow(t, S) {
    const U = this.U;
    const tau = t - T.impact;
    if (t >= T.hit) {
      const k = Math.exp(-(t - T.hit) * 7) * 3.5;
      U.uGlowPos.value.copy(this.chest); U.uGlowCol.value.setRGB(1.5 * k, 1.45 * k, 1.35 * k); U.uGlowR.value = 30;
    } else if (t >= T.auraIgnite - 0.05) {
      const k = 0.55 + 1.1 * (S.power ?? 0) + 3.0 * (S.goldFlash ?? 0);
      U.uGlowPos.value.set(this.feet.x, 18, this.feet.z); U.uGlowCol.value.setRGB(1.6 * k, 1.0 * k, 0.32 * k); U.uGlowR.value = 46;
    } else if (tau >= 0) {
      const k = 4.0 * Math.exp(-tau * 5) + 1.0 * (S.crystal ?? 0);
      U.uGlowPos.value.copy(this.crystal); U.uGlowCol.value.setRGB(0.3 * k, 0.95 * k, 1.15 * k); U.uGlowR.value = 9;
    } else U.uGlowCol.value.setRGB(0, 0, 0);
  }

  update(t, S) {
    this.n = 0; this.nr = 0;
    this.meteorSmoke(t);
    this.shockwave(t, T.auraIgnite, 1.0, 1000);
    this.shockwave(t, T.gold, 1.85, 2000);
    this.powerDust(t);
    this.hitBurst(t);
    this.landingPuffs(t);
    const L = S.light, U = this.U;
    U.uSunDir.value.copy(L.sunDir).normalize();
    U.uSunCol.value.copy(L.sunColor).multiplyScalar(L.sunIntensity * 0.85);
    U.uSky.value.copy(L.skyColor).multiplyScalar(L.hemiIntensity * 1.35);
    U.uGround.value.copy(L.groundColor).multiplyScalar(L.hemiIntensity * 0.9);
    const fog = this.ctx.scene.fog;
    U.uFogCol.value.copy(fog?.color ?? L.fogColor); U.uFogD.value = fog?.density ?? L.fogDensity;
    this.glow(t, S);
    const cam = this.ctx.camera, cp = cam.position;
    const f = this._f.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(this._q));
    const n = this.n, P = this.P;
    for (let i = 0; i < n; i++) { const o = i * 16; this.order[i] = i; this.depth[i] = (P[o] - cp.x) * f.x + (P[o + 1] - cp.y) * f.y + (P[o + 2] - cp.z) * f.z; }
    const ord = Array.from(this.order.subarray(0, n)).sort((a, b) => this.depth[b] - this.depth[a]);
    const dst = this.pBuf.array;
    for (let i = 0; i < n; i++) dst.set(P.subarray(ord[i] * 16, ord[i] * 16 + 16), i * 16);
    this.pBuf.needsUpdate = true;
    this.puffs.geometry.instanceCount = n;
    this.puffs.visible = n > 0;
    this.rBuf.array.set(this.R.subarray(0, this.nr * 16));
    this.rBuf.needsUpdate = true;
    this.rings.geometry.instanceCount = this.nr;
    this.rings.visible = this.nr > 0;
  }
}