// fx/splash_b.js — DIRECTION B, the cartoon take on the twinkle and the splash.
//
//  (1) T.twinkle (14.6): the ape, a speck over the sunset, goes "ping!": a big crisp 4-point star (white-hot core, gold
//      hold-line rim, warm halo), a tiny second star spinning beside it and thin rays that change every drawing.
//      Drawn on twos (15 drawings a second), ~0.42 s, tracked to his chest, constant size on screen.
//  (2) T.splash (15.3) at LAYOUT.splash: a cel-animated water crown seen from the shore, ~120 m tall: a jet with a bubbly
//      head and spiky tongues, a spiky crown sheet (tulip) round its foot, a foam mound of outlined puffs, outlined
//      droplets + fine spray on ballistic arcs, a hazy spray veil and a swell ring running out over the sea.
//      Comic timing: shoots up in four frames (stretched thin), hangs dead still (only the lines boil), then collapses.
//  Everything is a closed-form function of film time quantised on twos (no state, sub-frames agree with their frame).
//  Drawn as 2D SDF art on camera-facing cards: exact silhouettes, constant-pixel outlines, 3-tone cel shading with the real
//  sun as a hot rim (the sun is in front of the camera, so the water is backlit: lavender body, gold edges). Cheap.
import * as THREE from 'three';
import { clamp, smooth, lerp, easeOutBack, hash, inv } from '../story.js';

const DRAW = 15;                                           // drawings per second (on twos at 30 fps)
const twos = (x) => Math.floor(x * DRAW + 0.25) / DRAW;     // frame n and n+1 (and all their sub-frames) share a drawing
const H = 128;                                             // jet height at the hang (m)
const G = 150;                                             // cartoon gravity for droplets (m/s²)
const SEA = -0.6;
const NPUF = 24;

// ------------------------------------------------------------------------------------------------ shared GLSL
const GL_SDF = /* glsl */ `
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
// tapered capsule from a (radius ra) to b (radius rb)
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ba = b - a; float h = max(length(ba), 1e-3); vec2 d = ba / h;
  vec2 q = vec2(abs(dot(p - a, vec2(d.y, -d.x))), dot(p - a, d));
  float bb = clamp((ra - rb) / h, -0.999, 0.999), aa = sqrt(1.0 - bb * bb);
  float k = dot(q, vec2(-bb, aa));
  if (k < 0.0) return length(q) - ra;
  if (k > aa * h) return length(q - vec2(0.0, h)) - rb;
  return dot(q, vec2(aa, bb)) - ra;
}
float bandAA(float th, float v, float w) { return smoothstep(th - w, th + w, v); }
`;

// ------------------------------------------------------------------------------------------------ the splash card
const CARD_VS = /* glsl */ `
uniform vec3 uCenter, uRight;
uniform vec2 uHalf;             // half width, height (m)
varying vec2 vP;
void main() {
  vP = vec2(position.x * uHalf.x, position.y * uHalf.y);
  vec3 w = uCenter + uRight * vP.x + vec3(0.0, vP.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const CARD_FS = /* glsl */ `
uniform float uLinePx;
uniform vec4 uCol[7];
uniform vec4 uSpkA[9]; uniform vec4 uSpkB[9];
uniform vec4 uTulA[8]; uniform vec4 uTulB[8];
uniform vec4 uPuf[${NPUF}];
uniform vec3 uLk, uLc;
uniform vec3 uShade, uMid, uLit, uRim, uLine, uGlow, uFogCol, uDeep;
uniform float uFogF, uBoil, uCrownOn, uTop, uFall;
varying vec2 vP;
${GL_SDF}
float sdColumn(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < 6; i++) d = smin(d, sdTaper(p, uCol[i].xy, uCol[i + 1].xy, uCol[i].z, uCol[i + 1].z), 7.0);
  for (int i = 0; i < 9; i++) if (uSpkB[i].w > 0.5) d = smin(d, sdTaper(p, uSpkA[i].xy, uSpkB[i].xy, uSpkA[i].z, uSpkB[i].z), 3.5);
  return d;
}
float sdTulip(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < 8; i++) d = smin(d, sdTaper(p, uTulA[i].xy, uTulB[i].xy, uTulA[i].z, uTulB[i].z), 8.0);
  return d;
}
// 3-tone cel water: lavender shade, pale mid, warm lit band (a stylised key between sun and camera), hot gold rim
// where the real sun (behind the splash) grazes the edge, and backlit glow through thin water on the sun-facing edges
vec3 celWater(vec3 n, float din, vec2 g2, float aw, float thick) {
  float key = dot(n, uLk), rim = dot(n, uLc);
  vec3 c = mix(uDeep, uShade, bandAA(-0.30, key, aw));
  c = mix(c, uMid, bandAA(0.18, key, aw));
  c = mix(c, uLit, bandAA(0.66, key, aw));
  c = mix(c, uRim, bandAA(0.22, rim, aw));
  float facing = smoothstep(-0.25, 0.75, dot(g2, normalize(uLc.xy + vec2(1e-4, 0.0))));
  c += uGlow * (1.0 - smoothstep(0.0, thick, din)) * facing;
  return c;
}
void over(inout vec3 colP, inout float a, vec3 c, float cov) { colP = c * cov + colP * (1.0 - cov); a = cov + a * (1.0 - cov); }

void main() {
  vec2 p = vP;
  float pxm = max(max(fwidth(p.x), fwidth(p.y)), 1e-4);     // metres per pixel on the card
  float reach = (uLinePx + 2.0) * pxm;
  vec3 colP = vec3(0.0); float a = 0.0;

  // ---- A: the jet (column + head tongues)
  float dA = sdColumn(p);
  if (dA < reach) {
    float e = max(0.9, pxm);
    vec2 g = vec2(sdColumn(p + vec2(e, 0.0)) - sdColumn(p - vec2(e, 0.0)), sdColumn(p + vec2(0.0, e)) - sdColumn(p - vec2(0.0, e)));
    g = normalize(g + vec2(1e-6));
    float din = max(-dA, 0.0), R = 10.0;
    float u = clamp(din / R, 0.0, 1.0);
    vec3 n = normalize(vec3(g * (1.0 - u), sqrt(u * (2.0 - u))));
    vec3 c = celWater(n, din, g, max(pxm / R, 0.01), 3.5);
    // flow streaks running up the jet (water sheets), only in the body, broken into lanes
    float sx = p.x / 4.6 + 0.55 * sin(p.y * 0.06 + uBoil * 1.9) + 0.25 * sin(p.y * 0.17 - uBoil);
    float lane = fract(sin(floor(sx) * 91.7 + floor(uBoil * 0.5) * 3.1) * 437.5);
    float st = (1.0 - smoothstep(0.035, 0.035 + 1.2 * pxm / 4.6, abs(fract(sx) - 0.5))) * step(0.45, lane) * smoothstep(4.0, 9.0, din) * smoothstep(uTop * 0.98, uTop * 0.7, p.y);
    float lit = dot(n, uLk);
    c = mix(c, lit > 0.18 ? c * 1.18 + 0.12 : mix(c, uDeep, 0.55), st * 0.8);
    float dpx = dA / pxm;
    float cov = clamp(0.5 - dpx, 0.0, 1.0), ln = clamp(dpx + uLinePx + 0.5, 0.0, 1.0);
    over(colP, a, mix(c, uLine, ln), cov);
  }

  // ---- B: the crown sheet (spiky tulip round the foot of the jet, in front of it)
  if (uCrownOn > 0.5) {
    float dB = sdTulip(p);
    if (dB < reach) {
      float e = max(0.9, pxm);
      vec2 g = vec2(sdTulip(p + vec2(e, 0.0)) - sdTulip(p - vec2(e, 0.0)), sdTulip(p + vec2(0.0, e)) - sdTulip(p - vec2(0.0, e)));
      g = normalize(g + vec2(1e-6));
      float din = max(-dB, 0.0), R = 8.0;
      float u = clamp(din / R, 0.0, 1.0);
      vec3 n = normalize(vec3(g * (1.0 - u), sqrt(u * (2.0 - u)) * 0.85));
      vec3 c = celWater(n, din, g, max(pxm / R, 0.01), 3.0);
      // the sheet is thin: brighter, warmer transmission near its serrated top
      c += uGlow * 0.35 * smoothstep(10.0, 40.0, p.y);
      float dpx = dB / pxm;
      float cov = clamp(0.5 - dpx, 0.0, 1.0), ln = clamp(dpx + uLinePx + 0.5, 0.0, 1.0);
      over(colP, a, mix(c, uLine, ln), cov);
    }
  }

  // ---- C: foam puffs, painter's order (falling clumps, the head, the foam mound in front): each its own shading and line
  for (int i = 0; i < ${NPUF}; i++) {
    vec4 P = uPuf[i];
    if (P.w < 0.5) continue;
    vec2 q = p - P.xy; float r = P.z;
    float d = length(q) - r;
    if (d > reach) continue;
    vec2 n2 = q / r;
    vec3 n = normalize(vec3(n2, sqrt(max(1.0 - dot(n2, n2), 0.0)) + 0.02));
    vec3 c = celWater(n, max(-d, 0.0), normalize(q + vec2(1e-5)), max(pxm / r, 0.01), 2.5);
    float dpx = d / pxm;
    float cov = clamp(0.5 - dpx, 0.0, 1.0), ln = clamp(dpx + uLinePx + 0.5, 0.0, 1.0);
    over(colP, a, mix(c, uLine, ln), cov);
  }

  if (a < 0.004) discard;
  vec3 col = colP / a;
  col = mix(col, uFogCol, uFogF);
  gl_FragColor = vec4(col, a);
}
`;

// ------------------------------------------------------------------------------------------------ droplets + spray
const DROP_VS = /* glsl */ `
attribute vec4 aP0;   // card-space launch x, y, z (z toward the camera) + launch time
attribute vec4 aV;    // velocity + radius (m)
attribute vec4 aK;    // outlined (1) or spray (0), seed, life (s), _
uniform float uS, uG;
uniform vec3 uCenter, uRight, uFwd;
uniform vec2 uRes;
uniform float uLinePx;
varying vec2 vQ; varying float vR, vL, vType, vSeed;
void main() {
  float tau = uS - aP0.w;
  vec3 pc = aP0.xyz + aV.xyz * tau + vec3(0.0, -0.5 * uG * tau * tau, 0.0);
  vec3 vel = aV.xyz + vec3(0.0, -uG * tau, 0.0);
  float alive = step(0.0, tau) * step(${SEA.toFixed(1)} + 0.3, pc.y) * step(tau, aK.z);
  vec3 w = uCenter + uRight * pc.x + vec3(0.0, pc.y, 0.0) + uFwd * pc.z;
  vec3 wv = uRight * vel.x + vec3(0.0, vel.y, 0.0) + uFwd * vel.z;
  vec4 c0 = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vec4 c1 = projectionMatrix * viewMatrix * vec4(w + wv * 0.01, 1.0);
  vec2 s0 = c0.xy / c0.w * uRes * 0.5, s1 = c1.xy / c1.w * uRes * 0.5;
  vec2 dir = s1 - s0; float dl = length(dir);
  dir = dl > 1e-4 ? dir / dl : vec2(0.0, 1.0);
  float rpx = aV.w / c0.w * projectionMatrix[1][1] * uRes.y * 0.5;
  rpx = max(rpx, aK.x > 0.5 ? 1.1 : 0.7);
  float speedPx = dl * (1.0 / 30.0) / 0.01;                 // pixels per frame
  float len = clamp(speedPx * 0.9, 0.0, rpx * 4.0);          // the teardrop tail
  vR = rpx; vL = len; vType = aK.x; vSeed = aK.y;
  float pad = uLinePx + 1.5;
  vec2 perp = vec2(dir.y, -dir.x);                          // (perp, dir) right-handed: front-facing quads
  float ax = position.x * (rpx + pad);
  float ay = mix(-(len + rpx + pad), rpx + pad, position.y * 0.5 + 0.5);
  vQ = vec2(ax, ay);
  vec2 off = perp * ax + dir * ay;
  gl_Position = c0;
  gl_Position.xy += off * 2.0 / uRes * c0.w;
  gl_Position *= alive;                                     // dead droplets collapse to nothing
}
`;
const DROP_FS = /* glsl */ `
uniform vec3 uShade, uMid, uLit, uRim, uLine, uFogCol, uDeep;
uniform vec2 uL2;     // light direction on screen (toward the sun side)
uniform float uFogF, uLinePx;
varying vec2 vQ; varying float vR, vL, vType, vSeed;
${GL_SDF}
void main() {
  float d = sdTaper(vQ, vec2(0.0), vec2(0.0, -max(vL, 0.01)), vR, vR * 0.28);
  float cov = clamp(0.5 - d, 0.0, 1.0);
  if (cov < 0.004) discard;
  float s = dot(normalize(vQ + vec2(1e-4)), uL2);
  float din = max(-d, 0.0) / max(vR, 0.5);
  vec3 c = mix(uShade, uMid, smoothstep(-0.12, 0.12, s + 0.45 - din * 0.5));
  c = mix(c, uRim, smoothstep(0.35, 0.6, s) * (1.0 - smoothstep(0.25, 0.6, din)));
  if (vType > 0.5) c = mix(c, uLine, clamp(d + uLinePx * 0.85 + 0.5, 0.0, 1.0));
  else { c = mix(uMid, uRim, smoothstep(0.2, 0.8, s) * 0.6); cov *= 0.9; }
  c = mix(c, uFogCol, uFogF);
  gl_FragColor = vec4(c, cov);
}
`;

// ------------------------------------------------------------------------------------------------ mist / spray veil
const MIST_VS = /* glsl */ `
attribute vec4 aM0;   // card x, y, z, radius
attribute vec4 aM1;   // drift x, y, birth, seed
attribute vec4 aM2;   // kind (0 base veil, 1 top haze), fade start, fade end, _
uniform float uS, uFall;
uniform vec3 uCenter, uRight, uFwd;
varying vec2 vUv; varying float vA, vSeed;
void main() {
  float age = uS - aM1.z;
  float e = 1.0 - exp(-max(age, 0.0) * 1.7);
  vec3 pc = aM0.xyz + vec3(aM1.x, aM1.y, 0.0) * e;
  float r = aM0.w * (0.35 + 0.65 * e + 0.12 * max(age, 0.0));
  if (aM2.x > 0.5) { pc.y -= 85.0 * uFall; r *= 1.0 + 0.6 * uFall; }
  vA = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(aM2.y, aM2.z, age));
  vSeed = aM1.w;
  vUv = position.xy;
  vec3 w = uCenter + uRight * pc.x + vec3(0.0, pc.y, 0.0) + uFwd * pc.z;
  vec4 c = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vec4 cx = projectionMatrix * viewMatrix * vec4(w + uRight * r, 1.0);
  vec4 cy = projectionMatrix * viewMatrix * vec4(w + vec3(0.0, r, 0.0), 1.0);
  gl_Position = c + (cx - c) * position.x + (cy - c) * position.y;
  gl_Position *= step(0.001, vA);
}
`;
const MIST_FS = /* glsl */ `
uniform vec3 uShade, uMid, uLit, uRim, uFogCol, uMist0, uMist1;
uniform vec2 uL2;
uniform float uFogF, uBoil;
varying vec2 vUv; varying float vA, vSeed;
float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float cloud(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 c = (vec2(h1(vSeed + fi * 3.1), h1(vSeed + fi * 5.7 + 1.3)) - 0.5) * vec2(0.9, 0.55);
    float r = 0.28 + 0.2 * h1(vSeed + fi * 7.3 + floor(uBoil * 0.5) * 0.37);
    d = min(d, length(p - c) - r);
  }
  return d;
}
void main() {
  float d = cloud(vUv);
  float w = max(fwidth(d), 1e-4);
  float cov = 1.0 - smoothstep(-w - 0.05, w, d);
  if (cov < 0.004) discard;
  float dl = cloud(vUv - uL2 * 0.16);
  vec3 c = mix(uMist0, uMist1, 1.0 - smoothstep(-w, w, -dl));
  c = mix(c, uRim * 0.55, (1.0 - smoothstep(-0.06, 0.0, d)) * smoothstep(0.0, 0.5, dot(normalize(vUv + 1e-4), uL2)) * 0.6);
  c = mix(c, uFogCol, uFogF);
  gl_FragColor = vec4(c, cov * vA * 0.6);
}
`;

// ------------------------------------------------------------------------------------------------ swell ring on the sea
const RING_VS = /* glsl */ `
attribute vec2 aRing;     // theta, u across the swell
uniform vec3 uCenter;
uniform float uR, uW, uH;
varying float vU, vTh;
void main() {
  float th = aRing.x, u = aRing.y;
  float rr = uR + (u - 0.5) * uW;
  float bump = pow(sin(3.14159 * clamp(u, 0.0, 1.0)), 1.3) * (0.75 + 0.25 * u);
  vec3 w = uCenter + vec3(cos(th) * rr, ${SEA.toFixed(1)} + 0.15 + uH * bump, sin(th) * rr);
  vU = u; vTh = th;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const RING_FS = /* glsl */ `
uniform vec3 uFoam, uSwell, uFogCol;
uniform float uFogF, uA, uBoil;
varying float vU, vTh;
float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main() {
  float k = vTh * 26.0 + floor(uBoil * 0.5) * 1.7;
  float br = mix(h1(floor(k)), h1(floor(k) + 1.0), smoothstep(0.0, 1.0, fract(k)));
  float crest = smoothstep(0.30, 0.42, vU) * (1.0 - smoothstep(0.62, 0.74, vU));
  float foam = crest * step(0.22, br);
  vec3 c = mix(uSwell, uFoam, foam);
  float a = mix(0.28 * smoothstep(0.0, 0.3, vU) * (1.0 - smoothstep(0.7, 1.0, vU)), 0.95, foam) * uA;
  c = mix(c, uFogCol, uFogF);
  gl_FragColor = vec4(c, a);
}
`;

// ------------------------------------------------------------------------------------------------ the twinkle
const STAR_VS = /* glsl */ `
uniform vec3 uPos;
uniform vec2 uRes;
uniform float uSizePx, uPull;
varying vec2 vUv;
void main() {
  vUv = position.xy;
  vec4 v = viewMatrix * vec4(uPos, 1.0);
  v.xyz -= normalize(v.xyz) * uPull;
  vec4 c = projectionMatrix * v;
  c.xy += position.xy * uSizePx * 2.0 / uRes * c.w;
  gl_Position = c;
}
`;
const STAR_FS = /* glsl */ `
uniform float uScale, uRot, uRot2, uDraw, uRays, uA;
uniform vec3 uCore, uGold, uHalo;
varying vec2 vUv;
float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float star(vec2 p, float r, float e) { p = abs(p) / r; return pow(pow(p.x, e) + pow(p.y, e), 1.0 / e) - 1.0; }
void main() {
  vec2 p = vUv;
  vec3 c = vec3(0.0);
  float R = 0.62 * uScale;
  vec2 q = rot(uRot) * p;
  float rr = length(p);
  c += uHalo * exp(-rr * rr / max(R * R * 0.28, 1e-4)) * 0.9;
  float fh = star(q, R * 1.25, 0.75);
  c += uHalo * 1.6 * (1.0 - smoothstep(-0.25, 0.35, fh)) * step(0.001, uScale);
  float f = star(q, R, 0.58);
  float w = max(fwidth(f), 1e-4);
  float gold = 1.0 - smoothstep(0.12 - w, 0.12 + w, f);
  float core = 1.0 - smoothstep(-w, w, f);
  c = mix(c, uGold, gold);
  c = mix(c, uCore, core);
  c += uCore * 1.5 * exp(-rr * rr / max(R * R * 0.012, 1e-5));
  vec2 p2 = rot(uRot2) * (p - vec2(0.50, 0.46) * uScale);
  float f2 = star(p2, R * 0.30, 0.6);
  float w2 = max(fwidth(f2), 1e-4);
  c = mix(c, uGold, 1.0 - smoothstep(0.22 - w2, 0.22 + w2, f2));
  c = mix(c, uCore, 1.0 - smoothstep(-w2, w2, f2));
  float dd = length(p - vec2(-0.42, -0.36) * uScale) - 0.035 * uScale * (0.7 + 0.6 * h1(uDraw * 1.7));
  c = mix(c, uCore * 0.8, 1.0 - smoothstep(-0.006, 0.006, dd));
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    if (mod(fi + uDraw, 2.0) < 0.5) continue;
    float a0 = fi * 0.5236 + 0.2618 + (h1(fi + uDraw * 3.7) - 0.5) * 0.18 + uRot * 0.5;
    vec2 dir = vec2(cos(a0), sin(a0));
    float along = dot(p, dir), across = abs(dot(p, vec2(-dir.y, dir.x)));
    float L = uScale * (0.62 + 0.36 * h1(fi * 1.3 + uDraw * 5.1)) * uRays;
    float st = uScale * 0.30;
    float on = step(st, along) * step(along, L);
    float wid = 0.0065 * uScale * (1.0 - (along - st) / max(L - st, 1e-3));
    float aw = max(fwidth(across), 1e-4);
    c += uGold * 1.4 * on * (1.0 - smoothstep(wid - aw, wid + aw, across));
  }
  c *= uA;
  if (max(c.r, max(c.g, c.b)) < 0.003) discard;
  gl_FragColor = vec4(c, 1.0);
}
`;

export default class SplashB {
  constructor(ctx) {
    this.ctx = ctx;
    const { T, LAYOUT } = ctx;
    this.T = T;
    this.C = new THREE.Vector3(...LAYOUT.splash);
    this.root = new THREE.Group();
    this.root.name = 'splash_b';
    ctx.scene.add(this.root);
    this.res = new THREE.Vector2(ctx.W, ctx.H);
    this.linePx = Math.max(1.0, 1.7 * ctx.H / 1920);

    this.spk = [];
    for (let i = 0; i < 9; i++) {
      const u = (i / 8) * 2 - 1;
      this.spk.push({ a: u * 1.22 + (hash(i * 3.1 + 0.4) - 0.5) * 0.2, L: (12 + 22 * hash(i * 7.7 + 1.1)) * (1 - 0.35 * Math.abs(u)) + (Math.abs(u) < 0.2 ? 12 : 0), r0: 3.4 + 1.4 * hash(i * 1.9 + 2.0) });
    }
    this.tul = [];
    for (let i = 0; i < 8; i++) {
      const u = ((i + 0.5) / 8) * 2 - 1;
      this.tul.push({ bx: u * 21, a: u * 0.5 + (hash(i * 5.3 + 0.7) - 0.5) * 0.14, L: (36 + 20 * hash(i * 2.9 + 3.3)) * (0.5 + 0.5 * Math.pow(Math.abs(u), 0.7)), r0: 7.5 + 2.5 * hash(i * 4.1) });
    }
    this.puffHead = []; this.puffBase = []; this.puffClump = [];
    for (let j = 0; j < 6; j++) this.puffHead.push({ ox: (hash(j * 9.1 + 0.3) - 0.5) * 22, oy: -9 + 9 * hash(j * 4.7 + 0.9), r0: 5.5 + 4 * hash(j * 2.3 + 0.2) });
    for (let j = 0; j < 13; j++) { const u = (j + 0.5) / 13 * 2 - 1, ord = [6, 2, 10, 4, 8, 0, 12, 5, 7, 3, 9, 1, 11][j], uo = (ord + 0.5) / 13 * 2 - 1; this.puffBase.push({ x0: uo * 56 + (hash(j * 6.1 + 0.5) - 0.5) * 8, r0: (5 + 9 * hash(j * 3.7 + 0.1)) * (1.15 - 0.55 * Math.abs(uo)), yo: hash(j * 8.3 + 0.6) * (1 - Math.abs(uo)) }); }
    for (let j = 0; j < 5; j++) this.puffClump.push({ side: j % 2 ? 1 : -1, k: hash(j * 5.9 + 0.8), r0: 6 + 5 * hash(j * 2.2 + 0.4), lag: j * 0.035 });

    const U = this.U = {
      uShade: { value: new THREE.Color(0.40, 0.39, 0.74) },
      uDeep: { value: new THREE.Color(0.24, 0.21, 0.52) },
      uMid: { value: new THREE.Color(0.92, 0.86, 1.06) },
      uLit: { value: new THREE.Color(1.85, 1.52, 1.28) },
      uRim: { value: new THREE.Color(4.6, 2.9, 1.65) },
      uGlow: { value: new THREE.Color(0.85, 0.45, 0.22) },
      uLine: { value: new THREE.Color(0.055, 0.035, 0.15) },
      uFogCol: { value: new THREE.Color(0.88, 0.58, 0.55) },
      uFogF: { value: 0.2 },
      uLinePx: { value: this.linePx },
      uLk: { value: new THREE.Vector3(-0.6, 0.6, 0.5) },
      uLc: { value: new THREE.Vector3(-0.5, 0.05, -0.8) },
      uL2: { value: new THREE.Vector2(-0.8, 0.6) },
      uCenter: { value: this.C.clone() },
      uRight: { value: new THREE.Vector3(1, 0, 0) },
      uFwd: { value: new THREE.Vector3(0, 0, 1) },
      uRes: { value: this.res },
      uS: { value: 0 }, uBoil: { value: 0 }, uFall: { value: 0 },
      uMist0: { value: new THREE.Color(1.15, 0.92, 0.98) }, uMist1: { value: new THREE.Color(1.9, 1.45, 1.15) },
    };

    this.cardU = {
      ...U,
      uHalf: { value: new THREE.Vector2(125, 175) },
      uCol: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) },
      uSpkA: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) },
      uSpkB: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) },
      uTulA: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
      uTulB: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
      uPuf: { value: Array.from({ length: NPUF }, () => new THREE.Vector4()) },
      uCrownOn: { value: 1 }, uTop: { value: H },
    };
    const cardGeo = new THREE.PlaneGeometry(2, 1, 1, 1); cardGeo.translate(0, 0.5, 0);
    this.cardMat = new THREE.ShaderMaterial({ uniforms: this.cardU, vertexShader: CARD_VS, fragmentShader: CARD_FS, side: THREE.DoubleSide, alphaToCoverage: true, fog: false });
    this.card = new THREE.Mesh(cardGeo, this.cardMat);
    this.card.frustumCulled = false; this.card.renderOrder = 2;
    this.root.add(this.card);

    this.buildDrops();
    this.buildMist();

    this.ringU = [];
    this.rings = [];
    const RS = 256, US = 7;
    const pos = [], ring = [], idx = [];
    for (let i = 0; i <= RS; i++) for (let j = 0; j <= US; j++) { pos.push(0, 0, 0); ring.push((i / RS) * Math.PI * 2, j / US); }
    for (let i = 0; i < RS; i++) for (let j = 0; j < US; j++) { const a = i * (US + 1) + j, b = a + US + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 2));
    rg.setIndex(idx);
    for (let k = 0; k < 2; k++) {
      const u = { uCenter: U.uCenter, uFogCol: U.uFogCol, uFogF: U.uFogF, uBoil: U.uBoil, uR: { value: 30 }, uW: { value: 10 }, uH: { value: 4 }, uA: { value: 1 },
        uFoam: { value: new THREE.Color(1.35, 1.2, 1.25) }, uSwell: { value: new THREE.Color(0.22, 0.18, 0.40) } };
      const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(rg, m); mesh.frustumCulled = false; mesh.renderOrder = 3;
      this.root.add(mesh); this.rings.push(mesh); this.ringU.push(u);
    }

    this.starU = {
      uPos: { value: new THREE.Vector3() }, uRes: { value: this.res }, uSizePx: { value: 100 }, uPull: { value: 60 },
      uScale: { value: 1 }, uRot: { value: 0 }, uRot2: { value: 0 }, uDraw: { value: 0 }, uRays: { value: 1 }, uA: { value: 1 },
      uCore: { value: new THREE.Color(9.0, 8.4, 7.2) }, uGold: { value: new THREE.Color(5.2, 2.7, 0.9) }, uHalo: { value: new THREE.Color(0.9, 0.42, 0.16) },
    };
    this.star = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.starU, vertexShader: STAR_VS, fragmentShader: STAR_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.star.frustumCulled = false; this.star.renderOrder = 10;
    this.root.add(this.star);

    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
  }

  timeline(s) {
    const rise = clamp(s / 0.13);
    const fallU = clamp((s - 0.36) / 0.42), fall = fallU * fallU;
    const k = Math.round(s * DRAW);
    let top;
    if (s < 0.13) top = H * Math.max(0.04, easeOutBack(rise, 1.9));
    else if (s < 0.36) top = H + 1.3 * Math.sin(k * 2.4);
    else if (s < 0.78) top = H - (H - 24) * fall;
    else top = 11 + 13 * Math.exp(-(s - 0.78) * 1.1);
    const late = clamp((s - 0.78) / 1.8);
    const wF = s < 0.13 ? 0.72 + 0.28 * rise * rise : 1 + 1.25 * fall + 0.35 * late;
    const bloom = smooth(0.07, 0.17, s);
    const ext = s < 0.36 ? easeOutBack(clamp((s - 0.07) / 0.11), 2.2) : 1 - 0.75 * fall;
    const cfU = clamp((s - 0.30) / 0.46), cfall = cfU * cfU;
    const crown = s < 0.30 ? easeOutBack(clamp(s / 0.16), 1.6) : (1 - 0.8 * cfall) * (1 - 0.6 * late);
    const topX = 6 * clamp(top / H) + (k % 2 ? 0.4 : -0.4) * (s > 0.13 && s < 0.36 ? 1 : 0);
    return { s, k, top, wF, bloom, ext, crown, fall, fallU, cfall, late, topX, droop: fall };
  }

  spikeAt(i, tl) {
    const sp = this.spk[i];
    const a = sp.a * (1 + 0.45 * tl.droop) + Math.sign(sp.a) * 1.0 * tl.droop;
    const ax = tl.topX, ay = tl.top - 7 * Math.min(1, tl.wF);
    let L = sp.L * Math.max(0, tl.ext);
    if (Math.abs(sp.a) < 0.25) L = Math.max(L, 13 * (1 - tl.bloom));
    return { ax, ay, bx: ax + Math.sin(a) * L, by: ay + Math.cos(a) * L, ra: sp.r0 * Math.sqrt(Math.min(tl.wF, 1.6)), rb: 0.55, on: L > 0.5 };
  }

  tulipAt(i, tl) {
    const sp = this.tul[i];
    const a = sp.a * (1 + 0.3 * tl.cfall) + Math.sign(sp.a) * 0.55 * tl.cfall;
    const L = sp.L * Math.max(0, tl.crown);
    const ax = sp.bx * (1 + 0.9 * tl.cfall + 0.5 * tl.late), ay = -2;
    return { ax, ay, bx: ax + Math.sin(a) * L, by: ay + Math.cos(a) * L, ra: sp.r0 * (0.55 + 0.45 * clamp(tl.crown)) * (1 + 0.5 * tl.cfall), rb: 0.7 };
  }

  colRadius(y, tl) { const v = clamp(y / Math.max(tl.top, 1)); return (14.5 - 7.5 * v + 5 * Math.max(0, 1 - v * 6)) * tl.wF; }

  buildDrops() {
    const D = [];
    const push = (x, y, z, s0, vx, vy, vz, r, type, life = 4) => D.push([x, y, z, s0, vx, vy, vz, r, type, hash(D.length * 1.37 + 0.5), life]);
    for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) {
      const s0 = 0.11 + 0.035 * k + 0.02 * hash(i * 7 + k), tl = this.timeline(s0), sp = this.spikeAt(i, tl);
      const dx = sp.bx - sp.ax, dy = sp.by - sp.ay, l = Math.hypot(dx, dy) || 1, spd = 38 + 42 * hash(i * 13 + k * 3.3);
      push(sp.bx, sp.by, (hash(i * 5 + k) - 0.5) * 24, s0, dx / l * spd + (hash(i + k * 9) - 0.5) * 16, dy / l * spd + 12, (hash(i * 3 + k * 5) - 0.5) * 20, 1.3 + 1.5 * hash(i * 11 + k), 1);
    }
    for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) {
      const s0 = 0.09 + 0.04 * k + 0.02 * hash(i * 3.3 + k), tl = this.timeline(s0), sp = this.tulipAt(i, tl);
      const dx = sp.bx - sp.ax, dy = sp.by - sp.ay, l = Math.hypot(dx, dy) || 1, spd = 30 + 35 * hash(i * 17 + k * 2.1);
      push(sp.bx, sp.by, (hash(i * 7 + k * 1.3) - 0.5) * 30, s0, dx / l * spd * 1.2, dy / l * spd + 8, (hash(i * 9 + k) - 0.5) * 24, 1.2 + 1.4 * hash(i * 23 + k), 1);
    }
    for (let k = 0; k < 3; k++) {
      const s0 = 0.12, tl = this.timeline(s0);
      push(tl.topX + (k - 1) * 9, tl.top + 18 + 6 * hash(k), (k - 1) * 6, s0, (k - 1) * 14, 34 + 6 * k, 0, 2.5 + 0.8 * hash(k + 4), 1);
    }
    for (let i = 0; i < 420; i++) {
      const s0 = 0.02 + 0.42 * hash(i * 1.71 + 0.3), tl = this.timeline(s0);
      const side = hash(i * 2.9) < 0.5 ? -1 : 1;
      const y = tl.top * Math.pow(hash(i * 3.3 + 0.1), 0.6);
      const x = tl.topX * y / Math.max(tl.top, 1) + side * (this.colRadius(y, tl) + 1);
      const up = 0.35 + 0.65 * (y / Math.max(tl.top, 1));
      push(x, y, (hash(i * 4.4) - 0.5) * 30, s0, side * (18 + 70 * hash(i * 5.5)), 15 + 70 * up * hash(i * 6.6), (hash(i * 7.7) - 0.5) * 50, 0.45 + 0.9 * hash(i * 8.8), 0, 3);
    }
    for (let i = 0; i < 160; i++) {
      const j = i % 9, s0 = 0.1 + 0.25 * hash(i * 2.13 + 0.7), tl = this.timeline(s0), sp = this.spikeAt(j, tl);
      const dx = sp.bx - sp.ax, dy = sp.by - sp.ay, l = Math.hypot(dx, dy) || 1, spd = 25 + 60 * hash(i * 3.9);
      const f = hash(i * 1.1);
      push(lerp(sp.ax, sp.bx, 0.5 + 0.5 * f), lerp(sp.ay, sp.by, 0.5 + 0.5 * f), (hash(i * 6.2) - 0.5) * 26, s0, dx / l * spd + (hash(i * 4.6) - 0.5) * 30, dy / l * spd + 6, (hash(i * 9.4) - 0.5) * 36, 0.5 + 0.8 * hash(i * 5.2), 0, 3);
    }
    for (let i = 0; i < 70; i++) {
      const s0 = 0.38 + 0.4 * hash(i * 2.71 + 0.2), tl = this.timeline(s0);
      const side = hash(i * 1.9 + 0.4) < 0.5 ? -1 : 1, rT = this.colRadius(tl.top * 0.8, tl);
      const y = tl.top * (0.55 + 0.45 * hash(i * 3.1));
      push(tl.topX + side * (rT + 2 * hash(i)), y, (hash(i * 4.9) - 0.5) * 30, s0, side * (25 + 55 * hash(i * 5.3)), -10 + 45 * hash(i * 6.1), (hash(i * 7.3) - 0.5) * 30, 1.0 + 1.3 * hash(i * 8.1), i % 3 ? 1 : 0);
    }
    const N = D.length;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(2, 2);
    g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    const P0 = new Float32Array(N * 4), V = new Float32Array(N * 4), K = new Float32Array(N * 4);
    D.forEach((d, i) => { P0.set([d[0], d[1], d[2], d[3]], i * 4); V.set([d[4], d[5], d[6], d[7]], i * 4); K.set([d[8], d[9], d[10], 0], i * 4); });
    g.setAttribute('aP0', new THREE.InstancedBufferAttribute(P0, 4));
    g.setAttribute('aV', new THREE.InstancedBufferAttribute(V, 4));
    g.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 4));
    g.instanceCount = N;
    this.dropU = { ...this.U, uG: { value: G } };
    this.drops = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.dropU, vertexShader: DROP_VS, fragmentShader: DROP_FS, alphaToCoverage: true, side: THREE.DoubleSide, fog: false }));
    this.drops.frustumCulled = false; this.drops.renderOrder = 4;
    this.root.add(this.drops);
    this.nDrops = N;
  }

  buildMist() {
    const M = [];
    for (let i = 0; i < 18; i++) {
      const u = (i / 17) * 2 - 1, x = u * 55 + (hash(i * 3.3) - 0.5) * 20, z = (hash(i * 5.1) - 0.45) * 70;
      M.push([x, 6 + 10 * hash(i * 2.2), z, 20 + 18 * hash(i * 7.7), x * 0.9, 10 + 14 * hash(i * 1.4), 0.05 + 0.2 * hash(i * 4.4), i * 7.13 + 1.0, 0, 2.0 + 1.5 * hash(i), 5.5]);
    }
    for (let i = 0; i < 9; i++) {
      const x = (hash(i * 6.7) - 0.5) * 50, y = 96 + 30 * hash(i * 3.9);
      M.push([x, y, (hash(i * 2.6) - 0.5) * 40, 12 + 10 * hash(i * 8.2), x * 0.6, 6 + 6 * hash(i), 0.12 + 0.12 * hash(i * 9.9), i * 5.31 + 40.0, 1, 0.9, 1.8]);
    }
    const N = M.length;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(2, 2);
    g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    const A0 = new Float32Array(N * 4), A1 = new Float32Array(N * 4), A2 = new Float32Array(N * 4);
    M.forEach((m, i) => { A0.set(m.slice(0, 4), i * 4); A1.set(m.slice(4, 8), i * 4); A2.set([m[8], m[9], m[10], 0], i * 4); });
    g.setAttribute('aM0', new THREE.InstancedBufferAttribute(A0, 4));
    g.setAttribute('aM1', new THREE.InstancedBufferAttribute(A1, 4));
    g.setAttribute('aM2', new THREE.InstancedBufferAttribute(A2, 4));
    g.instanceCount = N;
    this.mist = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: MIST_VS, fragmentShader: MIST_FS, transparent: true, depthWrite: false, fog: false }));
    this.mist.frustumCulled = false; this.mist.renderOrder = 5;
    this.root.add(this.mist);
  }

  update(t, S) {
    const T = this.T, cam = this.ctx.camera, L = S.light;
    const s = twos(t - T.splash);
    const tw = twos(t - T.twinkle);
    const splashOn = s >= 0 && s < 9;
    const starOn = tw >= 0 && tw < 0.42;
    this.card.visible = this.drops.visible = this.mist.visible = splashOn;
    for (const r of this.rings) r.visible = splashOn;
    this.star.visible = starOn;
    if (!splashOn && !starOn) return;

    const C = this.C;
    const fwd = this._v.set(cam.position.x - C.x, 0, cam.position.z - C.z).normalize();
    const right = this._w.set(0, 1, 0).cross(fwd).normalize();
    const U = this.U;
    U.uRight.value.copy(right); U.uFwd.value.copy(fwd);
    const sd = L.sunDir;
    const lc = new THREE.Vector3(sd.dot(right), sd.y, sd.dot(fwd)).normalize();
    U.uLc.value.copy(lc);
    U.uLk.value.set(lc.x, lc.y + 0.75, lc.z + 1.25).normalize();
    U.uL2.value.set(lc.x, 0.55).normalize();
    U.uRim.value.copy(L.sunColor).multiplyScalar(4.6);
    U.uGlow.value.copy(L.sunColor).multiplyScalar(0.9);
    U.uFogCol.value.copy(L.fogColor);
    const dist = cam.position.distanceTo(C);
    U.uFogF.value = 1 - Math.exp(-Math.pow(L.fogDensity * 0.5 * dist, 2));
    U.uS.value = s; U.uBoil.value = Math.round(s * DRAW);

    if (splashOn) this.updateSplash(s);
    if (starOn) this.updateStar(t, S, tw);
  }

  updateSplash(s) {
    const tl = this.timeline(s), cu = this.cardU, U = this.U;
    U.uFall.value = tl.fall;
    cu.uTop.value = tl.top;
    for (let j = 0; j < 7; j++) {
      const v = j / 6, y = tl.top * v - (j === 0 ? 3 : 0);
      const wob = (hash(j * 3.7 + (tl.k % 3) * 11.1) - 0.5) * 1.1 * v * (s > 0.1 ? 1 : 0.3);
      cu.uCol.value[j].set(tl.topX * v + wob, y, this.colRadius(Math.max(y, 0), tl) * (j === 6 ? 0.8 : 1), 0);
    }
    for (let i = 0; i < 9; i++) { const sp = this.spikeAt(i, tl); cu.uSpkA.value[i].set(sp.ax, sp.ay, sp.ra, 0); cu.uSpkB.value[i].set(sp.bx, sp.by, sp.rb, sp.on ? 1 : 0); }
    cu.uCrownOn.value = tl.crown > 0.03 ? 1 : 0;
    for (let i = 0; i < 8; i++) { const sp = this.tulipAt(i, tl); cu.uTulA.value[i].set(sp.ax, sp.ay, sp.ra, 0); cu.uTulB.value[i].set(sp.bx, sp.by, sp.rb, 1); }
    let n = 0;
    const P = cu.uPuf.value;
    for (const c of this.puffClump) {
      const fu = clamp((tl.fallU - c.lag) / 0.8);
      const on = fu > 0.01 && tl.late < 0.6;
      const y = tl.top * (0.9 - 0.35 * c.k) - 6;
      const x = tl.topX + c.side * (this.colRadius(y, tl) + 2 + 22 * fu * (0.5 + c.k));
      P[n++].set(x, Math.max(y, 4), c.r0 * (0.5 + 0.5 * smooth(0, 0.4, fu)) * (1 - 0.5 * tl.late), on ? 1 : 0);
    }
    for (const h of this.puffHead) {
      const r = h.r0 * (0.25 + 0.75 * tl.bloom) * (1 + 0.55 * tl.fall + 0.4 * tl.late);
      P[n++].set(tl.topX + h.ox * (0.35 + 0.65 * tl.bloom) * (1 + 0.8 * tl.fall), tl.top - 4 + h.oy * (1 - 0.4 * tl.fall), r, tl.bloom > 0.05 ? 1 : 0);
    }
    const grow = smooth(0.0, 0.2, s), spread = clamp(s / 1.6);
    for (const b of this.puffBase) {
      const r = b.r0 * grow * (1 + 0.5 * tl.fall + 0.35 * tl.late) * (1 - 0.35 * smooth(3.0, 8.0, s));
      P[n++].set(b.x0 * (0.62 + 0.38 * grow + 0.45 * spread), r * 0.3 - 1.5 + b.yo * 9 * grow, r, r > 0.6 ? 1 : 0);
    }
    for (; n < NPUF; n++) P[n].w = 0;
    const ring = (k, s0, R0, sp, hmax) => {
      const a = s - s0, u = this.ringU[k], m = this.rings[k];
      if (a < 0) { m.visible = false; return; }
      u.uR.value = R0 + sp * (1 - Math.exp(-a * 0.9)) + 16 * a;
      u.uW.value = 9 + 6 * a;
      u.uH.value = hmax * smooth(0, 0.1, a) * Math.exp(-a * 0.55);
      u.uA.value = 1 - smooth(3.5, 7.5, a);
    };
    ring(0, 0.04, 26, 100, 6.5);
    ring(1, 0.5, 18, 70, 4.0);
  }

  updateStar(t, S, tw) {
    const T = this.T, su = this.starU;
    const f = this.ctx.ST.apeFlight(Math.min(1, inv(T.hit, T.splash, t)));
    const fp = new THREE.Vector3(f.pos[0], f.pos[1] + 20, f.pos[2]);
    const ape = this.ctx.get('ape');
    let p = fp;
    try { if (ape?.joint) { const j = ape.joint('chest', new THREE.Vector3()); if (Number.isFinite(j.x) && j.distanceTo(fp) < 90) p = j; } } catch (e) { /* the flight path will do */ }
    su.uPos.value.copy(p);
    const k = Math.round(tw * DRAW);
    let sc;
    if (tw < 0.07) sc = 1.3 * (tw + 1 / DRAW) / (0.07 + 1 / DRAW);
    else if (tw < 0.14) sc = 1.0;
    else if (tw < 0.30) sc = k % 2 ? 0.9 : 1.04;
    else sc = Math.max(0, 1 - (tw - 0.30) / 0.12) * 0.85;
    su.uSizePx.value = 0.085 * this.ctx.H;
    su.uScale.value = sc;
    su.uRot.value = 0.08 * Math.sin(k * 1.7);
    su.uRot2.value = k * 0.55;
    su.uDraw.value = k;
    su.uRays.value = tw < 0.3 ? 1 : 0.7;
    su.uA.value = 1;
    const dist = this.ctx.camera.position.distanceTo(p);
    su.uPull.value = Math.min(60, dist * 0.1);
  }
}