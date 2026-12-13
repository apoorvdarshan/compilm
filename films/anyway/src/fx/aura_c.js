// fx/aura_c.js — the golden power-up aura, take C: VOLUMETRIC.
//
// The flame is a raymarched volume around the ape. His joints become a chain of capsules whose distance field is
// stretched along the flow (up while he stands, behind him once he flies); turbulent 3D noise (a baked, periodic
// gradient-noise 3D texture, domain-warped and scrolling with the flow) tears its edge into rising tongues. The march
// keeps the hottest value met along each ray (with parabolic peak refinement, so the iso-contours stay smooth) and
// that value is graded into hard anime tone bands: white-hot core → yellow → gold-orange → deep rim (pale cyan-white
// before the gold transformation at 8.4, rich gold after).
// The real silhouette comes from a per-frame depth + id mask of the ape (and the lizard / debris when near), drawn in the
// volume's onBeforeRender (the three.js Reflector pattern): rays stop at the body, the aura over his front stays
// translucent, and a blurred copy of the mask gives the white-hot inner rim that hugs whichever ape take is loaded.
// Around it: streaming energy streaks, a ground ring with pulses, a ring wall, a light pillar, the gold-flash burst
// (shock sphere, ground shock ring, starburst), sputtering trail puffs after the hit, and one gold PointLight.
// Deterministic: everything is a function of t and S (hash-based noise, no state between frames).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { T, LAYOUT, APE, apeFlight, clamp, inv, smooth, lerp, hash } from '../story.js';

const HIT = T.hit, SPL = T.splash, GOLD = T.gold, IGN = T.auraIgnite;
const NSEG = 14;
const easeOut3 = (x) => 1 - Math.pow(1 - clamp(x), 3);
const f2 = (v) => Number(v).toFixed(4);

// ---------------------------------------------------------------- baked noise: 64³ periodic gradient noise, 4 channels
function bakeNoise(N = 64, C = 8) {
  const out = new Uint16Array(N * N * N * 4);
  let s = 20261213 >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const G = [];
  for (let c = 0; c < 4; c++) {
    const g = new Float32Array(C * C * C * 3);
    for (let i = 0; i < C * C * C; i++) {
      let x, y, z, l;
      do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 1e-3);
      l = Math.sqrt(l); g[i * 3] = x / l; g[i * 3 + 1] = y / l; g[i * 3 + 2] = z / l;
    }
    G.push(g);
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const toH = THREE.DataUtils.toHalfFloat;
  const sc = C / N;
  for (let z = 0; z < N; z++) {
    const fz = z * sc, iz = Math.floor(fz), tz = fz - iz, wz = fade(tz);
    for (let y = 0; y < N; y++) {
      const fy = y * sc, iy = Math.floor(fy), ty = fy - iy, wy = fade(ty);
      for (let x = 0; x < N; x++) {
        const fx = x * sc, ix = Math.floor(fx), tx = fx - ix, wx = fade(tx);
        const o = ((z * N + y) * N + x) * 4;
        for (let c = 0; c < 4; c++) {
          const g = G[c];
          let acc = 0;
          for (let k = 0; k < 8; k++) {
            const dx = k & 1, dy = (k >> 1) & 1, dz = (k >> 2) & 1;
            const gi = ((((iz + dz) % C) * C + ((iy + dy) % C)) * C + ((ix + dx) % C)) * 3;
            const d = g[gi] * (tx - dx) + g[gi + 1] * (ty - dy) + g[gi + 2] * (tz - dz);
            acc += d * (dx ? wx : 1 - wx) * (dy ? wy : 1 - wy) * (dz ? wz : 1 - wz);
          }
          out[o + c] = toH(acc * 1.7);
        }
      }
    }
  }
  const tex = new THREE.Data3DTexture(out, N, N, N);
  tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1; tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- shared GLSL
const A = LAYOUT.ape, SP = LAYOUT.splash;
const GLSL_COMMON = `
const float HIT = ${f2(HIT)}, SPL = ${f2(SPL)};
vec3 apeBody(float tt) {
  if (tt < HIT) return vec3(${f2(A[0])}, 32.0, ${f2(A[2])});
  float u = clamp((tt - HIT) / (SPL - HIT), 0.0, 1.0);
  float k = 1.0 - pow(1.0 - u, 2.2);
  float y = 4.0 * 190.0 * k * (1.0 - k) * (1.0 - 0.15 * k) + mix(0.0, -25.0, pow(u, 6.0));
  return vec3(mix(${f2(A[0])}, ${f2(SP[0])}, k), y + 32.0, mix(${f2(A[2])}, ${f2(SP[2])}, k));
}
float h11(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
// the four anime tone bands, pale cyan-white before the gold transformation, rich gold after (linear HDR)
vec3 palRim(float g)  { return mix(vec3(0.12, 0.55, 1.00) * 0.9, vec3(1.00, 0.28, 0.035) * 0.95, g); }
vec3 palOut(float g)  { return mix(vec3(0.32, 0.80, 1.00) * 1.15, vec3(1.00, 0.54, 0.09) * 1.35, g); }
vec3 palMid(float g)  { return mix(vec3(0.70, 0.94, 1.00) * 1.75, vec3(1.00, 0.82, 0.30) * 2.1, g); }
vec3 palCore(float g) { return mix(vec3(1.00, 1.00, 1.00) * 5.5, vec3(1.00, 0.96, 0.84) * 6.5, g); }
vec3 bands(float heat, float g, float aa, out float cover) {
  float c1 = smoothstep(0.24 - aa, 0.24 + aa, heat);
  float c2 = smoothstep(0.50 - aa, 0.50 + aa, heat);
  float c3 = smoothstep(0.76 - aa, 0.76 + aa, heat);
  cover = smoothstep(0.03 - aa, 0.03 + aa, heat);
  vec3 c = mix(mix(mix(palRim(g), palOut(g), c1), palMid(g), c2), palCore(g), c3);
  float b = heat < 0.24 ? heat / 0.24 : heat < 0.5 ? (heat - 0.24) / 0.26 : heat < 0.76 ? (heat - 0.5) / 0.26 : 1.0;
  return c * (0.86 + 0.14 * b);
}
`;

// ---------------------------------------------------------------- the flame volume
const VOL_VS = `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const VOL_FS = `
precision highp float;
precision highp sampler3D;
#define NSEG ${NSEG}
#define MAXSTEPS 120
uniform vec4 uSegA[NSEG];
uniform vec4 uSegB[NSEG];
uniform vec3 uBoxMin, uBoxMax, uFlow, uBase, uCamFwd;
uniform float uTime, uThick, uTmax, uK, uAmp, uFreq, uRise, uTop, uStep, uOpacity, uGold, uHot, uRimK, uOverK, uFogD, uSmk, uDebug;
uniform vec2 uRes, uRimShift;
uniform sampler2D uMask, uRim;
uniform sampler3D uNoise;
varying vec3 vW;
${GLSL_COMMON}
// two distances in one pass: dIso (the body, unstretched: the hot inner layers hug it) and the returned dUp
// (stretched along the flow: the tall flames). The last segment is the flame crown, flames only.
float envDist(vec3 p, out float dIso) {
  float d = 1e5; dIso = 1e5;
  for (int i = 0; i < NSEG; i++) {
    vec4 a = uSegA[i], b = uSegB[i];
    vec3 pa = p - a.xyz, ba = b.xyz - a.xyz;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    vec3 v = pa - ba * h;
    float r = mix(a.w, b.w, h);
    if (i < NSEG - 1) {
      float di0 = length(v) - r;
      float k0 = clamp(0.5 + 0.5 * (dIso - di0) / uSmk, 0.0, 1.0);
      dIso = mix(dIso, di0, k0) - uSmk * k0 * (1.0 - k0);
    }
    float s = dot(v, uFlow);
    v -= uFlow * (max(s, 0.0) * (1.0 - uK));
    float di = length(v) - r;
    float k = clamp(0.5 + 0.5 * (d - di) / uSmk, 0.0, 1.0);
    d = mix(d, di, k) - uSmk * k * (1.0 - k);
  }
  return d;
}
float heatAt(vec3 p, out float dEnv) {
  float dIso;
  dEnv = envDist(p, dIso);
  if (dEnv > uTmax) return -1.0;
  vec3 rel = p - uBase;
  float along = dot(rel, uFlow);
  vec3 q = (rel - uFlow * (along * 0.8)) * uFreq - uFlow * (uTime * uRise);
  vec4 w = texture(uNoise, q * 0.31 + vec3(0.13, 0.71, uTime * 0.045));
  vec3 qw = q + w.xyz * vec3(0.3, 0.12, 0.3);
  float n0 = texture(uNoise, qw).w;
  float n1 = texture(uNoise, qw * 2.07 + vec3(0.31, 0.17, 0.53)).x;
  float n2 = texture(uNoise, qw * 4.13 + vec3(0.71, 0.29, 0.11) - uFlow * (uTime * uRise * 1.5)).y;
  float n = n0 + 0.55 * n1 + 0.32 * (0.6 - abs(n2) * 2.0);
  float hN = clamp(along / uTop, 0.0, 1.0);
  float th = uThick * (0.8 + 0.45 * hN);
  float amp = uAmp * (0.55 + 0.75 * hN);
  float hUp = 1.0 - dEnv / (th * max(1.0 + amp * n, 0.12));                       // the rising flames: outer bands only
  float hIso = 1.0 - dIso / (uThick * 0.38 * max(1.0 + 0.6 * amp * n, 0.2));    // the hot layers hugging the body
  float hu = hUp > 0.0 ? 0.56 * pow(hUp, 1.1) : hUp;
  float hi = hIso > 0.0 ? pow(hIso, 1.5) : -1.0;
  return max(hu, hi);
}
void main() {
  vec3 ro = cameraPosition;
  vec3 rd = normalize(vW - ro);
  vec3 iv = 1.0 / rd;
  vec3 t0 = (uBoxMin - ro) * iv, t1 = (uBoxMax - ro) * iv;
  vec3 tmn = min(t0, t1), tmx = max(t0, t1);
  float tn = max(max(max(tmn.x, tmn.y), tmn.z), 0.0);
  float tf = min(min(tmx.x, tmx.y), tmx.z);
  vec2 suv = gl_FragCoord.xy / uRes;
  vec4 m = texture(uMask, suv);
  float occ = m.r / max(dot(rd, uCamFwd), 1e-3);
  bool onApe = m.g > 0.5 && occ < tf;
  tf = min(tf, occ);
  float hmax = -1.0, acc = 0.0;
  if (tf > tn) {
    float st = uStep, h0 = -9.0, h1 = -9.0;
    float t = tn + st * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < MAXSTEPS; i++) {
      if (t > tf) break;
      float dEnv;
      float h = heatAt(ro + rd * t, dEnv);
      if (dEnv > uTmax) { t += max(dEnv - uTmax, st); h0 = -9.0; h1 = -9.0; continue; }
      if (h0 > -8.0 && h1 > h0 && h1 >= h) { float den = 2.0 * h1 - h0 - h; if (den > 1e-4) hmax = max(hmax, h1 + 0.125 * (h - h0) * (h - h0) / den); }
      hmax = max(hmax, h);
      float hp = max(h, 0.0);
      acc += hp * hp * st;
      h0 = h1; h1 = h; t += st;
    }
  }
  float V = 1.0 - exp(-acc / (uThick * 1.6));
  if (uDebug > 0.5) {
    if (uDebug < 1.5) gl_FragColor = vec4(min(m.r, 300.0) / 300.0, m.g, 0.0, 1.0);
    else if (uDebug < 2.5) gl_FragColor = vec4(max(hmax, 0.0) * 0.5, V, onApe ? 1.0 : 0.0, 1.0);
    else gl_FragColor = vec4(texture(uRim, suv).r, (tf - tn) / 200.0, 0.0, 1.0);
    return;
  }
  float fog = exp(-uFogD * length(uBoxMin + uBoxMax - 2.0 * ro) * 0.5);
  vec3 col; float a;
  if (onApe) {
    float hv = clamp(V * uOverK, 0.0, 1.0);
    col = mix(palOut(uGold), palMid(uGold), hv) * hv * 0.4;
    a = hv * 0.16;
  } else {
    float rim = texture(uRim, suv - uRimShift).r;
    float heat = max(max(hmax, 0.0), rim * 1.9 * uRimK) + 0.06 * V;
    float aa = clamp(fwidth(heat) * 0.7, 0.002, 0.08);
    float cover;
    col = bands(heat, uGold, aa, cover);
    float c1 = smoothstep(0.24 - aa, 0.24 + aa, heat), c2 = smoothstep(0.5 - aa, 0.5 + aa, heat), c3 = smoothstep(0.76 - aa, 0.76 + aa, heat);
    a = cover * (0.56 + 0.2 * c1 + 0.12 * c2 + 0.07 * c3);
    col *= cover;
  }
  col *= uHot * uOpacity * fog;
  a *= uOpacity * fog;
  gl_FragColor = vec4(col, a);
}
`;

// the mask: view depth of the nearest surface (r) + "is the ape" (g); skinning / instancing / batching aware
const MASK_VS = `
#include <common>
#include <batching_pars_vertex>
#include <skinning_pars_vertex>
varying float vDepth;
void main() {
  #include <batching_vertex>
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vDepth = -mvPosition.z;
}
`;
const MASK_FS = `
uniform float uId;
varying float vDepth;
void main() { gl_FragColor = vec4(vDepth, uId, 0.0, 1.0); }
`;
const BLUR_FS = `
uniform sampler2D tSrc; uniform vec2 uDir; uniform float uChan;
varying vec2 vUv;
void main() {
  float s = 0.0, ws = 0.0;
  for (int i = -6; i <= 6; i++) {
    float x = float(i), w = exp(-x * x / 18.0);
    vec4 c = texture(tSrc, vUv + uDir * x);
    s += w * (uChan > 0.5 ? c.g : c.r); ws += w;
  }
  gl_FragColor = vec4(s / ws, 0.0, 0.0, 1.0);
}
`;
const QUAD_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// ---------------------------------------------------------------- energy streaks
const PART_VS = `
precision highp float;
attribute vec2 corner;
attribute vec4 seed;
uniform float uTime, uPow, uOpacity, uRad, uTop, uHitFade;
uniform vec3 uBase;
varying vec2 vC; varying float vA; varying float vHot;
${GLSL_COMMON}
void main() {
  float period = mix(0.55, 1.35, seed.x);
  float k = uTime / period + seed.y;
  float cyc = floor(k), ph = fract(k);
  float ts = (cyc - seed.y) * period;
  float id = seed.z * 977.0 + cyc * 17.137;
  float ang = 6.2831853 * h11(id);
  float rr = mix(0.5, 1.15, sqrt(h11(id + 1.31)));
  float y0 = mix(-0.02, 0.62, h11(id + 2.71));
  float spd = mix(26.0, 78.0, seed.w) * (0.55 + 0.45 * uPow);
  float age = ph * period;
  vec3 base;
  vec3 vel;
  float swirl = (h11(id + 5.3) - 0.5) * 1.6;
  if (ts < HIT) {
    float a2 = ang + swirl * age;
    base = uBase + vec3(cos(a2) * rr * uRad, y0 * uTop, sin(a2) * rr * uRad);
    vel = vec3(-sin(a2), 0.0, cos(a2)) * swirl * rr * uRad + vec3(0.0, spd, 0.0);
    base.y += spd * age;
  } else {
    vec3 c = apeBody(ts);
    vec3 off = vec3(cos(ang), h11(id + 7.7) * 2.0 - 1.0, sin(ang)) * rr * uRad * 0.55;
    vel = normalize(off + vec3(0.0, 4.0, 0.0)) * spd * 0.45;
    base = c + off + vel * age;
  }
  float len = clamp(length(vel) * 0.075, 1.6, 7.5) * (0.6 + 0.5 * uPow);
  vec3 dir = normalize(vel);
  vec3 P = base - dir * len * (1.0 - corner.x);
  vec3 toCam = normalize(cameraPosition - P);
  vec3 sd = normalize(cross(dir, toCam));
  float w = mix(0.12, 0.34, h11(id + 4.1));
  P += sd * corner.y * w;
  float alive = ts < HIT ? step(4.7, ts) : uHitFade * step(ts, HIT + 1.3);
  vA = sin(3.14159 * ph) * alive * uOpacity * smoothstep(0.0, 6.0, base.y);
  vHot = h11(id + 9.1);
  vC = corner;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}
`;
const PART_FS = `
uniform float uGold;
varying vec2 vC; varying float vA; varying float vHot;
void main() {
  float across = 1.0 - vC.y * vC.y;
  float along = smoothstep(0.0, 0.55, vC.x) * (0.55 + 0.45 * vC.x);
  float a = across * along * vA;
  vec3 col = mix(vec3(0.55, 0.92, 1.0), vec3(1.0, 0.70, 0.22), uGold) * (1.1 + 1.5 * vHot);
  col = mix(col, vec3(1.0, 0.97, 0.88) * 3.2, across * across * across * 0.5);
  gl_FragColor = vec4(col * a, 0.0);
}
`;

// ---------------------------------------------------------------- ground ring, ring wall, pillar, shock sphere
const WORLD_VS = `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }
`;
const GROUND_FS = `
precision highp sampler3D;
uniform vec3 uFeet; uniform float uTime, uR0, uA, uGold, uBR, uBA, uBW, uIR, uIA;
uniform sampler3D uNoise;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
${GLSL_COMMON}
float ringf(float r, float R, float win, float wout) { return smoothstep(R - win, R, r) * (1.0 - smoothstep(R, R + wout, r)); }
void main() {
  vec2 d = vW.xz - uFeet.xz; float r = length(d);
  vec2 dir = d / max(r, 1e-3);
  float land = smoothstep(-3.0, 4.0, vW.z);
  float pool = exp(-r / (uR0 * 0.55));
  float ring = ringf(r, uR0, 1.2 + 0.08 * uR0, 0.7);
  float ring2 = ringf(r, uR0 * 0.64, 0.8, 0.45);
  float pul = 0.0;
  for (int i = 0; i < 3; i++) {
    float u = fract(uTime * 0.85 + float(i) / 3.0);
    float rp = uR0 + u * 80.0;
    pul += (1.0 - u) * (1.0 - u) * ringf(r, rp, 1.0 + 4.0 * u, 0.6);
  }
  float ns = texture(uNoise, vec3(dir * 1.9, r * 0.0055 - uTime * 0.6)).x + 0.5 * texture(uNoise, vec3(dir * 4.1, r * 0.011 - uTime * 0.9)).y;
  float streak = smoothstep(0.34, 0.44, ns) * exp(-r / (uR0 * 0.9)) * smoothstep(uR0 * 0.3, uR0 * 0.55, r);
  float heat = (pool * 1.1 + ring * 1.0 + ring2 * 0.55 + pul * 0.62 + streak * 0.5) * uA * land;
  heat += uBA * (ringf(r, uBR, uBW, 1.5) + 0.32 * smoothstep(uBR - uBW * 5.0, uBR, r) * step(r, uBR));
  heat += uIA * (ringf(r, uIR, uBW * 0.6, 1.0) + 0.25 * smoothstep(uIR - uBW * 3.0, uIR, r) * step(r, uIR));
  float aa = clamp(fwidth(heat), 0.002, 0.1);
  float cover;
  vec3 col = bands(heat, uGold, aa, cover);
  gl_FragColor = vec4(col * cover * 0.7 * min(heat + 0.35, 1.0), 0.0);
}
`;
const WALL_FS = `
precision highp sampler3D;
uniform float uTime, uA, uGold;
uniform sampler3D uNoise;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
${GLSL_COMMON}
void main() {
  vec3 Vd = normalize(cameraPosition - vW);
  float f = 1.0 - abs(dot(normalize(vN), Vd));
  float ang = vUv.x * 6.2831853;
  float n = texture(uNoise, vec3(cos(ang) * 1.6, sin(ang) * 1.6, vUv.y * 0.35 - uTime * 1.2)).x + 0.5 * texture(uNoise, vec3(cos(ang) * 3.7, sin(ang) * 3.7, vUv.y * 0.7 - uTime * 2.0)).z;
  float fl = pow(1.0 - vUv.y, 1.6);
  float heat = (fl * (0.75 + 0.9 * n) + 0.2 * pow(f, 2.0) * fl) * uA;
  float aa = clamp(fwidth(heat), 0.002, 0.1);
  float cover;
  vec3 col = bands(heat, uGold, aa, cover);
  gl_FragColor = vec4(col * cover * 0.32 * (0.5 + 0.5 * pow(f, 1.5)), 0.0);
}
`;
const PILLAR_FS = `
precision highp sampler3D;
uniform float uTime, uA, uGold, uHp;
uniform sampler3D uNoise;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main() {
  vec3 Vd = normalize(cameraPosition - vW);
  float f = 1.0 - abs(dot(normalize(vN), Vd));
  float edge = pow(f, 2.4);
  float ang = vUv.x * 6.2831853;
  float y = vW.y;
  float n = texture(uNoise, vec3(cos(ang) * 0.9, sin(ang) * 0.9, y * 0.0028 - uTime * 0.85)).x + 0.6 * texture(uNoise, vec3(cos(ang) * 2.3, sin(ang) * 2.3, y * 0.0061 - uTime * 1.6)).w;
  float streak = smoothstep(-0.05, 0.5, n);
  float hf = exp(-y / (0.42 * uHp)) * smoothstep(-2.0, 40.0, y);
  float a = (0.18 + 0.82 * edge) * (0.35 + 0.9 * streak) * hf * uA;
  vec3 col = mix(vec3(0.55, 0.88, 1.0), vec3(1.0, 0.70, 0.28), uGold) * 0.9;
  col = mix(col, vec3(1.0, 0.95, 0.85) * 1.6, edge * streak * 0.5);
  gl_FragColor = vec4(col * a, 0.0);
}
`;
const SHOCK_FS = `
precision highp sampler3D;
uniform float uTime, uA, uGold;
uniform sampler3D uNoise;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main() {
  vec3 Vd = normalize(cameraPosition - vW);
  float f = 1.0 - abs(dot(normalize(vN), Vd));
  float n = texture(uNoise, vW * 0.0045 + vec3(0.0, 0.0, uTime * 0.4)).x;
  float rim = pow(f, 3.2) * (0.65 + 0.7 * smoothstep(-0.3, 0.4, n)) + 0.06 * f;
  vec3 col = mix(vec3(0.7, 0.95, 1.0), vec3(1.0, 0.84, 0.5), uGold) * 2.4;
  gl_FragColor = vec4(col * rim * uA, 0.0);
}
`;

// ---------------------------------------------------------------- starburst (screen-space anime rays at the gold flash)
const STAR_VS = `
attribute vec4 aSpike;
attribute float aV;
uniform vec3 uC; uniform float uLen, uAspect, uRot;
varying float vT; varying float vS;
void main() {
  vec4 c = projectionMatrix * viewMatrix * vec4(uC, 1.0);
  vec2 ndc = c.xy / max(c.w, 1e-3);
  float a = aSpike.x + uRot;
  vec2 dir = vec2(cos(a), sin(a)), nrm = vec2(-dir.y, dir.x);
  vec2 off = aV > 1.5 ? dir * aSpike.y * uLen : nrm * (aV < 0.5 ? -1.0 : 1.0) * aSpike.z;
  off.x /= uAspect;
  vT = aV > 1.5 ? 1.0 : 0.0; vS = aSpike.w;
  gl_Position = vec4(ndc + off * 2.0, 0.0, 1.0);
}
`;
const STAR_FS = `
uniform float uA, uGold;
varying float vT; varying float vS;
void main() {
  vec3 col = mix(vec3(0.8, 0.96, 1.0), vec3(1.0, 0.88, 0.55), uGold) * (2.2 + 2.0 * vS);
  gl_FragColor = vec4(col * pow(1.0 - vT, 1.4) * uA, 0.0);
}
`;

// ---------------------------------------------------------------- trail puffs (after the hit)
const PUFF_VS = `
attribute vec2 corner;
attribute float aK;
uniform float uTime, uRate, uLife, uSize;
varying vec2 vQ; varying float vA; varying float vSeed;
${GLSL_COMMON}
void main() {
  float tk = HIT + aK / uRate;
  float age = uTime - tk;
  float alive = step(0.0, age) * step(age, uLife);
  float u = clamp(age / uLife, 0.0, 1.0);
  float since = tk - HIT;
  float str = pow(max(1.0 - since / 1.5, 0.0), 1.3);
  float gap = step(0.18 + 0.55 * since / 1.5, h11(aK * 3.17 + 1.0));
  vec3 c = apeBody(tk);
  vec3 vdir = normalize(apeBody(tk + 0.02) - c);
  c += -vdir * 26.0 * age + vec3(0.0, 9.0, 0.0) * age + (vec3(h11(aK + 1.1), h11(aK + 2.2), h11(aK + 3.3)) - 0.5) * 9.0;
  float sz = uSize * (0.35 + 0.65 * pow(1.0 - u, 0.6)) * (0.7 + 0.6 * h11(aK + 4.4)) * str;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 P = c + (right * corner.x + up * corner.y) * sz;
  vQ = corner; vSeed = h11(aK + 5.5) * 7.0;
  vA = alive * gap * (1.0 - u) * str;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}
`;
const PUFF_FS = `
precision highp sampler3D;
uniform float uTime, uGold, uOpacity;
uniform sampler3D uNoise;
varying vec2 vQ; varying float vA; varying float vSeed;
${GLSL_COMMON}
void main() {
  float r = length(vQ);
  float n = texture(uNoise, vec3(vQ * 0.45 + vSeed, uTime * 0.9)).x + 0.5 * texture(uNoise, vec3(vQ * 0.9 + vSeed, uTime * 1.3)).y;
  float heat = ((1.0 - r) * 1.25 + n * 0.55) * vA * 1.15;
  float aa = clamp(fwidth(heat), 0.002, 0.1);
  float cover;
  vec3 col = bands(heat, uGold, aa, cover);
  float a = cover * 0.8 * uOpacity;
  gl_FragColor = vec4(col * a, a);
}
`;

// ---------------------------------------------------------------- the module
export default class AuraC {
  constructor(ctx) {
    this.ctx = ctx;
    const root = this.root = new THREE.Group(); root.name = 'aura_c';
    ctx.scene.add(root);
    const W = ctx.W, H = ctx.H;
    this.noise = bakeNoise();
    const addBlend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, fog: false };
    const overBlend = { ...addBlend, blendDst: THREE.OneMinusSrcAlphaFactor };
    const U = this.U = { uTime: { value: 0 }, uGold: { value: 0 }, uNoise: { value: this.noise } };

    // ---- silhouette mask (depth + id) and its blurred rim
    this.maskRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    const qw = Math.max(8, Math.ceil(W / 4)), qh = Math.max(8, Math.ceil(H / 4));
    const ro = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.rimA = new THREE.WebGLRenderTarget(qw, qh, ro); this.rimB = new THREE.WebGLRenderTarget(qw, qh, ro);
    this.maskMat = new THREE.ShaderMaterial({ uniforms: { uId: { value: 1 } }, vertexShader: MASK_VS, fragmentShader: MASK_FS, side: THREE.FrontSide });
    this.maskScene = new THREE.Scene(); this.maskScene.overrideMaterial = this.maskMat;
    this.blurMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() }, uChan: { value: 1 } }, vertexShader: QUAD_VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false });
    this.blurQuad = new FullScreenQuad(this.blurMat);
    this._far = new THREE.Color(30000, 0, 0); this._cc = new THREE.Color(); this._hidden = []; this._excl = new Map(); this._others = []; this._blurStep = 4;

    // ---- the flame volume
    this.volU = {
      ...U,
      uSegA: { value: Array.from({ length: NSEG }, () => new THREE.Vector4(0, 0, 0, -1000)) },
      uSegB: { value: Array.from({ length: NSEG }, () => new THREE.Vector4(0, 0, 0, -1000)) },
      uBoxMin: { value: new THREE.Vector3() }, uBoxMax: { value: new THREE.Vector3() },
      uFlow: { value: new THREE.Vector3(0, 1, 0) }, uBase: { value: new THREE.Vector3() }, uCamFwd: { value: new THREE.Vector3() },
      uThick: { value: 10 }, uTmax: { value: 30 }, uK: { value: 0.3 }, uAmp: { value: 1 }, uFreq: { value: 1 / 80 }, uRise: { value: 0.36 },
      uTop: { value: 100 }, uStep: { value: 1.4 }, uOpacity: { value: 1 }, uHot: { value: 1 }, uRimK: { value: 1 }, uOverK: { value: 0.9 },
      uFogD: { value: 0 }, uSmk: { value: 4 }, uDebug: { value: 0 },
      uRes: { value: new THREE.Vector2(W, H) }, uRimShift: { value: new THREE.Vector2() },
      uMask: { value: this.maskRT.texture }, uRim: { value: this.rimB.texture },
    };
    this.volMat = new THREE.ShaderMaterial({ uniforms: this.volU, vertexShader: VOL_VS, fragmentShader: VOL_FS, ...overBlend, side: THREE.FrontSide });
    this.vol = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.volMat);
    this.vol.renderOrder = 5;
    this.vol.onBeforeRender = (renderer, scene, camera) => {
      try { this._renderMask(renderer, camera); } catch (e) { if (!this._mw) { this._mw = 1; console.log('[aura_c] mask failed: ' + String(e.stack || e).slice(0, 600)); } }
    };
    root.add(this.vol);

    // ---- energy streaks
    const NP = 850;
    const pg = new THREE.InstancedBufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    pg.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 1, 1, 0, 1], 2));
    pg.setIndex([0, 1, 2, 0, 2, 3]);
    const sd = new Float32Array(NP * 4);
    for (let i = 0; i < NP; i++) for (let j = 0; j < 4; j++) sd[i * 4 + j] = hash(i * 4.123 + j * 91.7 + 0.5);
    pg.setAttribute('seed', new THREE.InstancedBufferAttribute(sd, 4));
    pg.instanceCount = NP;
    this.partU = { ...U, uPow: { value: 0 }, uOpacity: { value: 0 }, uRad: { value: 30 }, uTop: { value: 80 }, uHitFade: { value: 1 }, uBase: { value: new THREE.Vector3() } };
    this.parts = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: this.partU, vertexShader: PART_VS, fragmentShader: PART_FS, ...addBlend, side: THREE.DoubleSide }));
    this.parts.frustumCulled = false; this.parts.renderOrder = 6;
    root.add(this.parts);

    // ---- ground ring (a big disc that also carries the shock rings), ring wall, light pillar
    const disc = new THREE.PlaneGeometry(2, 2, 1, 1); disc.rotateX(-Math.PI / 2);
    this.groundU = { ...U, uFeet: { value: new THREE.Vector3() }, uR0: { value: 20 }, uA: { value: 0 }, uBR: { value: 0 }, uBA: { value: 0 }, uBW: { value: 8 }, uIR: { value: 0 }, uIA: { value: 0 } };
    this.ground = new THREE.Mesh(disc, new THREE.ShaderMaterial({ uniforms: this.groundU, vertexShader: WORLD_VS, fragmentShader: GROUND_FS, ...addBlend }));
    this.ground.renderOrder = 3; root.add(this.ground);
    const cyl = () => { const g = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); g.translate(0, 0.5, 0); return g; };
    this.wallU = { ...U, uA: { value: 0 } };
    this.wall = new THREE.Mesh(cyl(), new THREE.ShaderMaterial({ uniforms: this.wallU, vertexShader: WORLD_VS, fragmentShader: WALL_FS, ...addBlend, side: THREE.DoubleSide }));
    this.wall.renderOrder = 4; root.add(this.wall);
    this.pillarU = { ...U, uA: { value: 0 }, uHp: { value: 700 } };
    this.pillar = new THREE.Mesh(cyl(), new THREE.ShaderMaterial({ uniforms: this.pillarU, vertexShader: WORLD_VS, fragmentShader: PILLAR_FS, ...addBlend, side: THREE.DoubleSide }));
    this.pillar.renderOrder = 4; root.add(this.pillar);

    // ---- burst: shock sphere + starburst
    this.shockU = { ...U, uA: { value: 0 } };
    this.shock = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ uniforms: this.shockU, vertexShader: WORLD_VS, fragmentShader: SHOCK_FS, ...addBlend, side: THREE.DoubleSide }));
    this.shock.renderOrder = 7; root.add(this.shock);
    const NS = 44, sp = new Float32Array(NS * 3 * 4), sv = new Float32Array(NS * 3);
    for (let i = 0; i < NS; i++) {
      const a = (i / NS) * Math.PI * 2 + (hash(i * 7.1) - 0.5) * 0.12;
      const L = 0.25 + 0.85 * Math.pow(hash(i * 3.3 + 1), 1.6), w = 0.0025 + 0.009 * hash(i * 5.9 + 2), s = hash(i * 2.2 + 3);
      for (let v = 0; v < 3; v++) { sp.set([a, L, w, s], (i * 3 + v) * 4); sv[i * 3 + v] = v; }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 9), 3));
    sg.setAttribute('aSpike', new THREE.BufferAttribute(sp, 4)); sg.setAttribute('aV', new THREE.BufferAttribute(sv, 1));
    this.starU = { uGold: U.uGold, uC: { value: new THREE.Vector3() }, uLen: { value: 0 }, uAspect: { value: W / H }, uRot: { value: 0 }, uA: { value: 0 } };
    this.star = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: this.starU, vertexShader: STAR_VS, fragmentShader: STAR_FS, ...addBlend, depthTest: false, side: THREE.DoubleSide }));
    this.star.frustumCulled = false; this.star.renderOrder = 20; root.add(this.star);

    // ---- trail puffs
    const NPF = 72;
    const fg = new THREE.InstancedBufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    fg.setAttribute('corner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
    fg.setIndex([0, 1, 2, 0, 2, 3]);
    fg.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: NPF }, (_, i) => i)), 1));
    fg.instanceCount = NPF;
    this.puffU = { ...U, uRate: { value: NPF / 1.5 }, uLife: { value: 0.5 }, uSize: { value: 24 }, uOpacity: { value: 1 } };
    this.puffs = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: this.puffU, vertexShader: PUFF_VS, fragmentShader: PUFF_FS, ...overBlend, side: THREE.DoubleSide }));
    this.puffs.frustumCulled = false; this.puffs.renderOrder = 6; root.add(this.puffs);

    // ---- the light
    this.light = new THREE.PointLight(0xffc060, 0, 0, 1.0);
    root.add(this.light);
    this._j = {};
  }

  // ---------------------------------------------------------------- mask pass (called from the volume's onBeforeRender)
  _excluded(r) {
    let e = this._excl.get(r);
    if (!e) {
      e = [];
      r.traverse((o) => {
        if (o === r) return;
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (o.isSprite || o.isPoints || o.isLine || (o.isMesh && m && (m.transparent || m.blending !== THREE.NormalBlending || m.depthWrite === false || m.colorWrite === false || m.visible === false))) e.push(o);
      });
      this._excl.set(r, e);
    }
    return e;
  }
  _drawRoots(renderer, camera, roots) {
    const ms = this.maskScene; ms.children.length = 0;
    const hid = this._hidden; hid.length = 0;
    for (const r of roots) {
      if (!r || !r.visible) continue;
      ms.children.push(r);
      for (const o of this._excluded(r)) if (o.visible) { o.visible = false; hid.push(o); }
    }
    if (ms.children.length) renderer.render(ms, camera);
    for (const o of hid) o.visible = true;
    hid.length = 0; ms.children.length = 0;
  }
  _renderMask(renderer, camera) {
    const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, prevSh = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(this._cc); const prevA = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(this.maskRT);
      renderer.setClearColor(this._far, 1);
      renderer.clear(true, true, false);
      renderer.autoClear = false;
      this.maskMat.uniforms.uId.value = 1; this._drawRoots(renderer, camera, [this._apeRoot]);
      this.maskMat.uniforms.uId.value = 0; this._drawRoots(renderer, camera, this._others);
      const bu = this.blurMat.uniforms, st = this._blurStep;
      bu.tSrc.value = this.maskRT.texture; bu.uDir.value.set(st / this.ctx.W, 0); bu.uChan.value = 1;
      renderer.setRenderTarget(this.rimA); this.blurQuad.render(renderer);
      bu.tSrc.value = this.rimA.texture; bu.uDir.value.set(0, st / this.ctx.H); bu.uChan.value = 0;
      renderer.setRenderTarget(this.rimB); this.blurQuad.render(renderer);
    } finally {
      renderer.autoClear = prevAuto; renderer.shadowMap.autoUpdate = prevSh;
      renderer.setClearColor(this._cc, prevA);
      renderer.setRenderTarget(prevRT);
    }
  }

  // ---------------------------------------------------------------- per frame
  update(t, S) {
    const U = this.U;
    U.uTime.value = t; U.uGold.value = S.gold;
    const fly = t >= HIT, since = t - HIT;
    // ---- how strong the aura looks right now
    const ign = t >= IGN - 0.06 ? Math.exp(-Math.max(0, t - IGN) * 3.0) * smooth(IGN - 0.06, IGN + 0.05, t) : 0;
    let powV, opac;
    if (!fly) {
      const pre = smooth(T.roar, IGN, t);
      powV = Math.max(S.power, 0.07 * pre) + 0.32 * ign + 0.45 * S.goldFlash;
      opac = t < T.roar ? 0 : clamp(0.55 * pre + 3 * S.power + ign);
    } else {
      const k = clamp(since / 1.5), aft = 1 - smooth(0, 1, k);
      const fr = Math.floor(t * 24);
      const sput = hash(fr * 3.17 + 0.5) < 0.12 + 0.5 * k ? 0.22 : 1;            // sputtering drop-outs
      powV = (0.55 + 0.45 * aft) * aft * (0.85 + 0.3 * hash(fr * 1.93 + 2.1));
      opac = aft * sput;
    }
    const on = opac > 0.003 && powV > 0.004;
    for (const o of [this.vol, this.parts, this.wall, this.pillar, this.light]) o.visible = on;
    this.ground.visible = t >= T.roar && t < HIT + 1;
    this.shock.visible = this.star.visible = false;
    this.puffs.visible = fly && since < 2.1;
    this.light.intensity = 0;
    if (!on && !this.puffs.visible && !this.ground.visible) return;

    // ---- the ape (a stand-in updates after us in the film's order: bring it to t first)
    const ape = this.ctx.get('ape');
    if (!ape) { this.vol.visible = false; return; }
    if (this.ctx.film?.mods?.ape !== ape) ape.update?.(t, S);
    this._apeRoot = ape.root;
    const film = this.ctx.film, liz = film?.mods?.lizard ?? film?._ph?.lizard, deb = film?.mods?.debris;
    const J = (n) => ape.joint(n, (this._j[n] ??= new THREE.Vector3())).clone();
    const head = J('head'), chest = J('chest'), back = J('back'), sL = J('shoulderL'), sR = J('shoulderR');
    const hL = J('handL'), hR = J('handR'), fL = J('footL'), fR = J('footR'), hair = J('hairTop');
    const cc = chest.clone().add(back).multiplyScalar(0.5);
    const feet = fL.clone().add(fR).multiplyScalar(0.5);
    const pelvis = cc.clone().lerp(feet, 0.47);
    const side = sL.clone().sub(sR).normalize();
    const fwd = chest.clone().sub(back).normalize();
    const neck = cc.clone().lerp(head, 0.55);
    const bodyUp = neck.clone().sub(pelvis).normalize();
    const hipL = pelvis.clone().addScaledVector(side, 6.5), hipR = pelvis.clone().addScaledVector(side, -6.5);
    const elbow = (s, h, sg) => s.clone().add(h).multiplyScalar(0.5).addScaledVector(side, 3.5 * sg).addScaledVector(fwd, -1.5);
    const knee = (hp, f) => hp.clone().add(f).multiplyScalar(0.5).addScaledVector(fwd, 2.0);
    const eL = elbow(sL, hL, 1), eR = elbow(sR, hR, -1), kL = knee(hipL, fL), kR = knee(hipR, fR);

    // ---- flow: up while he stands, swept behind him once he flies
    const flow = new THREE.Vector3(0, 1, 0);
    if (fly) {
      const u0 = clamp(since / (SPL - HIT)), u1 = clamp((since + 0.02) / (SPL - HIT));
      const p0 = apeFlight(u0).pos, p1 = apeFlight(Math.max(u1, u0 + 1e-4)).pos;
      const vdir = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
      flow.lerp(vdir.negate(), smooth(0, 0.08, since)).normalize();
    }
    const Th = 3.4 + 12.4 * powV;
    const K = fly ? 0.17 : 0.3;
    const amp = 1.0 + 0.25 * S.goldFlash;
    const crown = (fly ? 8 : 26) * Math.min(powV, 1.3);
    const segs = [
      [pelvis, cc, 11.5, 13], [cc, neck, 12.5, 9.5], [head, head.clone().addScaledVector(bodyUp, 1.5), 8.2, 7.8], [sL, sR, 7.2, 7.2],
      [sL, eL, 6.2, 5.4], [eL, hL, 5.6, 5.0], [sR, eR, 6.2, 5.4], [eR, hR, 5.6, 5.0],
      [hipL, kL, 6.8, 5.8], [kL, fL, 5.8, 4.2], [hipR, kR, 6.8, 5.8], [kR, fR, 5.8, 4.2],
      [head, hair.distanceTo(head) > 1 ? hair : head.clone().addScaledVector(bodyUp, 8), 5.0, 2.0 + 2 * (1 - S.gold)],
      [head.clone().addScaledVector(flow, 4), head.clone().addScaledVector(flow, 4 + crown), 6.5 * Math.min(1, powV + 0.2), 0.5],
    ];
    const vu = this.volU;
    const bmin = new THREE.Vector3(Infinity, Infinity, Infinity), bmax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    const Tmax = Th * 1.25 * (1 + amp * 1.25);
    const tmp = new THREE.Vector3();
    for (let i = 0; i < NSEG; i++) {
      const [a, b, ra, rb] = segs[i];
      vu.uSegA.value[i].set(a.x, a.y, a.z, ra); vu.uSegB.value[i].set(b.x, b.y, b.z, rb);
      for (const [p, r] of [[a, ra], [b, rb]]) { const e = r + Tmax; bmin.min(tmp.set(p.x - e, p.y - e, p.z - e)); bmax.max(tmp.set(p.x + e, p.y + e, p.z + e)); }
    }
    const ext = Tmax / K;
    for (const ax of ['x', 'y', 'z']) { const f = flow[ax] * ext; if (f > 0) bmax[ax] += f; else bmin[ax] += f; }
    if (!fly) bmin.y = Math.max(bmin.y, 0);
    vu.uBoxMin.value.copy(bmin); vu.uBoxMax.value.copy(bmax);
    vu.uFlow.value.copy(flow);
    vu.uBase.value.copy(fly ? cc.clone().addScaledVector(flow, -30) : new THREE.Vector3(feet.x, 0, feet.z));
    vu.uThick.value = Th; vu.uTmax.value = Tmax; vu.uK.value = K; vu.uAmp.value = amp;
    vu.uTop.value = APE.height + Th / K;
    vu.uStep.value = clamp(Th * 0.085, 0.7, 2.0);
    vu.uOpacity.value = opac; vu.uHot.value = 1 + 0.4 * S.goldFlash + 0.25 * ign;
    vu.uRimK.value = clamp(powV * 3) * (fly ? 0.6 : 1);
    vu.uFogD.value = this.ctx.scene.fog?.density ?? 0;
    vu.uSmk.value = 4.5;
    this.vol.position.copy(bmin).add(bmax).multiplyScalar(0.5);
    this.vol.scale.copy(bmax).sub(bmin);
    this.vol.updateMatrixWorld();

    // camera-dependent bits: the box seen from inside, the rim blur size, the flow on screen
    const cam = this.ctx.camera;
    cam.updateMatrixWorld();
    cam.getWorldDirection(vu.uCamFwd.value);
    const cp = cam.position, mg = 2 + cam.near * 3;
    const inside = cp.x > bmin.x - mg && cp.x < bmax.x + mg && cp.y > bmin.y - mg && cp.y < bmax.y + mg && cp.z > bmin.z - mg && cp.z < bmax.z + mg;
    this.volMat.side = inside ? THREE.BackSide : THREE.FrontSide; this.volMat.depthTest = !inside;
    const centre = cc.clone();
    const dz = Math.max(5, -centre.clone().applyMatrix4(cam.matrixWorldInverse).z);
    const focal = this.ctx.H / (2 * Math.tan((cam.fov * Math.PI) / 360));
    const sigW = 1.0 + 1.7 * Math.min(powV, 1.3);
    const sigPx = clamp((sigW * focal) / dz, 1.5, 70 * (this.ctx.H / 1920) + 1.5);
    this._blurStep = sigPx / 3;
    const p0 = centre.clone().project(cam), p1 = centre.clone().addScaledVector(flow, sigW).project(cam);
    vu.uRimShift.value.set((p1.x - p0.x) * 0.5 * 0.7, (p1.y - p0.y) * 0.5 * 0.7);
    vu.uRes.value.set(this.ctx.W, this.ctx.H);
    this._others = [];
    if (liz?.root) { const lb = liz.bounds?.(); if (!lb || lb.center.distanceTo(centre) < lb.radius + 60 + Th * 4) this._others.push(liz.root); }
    if (deb?.root) this._others.push(deb.root);

    // ---- energy streaks
    const pu = this.partU;
    pu.uPow.value = Math.min(powV, 1.2); pu.uOpacity.value = clamp(opac * (0.4 + 1.2 * Math.min(powV, 1)));
    pu.uRad.value = 20 + 1.3 * Th; pu.uTop.value = APE.height * 0.9 + Th;
    pu.uHitFade.value = fly ? 1 - smooth(0, 1.4, since) : 1;
    pu.uBase.value.set(A[0], 0, A[2]);

    // ---- ground ring, wall, pillar (they stay where he stood and fade fast once he's gone)
    const gone = fly ? 1 - smooth(0, 0.7, since) : 1;
    const gpow = fly ? 1 : Math.min(powV, 1.4);
    const gu = this.groundU;
    const R0 = 13 + 15 * Math.min(gpow, 1.2);
    gu.uFeet.value.set(A[0], 0.35, A[2]);
    gu.uR0.value = R0; gu.uA.value = (fly ? gone : clamp(opac * 1.2)) * (0.45 + 0.55 * Math.min(gpow, 1));
    const gb = inv(GOLD, GOLD + 1.15, t), gbOn = t >= GOLD && gb < 1;
    gu.uBR.value = 6 + 330 * easeOut3(gb); gu.uBA.value = gbOn ? Math.pow(1 - gb, 1.4) * 1.3 : 0; gu.uBW.value = 7 + 22 * gb;
    const ib = inv(IGN, IGN + 0.95, t), ibOn = t >= IGN && ib < 1;
    gu.uIR.value = 4 + 150 * easeOut3(ib); gu.uIA.value = ibOn ? Math.pow(1 - ib, 1.5) * 1.1 : 0;
    this.ground.position.set(A[0], 0.35, A[2]); this.ground.scale.set(360, 1, 360);
    this.ground.visible = gu.uA.value > 0.002 || gu.uBA.value > 0.002 || gu.uIA.value > 0.002;
    this.wallU.uA.value = (fly ? gone : opac) * (0.35 + 0.65 * Math.min(gpow, 1)) * (1 + 0.8 * S.goldFlash);
    this.wall.position.set(A[0], 0, A[2]); this.wall.scale.set(R0 * 0.98, 6 + 10 * Math.min(gpow, 1.3), R0 * 0.98);
    this.wall.visible = this.wallU.uA.value > 0.003;
    this.pillarU.uA.value = (fly ? gone * gone : opac) * clamp((Math.min(powV, 1.5) - 0.08) * 1.4) * (1 + 1.5 * S.goldFlash);
    this.pillarU.uHp.value = 800;
    const Rp = 18 + 14 * Math.min(gpow, 1.2) + 30 * S.goldFlash;
    this.pillar.position.set(A[0], 0, A[2]); this.pillar.scale.set(Rp, 800, Rp);
    this.pillar.visible = this.pillarU.uA.value > 0.003;

    // ---- burst: shock sphere at the ignition (small, pale) and at the gold flash (huge, gold); starburst at the flash
    const sb = inv(GOLD, GOLD + 0.8, t), sbOn = t >= GOLD && sb < 1;
    const si = inv(IGN, IGN + 0.6, t), siOn = t >= IGN && si < 1 && !sbOn;
    if (sbOn || siOn) {
      const u = sbOn ? sb : si;
      const R = sbOn ? 8 + 190 * easeOut3(u) : 5 + 75 * easeOut3(u);
      this.shock.visible = true;
      this.shock.position.copy(cc); this.shock.scale.setScalar(R);
      this.shockU.uA.value = Math.pow(1 - u, 2) * (sbOn ? 0.9 : 0.5);
    }
    const st = t - GOLD;
    if (st >= 0 && st < 0.6) {
      this.star.visible = true;
      const su = this.starU;
      su.uC.value.copy(cc).lerp(head, 0.4);
      su.uLen.value = 0.25 + 0.75 * easeOut3(st / 0.18);
      su.uA.value = smooth(0, 0.035, st) * Math.pow(1 - st / 0.6, 2.2) * 0.8;
      su.uRot.value = st * 0.25; su.uAspect.value = this.ctx.W / this.ctx.H;
    }

    // ---- one light: the aura lights the street, the lizard, his own fur
    if (on) {
      const lp = fly ? cc : cc.clone().addScaledVector(fwd, 12).addScaledVector(bodyUp, 4);
      this.light.position.copy(lp);
      this.light.color.setRGB(lerp(0.7, 1.0, S.gold), lerp(0.88, 0.7, S.gold), lerp(1.0, 0.32, S.gold));
      this.light.intensity = 48 * Math.min(powV, 1.6) * opac * (1 + 2.2 * S.goldFlash + 0.8 * ign);
    }
  }
}