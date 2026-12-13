// fx/splash.js — the far-off splash where the ape lands in the sea (T.splash) and the anime twinkle star just before it
// (T.twinkle). Everything is a closed-form function of S.splash / S.twinkle, animated on the GPU: each part is one
// (instanced) draw whose vertex shader computes where things are from the time uniform, so frames render in any order.
//
// Parts (toon-shaded water: white, blue-lavender shade, a warm rim and glow because the low sun sits behind the splash):
//   lobes    the column (9 leaning jets of stretched, noise-lumpy blobs), the spray bloom on top, the churn at its foot
//   crowns   the entry curtain (when the ape's body meets the water, ~0.35 s before T.splash) and the main crown of petals
//   drops    ballistic droplets shed by the crown tips, the jet tops and the column sides (stretched along their velocity)
//   mist     soft cel-edged spray clouds that billow out at the base and linger after the column falls
//   ring     the ring waves and foam on the sea, spreading for the rest of the film
//   twinkle  the 4-point star "ding" on the flying ape (screen-space size, additive, drawn on top of everything)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT, apeFlight, hash, clamp } from '../story.js';

const SEA = LAYOUT.seaLevel;
const HMAX = 124;          // column height, metres
const G = 26;              // gravity for the falling water (exaggerated: anime timing at this scale)
const ENTRY = 0.35;        // apeFlight puts his body in the water ~0.35 s before T.splash: the entry curtain starts then
const COLLAPSE = 1.55;     // seconds after T.splash when the column stops rising and falls back
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- GLSL
const NOISE = /* glsl */`
float hsh(vec3 p) {
  p = 50.0 * fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hsh(i), hsh(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hsh(i + vec3(0.0, 1.0, 0.0)), hsh(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(hsh(i + vec3(0.0, 0.0, 1.0)), hsh(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hsh(i + vec3(0.0, 1.0, 1.0)), hsh(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.07 + vec3(13.1, 7.7, 3.3); a *= 0.5; }
  return s / 0.9375;
}
float rise(float x) { x = clamp(x, 0.0, 1.0); return 1.0 - (1.0 - x) * (1.0 - x) * (1.0 - x); }
uniform float uS;
uniform float uG;
`;

const SHADE = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uLit;
uniform vec3 uSkyFill;
uniform vec3 uBounce;
uniform vec3 uGlow;
uniform vec3 uFogCol;
uniform float uFogDen;
uniform float uFogK;
// cel-shaded white water: shade lit by the sky (blue-lavender) above and the sunset sea (warm mauve) below,
// a hard-edged sunlit band, a toon rim and back-lit glow through thin water (the sun is behind the splash)
vec3 waterShade(vec3 N, vec3 V, float thin) {
  float ndl = dot(N, uSunDir);
  float lit = smoothstep(0.02, 0.08, ndl);
  float hot = smoothstep(0.42, 0.48, ndl);
  vec3 shade = mix(uBounce, uSkyFill, smoothstep(-0.45, -0.25, N.y));
  shade = mix(shade, uSkyFill * 1.32 + vec3(0.06), smoothstep(0.42, 0.5, N.y));
  vec3 c = mix(shade, uLit, lit) + uLit * 0.35 * hot;
  float back = pow(max(dot(-V, uSunDir), 0.0), 4.0);
  float fres = 1.0 - max(dot(N, V), 0.0);
  c += uGlow * back * (thin * (1.0 - lit) * 0.45 + smoothstep(0.62, 0.78, fres) * (0.5 + 0.7 * lit));
  return c;
}
vec3 fogIt(vec3 c, vec3 w) {
  float d = length(w - cameraPosition) * uFogDen;
  return mix(c, uFogCol, (1.0 - exp(-d * d)) * uFogK);
}
`;

// ---- lobes: column / bloom / base churn (instanced displaced icospheres)
const LOBE_VS = /* glsl */`
attribute vec4 aJet;    // lean x, lean z (horizontal offset per metre of height), height scale, start delay (birth for churn)
attribute vec4 aBase;   // base x, base z, f (0..1 along the jet; azimuth for churn), kind (0 column, 1 bloom, 2 churn)
attribute vec4 aSeed;   // random x3, size
uniform float uHmax;
varying vec3 vN;
varying vec3 vW;
varying vec3 vP;
varying float vErode;
varying float vThin;
varying float vSeed;
float jetH(float s, float hs, float d) {
  float H = uHmax * hs * (rise((s - d) / 0.72) + 0.06 * clamp((s - d - 0.72) / 0.9, 0.0, 1.0));
  float k = max(0.0, s - ${COLLAPSE.toFixed(3)});
  return max(H - 0.5 * uG * k * k, 0.0);
}
vec3 disp(vec3 n, float sd) { return n * (1.0 + 0.26 * (vnoise(n * 1.8 + sd) * 2.0 - 1.0) + 0.08 * (vnoise(n * 4.1 + sd * 1.7) * 2.0 - 1.0)); }
void main() {
  float s = uS;
  float kind = aBase.w;
  float hs = aJet.z;
  float d = aJet.w;
  float tau = s - d;
  vec3 lean = vec3(aJet.x, 1.0, aJet.y);
  float coll = max(0.0, s - ${COLLAPSE.toFixed(3)});
  vec3 c = vec3(0.0);
  float rad = 0.0, erode = 0.0, stretch = 1.0, thin = 0.3;
  vec3 axis = normalize(lean);
  if (kind < 0.5) {
    // a blob of the rising jet: rides up the jet axis, the jet thins upward, falling sheets drift outward
    float f = aBase.z;
    float z = jetH(s, hs, d) * pow(f, 0.9);
    vec2 jit = (aSeed.xy - 0.5) * 7.0 * (0.35 + f);
    c = vec3(aBase.x + jit.x, 0.0, aBase.y + jit.y) + lean * z;
    vec2 outv = normalize(aJet.xy * 4.0 + (aSeed.yz - 0.5) + vec2(1e-4));
    c.xz += outv * (coll * coll * 3.0 + coll * 5.0 * aSeed.z);
    rad = aSeed.w * mix(7.2, 3.9, f) * (0.8 + 0.2 * hs);
    rad *= smoothstep(-0.03, 0.1, tau) * (1.0 + 0.12 * max(tau, 0.0) + 0.3 * coll);
    stretch = 1.0 + 1.5 * (1.0 - 0.5 * f) * rise(tau / 0.35) * (1.0 - smoothstep(1.5, 2.6, s));
    erode = 0.16 * smoothstep(0.86, 1.0, f) + smoothstep(1.9, 4.6, s + aSeed.z * 0.9);
    thin = 0.15 + 0.5 * f;
  } else if (kind < 1.5) {
    // spray bloom around the jet's head: spreads out, falls slower than the column, frays away
    float H = jetH(s, hs, d) + 0.25 * uG * coll * coll;
    vec3 top = vec3(aBase.x, 0.0, aBase.y) + lean * H;
    vec3 dir = normalize(vec3(aSeed.x - 0.5, 0.2 + 0.6 * aSeed.y, aSeed.z - 0.5));
    float spread = 2.0 + 10.0 * rise(tau / 0.9) + 5.0 * max(tau - 0.9, 0.0);
    c = top + dir * spread;
    rad = aSeed.w * (2.8 + 2.6 * rise(tau / 0.8)) * smoothstep(0.0, 0.12, tau) * (1.0 + 0.1 * max(tau, 0.0));
    erode = 0.2 + 0.2 * aSeed.y + smoothstep(1.3, 3.8, s + aSeed.x * 0.7);
    thin = 0.8;
    stretch = 1.0 + 0.9 * (1.0 - rise(tau / 1.2));
  } else {
    // white churn at the foot: squat domes rolling outward
    float tb = s - d;
    float az = aBase.z * 6.2831853;
    float dist = 6.0 + 50.0 * hs * (1.0 - exp(-max(tb, 0.0) / 0.75));
    rad = aSeed.w * (6.0 + 10.0 * (1.0 - exp(-max(tb, 0.0) / 0.9))) * smoothstep(0.0, 0.12, tb);
    c = vec3(cos(az) * dist, rad * 0.15 + 1.0, sin(az) * dist);
    erode = 0.04 + smoothstep(2.2, 5.6, s + aSeed.z);
    thin = 0.35;
    axis = vec3(0.0, 1.0, 0.0);
    stretch = 0.72;
  }
  vec3 n = normalize(position);
  vec3 t1 = normalize(cross(n, abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 t2 = cross(n, t1);
  float sd = aSeed.x * 37.0 + aSeed.y * 11.0;
  vec3 p0 = disp(n, sd);
  vec3 p1 = disp(normalize(n + t1 * 0.05), sd);
  vec3 p2 = disp(normalize(n + t2 * 0.05), sd);
  vec3 nn = normalize(cross(p1 - p0, p2 - p0));
  if (dot(nn, n) < 0.0) nn = -nn;
  vec3 lp = p0 * rad;
  lp += axis * dot(lp, axis) * (stretch - 1.0);
  nn = normalize(nn + axis * dot(nn, axis) * (1.0 / stretch - 1.0));
  vec4 wp = modelMatrix * vec4(c + lp, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * nn);
  vP = p0;
  vErode = erode; vThin = thin; vSeed = sd;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const LOBE_FS = /* glsl */`
varying vec3 vN;
varying vec3 vW;
varying vec3 vP;
varying float vErode;
varying float vThin;
varying float vSeed;
void main() {
  float a = 1.0;
  if (vErode > 0.001) {
    float n = fbm(vP * 2.3 + vec3(vSeed));
    a = smoothstep(vErode, vErode + 0.035, n);
    if (a < 0.02) discard;
  }
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN);
  vec3 col = waterShade(N, V, vThin);
  // faint vertical streaks: rushing water, not smoke
  col *= 0.93 + 0.12 * vnoise(vec3(vW.x * 0.45, vW.y * 0.035, vW.z * 0.45));
  gl_FragColor = vec4(fogIt(col, vW), a);
}
`;

// ---- crowns: a ring of flared, pointed petals (sheet water)
const CROWN_VS = /* glsl */`
attribute vec4 aPetal;   // centre angle, half width (radians), height scale, seed
uniform float uS0;
uniform float uR0;
uniform float uR1;
uniform float uHc;
uniform float uFlare;
uniform float uLife;
uniform vec4 uTime;     // rise time, fall start, gravity share, radius growth time
uniform float uStreak;  // noise frequency across the sheet (higher = finer vertical streaks)
varying vec3 vN;
varying vec3 vW;
varying vec3 vP;
varying float vErode;
varying float vV;
void main() {
  float tau = uS - uS0;
  float u = position.x, v = position.y;
  float grow = 1.0 - exp(-max(tau, 0.0) / uTime.w);
  float R = mix(uR0, uR1, grow);
  float fall = max(0.0, tau - uTime.y);
  float H = max(0.0, uHc * aPetal.z * rise(tau / uTime.x) - uTime.z * uG * fall * fall);
  float w = aPetal.y * (1.0 - pow(v, 1.25)) * (1.0 + 0.3 * grow);
  float ang = aPetal.x + u * w + (aPetal.w - 0.5) * 0.3 * v * v;
  float fl = uFlare * (0.6 + 0.8 * grow);
  float r = R * (1.0 + fl * v * v);
  float drdv = R * fl * 2.0 * v;
  float ca = cos(ang), sa = sin(ang);
  vec3 p = vec3(ca * r, v * H - 0.8, sa * r);
  vec3 nn = normalize(vec3(ca * max(H, 0.01), -drdv, sa * max(H, 0.01)));
  vErode = smoothstep(uLife * 0.3, uLife, tau);
  vV = v;
  vP = vec3(ang * uStreak, v * 1.5, aPetal.w * 10.0);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * nn);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const CROWN_FS = /* glsl */`
varying vec3 vN;
varying vec3 vW;
varying vec3 vP;
varying float vErode;
varying float vV;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN);
  if (dot(N, V) < 0.0) N = -N;
  float n = fbm(vP * vec3(1.0, 1.2, 1.0));
  float thr = vErode * (0.75 + 0.45 * vV) + 0.3 * smoothstep(0.72, 1.0, vV);
  float a = smoothstep(thr, thr + 0.05, n + 0.2);
  if (a < 0.02) discard;
  vec3 col = waterShade(N, V, 1.0);
  float st = vnoise(vec3(vP.x * 2.2, vP.y * 0.35, vP.z));
  col *= 0.86 + 0.26 * smoothstep(0.35, 0.65, st);
  gl_FragColor = vec4(fogIt(col, vW), a);
}
`;

// ---- droplets: velocity-aligned camera-facing quads
const DROP_VS = /* glsl */`
attribute vec4 aO;   // origin xyz, birth time
attribute vec4 aV;   // velocity xyz, size
varying vec2 vUv;
varying vec3 vW;
varying vec3 vSide;
varying vec3 vAx;
void main() {
  float tau = uS - aO.w;
  vec3 p = aO.xyz + aV.xyz * tau;
  p.y -= 0.5 * uG * tau * tau;
  vec3 vel = aV.xyz; vel.y -= uG * tau;
  float alive = step(0.0, tau) * step(-0.5, p.y);
  float size = aV.w * alive * (1.0 - smoothstep(2.2, 3.4, tau)) * smoothstep(0.0, 0.04, tau);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec3 toCam = normalize(cameraPosition - wp.xyz);
  vec3 ax = normalize(mat3(modelMatrix) * vel + vec3(0.0, 1e-4, 0.0));
  vec3 side = normalize(cross(ax, toCam)) * 0.6;
  float len = size * (1.3 + length(vel) * 0.07);
  vec3 w = wp.xyz + side * position.x * size + ax * position.y * len;
  vUv = position.xy; vW = w; vSide = side; vAx = ax;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const DROP_FS = /* glsl */`
varying vec2 vUv;
varying vec3 vW;
varying vec3 vSide;
varying vec3 vAx;
void main() {
  float r = length(vUv);
  float a = 1.0 - smoothstep(0.72, 1.0, r);
  if (a < 0.02) discard;
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vSide * vUv.x * 0.9 + vAx * vUv.y * 0.3 + V * sqrt(max(0.0, 1.0 - r * r)));
  vec3 col = waterShade(N, V, 0.9);
  gl_FragColor = vec4(fogIt(col, vW), a);
}
`;

// ---- mist: soft, cel-edged spray clouds (billboards with a sphere-ish normal)
const MIST_VS = /* glsl */`
attribute vec4 aM0;   // origin xyz, birth
attribute vec4 aM1;   // direction x, z, travel distance, rise speed
attribute vec4 aM2;   // size0, growth, life, seed
uniform vec2 uWind;
varying vec2 vUv;
varying float vOp;
varying float vSeed;
varying vec3 vW;
void main() {
  float tau = uS - aM0.w;
  float alive = step(0.0, tau);
  float tt = max(tau, 0.0);
  float ex = 1.0 - exp(-tt / 1.1);
  vec3 c = aM0.xyz + vec3(aM1.x, 0.0, aM1.y) * aM1.z * ex + vec3(uWind.x * tt, aM1.w * tt, uWind.y * tt);
  float size = (aM2.x + aM2.y * sqrt(tt)) * alive;
  c.y = max(c.y, size * 0.3);
  vOp = smoothstep(0.0, 0.25, tt) * (1.0 - smoothstep(aM2.z * 0.5, aM2.z, tt)) * alive;
  vec4 wc = modelMatrix * vec4(c, 1.0);
  vec4 mv = viewMatrix * wc;
  mv.xy += position.xy * size;
  vUv = position.xy; vSeed = aM2.w; vW = wc.xyz;
  gl_Position = projectionMatrix * mv;
}
`;
const MIST_FS = /* glsl */`
varying vec2 vUv;
varying float vOp;
varying float vSeed;
varying vec3 vW;
void main() {
  if (vOp < 0.003) discard;
  float r = length(vUv);
  float n = fbm(vec3(vUv * 1.9 + vSeed * 7.0, vSeed * 13.0));
  float shape = 1.0 - r + (n - 0.5) * 0.75;
  float a = smoothstep(0.04, 0.14, shape);
  if (a < 0.01) discard;
  vec2 q = vUv * 0.85;
  vec3 nv = normalize(vec3(q, sqrt(max(0.0, 1.0 - dot(q, q)))));
  vec3 N = normalize(transpose(mat3(viewMatrix)) * nv);
  vec3 V = normalize(cameraPosition - vW);
  vec3 col = mix(waterShade(N, V, 1.0), uFogCol, 0.1);
  float dens = 0.45 + 0.55 * smoothstep(0.26, 0.34, shape);
  gl_FragColor = vec4(fogIt(col, vW), a * vOp * dens * 0.62);
}
`;

// ---- ring waves + foam on the sea
const RING_COMMON = /* glsl */`
uniform float uRmax;
float ringR(float s) { return 24.0 + 240.0 * (1.0 - exp(-max(s, 0.0) / 3.0)); }
float ringW(float s) { return 5.0 + 3.0 * max(s, 0.0); }
float waveH(float rho, float s) {
  float A1 = (3.2 * exp(-s / 1.6) + 0.4) * smoothstep(0.15, 0.6, s);
  float x1 = (rho - ringR(s)) / ringW(s);
  float h = A1 * exp(-x1 * x1);
  float s2 = s - 0.7;
  float x2 = (rho - ringR(s2) * 0.85) / (ringW(s) * 0.8);
  h += 0.45 * A1 * exp(-x2 * x2) * smoothstep(0.0, 0.3, s2);
  float mr = rho / (20.0 + 10.0 * max(s, 0.0));
  h += 3.5 * exp(-s / 1.2) * smoothstep(0.0, 0.2, s) * exp(-mr * mr);
  return h;
}
`;
const RING_VS = /* glsl */`
varying vec3 vW;
varying vec3 vN;
varying vec2 vXZ;
varying float vRho;
void main() {
  vec2 xz = position.xz * uRmax;
  float rho = length(xz);
  float h = waveH(rho, uS);
  float e = 1.5;
  float dh = (waveH(rho + e, uS) - waveH(max(rho - e, 0.0), uS)) / (2.0 * e);
  vec2 rd = rho > 0.001 ? xz / rho : vec2(1.0, 0.0);
  vec3 nn = normalize(vec3(-rd.x * dh, 1.0, -rd.y * dh));
  vec4 wp = modelMatrix * vec4(xz.x, h + 0.3, xz.y, 1.0);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * nn); vXZ = xz; vRho = rho;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const RING_FS = /* glsl */`
varying vec3 vW;
varying vec3 vN;
varying vec2 vXZ;
varying float vRho;
void main() {
  float s = uS;
  float n = fbm(vec3(vXZ * 0.07, 1.7 + s * 0.15));
  float n2 = vnoise(vec3(vXZ * 0.3, 5.0));
  float x1 = (vRho - ringR(s)) / (ringW(s) * 1.25);
  float crest = exp(-x1 * x1) * (0.6 * exp(-s / 3.0) + 0.32) * smoothstep(0.15, 0.6, s);
  float x2 = (vRho - ringR(s - 0.7) * 0.85) / ringW(s);
  crest += 0.7 * exp(-x2 * x2) * (0.6 * exp(-s / 3.0) + 0.22) * smoothstep(0.7, 1.0, s);
  float coreR = 18.0 + 24.0 * sqrt(max(s, 0.0));
  float core = (1.0 - smoothstep(0.1 * coreR, coreR * (0.7 + 0.6 * n2), vRho)) * (0.7 * exp(-s / 4.0) + 0.3);
  float lace = (1.0 - smoothstep(0.0, ringR(s), vRho)) * smoothstep(0.55, 0.75, n2) * 0.5;
  float foam = max(max(crest, core), lace) * (0.1 + 1.5 * n * n * 1.6);
  float a = smoothstep(0.52, 0.58, foam);
  if (a < 0.02) discard;
  vec3 V = normalize(cameraPosition - vW);
  vec3 col = waterShade(normalize(vN), V, 0.3);
  gl_FragColor = vec4(fogIt(col * 0.92, vW), a * 0.85 * smoothstep(0.0, 0.3, s));
}
`;

// ---- the twinkle: screen-space star billboard
const TW_VS = /* glsl */`
uniform vec3 uCenter;
uniform float uSize;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec4 clip = projectionMatrix * viewMatrix * vec4(uCenter, 1.0);
  clip.xy += position.xy * uSize * vec2(1.0 / uAspect, 1.0) * clip.w;
  gl_Position = clip;
  vUv = position.xy;
}
`;
const TW_FS = /* glsl */`
uniform float uTw;
uniform float uGain;
varying vec2 vUv;
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float starBody(vec2 p, float k) {           // concave 4-point star
  vec2 a = abs(p);
  float b = sqrt(a.x) + sqrt(a.y);
  return 1.0 - smoothstep(k - 0.025, k, b);
}
float rays(vec2 p, float len, float wid) {  // a thin tapered cross
  vec2 a = abs(p);
  float h = exp(-a.y / (wid * (1.0 - 0.7 * min(a.x / len, 1.0)))) * pow(max(0.0, 1.0 - a.x / len), 2.2);
  float v = exp(-a.x / (wid * (1.0 - 0.7 * min(a.y / len, 1.0)))) * pow(max(0.0, 1.0 - a.y / len), 2.2);
  return h + v;
}
vec3 sparkle(vec2 p, float sc, float ra, float br) {
  if (sc <= 0.001) return vec3(0.0);
  vec2 q = rot2(ra) * p / sc;
  float r = length(q);
  vec2 qd = rot2(0.7853982) * q;
  float body = starBody(q, 0.42);
  float cr = rays(q, 1.0, 0.012);
  float dg = rays(qd, 0.4, 0.009);
  float glow = exp(-r * r * 16.0);
  float halo = exp(-r * 5.0);
  float core = exp(-r * r * 500.0);
  return br * (vec3(1.0) * (body * 2.4 + core * 6.0 + cr * 2.2) + vec3(0.82, 0.93, 1.0) * dg * 1.3
             + vec3(1.0, 0.86, 0.62) * glow * 0.9 + vec3(1.0, 0.75, 0.6) * halo * 0.18);
}
void main() {
  float t = uTw;
  float sc = t < 0.06 ? (t / 0.06) * 1.2 : t < 0.12 ? mix(1.2, 1.0, (t - 0.06) / 0.06) : t < 0.24 ? 1.0 : 1.0 - pow(clamp((t - 0.24) / 0.17, 0.0, 1.0), 2.0);
  vec3 col = sparkle(vUv, max(sc, 0.0), 0.5 * t, 1.0);
  float t2 = t - 0.08;
  float s2 = t2 > 0.0 ? sin(clamp(t2 / 0.22, 0.0, 1.0) * 3.14159) * 0.3 : 0.0;
  col += sparkle(vUv - vec2(0.38, 0.3), s2, -0.7 * t, 0.85);
  float t3 = t - 0.15;
  float s3 = t3 > 0.0 ? sin(clamp(t3 / 0.2, 0.0, 1.0) * 3.14159) * 0.22 : 0.0;
  col += sparkle(vUv - vec2(-0.32, -0.36), s3, 0.6 * t, 0.8);
  float rr = length(vUv);
  float R = 0.06 + t * 2.4;
  col += vec3(1.0, 0.95, 0.85) * exp(-pow((rr - R) / 0.01, 2.0)) * max(0.0, 1.0 - t / 0.18) * 1.1;
  gl_FragColor = vec4(col * uGain, 1.0);
}
`;

// ---------------------------------------------------------------- closed-form motion shared by JS and GLSL
const rise = (x) => { x = clamp(x); return 1 - (1 - x) ** 3; };
function jetH(s, hs, d) {
  const H = HMAX * hs * (rise((s - d) / 0.72) + 0.06 * clamp((s - d - 0.72) / 0.9));
  const k = Math.max(0, s - COLLAPSE);
  return Math.max(H - 0.5 * G * k * k, 0);
}
function crownState(tau, c) {
  const [rt, ft, fg, gt] = c.time;
  const grow = 1 - Math.exp(-Math.max(tau, 0) / gt);
  const fall = Math.max(0, tau - ft);
  return { R: c.R0 + (c.R1 - c.R0) * grow, H: Math.max(0, c.Hc * rise(tau / rt) - fg * G * fall * fall), flare: c.flare * (0.6 + 0.8 * grow) };
}
function makeJets() {
  const jets = [];
  for (let j = 0; j < 9; j++) {
    const main = j === 0;
    const phi = (j / 9) * TAU + hash(j * 3.1 + 1) * 0.6;
    const tilt = main ? 0.015 : 0.05 + hash(j * 7.7 + 2) * 0.15;
    const br = main ? 0 : 5 + hash(j * 4.4 + 3) * 10;
    jets.push({
      hs: main ? 1.0 : 0.55 + hash(j * 5.3 + 4) * 0.36,
      d: main ? 0.0 : 0.01 + hash(j * 2.9 + 5) * 0.08,
      bx: Math.cos(phi) * br, bz: Math.sin(phi) * br,
      lx: Math.cos(phi) * Math.tan(tilt), lz: Math.sin(phi) * Math.tan(tilt),
    });
  }
  return jets;
}

export default class Splash {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'splash';
    ctx.scene.add(this.root);
    this.fx = new THREE.Group();
    this.fx.position.set(LAYOUT.splash[0], SEA, LAYOUT.splash[2]);
    this.root.add(this.fx);
    this.U = {
      uS: { value: -10 }, uG: { value: G }, uHmax: { value: HMAX },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uLit: { value: new THREE.Color() }, uSkyFill: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uFogCol: { value: new THREE.Color() }, uFogDen: { value: 0 }, uFogK: { value: 0.38 },
    };
    this.jets = makeJets();
    const crownT = [0.45, 0.55, 0.4, 0.35];
    this.crownParams = [
      { s0: -ENTRY, R0: 6, R1: 24, Hc: 24, flare: 0.55, life: 1.3, P: 22, drops: 60, dropScale: 0.8, seed: 11, time: crownT, streak: 4, wide: 1 },
      { s0: 0.0, R0: 15, R1: 60, Hc: 50, flare: 0.65, life: 2.4, P: 30, drops: 170, dropScale: 1.0, seed: 47, time: crownT, streak: 5, wide: 1 },
      // the column's sheath: tall narrow sheets riding up with the jets (streaky water, jagged spiky top)
      { s0: 0.0, R0: 10, R1: 20, Hc: HMAX * 0.96, flare: 0.7, life: 4.4, P: 24, drops: 0, dropScale: 1, seed: 83, time: [0.7, COLLAPSE, 0.5, 1.4], streak: 10, wide: 1.7 },
    ];
    this.buildLobes(); this.buildCrowns(); this.buildDrops(); this.buildMist(); this.buildRing(); this.buildTwinkle();
  }

  mat(vs, fs, extra = {}, opts = {}) {
    return new THREE.ShaderMaterial({ uniforms: { ...this.U, ...extra }, vertexShader: NOISE + vs, fragmentShader: NOISE + SHADE + fs, ...opts });
  }

  instanced(baseGeo, attrs, count) {
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(baseGeo.index); g.setAttribute('position', baseGeo.getAttribute('position'));
    for (const [k, arr] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(arr), 4));
    g.instanceCount = count;
    return g;
  }

  quad() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    return g;
  }

  buildLobes() {
    const A = [], B = [], C = [];
    const push = (a, b, c) => { A.push(...a); B.push(...b); C.push(...c); };
    this.jets.forEach((j, ji) => {
      const K = ji === 0 ? 16 : 12;
      for (let i = 0; i < K; i++) {
        const f = clamp((i + 0.5 + (hash(ji * 31 + i * 7.3) - 0.5) * 0.7) / K, 0.02, 1);
        push([j.lx, j.lz, j.hs, j.d], [j.bx, j.bz, f, 0], [hash(ji * 13 + i * 1.31), hash(ji * 17 + i * 2.71), hash(ji * 19 + i * 3.37), 0.8 + 0.4 * hash(ji * 23 + i * 4.1)]);
      }
      const Kt = ji === 0 ? 8 : 5;
      for (let i = 0; i < Kt; i++) push([j.lx, j.lz, j.hs, j.d], [j.bx, j.bz, 1, 1], [hash(ji * 29 + i * 5.3), hash(ji * 37 + i * 6.1), hash(ji * 41 + i * 7.9), 0.75 + 0.5 * hash(ji * 43 + i * 8.3)]);
    });
    for (let i = 0; i < 56; i++) {
      const birth = 0.45 * hash(i * 3.3 + 500) ** 1.5;
      push([0, 0, 0.35 + 0.65 * hash(i * 5.7 + 500), birth], [0, 0, hash(i * 9.1 + 500), 2], [hash(i * 1.1 + 600), hash(i * 2.2 + 600), hash(i * 3.3 + 600), 0.75 + 0.5 * hash(i * 4.4 + 600)]);
    }
    let ico = new THREE.IcosahedronGeometry(1, 3); ico.deleteAttribute('normal'); ico.deleteAttribute('uv'); ico = mergeVertices(ico);
    const g = this.instanced(ico, { aJet: A, aBase: B, aSeed: C }, A.length / 4);
    this.lobes = new THREE.Mesh(g, this.mat(LOBE_VS, LOBE_FS, {}, { alphaToCoverage: true }));
    this.lobes.frustumCulled = false;
    this.fx.add(this.lobes);
  }

  buildCrowns() {
    this.crowns = this.crownParams.map((c) => {
      const nu = 5, nv = 12, pos = [], petal = [], idx = [];
      for (let p = 0; p < c.P; p++) {
        const phi = (p / c.P) * TAU + (hash(c.seed + p * 1.7) - 0.5) * 0.14;
        const half = (Math.PI / c.P) * (1.0 + 0.4 * hash(c.seed + p * 2.3)) * c.wide;
        const hs = 0.5 + 0.7 * hash(c.seed + p * 3.9) ** 0.8;
        const sd = hash(c.seed + p * 5.1);
        const base = pos.length / 3;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push((i / nu) * 2 - 1, j / nv, 0); petal.push(phi, half, hs, sd); }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, cc = a + nu + 1, d = cc + 1; idx.push(a, b, cc, b, d, cc); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aPetal', new THREE.Float32BufferAttribute(petal, 4));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, this.mat(CROWN_VS, CROWN_FS, {
        uS0: { value: c.s0 }, uR0: { value: c.R0 }, uR1: { value: c.R1 }, uHc: { value: c.Hc }, uFlare: { value: c.flare }, uLife: { value: c.life },
        uTime: { value: new THREE.Vector4(...c.time) }, uStreak: { value: c.streak },
      }, { side: THREE.DoubleSide, alphaToCoverage: true }));
      m.frustumCulled = false;
      this.fx.add(m);
      return m;
    });
  }

  buildDrops() {
    const O = [], V = [];
    let n = 0; const h = () => hash(++n * 1.618 + 900);
    const add = (o, b, v, size) => { O.push(o[0], o[1], o[2], b); V.push(v[0], v[1], v[2], size); };
    for (const c of this.crownParams) for (let i = 0; i < c.drops; i++) {        // shed by the crown's petal tips
      const phi = h() * TAU, tb = 0.12 + 0.5 * h();
      const st = crownState(tb, c), r = st.R * (1 + st.flare), hs = 0.6 + 0.6 * h();
      const out = 10 + 22 * h(), up = 8 + 26 * h(), tan = (h() - 0.5) * 8;
      add([Math.cos(phi) * r, st.H * hs, Math.sin(phi) * r], c.s0 + tb, [Math.cos(phi) * out - Math.sin(phi) * tan, up, Math.sin(phi) * out + Math.cos(phi) * tan], (1.0 + 1.9 * h()) * c.dropScale);
    }
    this.jets.forEach((j, ji) => {                                                   // flung off the jet heads
      const N = ji === 0 ? 80 : 28;
      for (let i = 0; i < N; i++) {
        const tb = 0.05 + 1.15 * h() ** 1.3, H = jetH(j.d + tb, j.hs, j.d), phi = h() * TAU;
        const out = 6 + 26 * h(), up = -4 + 32 * h() * (1 - 0.5 * clamp(tb));
        add([j.bx + j.lx * H + Math.cos(phi) * 4, H + (h() - 0.5) * 8, j.bz + j.lz * H + Math.sin(phi) * 4], j.d + tb,
          [Math.cos(phi) * out + j.lx * 40, up, Math.sin(phi) * out + j.lz * 40], 1.1 + 2.0 * h());
      }
    });
    for (let i = 0; i < 150; i++) {                                                  // peeling off the column's sides
      const j = this.jets[Math.floor(h() * this.jets.length)];
      const tb = 0.1 + 0.9 * h(), f = 0.15 + 0.75 * h(), H = jetH(j.d + tb, j.hs, j.d) * f ** 0.9, phi = h() * TAU;
      const out = 6 + 16 * h();
      add([j.bx + j.lx * H + Math.cos(phi) * 8, H, j.bz + j.lz * H + Math.sin(phi) * 8], j.d + tb, [Math.cos(phi) * out, 2 + 14 * h(), Math.sin(phi) * out], 0.9 + 1.6 * h());
    }
    const g = this.instanced(this.quad(), { aO: O, aV: V }, O.length / 4);
    this.drops = new THREE.Mesh(g, this.mat(DROP_VS, DROP_FS, {}, { alphaToCoverage: true, side: THREE.DoubleSide }));
    this.drops.frustumCulled = false;
    this.fx.add(this.drops);
  }

  buildMist() {
    const M0 = [], M1 = [], M2 = [];
    let n = 0; const h = () => hash(++n * 2.399 + 1300);
    const add = (o, b, dir, D, rv, s0, grow, life) => { M0.push(o[0], o[1], o[2], b); M1.push(dir[0], dir[1], D, rv); M2.push(s0, grow, life, h()); };
    for (let i = 0; i < 40; i++) {                                                   // base surge
      const phi = h() * TAU, r0 = 10 + 15 * h(), dir = [Math.cos(phi), Math.sin(phi)];
      add([dir[0] * r0, 5 + 8 * h(), dir[1] * r0], 0.03 + 0.8 * h() ** 1.5, dir, 30 + 70 * h(), 0.8 + 2.5 * h(), 8 + 6 * h(), 4.5 + 3.5 * h(), 3.8 + 3 * h());
    }
    this.jets.forEach((j, ji) => {                                                   // spray off the jet heads
      for (let i = 0; i < (ji === 0 ? 6 : 2); i++) {
        const tb = 0.25 + 0.7 * h(), H = jetH(j.d + tb, j.hs, j.d), phi = h() * TAU;
        add([j.bx + j.lx * H, H * (0.85 + 0.1 * h()), j.bz + j.lz * H], j.d + tb, [Math.cos(phi), Math.sin(phi)], 10 + 25 * h(), 1.5 * h(), 7 + 6 * h(), 5 + 4 * h(), 3.5 + 2.5 * h());
      }
    });
    for (let i = 0; i < 30; i++) {                                                   // the falling column turns to mist and lingers
      const b = 1.3 + 2.2 * h(), y = HMAX * (1 - (b - 1.3) / 2.6) * (0.5 + 0.5 * h()), phi = h() * TAU, r0 = 5 + 18 * h();
      add([Math.cos(phi) * r0, Math.max(10, y), Math.sin(phi) * r0], b, [Math.cos(phi), Math.sin(phi)], 15 + 35 * h(), -2 - 4 * h(), 9 + 6 * h(), 4.5 + 3.5 * h(), 4.2 + 3.2 * h());
    }
    for (let i = 0; i < 8; i++) {                                                    // puff as the ape goes in
      const phi = h() * TAU;
      add([Math.cos(phi) * 8, 4, Math.sin(phi) * 8], -ENTRY + 0.05 + 0.2 * h(), [Math.cos(phi), Math.sin(phi)], 15 + 20 * h(), 1, 6 + 4 * h(), 4, 2.5 + 1.5 * h());
    }
    const g = this.instanced(this.quad(), { aM0: M0, aM1: M1, aM2: M2 }, M0.length / 4);
    this.mist = new THREE.Mesh(g, this.mat(MIST_VS, MIST_FS, { uWind: { value: new THREE.Vector2(2.5, 0.6) } }, { transparent: true, depthWrite: false }));
    this.mist.frustumCulled = false; this.mist.renderOrder = 2;
    this.fx.add(this.mist);
  }

  buildRing() {
    const g = new THREE.RingGeometry(0, 1, 192, 110); g.rotateX(-Math.PI / 2);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    this.ring = new THREE.Mesh(g, this.mat(RING_COMMON + RING_VS, RING_COMMON + RING_FS, { uRmax: { value: 420 } }, { transparent: true, depthWrite: false }));
    this.ring.frustumCulled = false; this.ring.renderOrder = 1;
    this.fx.add(this.ring);
  }

  buildTwinkle() {
    this.twU = { uCenter: { value: new THREE.Vector3() }, uSize: { value: 0.24 }, uAspect: { value: this.ctx.W / this.ctx.H }, uTw: { value: 0 }, uGain: { value: 1 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.twU, vertexShader: TW_VS, fragmentShader: TW_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
    this.tw = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.tw.frustumCulled = false; this.tw.renderOrder = 999;
    this.root.add(this.tw);
  }

  // where the flying ape's body is (the real ape's bounds if it is loaded and agrees with apeFlight)
  apeCenter(S) {
    const f = apeFlight(clamp(S.fly)).pos, fp = new THREE.Vector3(f[0], f[1] + 30, f[2]);
    const ape = this.ctx.film?.mods?.ape;
    if (ape?.bounds) { try { const b = ape.bounds(); if (b?.center && b.center.distanceTo(fp) < 90) return b.center.clone(); } catch { /* use apeFlight */ } }
    return fp;
  }

  update(t, S) {
    const s = S.splash, L = S.light, U = this.U;
    U.uS.value = s;
    U.uSunDir.value.copy(L.sunDir);
    const sc = L.sunColor, k = L.sunIntensity / 2.6;
    U.uLit.value.setRGB(1.05 + 0.3 * sc.r, 0.86 + 0.3 * sc.g, 0.78 + 0.3 * sc.b).multiplyScalar(k);
    U.uGlow.value.copy(sc).multiplyScalar(1.6 * k);
    U.uSkyFill.value.copy(L.skyColor).multiplyScalar(0.82);
    U.uBounce.value.setRGB(0.36, 0.3, 0.52).lerp(L.groundColor, 0.2);
    U.uFogCol.value.copy(L.fogColor); U.uFogDen.value = L.fogDensity;

    const on = s > -ENTRY - 0.02 && s < 30;
    this.fx.visible = on;
    if (on) {
      this.crowns.forEach((m, i) => { const c = this.crownParams[i]; m.visible = s > c.s0 && s < c.s0 + c.life + 0.2; });
      this.lobes.visible = s > -0.03 && s < 9;
      this.drops.visible = s < 7;
      this.ring.visible = s > 0;
    }

    const tw = S.twinkle;
    this.tw.visible = tw >= 0 && tw < 0.42;
    if (this.tw.visible) {
      const c = this.apeCenter(S);
      this.twU.uCenter.value.copy(c); this.twU.uTw.value = tw; this.twU.uAspect.value = this.ctx.W / this.ctx.H;
      const v = c.clone().applyMatrix4(this.ctx.camera.matrixWorldInverse);
      if (v.z > -1) this.tw.visible = false;   // behind the camera
    }
  }
}