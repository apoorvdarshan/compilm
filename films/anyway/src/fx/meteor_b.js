// fx/meteor_b.js — the meteor, DIRECTION B: a hand-drawn 2D anime fireball.
//  · the head: a camera-facing cel drawing (white-hot core → pale cyan → cyan → deep azure, a dark navy line around it),
//    flame tongues streaming back, breakaway flame bits, stepped glow bands and speed streaks; redrawn on twos
//    (12 drawings a second, the same drawing for every sub-frame of a film frame) while it travels smoothly.
//  · the trail: a ribbon along the flight path drawn as two twisted strands of hard-edged smoke puffs (a corkscrew),
//    cel-lit by the low sun (warm crescent rims, lavender bodies, violet shade, darker line); hot cyan vapour right
//    behind the head, swelling with age, the puffs dying one by one until ~6 s; the shock clears the last stretch.
//  · sparks: streaks shed by the head and a radial burst at the impact (analytic drag + gravity, no integration).
//  · the impact (S.impact 0..0.6): a blinding white frame, a dark-lined cel starburst, concentric rings, a 3D shock
//    ring around the shoulder, flying crystal shards (cel facets + outline), and the film's flash light.
// Everything is a pure function of t (and S). The path is aimed at ape.joint('crystal') measured at T.impact.
import * as THREE from 'three';
import { T, clamp, inv, smooth, hash, state as storyState } from '../story.js';

const FPS = 30;
const DEG = Math.PI / 180;
const DUR = T.impact - T.meteorStart;                 // 1.65 s of flight
const SEXP = 1.18;                                    // path parameter s = u^SEXP: the fireball gathers speed
const drawIndex = (t) => Math.floor(Math.round(t * FPS) / 2.5);   // 12 drawings / s, shared by a frame's sub-frames
const drawT = (t) => drawIndex(t) / 12;

const PM = () => ({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
});

const NOISE = /* glsl */`
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm3(vec2 p) { return 0.55 * vn(p) + 0.3 * vn(p * 2.03 + vec2(5.17, 1.3)) + 0.15 * vn(p * 4.11 + vec2(1.73, 7.9)); }
float inside(float th, float x) { float w = max(fwidth(x), 1e-4) * 0.7; return 1.0 - smoothstep(th - w, th + w, x); }
`;

// ------------------------------------------------------------------------------------------------ the trail
const TRAIL_VS = /* glsl */`
attribute vec3 aTan;
attribute float aS;
attribute float aL;
attribute float aSide;
uniform float uTime, uT0, uDur, uExp, uMargin;
uniform vec3 uSunDir;
varying float vS, vL, vSide, vW, vDist;
varying vec3 vSunL;
float widthAt(float age) { return 7.0 + 9.0 * (1.0 - exp(-age * 2.2)) + 4.2 * age; }
void main() {
  float age = max(uTime - (uT0 + uDur * pow(max(aS, 0.0), 1.0 / uExp)), 0.0);
  float w = widthAt(age) * 1.12;
  vec3 wpos = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 vd = normalize(cameraPosition - wpos);
  vec3 ac = normalize(cross(aTan, vd));
  wpos += ac * aSide * w * uMargin;
  vS = aS; vL = aL; vSide = aSide; vW = w;
  // the sun in the strand's own frame: along the path, across the ribbon, toward the camera
  vSunL = vec3(dot(uSunDir, aTan), dot(uSunDir, ac), dot(uSunDir, vd));
  vec4 mv = viewMatrix * vec4(wpos, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const TRAIL_FS = /* glsl */`
uniform float uTime, uTq, uHeadS, uT0, uDur, uExp, uMargin, uPuff, uTwist, uImpactT, uOn;
uniform vec3 uRim, uBody, uShade, uLine, uHotRim, uHotBody, uHotLine, uFogColor;
uniform float uFogDensity;
varying float vS, vL, vSide, vW, vDist;
varying vec3 vSunL;
${NOISE}
float widthAt(float age) { return 7.0 + 9.0 * (1.0 - exp(-age * 2.2)) + 4.2 * age; }
// one puff of a strand: returns (normalised distance, along-normal, across-normal) for puff j
vec3 puff(float j, float L, float acrossM, float sg, float wq, float ageQ, float seed) {
  float hj = h12(vec2(j, seed));
  float hk = h12(vec2(j * 1.37 + 3.1, seed + 11.0));
  // each puff dies on its own clock; the whole trail is gone by ~6.3 s; the shock clears the last stretch at once
  float die = 1.0 - smoothstep(4.0 + 1.7 * hj, 4.55 + 1.7 * hj, uTq);
  float blow = smoothstep(0.86, 0.97, vS) * smoothstep(0.0, 0.25 + 0.3 * hk, uTq - uImpactT);
  float c = (j + 0.5 + 0.25 * (hj - 0.5)) * uPuff;    // puff centre along the path (m)
  // each puff sits on the corkscrew at its own centre (so it stays round instead of shearing along the helix)
  float phc = c / uTwist * 6.28318 - ageQ * 1.3;
  float cj = 0.40 * sg * sin(phc) + 0.22 * (hk - 0.5);
  float gd = die * (1.0 - blow);
  float g = gd * (0.78 + 0.42 * hk * hk);
  float rr = (0.62 + 0.12 * sg * cos(phc)) * wq * g;    // across radius (m)
  float ax = max(rr, 0.82 * uPuff * gd);              // along radius (m): neighbours always overlap
  vec2 q = vec2((L - c) / max(ax, 1e-3), (acrossM - cj * wq) / max(rr, 1e-3));
  return vec3(length(q), q);
}
void main() {
  if (uOn < 0.5 || vS > uHeadS) discard;
  float tp = uT0 + uDur * pow(max(vS, 0.0), 1.0 / uExp);
  float ageQ = max(uTq - tp, 0.0);
  float wq = widthAt(ageQ);
  float acrossM = vSide * uMargin * vW;               // metres from the path, across the ribbon
  float L = vL;
  float ph = L / uTwist * 6.28318 - ageQ * 1.3;
  float sA = sin(ph), cA = cos(ph);
  // two strands of a corkscrew: A at +0.4 sin, B opposite; the one with cos > 0 is in front and drawn on top
  float best = 9.0; vec2 nrm = vec2(0.0); float which = 0.0;
  float fBest = 9.0; vec2 fN = vec2(0.0); float fW = 0.0;
  float bBest = 9.0; vec2 bN = vec2(0.0); float bW = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float sg = k == 0 ? 1.0 : -1.0;
    float off = fk * 0.5;
    float jc = floor(L / uPuff - off);
    float dmin = 9.0; vec2 nmin = vec2(0.0);
    for (int m = -2; m <= 2; m++) {
      float j = jc + float(m);
      vec3 p = puff(j + off, L, acrossM, sg, wq, ageQ, 17.0 + fk * 23.0);
      if (p.x < dmin) { dmin = p.x; nmin = p.yz; }
    }
    if ((sg * cA) > 0.0) { fBest = dmin; fN = nmin; fW = fk; } else { bBest = dmin; bN = nmin; bW = fk; }
  }
  // front strand where it covers, else the back strand
  float fCov = inside(1.0, fBest);
  if (fBest < 1.0 || fBest <= bBest) { best = fBest; nrm = fN; which = fW; } else { best = bBest; nrm = bN; which = bW; }
  float cov = max(fCov, inside(1.0, bBest));
  if (cov < 0.003) discard;
  // cel light: the sun in (along, across, toward-camera); the puff as a little sphere
  float z = sqrt(max(0.0, 1.0 - dot(nrm, nrm)));
  vec3 n3 = normalize(vec3(nrm * 0.95, z));
  vec3 Ls = normalize(vSunL + vec3(0.0, 0.0, 0.25));
  float lam = dot(n3, Ls) + 0.12 * (h12(floor(vec2(L * 0.25, which * 7.0))) - 0.5);
  float heat = exp(-ageQ * 3.2);
  vec3 rim = mix(uRim, uHotRim, heat), body = mix(uBody, uHotBody, heat), shade = mix(uShade, uHotBody * 0.55, heat), line = mix(uLine, uHotLine, heat);
  vec3 col = body;
  col = mix(col, shade, inside(-0.12, lam));
  col = mix(rim, col, inside(0.26, lam));
  // the line: a darker edge around each puff (thicker on the shaded side), a minimum of ~1.5 px
  float lw = max(0.07, 1.6 * fwidth(best));
  float edge = 1.0 - inside(1.0 - lw * (1.0 + 0.8 * clamp(-lam, 0.0, 1.0)), best);
  col = mix(col, line, edge);
  // atmosphere
  float fd = uFogDensity * vDist;
  float fogK = 1.0 - exp(-fd * fd);
  col = mix(col, uFogColor, fogK * 0.75);
  float a = cov;
  gl_FragColor = vec4(col * a, a);
}
`;

// ------------------------------------------------------------------------------------------------ the fireball head
const HEAD_VS = /* glsl */`
uniform vec3 uCenter;
uniform vec2 uAxis;
uniform float uR, uTL, uA0, uA1, uB;
varying vec2 vAB;
void main() {
  vec4 cv = viewMatrix * vec4(uCenter, 1.0);
  float a = mix(uA0, uA1, position.x + 0.5);
  float b = position.y * 2.0 * uB;
  vAB = vec2(a, b);
  vec2 perp = vec2(-uAxis.y, uAxis.x);
  vec2 off = (uAxis * a + perp * b) * uR;
  gl_Position = projectionMatrix * vec4(cv.xyz + vec3(off, 0.0), 1.0);
}
`;

const HEAD_FS = /* glsl */`
uniform float uTL, uTq, uSeed, uFade, uHot;
uniform vec3 uLine, uOuter, uMid, uInner, uCore, uGlow;
varying vec2 vAB;
${NOISE}
float env(float a) {
  if (a < 0.0) return sqrt(max(0.0, 1.0 - a * a));
  return (1.0 + 0.42 * a) * pow(max(0.0, 1.0 - a / uTL), 1.7);
}
float fieldAt(vec2 ab, float shift, float grow) {
  float a = ab.x + shift;
  float e = env(a / grow) * grow;
  float f = a < 0.0 ? length(vec2(a, ab.y)) / grow : abs(ab.y) / max(e, 0.12) + max(0.0, 0.12 - e) * 9.0;
  return f;
}
void main() {
  vec2 ab = vAB;
  float a = ab.x, b = ab.y;
  float ap = max(a, 0.0);
  // the drawing: noise streaming back along the tail (scrolls with the drawing clock), plus a little boil per drawing
  vec2 q = vec2(a * 0.75 - uTq * 11.0, b * 2.3);
  float n1 = fbm3(q + vec2(0.0, uSeed * 0.37));
  float n2 = fbm3(vec2(a * 1.6 - uTq * 15.0, b * 4.2) + vec2(7.7, uSeed * 0.71));
  float amp = 0.18 + 0.16 * ap;
  // outer flame: tongues get longer and break into bits toward the back
  float fo = fieldAt(ab, 0.0, 1.0) + (n1 - 0.5) * amp * 2.6 + (n2 - 0.5) * 0.3 * ap;
  float th = 1.0 - 0.02 * ap;
  float fm = fieldAt(ab, 0.35, 0.86) + (n1 - 0.5) * amp * 1.7 + (n2 - 0.5) * 0.2;
  float fi = fieldAt(ab, 0.62, 0.70) + (n2 - 0.5) * amp * 1.5;
  float fc = fieldAt(ab, 0.75, 0.55) + (n2 - 0.5) * 0.35;
  float lw = clamp(1.7 * fwidth(fo), 0.085, 0.3);
  float cLine = inside(th + lw, fo);
  float cOut = inside(th, fo);
  float cMid = inside(0.92 - 0.035 * ap, fm);
  float cIn = inside(0.76 - 0.065 * ap, fi);
  float cCore = inside(0.64 - 0.15 * ap, fc);
  vec3 col = uLine;
  col = mix(col, uOuter, cOut);
  col = mix(col, uMid, cMid);
  col = mix(col, uInner, cIn);
  col = mix(col, uCore, cCore);
  float alpha = cLine;
  // stepped glow bands around the drawing (added light, no cover)
  float fg = fieldAt(ab, -0.2, 1.0);
  float g1 = inside(1.55 + 0.12 * (n1 - 0.5), fg);
  float g2 = inside(2.15 + 0.2 * (n1 - 0.5), fg);
  vec3 glow = uGlow * (0.34 * g1 + 0.15 * g2) * (1.0 - smoothstep(0.0, uTL * 1.1, ap));
  // speed streaks: thin lines alongside and behind the flame
  float lines = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi2 = float(i);
    float hb = h12(vec2(fi2, floor(uSeed) + 1.0));
    float hl = h12(vec2(fi2 + 9.0, floor(uSeed) + 2.0));
    float yb = (hb * 2.0 - 1.0) * 1.9;
    float a0 = 0.4 + hl * uTL * 0.6;
    float a1 = a0 + uTL * (0.35 + 0.5 * h12(vec2(fi2, 5.0 + floor(uSeed))));
    float wpx = max(0.03, 0.9 * fwidth(b));
    float on = step(a0, a) * step(a, a1);
    float taper = 1.0 - (a - a0) / max(a1 - a0, 1e-3);
    lines = max(lines, on * inside(wpx * (0.4 + taper), abs(b - yb)));
  }
  glow += vec3(0.6, 1.4, 2.0) * lines * 0.9 * (1.0 - cLine);
  vec3 outc = col * alpha * uHot + glow * (1.0 - alpha);
  gl_FragColor = vec4(outc * uFade, alpha * uFade);
}
`;

// ------------------------------------------------------------------------------------------------ sparks (streaks)
const SPARK_VS = /* glsl */`
attribute float aBirth;
attribute vec3 aP0;
attribute vec3 aV0;
attribute float aLife;
attribute float aSize;
attribute float aDrag;
uniform float uTime, uGrav, uAspect, uPx;
varying vec2 vUv;
varying float vHeat;
vec3 posAt(float tau) {
  float k = aDrag;
  vec3 p = aP0 + aV0 * (1.0 - exp(-k * tau)) / k;
  p.y -= 0.5 * uGrav * tau * tau;
  return p;
}
void main() {
  float age = uTime - aBirth;
  if (age < 0.0 || age > aLife) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vHeat = 0.0; return; }
  float tail = max(0.0, age - 0.085);
  vec4 c0 = projectionMatrix * viewMatrix * vec4(posAt(age), 1.0);
  vec4 c1 = projectionMatrix * viewMatrix * vec4(posAt(tail), 1.0);
  vec2 s0 = c0.xy / c0.w;
  vec2 s1 = c1.xy / c1.w;
  vec2 d = (s1 - s0) * vec2(uAspect, 1.0);
  float len = length(d);
  vec2 dir = len > 1e-5 ? d / len : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x) / vec2(uAspect, 1.0);
  float life = age / aLife;
  float wNdc = max(aSize * projectionMatrix[1][1] / c0.w, uPx * 1.6) * (1.0 - 0.6 * life);
  float x = position.x + 0.5;
  float y = position.y * 2.0;
  vec4 c = mix(c0, c1, x);
  vec2 extra = -dir / vec2(uAspect, 1.0) * wNdc * (1.0 - x) * 0.8;
  c.xy += (perp * y * wNdc + extra) * c.w;
  gl_Position = c;
  vUv = vec2(x, y);
  vHeat = 1.0 - life;
}
`;
const SPARK_FS = /* glsl */`
varying vec2 vUv;
varying float vHeat;
${NOISE}
void main() {
  if (vHeat <= 0.0) discard;
  float prof = (1.0 - vUv.x * 0.92);
  float d = abs(vUv.y) / max(prof, 1e-3);
  float cov = inside(1.0, d);
  if (cov < 0.01) discard;
  float core = inside(0.45, d);
  vec3 col = mix(vec3(0.25, 1.4, 3.2), vec3(5.0, 6.5, 7.0), core) * (0.55 + 0.9 * vHeat);
  gl_FragColor = vec4(col * cov, 0.0);
}
`;

// ------------------------------------------------------------------------------------------------ impact starburst
const BURST_VS = /* glsl */`
uniform vec3 uCenter;
uniform float uSize;
varying vec2 vP;
void main() {
  vec4 cv = viewMatrix * vec4(uCenter, 1.0);
  vP = position.xy * 2.0;
  gl_Position = projectionMatrix * vec4(cv.xyz + vec3(vP * uSize, 0.0), 1.0);
}
`;
const BURST_FS = /* glsl */`
uniform float uTi, uD, uOn;
uniform vec3 uLine;
varying vec2 vP;
${NOISE}
#define TAU 6.28318530718
void main() {
  if (uOn < 0.5) discard;
  float r = length(vP);
  float an = atan(vP.y, vP.x);
  float ti = uTi;
  float dseed = uD + 3.0;
  float N = 13.0;
  float x = (an / TAU + 0.5) * N;
  float i0 = floor(x);
  float star = 0.0;
  for (int k = -1; k <= 1; k++) {
    float i = i0 + float(k);
    float im = mod(i, N);
    float hi = h12(vec2(im, dseed));
    float cen = i + 0.5 + 0.35 * (h12(vec2(im + 4.0, dseed)) - 0.5);
    float wdt = 0.55 + 0.35 * hi;
    float tri = max(0.0, 1.0 - abs(x - cen) / wdt);
    float len = mix(0.45, 1.0, hi * hi);
    star = max(star, tri * tri * len);
  }
  float grow = smoothstep(0.0, 0.07, ti);
  float shrink = 1.0 - smoothstep(0.08, 0.34, ti);
  float body = 0.16 + 0.12 * grow;
  float R = (body + star * 0.78 * grow) * shrink;
  float fs = r / max(R, 1e-3);
  float lw = clamp(2.2 * fwidth(fs), 0.07, 0.25);
  float cStar = inside(1.0, fs);
  float cLine = inside(1.0 + lw, fs) * step(0.03, ti);
  float cCore = inside(0.55, fs);
  float white = 1.0 - step(0.033, ti);
  float disc = inside(0.95, r) * white;
  vec3 add = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float t0 = 0.03 + 0.06 * fk;
    float tk = ti - t0;
    if (tk > 0.0) {
      float rk = 0.12 + (0.95 - 0.12 * fk) * (1.0 - exp(-tk * (6.5 - 1.4 * fk)));
      float wk = (0.07 - 0.015 * fk) * (1.0 - smoothstep(0.05, 0.5 - 0.05 * fk, tk));
      float nd = 9.0 + 5.0 * fk;
      float xa = (an / TAU + 0.5) * nd + 0.37 * fk + 0.15 * uD;
      float cell = floor(xa);
      float fr = fract(xa);
      float keep = step(0.22 + 0.5 * smoothstep(0.12, 0.45, tk), h12(vec2(cell, fk + 1.0)));
      float taper = pow(max(0.0, sin(3.14159 * fr)), 0.6);
      float rw = rk * (1.0 + 0.03 * sin(an * 3.0 + fk * 2.0));
      float ring = inside(wk * taper, abs(r - rw));
      float dash = keep;
      add += mix(vec3(0.35, 1.3, 2.0), vec3(2.2, 3.0, 3.3), 0.5 - 0.25 * fk) * ring * dash;
    }
  }
  vec3 starCol = mix(vec3(0.3, 1.25, 1.75), vec3(4.5, 5.0, 5.4), cCore);
  starCol = mix(starCol, vec3(1.3, 2.3, 2.6), inside(0.8, fs) * (1.0 - cCore));
  float aStar = max(max(cLine, cStar) * shrink, disc);
  vec3 col = mix(uLine, starCol, cStar);
  col = mix(col, vec3(40.0), disc);
  vec3 outc = col * aStar + add * (1.0 - aStar);
  gl_FragColor = vec4(outc, aStar);
}
`;

// ------------------------------------------------------------------------------------------------ 3D shock ring
const RING_VS = /* glsl */`
varying vec2 vP;
void main() {
  vP = position.xy * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const RING_FS = /* glsl */`
uniform float uTi, uOn;
varying vec2 vP;
${NOISE}
void main() {
  if (uOn < 0.5) discard;
  float r = length(vP);
  float rr = 0.06 + 0.94 * (1.0 - exp(-uTi * 5.5));
  float w = 0.06 * (1.0 - smoothstep(0.0, 0.62, uTi)) + 0.004;
  float an = atan(vP.y, vP.x);
  float wob = 0.012 * (vn(vec2(an * 6.0, uTi * 4.0)) - 0.5);
  float d = abs(r - rr + wob);
  float band = inside(w, d);
  float hot = inside(w * 0.35, abs(r - rr - w * 0.45 + wob));
  if (band < 0.01) discard;
  vec3 col = mix(vec3(0.7, 2.0, 2.9), vec3(4.0, 5.2, 5.6), hot) * (1.0 - smoothstep(0.25, 0.62, uTi) * 0.7);
  gl_FragColor = vec4(col * band, 0.0);
}
`;

// ------------------------------------------------------------------------------------------------ crystal shards
const SHARD_VS = /* glsl */`
varying vec3 vView;
void main() {
  vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  vec4 mv = modelViewMatrix * p;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;
const SHARD_FS = /* glsl */`
uniform vec3 uKey;
varying vec3 vView;
void main() {
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  float l = dot(n, normalize(uKey));
  float facing = abs(n.z);
  vec3 col = vec3(0.04, 0.42, 1.0) * 1.3;
  col = mix(col, vec3(0.35, 1.9, 3.0), step(0.1, l));
  col = mix(col, vec3(5.0, 6.5, 7.0), step(0.72, l));
  col = mix(col, vec3(0.02, 0.12, 0.45), step(facing, 0.22));
  gl_FragColor = vec4(col, 1.0);
}
`;
const SHARD_LINE_VS = /* glsl */`
uniform float uW;
void main() {
  vec4 p = vec4(position + normal * uW, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
}
`;
const SHARD_LINE_FS = /* glsl */`
uniform vec3 uLine;
void main() { gl_FragColor = vec4(uLine, 1.0); }
`;

// ------------------------------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const dirYP = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const LANE_EYE = V(-10.25, 1.6, 287);

export default class MeteorB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.root.name = 'meteor_b';
    ctx.scene.add(this.root);
    this._v = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    this._tv = V(0, 0, 0);
  }

  async init() {
    const ctx = this.ctx;
    // where the crystal is at the moment of impact (pose the ape there once; the film re-poses every module each frame)
    let P1 = V(-11, 46, 33);
    try {
      const ape = ctx.get('ape');
      if (ape?.joint) {
        ape.update?.(T.impact, storyState(T.impact));
        const j = ape.joint('crystal', V(0, 0, 0));
        if (j && Number.isFinite(j.x) && j.distanceTo(P1) < 25) P1 = j;
      }
    } catch (e) { /* keep the estimate */ }
    this.P1 = P1.clone();
    // the start: high in the sky to the upper left of the lane camera, over the sea beyond the ape
    this.P0 = LANE_EYE.clone().addScaledVector(dirYP(-17 * DEG, 41 * DEG), 660);
    const mid = this.P0.clone().lerp(this.P1, 0.5);
    this.Pc = mid.add(V(30, 42, 6));                  // a gentle hook: flatter at first, diving onto the shoulder
    this.dir1 = this.tangent(1, V(0, 0, 0)).normalize();

    this.buildTrail();
    this.buildHead();
    this.buildSparks();
    this.buildImpact();
    this.buildShards();
  }

  pathPos(s, out = V(0, 0, 0)) {
    const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
    return out.set(0, 0, 0).addScaledVector(this.P0, a).addScaledVector(this.Pc, b).addScaledVector(this.P1, c);
  }
  tangent(s, out = V(0, 0, 0)) {
    // derivative of the quadratic bezier
    const ax = this.Pc.x - this.P0.x, ay = this.Pc.y - this.P0.y, az = this.Pc.z - this.P0.z;
    const bx = this.P1.x - this.Pc.x, by = this.P1.y - this.Pc.y, bz = this.P1.z - this.Pc.z;
    return out.set(2 * (1 - s) * ax + 2 * s * bx, 2 * (1 - s) * ay + 2 * s * by, 2 * (1 - s) * az + 2 * s * bz);
  }

  // ---------------------------------------------------------------------------------------------- build
  buildTrail() {
    const N = 300;
    const pos = [], tan = [], aS = [], aL = [], side = [], idx = [];
    let L = 0; const prev = V(0, 0, 0), p = V(0, 0, 0), tg = V(0, 0, 0);
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      this.pathPos(s, p); this.tangent(s, tg).normalize();
      if (i > 0) L += p.distanceTo(prev);
      prev.copy(p);
      for (const sd of [-1, 1]) { pos.push(p.x, p.y, p.z); tan.push(tg.x, tg.y, tg.z); aS.push(s); aL.push(L); side.push(sd); }
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    this.pathLen = L;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
    g.setAttribute('aL', new THREE.Float32BufferAttribute(aL, 1));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    g.setIndex(idx);
    g.computeBoundingSphere(); g.boundingSphere.radius += 60;
    const C = (r, gg, b) => new THREE.Color(r, gg, b);
    this.trailU = {
      uTime: { value: 0 }, uTq: { value: 0 }, uHeadS: { value: 0 }, uT0: { value: T.meteorStart }, uDur: { value: DUR }, uExp: { value: SEXP },
      uMargin: { value: 1.55 }, uPuff: { value: 12 }, uTwist: { value: 95 }, uImpactT: { value: T.impact }, uOn: { value: 0 },
      uSunDir: { value: V(-0.22, 0.035, -1).normalize() },
      uRim: { value: C(2.3, 1.25, 0.8) }, uBody: { value: C(0.40, 0.31, 0.60) }, uShade: { value: C(0.21, 0.155, 0.37) }, uLine: { value: C(0.10, 0.065, 0.20) },
      uHotRim: { value: C(1.5, 2.9, 3.4) }, uHotBody: { value: C(0.35, 0.95, 1.7) }, uHotLine: { value: C(0.03, 0.16, 0.5) },
      uFogColor: { value: C(0.88, 0.58, 0.55) }, uFogDensity: { value: 0.00085 },
    };
    const m = new THREE.ShaderMaterial({ uniforms: this.trailU, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, side: THREE.DoubleSide, ...PM() });
    this.trail = new THREE.Mesh(g, m);
    this.trail.renderOrder = 10; this.trail.frustumCulled = false;
    this.root.add(this.trail);
  }

  buildHead() {
    const C = (r, g, b) => new THREE.Color(r, g, b);
    this.headU = {
      uCenter: { value: V(0, 0, 0) }, uAxis: { value: new THREE.Vector2(1, 0) }, uR: { value: 10 }, uTL: { value: 6 },
      uA0: { value: -2.6 }, uA1: { value: 9 }, uB: { value: 2.6 }, uTq: { value: 0 }, uSeed: { value: 0 }, uFade: { value: 1 }, uHot: { value: 1 },
      uLine: { value: C(0.01, 0.018, 0.06) }, uOuter: { value: C(0.05, 0.40, 1.2) }, uMid: { value: C(0.25, 1.2, 1.7) },
      uInner: { value: C(0.95, 1.75, 1.95) }, uCore: { value: C(5.0, 5.6, 6.0) }, uGlow: { value: C(0.08, 0.32, 0.7) },
    };
    const m = new THREE.ShaderMaterial({ uniforms: this.headU, vertexShader: HEAD_VS, fragmentShader: HEAD_FS, depthTest: true, ...PM() });
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    this.head.frustumCulled = false; this.head.renderOrder = 14;
    this.root.add(this.head);
  }

  buildSparks() {
    const NF = 150, NI = 170, N = NF + NI;
    const birth = new Float32Array(N), p0 = new Float32Array(N * 3), v0 = new Float32Array(N * 3), life = new Float32Array(N), size = new Float32Array(N), drag = new Float32Array(N);
    const P = V(0, 0, 0), D = V(0, 0, 0), R = V(0, 0, 0);
    const out = this.dir1.clone().negate();            // away from the shoulder, back along the path
    for (let i = 0; i < N; i++) {
      const h = (k) => hash(i * 13.17 + k * 3.71 + 0.5);
      const z = h(1) * 2 - 1, a = h(2) * Math.PI * 2, rr = Math.sqrt(1 - z * z);
      R.set(rr * Math.cos(a), z, rr * Math.sin(a));
      if (i < NF) {
        const u = Math.pow(h(3), 0.8) * 0.97;
        const s = Math.pow(u, SEXP);
        this.pathPos(s, P); this.tangent(s, D).normalize();
        birth[i] = T.meteorStart + u * DUR;
        P.addScaledVector(R, 3 + 3 * h(4));
        const vel = D.clone().multiplyScalar(260 * (0.1 + 0.3 * h(5))).addScaledVector(R, 60 + 110 * h(6));
        p0.set([P.x, P.y, P.z], i * 3); v0.set([vel.x, vel.y, vel.z], i * 3);
        life[i] = 0.2 + 0.35 * h(7); size[i] = 0.8 + 1.0 * h(8); drag[i] = 1.6 + 1.5 * h(9);
      } else {
        birth[i] = T.impact + 0.012 * h(3);
        const dir = R.clone().addScaledVector(out, 0.9 + 0.5 * h(10)).add(V(0, 0.35, 0)).normalize();
        const sp = 70 + 150 * Math.pow(h(5), 1.5);
        const vel = dir.clone().multiplyScalar(sp);
        P.copy(this.P1).addScaledVector(dir, 2);
        p0.set([P.x, P.y, P.z], i * 3); v0.set([vel.x, vel.y, vel.z], i * 3);
        life[i] = 0.35 + 0.65 * h(7); size[i] = 0.45 + 0.7 * h(8); drag[i] = 2.2 + 2.0 * h(9);
      }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aBirth', new THREE.InstancedBufferAttribute(birth, 1));
    g.setAttribute('aP0', new THREE.InstancedBufferAttribute(p0, 3));
    g.setAttribute('aV0', new THREE.InstancedBufferAttribute(v0, 3));
    g.setAttribute('aLife', new THREE.InstancedBufferAttribute(life, 1));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 1));
    g.setAttribute('aDrag', new THREE.InstancedBufferAttribute(drag, 1));
    g.instanceCount = N;
    this.sparkU = { uTime: { value: 0 }, uGrav: { value: 38 }, uAspect: { value: this.ctx.W / this.ctx.H }, uPx: { value: 2 / this.ctx.H } };
    const m = new THREE.ShaderMaterial({ uniforms: this.sparkU, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, ...PM() });
    this.sparks = new THREE.Mesh(g, m);
    this.sparks.frustumCulled = false; this.sparks.renderOrder = 15;
    this.root.add(this.sparks);
  }

  buildImpact() {
    this.burstU = { uCenter: { value: V(0, 0, 0) }, uSize: { value: 30 }, uTi: { value: 0 }, uD: { value: 0 }, uOn: { value: 0 }, uLine: { value: new THREE.Color(0.012, 0.02, 0.07) } };
    const m = new THREE.ShaderMaterial({ uniforms: this.burstU, vertexShader: BURST_VS, fragmentShader: BURST_FS, depthTest: false, ...PM() });
    this.burst = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    this.burst.frustumCulled = false; this.burst.renderOrder = 18;
    this.root.add(this.burst);
    this.ringU = { uTi: { value: 0 }, uOn: { value: 0 } };
    const rm = new THREE.ShaderMaterial({ uniforms: this.ringU, vertexShader: RING_VS, fragmentShader: RING_FS, side: THREE.DoubleSide, ...PM() });
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rm);
    this.ring.renderOrder = 12; this.ring.frustumCulled = false;
    this.ring.quaternion.setFromUnitVectors(V(0, 0, 1), this.dir1.clone().lerp(V(0, 1, 0), 0.25).normalize());
    this.root.add(this.ring);
  }

  buildShards() {
    const pts = [];
    const top = V(0, 1.6, 0), bot = V(0, -1.0, 0);
    const ringPts = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; ringPts.push(V(Math.cos(a) * 0.5 * (k % 2 ? 0.8 : 1), 0.15 * (k % 3 - 1), Math.sin(a) * 0.5)); }
    for (let k = 0; k < 6; k++) {
      const a = ringPts[k], b = ringPts[(k + 1) % 6];
      pts.push(top, b, a, bot, a, b);
    }
    const pos = []; pts.forEach((p) => pos.push(p.x, p.y, p.z));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nrm = []; for (let i = 0; i < pos.length; i += 3) { const v = V(pos[i], pos[i + 1] * 0.6, pos[i + 2]).normalize(); nrm.push(v.x, v.y, v.z); }
    gl.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    const NS = 46;
    this.shardU = { uKey: { value: V(0.3, 0.8, 0.5) } };
    const m = new THREE.ShaderMaterial({ uniforms: this.shardU, vertexShader: SHARD_VS, fragmentShader: SHARD_FS });
    this.shards = new THREE.InstancedMesh(g, m, NS);
    this.shardLineU = { uW: { value: 0.16 }, uLine: { value: new THREE.Color(0.01, 0.02, 0.07) } };
    const lm = new THREE.ShaderMaterial({ uniforms: this.shardLineU, vertexShader: SHARD_LINE_VS, fragmentShader: SHARD_LINE_FS, side: THREE.BackSide });
    this.shardLines = new THREE.InstancedMesh(gl, lm, NS);
    this.shardLines.instanceMatrix = this.shards.instanceMatrix;
    this.shards.frustumCulled = false; this.shardLines.frustumCulled = false;
    this.root.add(this.shards, this.shardLines);
    const out = this.dir1.clone().negate();
    this.shardDef = [];
    for (let i = 0; i < NS; i++) {
      const h = (k) => hash(i * 7.31 + k * 1.93 + 41.0);
      const z = h(1) * 2 - 1, a = h(2) * Math.PI * 2, rr = Math.sqrt(1 - z * z);
      const d = V(rr * Math.cos(a), z, rr * Math.sin(a)).addScaledVector(out, 1.0).add(V(0, 0.5, 0)).normalize();
      const ax = V(h(3) - 0.5, h(4) - 0.5, h(5) - 0.5).normalize();
      this.shardDef.push({ d, sp: 45 + 85 * h(6), ax, spin: (6 + 14 * h(7)) * (h(8) < 0.5 ? -1 : 1), size: 1.4 + 2.6 * Math.pow(h(9), 1.6), life: 0.8 + 0.7 * h(10), drag: 1.8 + 1.2 * h(11), ph: h(12) * 6.28 });
    }
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._sc = V(1, 1, 1);
  }

  // ---------------------------------------------------------------------------------------------- update
  update(t, S) {
    if (!this.trail) return;
    const cam = this.ctx.camera;
    const tq = drawT(t);
    const fl = this.ctx.film?.flashLight;
    const sun = S.light?.sunDir;
    const u = S.meteor;
    const s = Math.pow(u, SEXP);
    const flying = t >= T.meteorStart && t < T.impact;
    const ti = t - T.impact;
    const anyTrail = t >= T.meteorStart && t < 6.6;
    const tmp = this._tv;

    // ---- trail
    this.trail.visible = anyTrail;
    if (anyTrail) {
      const U = this.trailU;
      U.uTime.value = t; U.uTq.value = tq; U.uHeadS.value = flying ? Math.max(0, s - 0.004) : 1; U.uOn.value = 1;
      if (sun) U.uSunDir.value.copy(sun);
      if (S.light) { U.uFogColor.value.copy(S.light.fogColor); U.uFogDensity.value = S.light.fogDensity; }
    }

    // ---- live crystal (the impact lands exactly on it)
    const live = this._v[0].copy(this.P1);
    try { const ape = this.ctx.get('ape'); if (ape?.joint) ape.joint('crystal', live); if (!Number.isFinite(live.x) || live.distanceTo(this.P1) > 40) live.copy(this.P1); } catch (e) { live.copy(this.P1); }

    // ---- the head
    this.head.visible = flying;
    if (flying) {
      const P = this.pathPos(s, this._v[1]);
      P.addScaledVector(this._v[2].copy(live).sub(this.P1), Math.pow(u, 4));
      const D = this.tangent(Math.min(1, s), this._v[3]).normalize();
      const dist = Math.max(1, P.distanceTo(cam.position));
      const n0 = this._v[4].copy(P).project(cam);
      const back = tmp.copy(P).addScaledVector(D, -dist * 0.02).project(cam);
      const pe = cam.projectionMatrix.elements;
      let ax = (back.x - n0.x) / pe[0], ay = (back.y - n0.y) / pe[5];
      const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
      const toCam = tmp.copy(cam.position).sub(P).normalize();
      const across = Math.sqrt(Math.max(0, 1 - Math.pow(toCam.dot(D), 2)));
      const ang = 0.03 + 0.03 * Math.pow(u, 1.6);
      const R = ang * dist * (0.35 + 0.65 * smooth(0, 0.06, u));
      const TL = (3.6 + 3.6 * across) * (0.6 + 0.4 * smooth(0, 0.12, u));
      const H = this.headU;
      H.uCenter.value.copy(P); H.uAxis.value.set(ax, ay); H.uR.value = R; H.uTL.value = TL;
      H.uA0.value = -2.4; H.uA1.value = TL * 1.25; H.uB.value = 2.5;
      H.uTq.value = tq; H.uSeed.value = drawIndex(t) % 64; H.uFade.value = smooth(0, 0.03, u);
      if (fl) {
        const lp = tmp.copy(cam.position).sub(P).normalize().multiplyScalar(18).add(P);
        fl.position.copy(lp);
        fl.color.setRGB(0.45, 0.85, 1.0);
        fl.intensity = Math.max(fl.intensity, 900 * smooth(0, 0.25, u) * (1 + 2.0 * Math.pow(u, 3)));
      }
    }

    // ---- sparks
    const sparkOn = t >= T.meteorStart && t < T.impact + 1.1;
    this.sparks.visible = sparkOn;
    if (sparkOn) { this.sparkU.uTime.value = t; this.sparkU.uAspect.value = this.ctx.W / this.ctx.H; this.sparkU.uPx.value = 2 / this.ctx.H; }

    // ---- impact
    const burstOn = ti >= 0 && ti < 0.62;
    this.burst.visible = burstOn;
    if (burstOn) {
      const n = Math.round(t * FPS) - Math.round(T.impact * FPS);
      const d = n < 4 ? n : 4 + Math.floor((n - 4) / 2);
      const tiq = n < 4 ? Math.max(0, n) / FPS : (4 + 2 * Math.floor((n - 4) / 2)) / FPS;
      const B = this.burstU;
      const c = tmp.copy(cam.position).sub(live).normalize().multiplyScalar(6).add(live);
      B.uCenter.value.copy(c);
      B.uSize.value = Math.max(8, c.distanceTo(cam.position)) * 0.2;
      B.uTi.value = Math.max(0, tiq); B.uD.value = d; B.uOn.value = 1;
    }
    const ringOn = ti >= 0 && ti < 0.65;
    this.ring.visible = ringOn;
    if (ringOn) {
      this.ring.position.copy(live);
      this.ring.scale.set(150, 150, 1);
      this.ringU.uTi.value = ti; this.ringU.uOn.value = 1;
    }
    if (fl && ti >= 0 && ti < 0.8) {
      const lp = tmp.copy(cam.position).sub(live).normalize().multiplyScalar(22).add(live); lp.y += 4;
      fl.position.copy(lp);
      fl.color.setRGB(0.6, 0.92, 1.0);
      fl.intensity = Math.max(fl.intensity, 7000 * Math.exp(-ti * 10));
    }

    // ---- shards
    const shardOn = ti >= 0 && ti < 1.6;
    this.shards.visible = this.shardLines.visible = shardOn;
    if (shardOn) {
      const m4 = this._m4, q = this._q, sc = this._sc, p = this._v[1];
      for (let i = 0; i < this.shardDef.length; i++) {
        const D = this.shardDef[i];
        const tau = ti;
        const alive = tau < D.life;
        const k = D.drag;
        p.copy(this.P1).addScaledVector(D.d, D.sp * (1 - Math.exp(-k * tau)) / k);
        p.y -= 0.5 * 30 * tau * tau;
        q.setFromAxisAngle(D.ax, D.ph + D.spin * tau);
        const pop = alive ? (1 - smooth(D.life - 0.18, D.life, tau)) * smooth(0, 0.03, tau) : 0;
        sc.setScalar(Math.max(1e-4, D.size * pop));
        m4.compose(p, q, sc);
        this.shards.setMatrixAt(i, m4);
      }
      this.shards.instanceMatrix.needsUpdate = true;
    }
  }
}