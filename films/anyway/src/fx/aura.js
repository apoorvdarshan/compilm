// fx/aura.js — the golden power-up aura around the ape (anime super-transformation parody).
//   • a towering flame aura hugging his silhouette: two camera-facing sheets (one behind him, one in front) whose
//     fragment shader draws hard-edged, layered flame tongues from a 2D distance field of his projected joints
//   • energy streaks and sparkles streaming upward, a glowing ground ring, a light pillar into the sky
//   • the gold burst at T.gold, the ignition at T.auraIgnite, the sputtering trail after the hit
//   • one PointLight that lights the surroundings with S.power
// Everything is a pure function of (t, S): no state is carried between frames.
import * as THREE from 'three';
import { T, smooth, clamp, lerp, hash, apeFlight } from '../story.js';

const NCAP = 12;
// Four cel tones per palette, outermost to innermost: rim (deep, saturated outer band), mid, inner (light), core (white-hot),
// plus line (the drawn edges / crackle) and light (the PointLight). Scene-linear values chosen so the film's tone curve
// keeps them saturated (peaks ~0.5–1.4); only the core and the drawn lines go hot enough to bloom.
// pre: the crystal-charged ki before the transformation (electric blue → azure → pale cyan → white)
// gold: after T.gold (deep orange → rich gold → yellow → warm white)
const PAL = {
  pre: { rim: [0.03, 0.13, 1.0], mid: [0.07, 0.45, 1.0], inner: [0.22, 0.82, 1.0], core: [0.88, 0.97, 1.0], line: [0.6, 0.95, 1.0], light: [0.55, 0.78, 1.0] },
  gold: { rim: [1.0, 0.2, 0.01], mid: [1.0, 0.48, 0.03], inner: [1.0, 0.74, 0.13], core: [1.0, 0.95, 0.72], line: [1.0, 0.78, 0.25], light: [1.0, 0.62, 0.2] },
};

const NOISE = /* glsl */ `
vec2 aurH2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453123); }
float aurN(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  float v = mix(mix(dot(aurH2(i), f), dot(aurH2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
                mix(dot(aurH2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(aurH2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
  return clamp(0.5 + 0.8 * v, 0.0, 1.0);
}
float aurF(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * aurN(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s / 0.9375; }
float aurH1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
uniform float uFogDensity;
float aurFog(vec3 w) { float d = length(w - cameraPosition) * uFogDensity; return exp(-d * d); }
float aurBand(float f, float th) { float w = fwidth(f) * 0.8 + 1e-4; return smoothstep(th - w, th + w, f); }
float aurLine(float f, float th) { float w = fwidth(f) * 1.7 + 1e-4; return 1.0 - smoothstep(0.35 * w, w, abs(f - th)); }
`;

// ---------------------------------------------------------------- the flame sheets
const FLAME_VS = /* glsl */ `
uniform vec3 uP0, uRt, uUp; uniform vec2 uSize, uOff; uniform float uMag;
varying vec2 vP; varying vec3 vW;
void main() {
  vec2 q = position.xy * uSize + uOff;
  vec3 w = uP0 + uRt * q.x + uUp * q.y;
  vP = q / uMag; vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const FLAME_FS = /* glsl */ `
#define NCAP ${NCAP}
uniform vec4 uCap[NCAP]; uniform float uCapR[NCAP];
uniform vec2 uDir, uFeet; uniform float uLift, uWidth, uTaper, uStep, uReveal, uInt, uOp, uLayer, uSeed, uScale, uHot, uCrackle;
uniform vec3 uCore, uMid, uRim, uIn, uLine;
varying vec2 vP; varying vec3 vW;
${NOISE}
float sdCap(vec2 p, vec4 c, float r) { vec2 pa = p - c.xy, ba = c.zw - c.xy; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0); return length(pa - ba * h) - r; }
float sminK(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float body(vec2 p) { float d = 1e4; for (int i = 0; i < NCAP; i++) d = sminK(d, sdCap(p, uCap[i], uCapR[i]), 7.0 * uScale); return d; }
void main() {
  float sc = uScale;
  vec2 p = vP;
  vec2 side = vec2(uDir.y, -uDir.x);
  float hh = dot(p - uFeet, uDir), xx = dot(p - uFeet, side);
  // tongues sway sideways more the higher they climb
  float sway = (aurN(vec2(hh * 0.016 / sc - uStep * 1.1, uSeed * 3.7)) - 0.5) * 10.0 * sc * smoothstep(10.0 * sc, 70.0 * sc, hh);
  vec2 pw = p + side * sway;
  float d0 = body(p);
  // the body's distance field smeared along the flow into tapering cones -> a flame envelope hugging his silhouette;
  // the smear length changes along his width and in time, so separate tongues rise to different heights
  float L = uLift * (0.3 + 1.15 * aurN(vec2(xx * 0.075 / sc + uSeed, uStep * 0.85)));
  // (measured from his outline, never from deep inside the body: the smeared interior would turn the whole envelope white-hot)
  float dF = max(body(pw), 0.0);
  for (int i = 1; i <= 6; i++) { float s = L * float(i) / 6.0; dF = min(dF, max(body(pw - uDir * s), 0.0) + s * uTaper); }
  // upward-scrolling, vertically stretched noise cuts the envelope into hard-edged tongues; ridged noise gives them
  // sharp spines and pointed tips, broad noise makes them lean and breathe
  float outer = clamp(dF / uWidth, 0.0, 1.8);
  float n1 = aurF(vec2(xx * 0.08 / sc + uSeed, hh * 0.02 / sc - uStep * 1.5));
  float r1 = 1.0 - abs(2.0 * aurN(vec2(xx * 0.15 / sc - uSeed, hh * 0.018 / sc - uStep * 2.1)) - 1.0);
  float n2 = aurN(vec2(xx * 0.3 / sc + 2.0 * uSeed, hh * 0.05 / sc - uStep * 3.3));
  float F = 1.0 - dF / uWidth;
  F += (n1 - 0.5) * 0.9 * (0.3 + 0.7 * outer);
  F += (r1 - 0.62) * 1.7 * smoothstep(0.05, 0.9, outer);
  F += (n2 - 0.5) * 0.22;
  // eruption: the flames climb up from the ground
  F -= 2.5 * smoothstep(uReveal - 12.0 * sc, uReveal, hh);
  float bR = aurBand(F, 0.1), bM = aurBand(F, 0.42), bI = aurBand(F, 0.72), bC = aurBand(F, 0.9);
  vec3 col; float a;
  if (uLayer < 0.5) {
    // flat cel fills with real cover (premultiplied: col is what is added, a is how much of what lies behind is hidden):
    // a deep saturated outer band that replaces the sky, then brighter bands stepping in to a white-hot core
    float wR = bR - bM, wM = bM - bI, wI = bI - bC;
    col = uRim * 0.62 * wR + uMid * 0.95 * wM + uIn * 0.95 * wI + uCore * 2.2 * uHot * bC;
    a = 0.66 * wR + 0.84 * wM + 0.93 * wI + 0.97 * bC;
    // drawn edges: a crisp saturated line on the outer boundary, lighter lines between the inner bands
    float lR = aurLine(F, 0.1), lM = aurLine(F, 0.42), lI = aurLine(F, 0.72);
    col += uLine * 0.75 * lR * (1.0 - bM) + uIn * 0.45 * lM * (1.0 - bI) + uCore * 0.6 * lI * (1.0 - bC);
    a = max(a, 0.75 * lR);
    // the crystal's electric crackle in the outer band (before the gold)
    col += uLine * uCrackle * aurBand(aurN(vec2(xx * 0.4 / sc + uStep * 7.0, hh * 0.4 / sc)), 0.86) * wR * 0.9;
  } else {
    // front sheet: only the tongues that lick across his outline (the body stays readable behind them)
    float n3 = aurF(vec2(xx * 0.1 / sc - 3.1, hh * 0.025 / sc - uStep * 1.9));
    float r3 = 1.0 - abs(2.0 * aurN(vec2(xx * 0.16 / sc + 4.0, hh * 0.02 / sc - uStep * 2.4)) - 1.0);
    float Ff = 1.0 - dF / uWidth + (n3 - 0.5) * 1.1 + (r3 - 0.6) * 0.9;
    float edge = smoothstep(-3.5 * sc, -1.0 * sc, d0) * (1.0 - smoothstep(0.0, 2.5 * sc, d0));
    float lick = aurBand(r3, 0.84);
    float fM = aurBand(Ff, 0.98) * lick, fC = aurBand(Ff, 1.3) * aurBand(r3, 0.93);
    col = (uMid * 0.75 * (fM - fC) + uIn * 1.5 * fC) * edge;
    a = (0.5 * (fM - fC) + 0.65 * fC) * edge;
  }
  float fogK = aurFog(vW);
  gl_FragColor = vec4(col * uInt * fogK, clamp(a * uOp * fogK, 0.0, 1.0));
}
`;

// ---------------------------------------------------------------- particles
const PART_VS = /* glsl */ `
attribute vec4 aSeed; attribute vec4 aSeed2;
uniform float uTime, uAmt, uScale, uHeight, uRadius, uPx, uKind;
uniform vec3 uOrigin, uCore, uMid, uRim;
uniform float uFogDensity;
varying vec2 vUv; varying vec3 vCol; varying float vA;
void main() {
  float sp = mix(0.55, 1.5, aSeed.x);
  float life = fract(uTime * sp * 0.42 + aSeed.y);
  float ang = aSeed.z * 6.28318 + uTime * (aSeed.w - 0.5) * 0.8;
  float rad = uRadius * (0.35 + 0.8 * pow(aSeed.w, 0.8)) * (1.0 - 0.4 * life);
  float y = life * uHeight * mix(0.45, 1.35, aSeed2.x);
  vec3 c = uOrigin + vec3(cos(ang) * rad, y, sin(ang) * rad);
  vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float dist = length(c - cameraPosition);
  float px = dist * uPx;
  vec3 w;
  if (uKind < 0.5) {
    float len = max(mix(3.0, 13.0, aSeed2.y) * uScale * sp * 0.75, px * 6.0);
    float wid = max(0.32 * uScale * mix(0.6, 1.5, aSeed2.z), px * 1.5);
    w = c + camR * position.x * wid + vec3(0.0, 1.0, 0.0) * position.y * len;
  } else {
    float sz = max(mix(1.2, 3.2, aSeed2.y) * uScale, px * 5.0) * (0.6 + 0.4 * sin(uTime * 9.0 + aSeed.z * 40.0));
    w = c + (camR * position.x + camU * position.y) * sz;
  }
  vUv = position.xy + 0.5;
  float fade = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.6, 1.0, life));
  vA = fade * smoothstep(aSeed2.w - 0.15, aSeed2.w, uAmt) * exp(-pow(dist * uFogDensity, 2.0));
  vCol = aSeed2.z > 0.72 ? uCore * 1.6 : (aSeed2.z > 0.3 ? uMid : mix(uRim, uMid, 0.4));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const PART_FS = /* glsl */ `
uniform float uKind;
varying vec2 vUv; varying vec3 vCol; varying float vA;
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float a;
  if (uKind < 0.5) {
    float across = 1.0 - smoothstep(0.35, 1.0, abs(q.x));
    float along = smoothstep(-1.0, 0.2, q.y) * (1.0 - smoothstep(0.75, 1.0, q.y));
    a = across * along;
  } else {
    vec2 d = abs(q);
    a = max(0.0, 1.0 - (d.x * 9.0 + d.y)) + max(0.0, 1.0 - (d.y * 9.0 + d.x)) + max(0.0, 1.0 - length(q) * 2.6);
  }
  gl_FragColor = vec4(vCol * 2.0 * a * vA, 1.0);
}
`;

// ---------------------------------------------------------------- ground ring
const GROUND_VS = /* glsl */ `
varying vec2 vL; varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vL = position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * w; }
`;
const GROUND_FS = /* glsl */ `
uniform float uTime, uStep, uAmt, uR0, uScale, uShock, uShockA, uZMin;
uniform vec3 uCore, uMid, uRim;
varying vec2 vL; varying vec3 vW;
${NOISE}
void main() {
  float sc = uScale;
  float r = length(vL) / sc;
  float a = atan(vL.y, vL.x);
  float R0 = uR0;
  float wob = (aurN(vec2(a * 2.5, uStep * 1.4)) - 0.5) * 3.0;
  float rr = r + wob;
  float fw = fwidth(rr) + 1e-3;
  float pool = exp(-r * r / (2.0 * 17.0 * 17.0));
  float line = 1.0 - smoothstep(0.7 - fw, 0.7 + fw, abs(rr - R0));
  float glow = exp(-abs(rr - R0) / 6.0);
  float line2 = 1.0 - smoothstep(0.35 - fw, 0.35 + fw, abs(rr - R0 * 0.7));
  float ang = a + uTime * 0.22;
  float rays = aurBand(aurN(vec2(ang * 7.0, 1.3)), 0.8) * smoothstep(R0 * 0.25, R0 * 0.9, r) * (1.0 - smoothstep(R0, R0 * 2.7, r));
  float rip = 0.0;
  for (int k = 0; k < 3; k++) {
    float ph = fract(uTime * 0.55 + float(k) / 3.0);
    float Rk = R0 + ph * 52.0;
    rip += (1.0 - smoothstep(0.5 - fw, 1.6 + fw, abs(rr - Rk))) * pow(1.0 - ph, 1.5);
  }
  float shock = (1.0 - smoothstep(1.5, 6.0 + uShock * 0.04, abs(r - uShock))) * uShockA * (0.7 + 0.3 * aurN(vec2(a * 12.0, 3.0)));
  vec3 col = uMid * pool * 0.3 + uCore * line * 2.6 + uMid * glow * 0.4 + uRim * line2 * 1.3 + uMid * rays * 0.7 + uRim * rip * 1.1 + uCore * shock * 2.4;
  float zm = smoothstep(uZMin - 2.0, uZMin + 4.0, vW.z);
  gl_FragColor = vec4(col * uAmt * zm * aurFog(vW), 1.0);
}
`;

// ---------------------------------------------------------------- light pillar
const PILLAR_VS = /* glsl */ `
varying vec3 vW, vN; varying vec2 vUv;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const PILLAR_FS = /* glsl */ `
uniform float uTime, uAmt, uBase, uBodyTop, uH;
uniform vec3 uCore, uMid, uRim, uIn;
varying vec3 vW, vN; varying vec2 vUv;
${NOISE}
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float ndv = abs(dot(normalize(vN), V));
  float y = vW.y - uBase;
  float vol = pow(ndv, 2.0);
  float edge = pow(1.0 - ndv, 5.0);
  float st = aurBand(aurN(vec2(vUv.x * 46.0, y * 0.005 - uTime * 1.5)), 0.74);
  float st2 = aurBand(aurN(vec2(vUv.x * 90.0 + 5.0, y * 0.012 - uTime * 2.4)), 0.8);
  float fadeTop = exp(-y / uH);
  float bodyMask = smoothstep(uBodyTop * 0.95, uBodyTop * 1.6, y);
  float baseFade = smoothstep(0.0, 6.0, y);
  // a light column made of crisp rising streaks; the broad fill and the silhouette edges stay faint (no frosted-glass wall)
  vec3 col = uMid * vol * 0.06 * bodyMask + uIn * edge * 0.06 * bodyMask + (uMid * st * 0.45 + uCore * st2 * 0.35) * pow(ndv, 1.5) * bodyMask;
  gl_FragColor = vec4(col * fadeTop * baseFade * uAmt * aurFog(vW), 1.0);
}
`;

// ---------------------------------------------------------------- burst (gold flash) billboard + shock shell
const BURST_VS = /* glsl */ `
uniform vec3 uP0, uRt, uUp; uniform float uSize;
varying vec2 vP; varying vec3 vW;
void main() { vec2 q = position.xy * uSize; vec3 w = uP0 + uRt * q.x + uUp * q.y; vP = q; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }
`;
const BURST_FS = /* glsl */ `
uniform float uR, uAmt, uSeed, uRing, uCoreR;
uniform vec3 uCore, uMid, uRim;
varying vec2 vP; varying vec3 vW;
${NOISE}
void main() {
  float r = length(vP) / uR;
  float a = atan(vP.y, vP.x);
  float N = 56.0;
  float sa = (a + 3.14159265) / 6.2831853 * N;
  float k = floor(sa), la = fract(sa) - 0.5;
  float off = (aurH1(k + uSeed) - 0.5) * 0.5;
  float len = mix(0.35, 1.0, aurH1(k * 1.73 + uSeed));
  float wid = mix(0.12, 0.48, aurH1(k * 2.31 + uSeed));
  float spikeF = wid * (1.0 - r / len) - abs(la - off);
  float spike = aurBand(spikeF, 0.0) * step(0.05, r);
  float coreF = uCoreR - r + (aurN(vec2(a * 4.0, uSeed)) - 0.5) * 0.4 * uCoreR;
  float core = aurBand(coreF, 0.0);
  float glow = exp(-r * 3.2);
  float ring = (1.0 - smoothstep(0.0, 0.035, abs(r - uRing))) * step(0.01, uRing);
  float lineK = aurLine(spikeF, 0.0) * step(0.05, r);
  vec3 col = uMid * glow * 0.1 + uRim * spike * 0.55 + mix(uMid, uCore, 0.6) * spike * smoothstep(0.55, 0.0, r) * 0.9 + uMid * lineK * 0.8 + uCore * core * 4.0 + uCore * ring * 1.4;
  gl_FragColor = vec4(col * uAmt * aurFog(vW), 1.0);
}
`;
const SHELL_VS = /* glsl */ `
varying vec3 vW, vN;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }
`;
const SHELL_FS = /* glsl */ `
uniform float uAmt; uniform vec3 uCol;
varying vec3 vW, vN;
${NOISE}
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float ndv = abs(dot(normalize(vN), V));
  float rimK = pow(1.0 - ndv, 4.0);
  float n = aurN(vN.xy * 6.0 + vN.z * 3.0);
  gl_FragColor = vec4(uCol * (rimK * 2.2 + 0.05) * (0.6 + 0.6 * n) * uAmt * aurFog(vW), 1.0);
}
`;

// ---------------------------------------------------------------- trail ribbon after the hit
const TRAIL_VS = /* glsl */ `
attribute vec2 aUv; varying vec2 vUv; varying vec3 vW;
void main() { vUv = aUv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
const TRAIL_FS = /* glsl */ `
uniform float uStep, uAmt, uLen;
uniform vec3 uCore, uMid, uRim;
varying vec2 vUv; varying vec3 vW;
${NOISE}
void main() {
  float u = vUv.x, v = vUv.y;
  float w = pow(1.0 - u, 0.8) * sqrt(smoothstep(0.0, 0.06, u));
  float n = aurF(vec2(u * uLen * 0.012 - uStep * 5.0, v * 1.6 + 3.0));
  float rr = 1.0 - abs(2.0 * aurN(vec2(u * uLen * 0.02 - uStep * 7.0, v * 2.5)) - 1.0);
  float F = (1.0 - abs(v) / max(w, 0.02)) + (n - 0.5) * 1.2 + (rr - 0.6) * 0.8 - u * 0.5;
  float bR = aurBand(F, 0.12), bM = aurBand(F, 0.45), bC = aurBand(F, 0.8);
  vec3 col = pow(uRim, vec3(1.5)) * 0.25 * (bR - bM) + uMid * 0.55 * (bM - bC) + uCore * 1.5 * bC + uRim * 0.6 * aurLine(F, 0.12) + uMid * 0.7 * aurLine(F, 0.45) * (1.0 - bC);
  gl_FragColor = vec4(col * uAmt * aurFog(vW), 1.0);
}
`;

const SPARK_VS = /* glsl */ `
attribute vec4 aDir; uniform vec3 uOrigin; uniform float uTT, uScale, uPx, uAmt, uFogDensity;
varying vec2 vUv; varying float vA;
void main() {
  float sp = mix(0.45, 1.0, aDir.w);
  float dist = 420.0 * uScale * sp * (1.0 - exp(-uTT * 3.2));
  vec3 dir = normalize(aDir.xyz);
  vec3 c = uOrigin + dir * dist - vec3(0.0, 1.0, 0.0) * 30.0 * uTT * uTT;
  vec3 V = normalize(cameraPosition - c);
  vec3 sd = normalize(cross(dir, V));
  float dc = length(c - cameraPosition);
  float len = max(40.0 * uScale * sp * exp(-uTT * 2.0), dc * uPx * 8.0);
  float wid = max(1.1 * uScale, dc * uPx * 1.8);
  vec3 w = c + sd * position.x * wid - dir * (position.y - 0.5) * len;
  vUv = position.xy + 0.5;
  vA = uAmt * exp(-uTT * 2.2) * step(0.0, uTT) * exp(-pow(dc * uFogDensity, 2.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const SPARK_FS = /* glsl */ `
uniform vec3 uCore, uMid; varying vec2 vUv; varying float vA;
void main() { vec2 q = vUv * 2.0 - 1.0; float a = (1.0 - smoothstep(0.3, 1.0, abs(q.x))) * (1.0 - smoothstep(0.0, 1.0, q.y * 0.5 + 0.5)); gl_FragColor = vec4(mix(uMid, uCore, 0.6) * 3.0 * a * vA, 1.0); }
`;

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const JOINTS = ['head', 'chest', 'shoulderL', 'shoulderR', 'handL', 'handR', 'footL', 'footR', 'hairTop', 'crystal'];
const step15 = (t) => Math.floor(t * 15 + 0.25) / 15;     // drawn "on twos": every sub-frame of a frame shares one drawing

function addMat(o) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false, ...o });
}
// premultiplied "over": rgb is added, alpha hides what lies behind (so a saturated fill replaces the bright sky instead of
// washing it out to white, and a = 0 is still a pure additive glow)
function premulMat(o) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, ...o,
  });
}

export default class Aura {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'aura';
    ctx.scene.add(this.root);
    this.J = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Vector3()]));
    this.U = {
      uTime: { value: 0 }, uStep: { value: 0 }, uFogDensity: { value: 0.00085 },
      uCore: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uRim: { value: new THREE.Color() },
      uIn: { value: new THREE.Color() }, uLine: { value: new THREE.Color() },
    };
    this._buildFlames();
    this._buildParticles();
    this._buildGround();
    this._buildPillar();
    this._buildBurst();
    this._buildTrail();
    this.light = new THREE.PointLight(0xffc060, 0, 0, 1.4);
    this.light.castShadow = false;
    this.root.add(this.light);
  }

  _buildFlames() {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.flames = [0, 1].map((layer) => {
      const u = {
        ...this.U,
        uCap: { value: Array.from({ length: NCAP }, () => new THREE.Vector4(0, -1e4, 0, -1e4)) }, uCapR: { value: new Array(NCAP).fill(0) },
        uP0: { value: new THREE.Vector3() }, uRt: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) },
        uSize: { value: new THREE.Vector2(1, 1) }, uOff: { value: new THREE.Vector2() }, uMag: { value: 1 },
        uDir: { value: new THREE.Vector2(0, 1) }, uFeet: { value: new THREE.Vector2() }, uLift: { value: 30 }, uWidth: { value: 14 }, uTaper: { value: 0.3 },
        uReveal: { value: 1e4 }, uInt: { value: 0 }, uOp: { value: 0 }, uLayer: { value: layer }, uSeed: { value: layer ? 17.3 : 3.1 }, uScale: { value: 1 }, uHot: { value: 1 }, uCrackle: { value: 0 },
      };
      const m = new THREE.Mesh(geo, premulMat({ uniforms: u, vertexShader: FLAME_VS, fragmentShader: FLAME_FS }));
      m.frustumCulled = false; m.renderOrder = layer ? 12 : 9;
      this.root.add(m);
      return m;
    });
  }

  _instanced(count, attrs) {
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.getAttribute('position'));
    for (const [k, arr] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(arr, 4));
    g.instanceCount = count;
    return g;
  }

  _buildParticles() {
    const mk = (count, kind, seed) => {
      const s1 = new Float32Array(count * 4), s2 = new Float32Array(count * 4);
      for (let i = 0; i < count * 4; i++) { s1[i] = hash(i * 1.37 + seed); s2[i] = hash(i * 2.71 + seed + 91.7); }
      const u = { ...this.U, uAmt: { value: 0 }, uScale: { value: 1 }, uHeight: { value: 100 }, uRadius: { value: 25 }, uPx: { value: 0.001 }, uKind: { value: kind }, uOrigin: { value: new THREE.Vector3() } };
      const m = new THREE.Mesh(this._instanced(count, { aSeed: s1, aSeed2: s2 }), addMat({ uniforms: u, vertexShader: PART_VS, fragmentShader: PART_FS }));
      m.frustumCulled = false; m.renderOrder = 13;
      this.root.add(m);
      return m;
    };
    this.streaks = mk(520, 0, 11.3);
    this.sparkles = mk(110, 1, 57.9);
    const N = 220, d = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const z = lerp(-0.35, 1.0, hash(i * 3.1 + 5.0)), a = hash(i * 7.7 + 1.0) * Math.PI * 2, r = Math.sqrt(1 - z * z);
      d.set([Math.cos(a) * r, z, Math.sin(a) * r, hash(i * 9.3 + 2.0)], i * 4);
    }
    const u = { ...this.U, uOrigin: { value: new THREE.Vector3() }, uTT: { value: -1 }, uScale: { value: 1 }, uPx: { value: 0.001 }, uAmt: { value: 0 } };
    this.sparks = new THREE.Mesh(this._instanced(N, { aDir: d }), addMat({ uniforms: u, vertexShader: SPARK_VS, fragmentShader: SPARK_FS }));
    this.sparks.frustumCulled = false; this.sparks.renderOrder = 14;
    this.root.add(this.sparks);
  }

  _buildGround() {
    const u = { ...this.U, uAmt: { value: 0 }, uR0: { value: 26 }, uScale: { value: 1 }, uShock: { value: 0 }, uShockA: { value: 0 }, uZMin: { value: -1e4 } };
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), addMat({ uniforms: u, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.frustumCulled = false; this.ground.renderOrder = 8;
    this.root.add(this.ground);
  }

  _buildPillar() {
    const g = new THREE.CylinderGeometry(1, 1, 1, 72, 24, true);
    g.translate(0, 0.5, 0);
    const u = { ...this.U, uAmt: { value: 0 }, uBase: { value: 0 }, uBodyTop: { value: 60 }, uH: { value: 500 } };
    this.pillar = new THREE.Mesh(g, addMat({ uniforms: u, vertexShader: PILLAR_VS, fragmentShader: PILLAR_FS, side: THREE.FrontSide }));
    this.pillar.frustumCulled = false; this.pillar.renderOrder = 10;
    this.root.add(this.pillar);
  }

  _buildBurst() {
    const u = { ...this.U, uP0: { value: new THREE.Vector3() }, uRt: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uSize: { value: 100 }, uR: { value: 50 }, uAmt: { value: 0 }, uSeed: { value: 3 }, uRing: { value: 0 }, uCoreR: { value: 0.06 } };
    this.burst = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), addMat({ uniforms: u, vertexShader: BURST_VS, fragmentShader: BURST_FS }));
    this.burst.frustumCulled = false; this.burst.renderOrder = 15;
    this.root.add(this.burst);
    const su = { ...this.U, uAmt: { value: 0 }, uCol: { value: new THREE.Color() } };
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), addMat({ uniforms: su, vertexShader: SHELL_VS, fragmentShader: SHELL_FS, side: THREE.FrontSide }));
    this.shell.frustumCulled = false; this.shell.renderOrder = 11;
    this.root.add(this.shell);
  }

  _buildTrail() {
    this.NT = 48;
    const n = (this.NT + 1) * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= this.NT; i++) {
      uv.set([i / this.NT, -1, i / this.NT, 1], i * 4);
      if (i < this.NT) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const u = { ...this.U, uAmt: { value: 0 }, uLen: { value: 200 } };
    this.trail = new THREE.Mesh(g, addMat({ uniforms: u, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 12;
    this.root.add(this.trail);
  }

  // --------------------------------------------------------------- per frame
  update(t, S) {
    const ape = this.ctx.get('ape');
    const cam = this.ctx.camera;
    const U = this.U;
    U.uTime.value = t;
    U.uStep.value = step15(t);
    if (this.ctx.scene.fog) U.uFogDensity.value = this.ctx.scene.fog.density ?? 0;

    const hit = S.hit;
    const after = hit >= 0;
    const sput = after ? 1 - smooth(0.0, 1.5, hit) : 1;
    const fstep = Math.floor(t * 15 + 0.25);
    const flick = after ? (hash(fstep * 1.17 + 3.3) < 0.28 + 0.5 * smooth(0.2, 1.4, hit) ? 0.25 : 1) * (0.75 + 0.25 * hash(fstep * 0.71 + 0.7)) : 1;
    const ignT = t - T.auraIgnite;
    const ign = smooth(T.auraIgnite - 0.08, T.auraIgnite + 0.32, t);
    const pre = t >= T.roar ? smooth(T.roar, T.auraIgnite, t) : 0;
    const gF = S.goldFlash;
    const power = S.power;
    const alive = t >= T.roar && (!after || hit < 1.7) && !!ape;

    for (const m of this.root.children) if (m !== this.light) m.visible = false;
    this.light.intensity = 0;
    if (!alive) return;

    const g = S.gold;
    const mixc = (k) => [0, 1, 2].map((i) => lerp(PAL.pre[k][i], PAL.gold[k][i], g));
    U.uCore.value.setRGB(...mixc('core')); U.uMid.value.setRGB(...mixc('mid')); U.uRim.value.setRGB(...mixc('rim'));
    U.uIn.value.setRGB(...mixc('inner')); U.uLine.value.setRGB(...mixc('line'));
    const lc = mixc('light');

    const J = this.J;
    for (const n of JOINTS) ape.joint(n, J[n]);
    const B = ape.bounds();
    const sc = (B.height ?? 60) / 60;
    const center = B.center.clone();
    const feetMid = new THREE.Vector3().addVectors(J.footL, J.footR).multiplyScalar(0.5);
    const pelvis = new THREE.Vector3().lerpVectors(J.chest, feetMid, 0.42);
    let vel = null;
    if (after && S.flying) {
      const u0 = Math.min(1, S.fly), du = 0.01;
      const a = apeFlight(Math.max(0, u0 - du)).pos, b = apeFlight(Math.min(1, u0 + du)).pos;
      vel = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    }

    const ignPulse = ignT > 0 ? Math.exp(-ignT * 3.5) : 0;
    const vp = 0.25 + 0.75 * power + 0.4 * gF + 0.3 * ignPulse;
    const famt = ign * sput * flick * (after ? 0.65 : 1);
    const fk = after ? 0.7 : 1;
    const W = (6 + 7 * vp) * sc * fk, Lf = (10 + 30 * vp) * sc * fk;
    const capsSrc = [
      [J.chest, pelvis, 12.5], [J.shoulderL, J.shoulderR, 8.5], [J.chest, J.head, 8], [J.head, J.head, 8.5], [J.head, J.hairTop, 5.5 + 2 * g],
      [J.shoulderL, J.handL, 5.5], [J.shoulderR, J.handR, 5.5], [pelvis, J.footL, 6.5], [pelvis, J.footR, 6.5],
      [J.handL, J.handL, 5], [J.handR, J.handR, 5], [J.chest, J.chest, 13],
    ];
    const O = cam.position;

    // ---- flame sheets (0: behind him, 1: in front)
    if (famt > 0.001) {
      const N = _v2.subVectors(center, O); const dist = N.length(); N.normalize();
      const R = _v3.crossVectors(N, UP).normalize();
      const Uv = _v4.crossVectors(R, N).normalize();
      const a2 = new THREE.Vector2(), b2 = new THREE.Vector2(), f2 = new THREE.Vector2();
      for (let li = 0; li < 2; li++) {
        const m = this.flames[li], u = m.material.uniforms;
        const off = li === 0 ? B.radius * 1.15 : -Math.min(B.radius * 1.15, dist * 0.6);
        const P0 = u.uP0.value.copy(center).addScaledVector(N, off);
        const planeD = _v5.subVectors(P0, O).dot(N);
        const mag = planeD / dist;
        u.uRt.value.copy(R); u.uUp.value.copy(Uv); u.uMag.value = mag;
        const proj = (p, out) => {
          const d = _v1.subVectors(p, O); const den = Math.max(d.dot(N), 1e-3);
          d.multiplyScalar(planeD / den).add(O).sub(P0);
          return out.set(d.dot(R) / mag, d.dot(Uv) / mag);
        };
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        capsSrc.forEach(([a, b, r], i) => {
          proj(a, a2); proj(b, b2);
          const rr = r * sc;
          u.uCap.value[i].set(a2.x, a2.y, b2.x, b2.y); u.uCapR.value[i] = rr;
          x0 = Math.min(x0, a2.x - rr, b2.x - rr); x1 = Math.max(x1, a2.x + rr, b2.x + rr);
          y0 = Math.min(y0, a2.y - rr, b2.y - rr); y1 = Math.max(y1, a2.y + rr, b2.y + rr);
        });
        u.uFeet.value.copy(proj(feetMid, f2));
        const dir = u.uDir.value.set(0, 1);
        if (vel) { const vx = vel.dot(R), vy = vel.dot(Uv); const k = smooth(0, 0.06, hit); dir.set(lerp(0, -vx, k), lerp(1, -vy, k)); if (dir.lengthSq() < 1e-4) dir.set(0, 1); dir.normalize(); }
        const m0 = 2.4 * W + 10 * sc;
        x0 -= m0; x1 += m0; y0 -= m0 * 0.5; y1 += m0;
        const ext = Lf * 1.5;
        if (dir.y > 0) y1 += dir.y * ext; else y0 += dir.y * ext;
        if (dir.x > 0) x1 += dir.x * ext; else x0 += dir.x * ext;
        u.uSize.value.set((x1 - x0) * mag, (y1 - y0) * mag);
        u.uOff.value.set((x0 + x1) * 0.5 * mag, (y0 + y1) * 0.5 * mag);
        u.uWidth.value = W; u.uLift.value = Lf; u.uTaper.value = (W * 0.85) / Lf; u.uScale.value = sc;
        u.uReveal.value = after ? 1e5 : lerp(-10 * sc, B.height + Lf * 1.6 + 40 * sc, ign);
        u.uInt.value = famt * (0.85 + 0.25 * power + 0.35 * gF) * (li ? 0.9 : 1);
        u.uOp.value = famt;
        u.uHot.value = 1 + 0.3 * gF;
        u.uCrackle.value = (1 - g) * clamp(power * 3, 0, 1);
        m.visible = true;
      }
    }

    // ---- particles rising around him
    const onGround = !after;
    const pk = onGround ? 1 : Math.max(0, 1 - hit * 4);
    const pAmt = clamp(pre * 0.35 + power * 1.1, 0, 1) * pk;
    const pxScale = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / this.ctx.H;
    if (pAmt > 0.002) {
      for (const m of [this.streaks, this.sparkles]) {
        const u = m.material.uniforms;
        u.uAmt.value = pAmt * (m === this.streaks ? 0.7 : 1); u.uScale.value = sc; u.uHeight.value = B.height * 1.35 + 25 * power * sc; u.uRadius.value = B.radius * 1.1 + W * 0.6;
        u.uPx.value = pxScale;
        u.uOrigin.value.set(feetMid.x, onGround ? 0 : feetMid.y, feetMid.z);
        m.visible = true;
      }
    }

    // ---- ground ring + light pillar (only while he stands there)
    const ga = smooth(T.roar + 0.1, T.auraIgnite + 0.2, t) * (0.45 + 0.55 * power + 0.8 * gF) * (onGround ? 1 : Math.max(0, 1 - hit * 3));
    const gt = t - T.gold;
    if (ga > 0.002) {
      const m = this.ground, u = m.material.uniforms;
      const Rg = 120 * sc;
      m.position.set(feetMid.x, 0.35, feetMid.z);
      m.scale.set(Rg, Rg, 1);
      u.uAmt.value = ga; u.uScale.value = sc; u.uR0.value = 24 + 6 * power;
      let sh = 0, sa = 0;
      if (ignT > 0 && ignT < 1.2) { sh = 20 + 260 * (1 - Math.exp(-ignT * 2.6)); sa = Math.exp(-ignT * 2.8) * 0.8; }
      if (gt > 0 && gt < 1.6) { sh = 25 + 520 * (1 - Math.exp(-gt * 2.2)); sa = Math.exp(-gt * 2.2) * 1.4; }
      u.uShock.value = sh; u.uShockA.value = sa;
      u.uZMin.value = this.ctx.LAYOUT?.promenade ? this.ctx.LAYOUT.promenade.z0 + 1 : -1e4;
      m.visible = true;
    }
    const pa = smooth(T.auraIgnite, T.auraIgnite + 0.6, t) * (0.35 + 0.65 * power + 1.2 * gF) * (onGround ? 1 : Math.max(0, 1 - hit * 3.5));
    if (pa > 0.002) {
      const m = this.pillar, u = m.material.uniforms;
      const Rp = (B.radius * 0.9 + W * 0.8) * (1 + 0.25 * gF);
      m.position.set(feetMid.x, -1, feetMid.z); m.scale.set(Rp, 2600, Rp);
      u.uAmt.value = pa; u.uBase.value = -1; u.uBodyTop.value = B.height + 6 * g * sc; u.uH.value = 420 + 300 * power;
      m.visible = true;
    }

    // ---- bursts: ignition (small) and the gold transformation (huge)
    let bAmt = 0, bR = 0, bt = -1, bSeed = 3;
    if (gt >= 0 && gt < 1.2) { bt = gt; bAmt = Math.exp(-gt * 7) * 1.3; bR = (70 + 520 * (1 - Math.exp(-gt * 7))) * sc; bSeed = 3; }
    else if (ignT >= 0 && ignT < 0.7) { bt = ignT; bAmt = Math.exp(-ignT * 7) * 0.3; bR = (30 + 90 * (1 - Math.exp(-ignT * 8))) * sc; bSeed = 11; }
    if (bAmt > 0.003) {
      const m = this.burst, u = m.material.uniforms;
      const c = J.chest.clone().lerp(J.head, 0.35);
      const N = _v2.subVectors(c, O); const dist = N.length(); N.normalize();
      const R = _v3.crossVectors(N, UP).normalize(), Uv = _v4.crossVectors(R, N).normalize();
      const push = B.radius * 1.4;
      u.uP0.value.copy(c).addScaledVector(N, push);
      u.uRt.value.copy(R); u.uUp.value.copy(Uv);
      const mag = (dist + push) / dist;
      u.uSize.value = bR * 1.05 * mag; u.uR.value = bR * mag; u.uAmt.value = bAmt; u.uSeed.value = bSeed;
      u.uRing.value = clamp(bt * 2.4, 0, 1) * 0.9;
      u.uCoreR.value = 0.06 * Math.exp(-bt * 9);
      m.visible = true;
      const s = this.shell, su = s.material.uniforms;
      const rs = (14 + (gt >= 0 ? 700 : 240) * (1 - Math.exp(-bt * 3))) * sc;
      s.position.copy(c); s.scale.setScalar(rs);
      su.uAmt.value = bAmt * 0.25; su.uCol.value.copy(U.uMid.value).lerp(U.uCore.value, 0.4);
      s.visible = true;
      if (gt >= 0) {
        const sp = this.sparks, spu = sp.material.uniforms;
        spu.uOrigin.value.copy(c); spu.uTT.value = gt; spu.uScale.value = sc; spu.uPx.value = pxScale; spu.uAmt.value = 1.2;
        sp.visible = true;
      }
    }

    // ---- trail behind the flying ape
    if (after && hit < 1.7 && S.flying) {
      const m = this.trail, u = m.material.uniforms;
      const pos = m.geometry.getAttribute('position');
      const off = center.clone().sub(new THREE.Vector3(...apeFlight(Math.min(1, S.fly)).pos));
      const span = 0.32;
      let len = 0;
      const pts = [];
      for (let i = 0; i <= this.NT; i++) {
        const ti = Math.max(T.hit, t - span * (i / this.NT));
        const ui = clamp((ti - T.hit) / (T.splash - T.hit), 0, 1);
        const p = i === 0 ? center.clone() : new THREE.Vector3(...apeFlight(ui).pos).add(off);
        if (i > 0) len += p.distanceTo(pts[i - 1]);
        pts.push(p);
      }
      const wid0 = (B.radius * 0.9 + W * 0.6) * (0.6 + 0.4 * sput);
      for (let i = 0; i <= this.NT; i++) {
        const p = pts[i];
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(this.NT, i + 1)];
        const tan = _v1.subVectors(a, b); if (tan.lengthSq() < 1e-6) tan.set(1, 0, 0); tan.normalize();
        const view = _v2.subVectors(O, p).normalize();
        const sd = _v3.crossVectors(tan, view); if (sd.lengthSq() < 1e-6) sd.set(0, 1, 0); sd.normalize();
        pos.setXYZ(i * 2, p.x - sd.x * wid0, p.y - sd.y * wid0, p.z - sd.z * wid0);
        pos.setXYZ(i * 2 + 1, p.x + sd.x * wid0, p.y + sd.y * wid0, p.z + sd.z * wid0);
      }
      pos.needsUpdate = true;
      u.uAmt.value = sput * flick * 0.9; u.uLen.value = Math.max(len, 1);
      m.visible = len > 1;
    }

    // ---- the light that paints the surroundings
    const lightK = (power + 3.2 * gF + 0.9 * ignPulse * ign) * (after ? sput * flick : 1) + pre * 0.12;
    this.light.color.setRGB(lc[0], lc[1], lc[2]);
    this.light.intensity = 300 * lightK * sc * sc;
    this.light.position.copy(center).lerp(feetMid, 0.45);
  }
}