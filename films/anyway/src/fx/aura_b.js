// fx/aura_b.js — DIRECTION B: the golden power-up aura drawn like classic 2D cel animation.
//
//  * FLAME: a camera-facing cel drawing around the ape. Every frame his joints are projected onto a plane through his
//    body (perpendicular to the view) and turned into a 2D silhouette distance field (capsules). That silhouette is
//    smeared along the flow direction with three tapers (= three nested flame envelopes), broken into licking tongues by
//    upward-scrolling stretched noise, and drawn in three flat tones (white-hot core, yellow, orange-gold) with a hard,
//    slightly darkening outer line. Two layers: BACK (behind his body plane, the body hides it) and FRONT (a translucent
//    wash, rising streaks and electric sparks over him).
//  * Everything boils on a 12 fps "on twos" cadence: the drawing index is keyed to the film frame (round(t·FPS)), so every
//    motion-blur sub-frame of a frame gets the identical drawing; only the attachment to the ape moves continuously.
//  * Energy motes streaming up (instanced cel diamonds), a ring of rising pebbles / rock chunks at his feet (toon-shaded,
//    outlined), a glowing cel ground ring with shock rings and wind dashes, a hollow pillar of light with hard edge bands,
//    the gold-flash starburst at 8.4, and one PointLight that lights the surroundings gold with S.power.
//  * Palette: before the gold, pale white-yellow with a cyan crystal tint; after it, rich gold. After the hit the aura
//    sputters and streams back along the flight like a comet for ~1.5 s, then dies; the pebbles fall back down.
// Deterministic: pure function of t and S (seeded hashes only).
import * as THREE from 'three';
import { T, FPS, LAYOUT, clamp, smooth, inv, lerp, hash, apeFlight, state } from '../story.js';
import { toonMaterial, outline, smoothOutlineNormals } from '../chars/toon.js';

const DRAW_FPS = 12;                                     // the cel cadence
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const pulse = (x, w) => (x < 0 ? 0 : Math.exp(-x / w));

// ------------------------------------------------------------------------------------------------ shared GLSL
const COMMON = /* glsl */`
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float vnoiseP(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  float i0 = mod(i.x, per), i1 = mod(i.x + 1.0, per);
  return mix(mix(h21(vec2(i0, i.y)), h21(vec2(i1, i.y)), u.x), mix(h21(vec2(i0, i.y + 1.0)), h21(vec2(i1, i.y + 1.0)), u.x), u.y);
}
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; } return s / 0.875; }
float segDist(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0); return length(pa - ba * h); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
`;
const COVER = /* glsl */`
float cover(float e) { float w = max(fwidth(e), 1e-4); return clamp(0.5 - e / w, 0.0, 1.0); }
`;

const QUAD_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// ------------------------------------------------------------------------------------------------ the flame drawing
const FLAME_FS = /* glsl */`
uniform vec2 uJ[12];
uniform vec4 uBox;
uniform vec2 uSize, uOff;
uniform float uTq, uDraw, uScale, uPx, uTrail, uSpark, uStreak, uLine, uWash, uTall;
uniform vec3 uC0, uC1, uC2, uC3, uSpk0, uSpk1;
varying vec2 vUv;
${COMMON}
${COVER}
float body(vec2 p) {
  float d = length(p - uJ[0]) - 9.5;
  d = smin(d, segDist(p, uJ[0], uJ[1]) - 5.0, 5.0);
  d = smin(d, segDist(p, uJ[0], uJ[2]) - 11.0, 5.0);
  d = smin(d, segDist(p, uJ[2], uJ[3]) - 14.5, 6.0);
  d = smin(d, segDist(p, uJ[4], uJ[5]) - 9.5, 6.0);
  d = smin(d, segDist(p, uJ[4], uJ[6]) - 7.0, 4.0);
  d = smin(d, segDist(p, uJ[5], uJ[7]) - 7.0, 4.0);
  d = smin(d, segDist(p, uJ[8], uJ[10]) - 7.5, 4.0);
  d = smin(d, segDist(p, uJ[9], uJ[11]) - 7.5, 4.0);
  return d;
}
float bolt(vec2 p, float sd, float S) {
  vec2 a = vec2(mix(uBox.x, uBox.z, h11(sd)), mix(uBox.y, uBox.w, 0.15 + 0.85 * h11(sd + 1.3)));
  float ang = 1.5708 + (h11(sd + 2.1) - 0.5) * 2.8;
  vec2 dir = vec2(cos(ang), sin(ang)), nrm = vec2(-dir.y, dir.x);
  float len = (9.0 + 15.0 * h11(sd + 3.3)) * S;
  float dm = 1e5; vec2 prev = a; vec2 mid = a;
  for (int i = 1; i <= 7; i++) {
    float fi = float(i) / 7.0;
    vec2 pt = a + dir * len * fi + nrm * (h11(sd + float(i) * 1.91) - 0.5) * 0.36 * len;
    dm = min(dm, segDist(p, prev, pt));
    if (i == 3) mid = pt;
    prev = pt;
  }
  vec2 fd = normalize(dir + nrm * (h11(sd + 7.7) > 0.5 ? 0.9 : -0.9));
  vec2 f1 = mid + fd * len * 0.22 + nrm * (h11(sd + 8.8) - 0.5) * 0.12 * len;
  vec2 f2 = f1 + fd * len * 0.2 + nrm * (h11(sd + 9.9) - 0.5) * 0.12 * len;
  dm = min(dm, segDist(p, mid, f1)); dm = min(dm, segDist(p, f1, f2) + 0.08 * S);
  return dm;
}
void main() {
  vec2 p = uOff + (vUv - 0.5) * uSize;
  float S = uScale, px = uPx, dr = uDraw;
  vec2 boil = vec2(h11(dr * 1.7 + 0.3), h11(dr * 2.3 + 5.1)) - 0.5;
  float L = 48.0 * S * uTall * (1.0 + 3.0 * uTrail);
  float t1 = mix(0.40, 0.16, uTrail), t2 = mix(0.62, 0.28, uTrail), t3 = mix(1.05, 0.55, uTrail);
  float e1 = 1e5, e2 = 1e5, e3 = 1e5, d0 = 0.0;
  float stp = L / 13.0, kk = stp * 0.9 + 0.5;
  for (int i = 0; i < 14; i++) {
    float s = float(i) * stp;
    float d = body(p - vec2(0.0, s));
    if (i == 0) { d0 = d; e1 = d; e2 = d; e3 = d; continue; }
    e1 = smin(e1, d + s * t1, kk); e2 = smin(e2, d + s * t2, kk); e3 = smin(e3, d + s * t3, kk);
  }
  float rise = uTq * 30.0;
  // which way the envelope faces here: its side (licks hook up along the edge) or its top (tongues)
  vec2 g = vec2(dFdx(e1), dFdy(e1));
  g /= (length(g) + 1e-6);
  float side = smoothstep(0.72, 0.95, abs(g.x)) * (1.0 - uTrail);
  float topw = mix(smoothstep(0.3, 0.8, g.y), 1.0, uTrail);
  // organic wobble
  vec2 q = vec2(p.x * 0.07, (p.y - rise) * 0.035) + boil * 0.3;
  float n1 = fbm3(q + vec2(3.1, 0.0)), n2 = fbm3(q * 1.3 + vec2(9.7, 4.2));
  // side licks: a ratchet of teeth climbing the edge (slow growth, sharp snap), the snap line slanting up and out
  float lam = 13.0 * S;
  float sgn = p.x > 0.0 ? 1.0 : 0.0;
  float ph1 = (p.y - rise) / lam - max(e1, 0.0) / (lam * 0.45) + 0.37 * sgn + 0.2 * boil.x;
  float ph2 = (p.y - rise * 1.1) / (lam * 0.8) - max(e2, 0.0) / (lam * 0.4) + 0.61 * sgn + 0.2 * boil.y;
  float jt1 = 0.75 + 0.5 * h11(floor(ph1) * 3.1 + sgn * 17.0 + dr * 0.13);
  float jt2 = 0.75 + 0.5 * h11(floor(ph2) * 2.3 + sgn * 11.0 + dr * 0.17);
  float teeth1 = pow(fract(ph1), 2.2) * 4.2 * S * jt1 * side;
  float teeth2 = pow(fract(ph2), 2.2) * 2.2 * S * jt2 * side;
  // top tongues: two interleaved rows of pointed, concave-flanked tongues that sway as waves climb them
  float H = 27.0 * S * uTall * (1.0 + 2.5 * uTrail);
  float sway = 2.8 * S * sin(p.y * 0.055 - uTq * 3.2 + boil.y * 2.0) + 3.0 * S * (vnoise(vec2(p.x * 0.04, 3.0)) - 0.5);
  float tw = 11.5 * S * (1.0 - 0.3 * uTrail), tw2 = 7.5 * S * (1.0 - 0.3 * uTrail);
  float xs = p.x + sway + boil.x * 1.2 * S;
  float c1 = floor(xs / tw), u1 = abs(fract(xs / tw) - 0.5) * 2.0;
  float hg1 = (0.3 + 0.7 * vnoise(vec2(c1 * 1.37, uTq * 2.6 + 0.5 * h11(c1)))) * H;
  float xs2 = p.x - 0.7 * sway + 0.5 * tw2 - boil.y * 1.0 * S;
  float c2 = floor(xs2 / tw2), u2 = abs(fract(xs2 / tw2) - 0.5) * 2.0;
  float hg2 = (0.2 + 0.6 * vnoise(vec2(c2 * 1.91 + 7.0, uTq * 3.1 + 0.5 * h11(c2 + 3.0)))) * H * 0.75;
  float tongue = max(hg1 * (1.0 - u1) * (1.0 - u1), hg2 * (1.0 - u2) * (1.0 - u2)) * topw;
  float eO = e1 - 6.4 * S - teeth1 - t1 * tongue - 1.2 * S * (n1 - 0.5);
  float eY = e2 - 2.4 * S - teeth2 - t2 * tongue * 0.72 - 0.8 * S * (n2 - 0.5);
  float eW = e3 - 0.6 * S - t3 * tongue * 0.3 - 0.5 * S * (n2 - 0.5);
  float mO = cover(eO), mY = cover(eY), mW = cover(eW);
  float lw = 2.8 * px;
  float mIn = mO * clamp(0.5 - (eO + lw) / max(fwidth(eO), 1e-4), 0.0, 1.0);
  float mL = mO - mIn;
  vec3 col = vec3(0.0); float alpha = 0.0;

  float cw = 2.6 * S;
  float cx = floor(p.x / cw);
  float on = step(1.0 - uStreak, h11(cx * 7.31 + dr * 0.377));
  float span = uSize.y;
  float yc = uOff.y - 0.5 * span + fract(h11(cx * 3.7) + uTq * (0.5 + 0.5 * h11(cx + 11.0))) * span;
  float dl = 6.0 * S * (0.6 + 0.9 * h11(cx + 3.0));
  float xcen = (cx + 0.5 + (h11(cx + 19.0 + dr) - 0.5) * 0.5) * cw;
  float ty = clamp(abs(p.y - yc) / dl, 0.0, 1.0);
  float sw = max(0.16 * S, 1.1 * px) * (1.0 - ty * ty);
  float streak = on * cover(abs(p.x - xcen) - sw) * step(abs(p.y - yc), dl);

#ifdef FRONT
  float inner = cover(d0 + 2.0 * S);
  col += inner * uC1 * mY * 0.012 * uWash;                // the faintest warm veil: he stays crisp, the aura lives behind him
  col += uC0 * 0.3 * streak * mO * inner;
  float spark = 1e5;
  for (int k = 0; k < 4; k++) {
    float sd = dr * 13.17 + float(k) * 7.71;
    if (h11(sd + 5.5) < uSpark * (k < 2 ? 1.0 : 0.6)) spark = min(spark, bolt(p, sd, S));
  }
  float sc = cover(spark - max(0.22 * S, 1.0 * px));
  float sg = cover(spark - max(0.75 * S, 3.0 * px));
  col += uSpk1 * sg * (1.0 - sc) + uSpk0 * sc;
#else
  col = uC2 * mO;
  col = mix(col, uC1, mY);
  col = mix(col, uC0, mW);
  col = mix(col, uC3, mL * (1.0 - mY));
  alpha = mL * (1.0 - mY) * uLine;
  col = mix(col, uC0 * 0.9, streak * mO * (1.0 - mW) * 0.8);
#endif
  gl_FragColor = vec4(col, alpha);
}
`;

// ------------------------------------------------------------------------------------------------ gold-flash starburst
const BURST_FS = /* glsl */`
uniform vec2 uSize;
uniform float uAge, uAmp, uDraw, uR;
uniform vec3 uC0, uC1, uC2;
varying vec2 vUv;
${COMMON}
${COVER}
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float r = length(p), a = atan(p.y, p.x);
  float N = 36.0;
  float u = (a / 6.28318 + 0.5) * N;
  float cell = floor(u);
  float da = abs(fract(u) - 0.5) / N * 6.28318;
  float grow = clamp(uAge * 7.0, 0.0, 1.0);
  float len = uR * (2.2 + 6.0 * h11(cell * 3.1 + floor(uDraw * 0.5) * 0.7)) * (0.35 + 0.65 * grow) * (1.0 + 0.8 * uAge);
  float wid = (0.5 / N * 6.28318) * (0.25 + 0.55 * h11(cell * 1.7 + 9.0));
  float rayE = (da - wid * (1.0 - r / len)) * r;
  float ray = cover(rayE) * step(r, len);
  float rayIn = cover((da - 0.45 * wid * (1.0 - r / (len * 0.7))) * r) * step(r, len * 0.7);
  float disk = cover(r - uR * 0.4 * max(0.0, 1.0 - uAge * 6.0));
  float ringR = uR * (1.6 + 14.0 * uAge);
  float ring = cover(abs(r - ringR) - uR * 0.32 * (1.0 - clamp(uAge * 1.6, 0.0, 0.9)));
  vec3 col = uC2 * ray;
  col = mix(col, uC1, rayIn);
  col = max(col, uC1 * ring);
  col = mix(col, uC0, disk);
  gl_FragColor = vec4(col * uAmp, 0.0);
}
`;

// ------------------------------------------------------------------------------------------------ ground ring
const GROUND_VS = /* glsl */`
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const GROUND_FS = /* glsl */`
uniform vec3 uCenter;
uniform float uTq, uDraw, uAmp, uS, uShockR, uShockW, uShockA, uSeaZ, uSpread;
uniform vec3 uC0, uC1, uC2, uC3;
varying vec3 vW;
${COMMON}
${COVER}
void main() {
  vec2 d = vW.xz - uCenter.xz;
  float r = length(d), a = atan(d.y, d.x);
  vec2 ca = vec2(cos(a), sin(a));
  float dr = uDraw;
  float n = fbm3(ca * 2.4 + vec2(dr * 0.37, dr * 0.21));
  float n2 = fbm3(ca * 3.3 + vec2(5.0 + dr * 0.29, 1.0));
  float rO = (22.0 + 8.0 * (n - 0.5)) * uS, rY = (15.0 + 6.0 * (n2 - 0.5)) * uS, rW = (8.5 + 4.0 * (n - 0.5)) * uS;
  float mO = cover(r - rO), mY = cover(r - rY), mW = cover(r - rW);
  float lw = 0.9 * uS;
  float mL = mO * (1.0 - cover(r - rO + lw));
  vec3 col = uC2 * mO * 0.55;
  col = mix(col, uC1 * 0.7, mY);
  col = mix(col, uC0 * 0.8, mW);
  col = mix(col, uC3, mL * (1.0 - mY));
  for (int k = 0; k < 3; k++) {
    float ph = fract(uTq * 0.85 + float(k) / 3.0);
    float rr = rO + ph * 46.0 * uSpread;
    float w = (1.4 - 1.0 * ph) * uS;
    col += uC1 * 0.75 * (1.0 - ph) * cover(abs(r - rr) - w) * (1.0 - mO);
  }
  float N = 72.0;
  float u = (a / 6.28318 + 0.5) * N, cell = floor(u);
  float on = step(0.5, h11(cell * 5.3 + dr * 0.61));
  float rc = rO + 6.0 + fract(h11(cell * 2.9) + uTq * (0.9 + 0.8 * h11(cell + 4.0))) * 50.0 * uSpread;
  float len = (5.0 + 7.0 * h11(cell + 8.0)) * uS;
  float tt = clamp(abs(r - rc) / len, 0.0, 1.0);
  float wd = abs(fract(u) - 0.5) / N * 6.28318 * r - 0.35 * uS * (1.0 - tt * tt);
  col += uC0 * 0.6 * on * cover(wd) * step(abs(r - rc), len) * (1.0 - smoothstep(0.6 * 50.0 * uSpread, 50.0 * uSpread, rc - rO));
  col += uC0 * uShockA * cover(abs(r - uShockR) - uShockW);
  col *= smoothstep(uSeaZ - 4.0, uSeaZ + 8.0, vW.z);
  gl_FragColor = vec4(col * uAmp, 0.0);
}
`;

// ------------------------------------------------------------------------------------------------ light pillar
const PILLAR_VS = /* glsl */`
varying vec3 vW, vN; varying vec2 vUv;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }
`;
const PILLAR_FS = /* glsl */`
uniform vec3 uCenter;
uniform float uTq, uDraw, uAmp, uH;
uniform vec3 uC0, uC1, uC2;
varying vec3 vW, vN; varying vec2 vUv;
${COMMON}
${COVER}
void main() {
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
  float f = 1.0 - abs(dot(N, V));
  float y = vW.y - uCenter.y;
  float hf = (0.18 + 0.82 * smoothstep(30.0, 95.0, y)) * exp(-max(y - 80.0, 0.0) / uH) * smoothstep(-2.0, 6.0, y);
  float st = vnoiseP(vec2(vUv.x * 28.0, y * 0.018 - uTq * 2.2), 28.0);
  float streak = step(0.72, st);
  float band2 = step(0.78, f), band1 = step(0.93, f);
  vec3 col = uC2 * 0.06 + uC1 * 0.28 * band2 + uC0 * 0.32 * band1 + uC1 * 0.16 * streak * (0.4 + band2);
  gl_FragColor = vec4(col * hf * uAmp, 0.0);
}
`;

// ------------------------------------------------------------------------------------------------ energy motes
const MOTE_VS = /* glsl */`
attribute float aSeed;
uniform vec3 uBase, uFlow, uAx, uAz;
uniform float uTq, uRad, uHgt, uLen, uAmp, uDraw;
varying vec2 vUv; varying float vA; varying float vTone;
${COMMON}
void main() {
  float s = aSeed;
  float h1 = h11(s * 1.13), h2 = h11(s * 2.71 + 3.0), h3 = h11(s * 3.97 + 7.0), h4 = h11(s * 5.11 + 1.0), h5 = h11(s * 6.37 + 9.0), h6 = h11(s * 7.79 + 2.0);
  float ph = fract(h1 + uTq * (0.32 + 0.45 * h2));
  float ang = h3 * 6.28318 + uTq * (0.25 + 0.3 * h6) * (h4 > 0.5 ? 1.0 : -1.0);
  float r = uRad * (0.3 + 0.85 * sqrt(h5));
  vec3 c = uBase + (uAx * cos(ang) + uAz * sin(ang)) * r + uFlow * (ph * uHgt);
  c += (uAx * (h11(s + uDraw * 1.7) - 0.5) + uAz * (h11(s + uDraw * 2.3) - 0.5)) * 0.6;
  vec3 toCam = normalize(cameraPosition - c);
  vec3 side = normalize(cross(uFlow, toCam));
  float w = (0.1 + 0.18 * h4) * (0.8 + 0.4 * uAmp);
  float len = uLen * (0.45 + 0.9 * h6);
  float fade = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.65, 1.0, ph));
  vA = fade * uAmp * step(0.45, h2 + 0.35 * uAmp);
  vTone = h3;
  vUv = uv;
  vec3 pos = c + side * position.x * w * 2.0 + uFlow * position.y * len;
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}
`;
const MOTE_FS = /* glsl */`
uniform vec3 uC0, uC1;
varying vec2 vUv; varying float vA; varying float vTone;
${COMMON}
${COVER}
void main() {
  vec2 q = abs(vUv - 0.5) * 2.0;
  float dia = q.x + q.y;
  float outer = cover(dia - 1.0), inner = cover(dia - 0.45);
  vec3 col = mix(uC1, uC0, inner) * outer;
  gl_FragColor = vec4(col * vA, 0.0);
}
`;

function premulMaterial(opts) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: opts.depthTest ?? true, side: opts.side ?? THREE.DoubleSide, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    ...opts.mat,
  });
}

// ------------------------------------------------------------------------------------------------ palettes (linear HDR)
const PAL = {
  pre: { core: [1.0, 1.0, 1.0, 3.0], mid: [1.0, 0.9, 0.42, 1.0], outer: [0.28, 0.76, 1.0, 0.72], line: [0.02, 0.28, 0.48, 0.5], spk1: [0.3, 0.8, 1.0, 1.8] },
  gold: { core: [1.0, 0.94, 0.74, 3.4], mid: [1.0, 0.62, 0.06, 1.1], outer: [1.0, 0.28, 0.02, 0.8], line: [0.5, 0.07, 0.0, 0.42], spk1: [0.45, 0.75, 1.0, 2.0] },
};
const mixPal = (key, g, target, k = 1) => {
  const a = PAL.pre[key], b = PAL.gold[key];
  const I = lerp(a[3], b[3], g) * k;
  return target.setRGB(lerp(a[0], b[0], g) * I, lerp(a[1], b[1], g) * I, lerp(a[2], b[2], g) * I);
};

export default class AuraB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'aura_b';
    ctx.scene.add(this.root);
    const C = () => new THREE.Color();

    const U = this.U = {
      uJ: { value: Array.from({ length: 12 }, () => new THREE.Vector2()) }, uBox: { value: new THREE.Vector4() },
      uSize: { value: new THREE.Vector2(1, 1) }, uOff: { value: new THREE.Vector2() },
      uTq: { value: 0 }, uDraw: { value: 0 }, uScale: { value: 1 }, uPx: { value: 0.05 }, uTrail: { value: 0 }, uTall: { value: 1 },
      uSpark: { value: 0 }, uStreak: { value: 0.35 }, uLine: { value: 0.5 }, uWash: { value: 1 },
      uC0: { value: C() }, uC1: { value: C() }, uC2: { value: C() }, uC3: { value: C() }, uSpk0: { value: C() }, uSpk1: { value: C() },
    };
    const quad = new THREE.PlaneGeometry(1, 1);
    this.back = new THREE.Mesh(quad, premulMaterial({ mat: { uniforms: U, vertexShader: QUAD_VS, fragmentShader: FLAME_FS } }));
    this.front = new THREE.Mesh(quad, premulMaterial({ mat: { uniforms: U, vertexShader: QUAD_VS, fragmentShader: FLAME_FS, defines: { FRONT: '' } } }));
    for (const m of [this.back, this.front]) { m.matrixAutoUpdate = false; m.frustumCulled = false; this.root.add(m); }
    this.back.renderOrder = 5; this.front.renderOrder = 7;

    this.UB = { uSize: { value: new THREE.Vector2(1, 1) }, uAge: { value: 0 }, uAmp: { value: 0 }, uDraw: { value: 0 }, uR: { value: 12 }, uC0: { value: C() }, uC1: { value: C() }, uC2: { value: C() } };
    this.burst = new THREE.Mesh(quad, premulMaterial({ depthTest: false, mat: { uniforms: this.UB, vertexShader: QUAD_VS, fragmentShader: BURST_FS } }));
    this.burst.matrixAutoUpdate = false; this.burst.frustumCulled = false; this.burst.renderOrder = 20; this.root.add(this.burst);

    this.UG = {
      uCenter: { value: V3() }, uTq: { value: 0 }, uDraw: { value: 0 }, uAmp: { value: 0 }, uS: { value: 1 }, uSpread: { value: 1 },
      uShockR: { value: 0 }, uShockW: { value: 1 }, uShockA: { value: 0 }, uSeaZ: { value: LAYOUT.promenade.z0 + 2 },
      uC0: { value: C() }, uC1: { value: C() }, uC2: { value: C() }, uC3: { value: C() },
    };
    const gg = new THREE.PlaneGeometry(1, 1); gg.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(gg, premulMaterial({ side: THREE.FrontSide, mat: { uniforms: this.UG, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } }));
    this.ground.frustumCulled = false; this.ground.renderOrder = 3; this.root.add(this.ground);

    this.UP = { uCenter: { value: V3() }, uTq: { value: 0 }, uDraw: { value: 0 }, uAmp: { value: 0 }, uH: { value: 140 }, uC0: { value: C() }, uC1: { value: C() }, uC2: { value: C() } };
    const pg = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true); pg.translate(0, 0.5, 0);
    this.pillar = new THREE.Mesh(pg, premulMaterial({ mat: { uniforms: this.UP, vertexShader: PILLAR_VS, fragmentShader: PILLAR_FS } }));
    this.pillar.frustumCulled = false; this.pillar.renderOrder = 4; this.root.add(this.pillar);

    const NM = 260;
    const mg = new THREE.InstancedBufferGeometry();
    const pq = new THREE.PlaneGeometry(1, 1);
    mg.index = pq.index; mg.setAttribute('position', pq.attributes.position); mg.setAttribute('uv', pq.attributes.uv);
    const seeds = new Float32Array(NM); for (let i = 0; i < NM; i++) seeds[i] = i + 1;
    mg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1)); mg.instanceCount = NM;
    this.UM = { uBase: { value: V3() }, uFlow: { value: V3(0, 1, 0) }, uAx: { value: V3(1, 0, 0) }, uAz: { value: V3(0, 0, 1) }, uTq: { value: 0 }, uDraw: { value: 0 }, uRad: { value: 40 }, uHgt: { value: 110 }, uLen: { value: 7 }, uAmp: { value: 0 }, uC0: { value: C() }, uC1: { value: C() } };
    this.motes = new THREE.Mesh(mg, premulMaterial({ mat: { uniforms: this.UM, vertexShader: MOTE_VS, fragmentShader: MOTE_FS } }));
    this.motes.frustumCulled = false; this.motes.renderOrder = 8; this.root.add(this.motes);

    const NP = this.NP = 170;
    const rg = new THREE.IcosahedronGeometry(1, 1);
    {
      const p = rg.attributes.position, v = V3();
      const key = (x, y, z) => `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;
      const disp = new Map();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); const k = key(v.x, v.y, v.z);
        if (!disp.has(k)) disp.set(k, 0.72 + 0.45 * hash(disp.size * 3.17 + 0.5));
        const s = disp.get(k); p.setXYZ(i, v.x * s * 1.15, v.y * s * 0.8, v.z * s);
      }
      rg.computeVertexNormals(); smoothOutlineNormals(rg);
    }
    this.rockMat = toonMaterial({ color: 0xffffff, steps: 3, rim: 0xffc060, rimStrength: 1.2, ambient: 2.4, term: 0.25 });
    this.rocks = new THREE.InstancedMesh(rg, this.rockMat, NP);
    this.rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const rc = new THREE.Color();
    for (let i = 0; i < NP; i++) {
      const h = hash(i * 7.31 + 2.0), g = 0.32 + 0.3 * hash(i * 3.3 + 1.0);
      rc.setRGB(g * (1.0 + 0.18 * h), g * (0.92 + 0.08 * h), g * (0.82 - 0.05 * h)).convertSRGBToLinear();
      this.rocks.setColorAt(i, rc);
    }
    this.rocks.castShadow = true; this.rocks.receiveShadow = false; this.rocks.frustumCulled = false;
    outline(this.rocks, { px: 2.0, color: 0x1c1424 });
    this.root.add(this.rocks);
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = V3(); this._p = V3();

    this.light = new THREE.PointLight(0xffc860, 0, 420, 1.0);
    this.root.add(this.light);

    this._j = Array.from({ length: 12 }, () => V3());
    this._tmp = V3(); this._f = V3(); this._r = V3(); this._u = V3(); this._c = V3(); this._o = V3(); this._fw = V3();
  }

  update(t, S) {
    const ctx = this.ctx, cam = ctx.camera;
    const live = t >= T.roar - 0.2 && t < T.splash + 0.2;
    this.root.visible = this.root.visible && live;
    this.light.intensity = 0;
    if (!live) return;

    const n = Math.round(t * FPS);
    const draw = Math.floor((n * DRAW_FPS) / FPS + 1e-6);
    const tq = draw / DRAW_FPS;
    const tf = n / FPS;

    const ape = ctx.get('ape');
    if (!ape) { this.root.visible = false; return; }
    if (!ctx.film?.mods?.ape) ape.update?.(t, S);
    const B = ape.bounds();

    const hit = S.hit;
    const pre = smooth(T.roar, T.auraIgnite, t);
    const ignite = smooth(T.auraIgnite - 0.06, T.auraIgnite + 0.1, tf);
    const pw = clamp(S.power);
    const pwr = hit >= 0 ? 1 : pw;
    const life = hit < 0 ? 1 : 1 - smooth(0.85, 1.5, hit);
    const sputter = hit < 0 ? 1 : (hash(draw * 1.37 + 0.2) < 0.18 + 0.55 * clamp(hit / 1.4) ? 0.25 + 0.3 * hash(draw * 2.1) : 0.85 + 0.15 * hash(draw * 3.3));
    const gold = clamp(S.gold > 0 ? Math.max(S.gold, t >= T.gold ? smooth(T.gold - 0.05, T.gold + 0.05, tf) : 0) : 0);
    const gf = t >= T.gold ? Math.exp(-(tf - T.gold) * 5) : 0;
    const erupt = pulse(tf - T.auraIgnite, 0.18) * (tf >= T.auraIgnite ? 1 : 0);
    const A = ignite * life * sputter;
    const scale = (0.66 + 0.55 * pwr) * (1 + 0.28 * erupt + 0.16 * gf) * (0.85 + 0.15 * life);
    const trail = hit >= 0 ? smooth(0.0, 0.25, hit) : 0;

    const flow = this._fw.copy(UP);
    if (S.flying && hit >= 0) {
      const u = Math.min(1, S.fly), du = 0.004;
      const a = apeFlight(Math.max(0, u - du)).pos, b = apeFlight(Math.min(1, u + du)).pos;
      const vel = this._tmp.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (vel.lengthSq() > 1e-6) flow.lerp(vel.normalize().negate(), trail).normalize();
    }

    const C = cam.position, center = this._c.copy(B.center);
    const f = this._f.subVectors(center, C); const D = f.length(); f.divideScalar(D);
    const U = this._u.copy(flow).addScaledVector(f, -flow.dot(f));
    if (U.lengthSq() < 1e-6) U.set(0, 1, 0).addScaledVector(f, -f.y);
    U.normalize();
    const R = this._r.crossVectors(f, U).normalize();
    const proj = (w, out) => {
      const v = this._tmp.subVectors(w, C); const dd = Math.max(1e-3, v.dot(f));
      v.multiplyScalar(D / dd).add(C).sub(center);
      return out.set(v.dot(R), v.dot(U));
    };
    const J = this._j;
    const names = ['head', 'hairTop', 'chest', null, 'shoulderL', 'shoulderR', 'handL', 'handR', null, null, 'footL', 'footR'];
    for (let i = 0; i < 12; i++) if (names[i]) ape.joint(names[i], J[i]);
    const feet = this._o.addVectors(J[10], J[11]).multiplyScalar(0.5);
    J[3].copy(J[2]).lerp(feet, 0.45);
    J[8].copy(J[3]).addScaledVector(this._tmp.subVectors(J[10], feet), 0.7);
    J[9].copy(J[3]).addScaledVector(this._tmp.subVectors(J[11], feet), 0.7);
    const uJ = this.U.uJ.value;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 12; i++) {
      proj(J[i], uJ[i]);
      x0 = Math.min(x0, uJ[i].x); x1 = Math.max(x1, uJ[i].x); y0 = Math.min(y0, uJ[i].y); y1 = Math.max(y1, uJ[i].y);
    }
    this.U.uBox.value.set(x0, y0, x1, y1);
    const tall = 1 + 0.35 * gold;
    const Lsm = (48 + 20) * scale * tall * (1 + 3.0 * trail);
    const mg = 18 * scale + 12;
    const qx0 = x0 - mg, qx1 = x1 + mg, qy0 = y0 - mg * 0.8, qy1 = y1 + mg + Lsm * 0.75;
    this.U.uSize.value.set(qx1 - qx0, qy1 - qy0);
    this.U.uOff.value.set((qx0 + qx1) / 2, (qy0 + qy1) / 2);
    const fwd = V3(0, 0, -1).applyQuaternion(cam.quaternion);
    const Dz = Math.max(1, center.clone().sub(C).dot(fwd));
    this.U.uPx.value = (2 * Dz * Math.tan((cam.fov * Math.PI) / 360)) / ctx.H;

    const place = (mesh, push) => {
      const k = (D + push) / D;
      const cx = this.U.uOff.value.x, cy = this.U.uOff.value.y;
      const pos = center.clone().addScaledVector(R, cx).addScaledVector(U, cy).sub(C).multiplyScalar(k).add(C);
      const sx = R.clone().multiplyScalar(this.U.uSize.value.x * k), sy = U.clone().multiplyScalar(this.U.uSize.value.y * k), sz = f.clone().negate();
      mesh.matrix.makeBasis(sx, sy, sz).setPosition(pos); mesh.matrixWorldNeedsUpdate = true;
    };
    const Rb = B.radius ?? 30;
    place(this.back, Rb * 0.12);
    place(this.front, -Math.min(Rb * 0.5, D * 0.5));

    const fu = this.U;
    fu.uTq.value = tq; fu.uDraw.value = draw; fu.uScale.value = scale; fu.uTrail.value = trail; fu.uTall.value = tall;
    fu.uSpark.value = (0.35 * pre + 0.45 * pw + 0.4 * gold) * (hit >= 0 ? 0.6 * life : 1);
    fu.uStreak.value = 0.25 + 0.25 * pw;
    fu.uLine.value = 0.68;
    const k = A;
    mixPal('core', gold, fu.uC0.value, k * (1 + 0.3 * gf)); mixPal('mid', gold, fu.uC1.value, k * (1 + 0.25 * gf));
    mixPal('outer', gold, fu.uC2.value, k * (1 + 0.2 * gf)); mixPal('line', gold, fu.uC3.value, k);
    fu.uSpk0.value.setRGB(6, 6.5, 7).multiplyScalar(Math.max(pre, A));
    mixPal('spk1', gold, fu.uSpk1.value, Math.max(pre, A));
    this.back.visible = A > 0.002; this.front.visible = A > 0.002 || pre > 0.01;

    const age = tf - T.gold;
    const ageQ = Math.floor(Math.max(0, age) * 15) / 15;
    const bAmp = age >= 0 && age < 0.5 ? Math.exp(-age * 6.5) * (1 - smooth(0.3, 0.5, age)) : 0;
    this.burst.visible = bAmp > 0.01 && hit < 0;
    if (this.burst.visible) {
      const chest = ape.joint('chest', V3());
      const fb = chest.clone().sub(C); const Db = fb.length(); fb.divideScalar(Db);
      const Ub = UP.clone().addScaledVector(fb, -fb.y).normalize(), Rbv = new THREE.Vector3().crossVectors(fb, Ub).normalize();
      const size = 420;
      this.burst.matrix.makeBasis(Rbv.multiplyScalar(size), Ub.multiplyScalar(size), fb.clone().negate()).setPosition(chest.clone().addScaledVector(fb, -Rb * 0.6));
      this.burst.matrixWorldNeedsUpdate = true;
      const ub = this.UB; ub.uSize.value.set(size, size); ub.uAge.value = ageQ; ub.uAmp.value = bAmp; ub.uDraw.value = draw; ub.uR.value = 11;
      mixPal('core', 1, ub.uC0.value, 1.4); mixPal('mid', 1, ub.uC1.value, 1.2); mixPal('outer', 1, ub.uC2.value, 1.4);
    }

    const base = LAYOUT.ape;
    const stand = hit < 0 ? 1 : 1 - smooth(0.0, 0.35, hit);
    const gA = Math.max(0.35 * pre, ignite * (0.55 + 0.45 * pw)) * stand;
    this.ground.visible = gA > 0.002;
    if (this.ground.visible) {
      const ug = this.UG, gs = 0.75 + 0.35 * pwr + 0.3 * gf;
      this.ground.position.set(feet.x, base[1] + 0.25, feet.z); this.ground.scale.set(260, 1, 260); this.ground.updateMatrix();
      ug.uCenter.value.set(feet.x, 0, feet.z); ug.uTq.value = tq; ug.uDraw.value = draw; ug.uAmp.value = gA; ug.uS.value = gs * (0.6 + 0.4 * ignite);
      ug.uSpread.value = 0.8 + 0.6 * pw;
      const e0 = tf - T.auraIgnite, e1 = tf - T.gold;
      let sr = 0, sw = 1, sa = 0;
      if (e1 >= 0 && e1 < 1.2) { sr = 22 + 160 * (1 - Math.exp(-e1 * 3.2)); sw = 2.2 * (1 - e1 / 1.2) + 0.4; sa = 0.9 * (1 - e1 / 1.2); }
      else if (e0 >= 0 && e0 < 1.0) { sr = 18 + 90 * (1 - Math.exp(-e0 * 3.5)); sw = 1.4 * (1 - e0) + 0.35; sa = 0.6 * (1 - e0); }
      ug.uShockR.value = sr; ug.uShockW.value = sw; ug.uShockA.value = sa;
      mixPal('core', gold, ug.uC0.value); mixPal('mid', gold, ug.uC1.value); mixPal('outer', gold, ug.uC2.value); mixPal('line', gold, ug.uC3.value, 0.6);
    }
    const pA = ignite * (0.35 + 0.65 * pw) * stand * (1 + 1.2 * gf);
    this.pillar.visible = pA > 0.002;
    if (this.pillar.visible) {
      const r = (20 + 7 * pw + 8 * gf) * (0.9 + 0.1 * ignite);
      this.pillar.position.set(feet.x, base[1], feet.z); this.pillar.scale.set(r, 380, r); this.pillar.updateMatrix();
      const up = this.UP; up.uCenter.value.set(feet.x, base[1], feet.z); up.uTq.value = tq; up.uDraw.value = draw; up.uAmp.value = pA; up.uH.value = 120 + 160 * pw;
      mixPal('core', gold, up.uC0.value); mixPal('mid', gold, up.uC1.value); mixPal('outer', gold, up.uC2.value);
    }

    const mA = Math.max(0.25 * pre, A) * (hit >= 0 ? life : 1);
    this.motes.visible = mA > 0.002;
    if (this.motes.visible) {
      const um = this.UM;
      const baseP = hit >= 0 ? center : feet;
      um.uBase.value.copy(baseP).addScaledVector(flow, hit >= 0 ? -10 : 0);
      um.uFlow.value.copy(flow);
      const ax = Math.abs(flow.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0);
      um.uAx.value.crossVectors(flow, ax).normalize(); um.uAz.value.crossVectors(flow, um.uAx.value).normalize();
      um.uTq.value = tq; um.uDraw.value = draw; um.uAmp.value = mA;
      um.uRad.value = (hit >= 0 ? 20 : 30) * (0.8 + 0.3 * pwr); um.uHgt.value = (hit >= 0 ? 150 : 100) * (0.7 + 0.4 * pwr); um.uLen.value = 3.0 + 2.5 * pw + 8 * trail;
      mixPal('core', gold, um.uC0.value, 1.0); mixPal('mid', gold, um.uC1.value, 0.9);
    }

    this.updateRocks(t, tq, draw, S);

    const lA = Math.max(0.2 * pre, A) * (0.5 + 0.5 * pw);
    const lp = hit >= 0 ? center : V3(feet.x, 22, feet.z - 24);          // behind him: lights the plaza and rims him, never flattens him
    this.light.position.copy(lp);
    mixPal('mid', gold, this.light.color, 1).multiplyScalar(1 / Math.max(1e-3, lerp(PAL.pre.mid[3], PAL.gold.mid[3], gold)));
    this.light.intensity = (70 * lA + 320 * gf * (hit < 0 ? 1 : 0)) * (hit >= 0 ? life : 1);
  }

  updateRocks(t, tq, draw, S) {
    const show = t >= 4.4;
    this.rocks.visible = show;
    if (!show) return;
    const m = this._m4, q = this._q, e = this._e, s = this._s, p = this._p;
    const cx = LAYOUT.ape[0], cz = LAYOUT.ape[2];
    const hitT = T.hit;
    const before = t < hitT;
    const tt = before ? t : hitT, tqq = before ? tq : Math.floor(hitT * DRAW_FPS) / DRAW_FPS;
    const pwr = before ? clamp(S.power) : 1;
    const twitch = smooth(T.roar, T.auraIgnite, tt);
    const gfx = tt >= T.gold ? Math.exp(-(tt - T.gold) * 2.2) * (1 - Math.exp(-(tt - T.gold) * 12)) : 0;
    const er = tt >= T.auraIgnite ? Math.exp(-(tt - T.auraIgnite) * 3) * (1 - Math.exp(-(tt - T.auraIgnite) * 14)) : 0;
    for (let i = 0; i < this.NP; i++) {
      const h1 = hash(i * 1.31 + 0.1), h2 = hash(i * 2.17 + 3.3), h3 = hash(i * 3.71 + 5.9), h4 = hash(i * 4.43 + 1.7);
      const h5 = hash(i * 5.97 + 8.1), h6 = hash(i * 6.61 + 2.4), h7 = hash(i * 7.93 + 6.6), h8 = hash(i * 8.37 + 4.2);
      const size = 0.45 + 2.6 * Math.pow(h4, 3.2);
      const start = T.auraIgnite + 0.05 + 2.2 * h5 * h5;
      const lift = smooth(start, start + 1.3 + 1.2 * h6, tt);
      const ang = h1 * Math.PI * 2 + tqq * 0.05 * (h2 - 0.5) * (1 + pwr);
      const r = 13 + 36 * Math.pow(h3, 0.75) + 7 * er + 9 * gfx * h2;
      const hov = (2.5 + 26 * h7 * h7 + 8 * h8) * (0.45 + 0.55 * pwr);
      const bob = Math.sin(tqq * (1.1 + h2) + h8 * 6.28) * 0.9 * lift;
      const qv = before ? (hash(i * 9.1 + draw * 1.37) - 0.5) * (0.12 + 0.35 * pwr) * twitch : 0;
      let y = size * 0.5 + lift * hov + bob + qv + 10 * gfx * h7;
      if (!before) {
        const tau = t - hitT - 0.08 * hash(i * 3.9);
        if (tau > 0) y = Math.max(size * 0.45, y - 4.9 * tau * tau * 1.6);
      }
      p.set(cx + Math.cos(ang) * r, y, cz + Math.sin(ang) * r * 0.85);
      const spin = lift * (tqq * (0.3 + 0.9 * h6) * (h1 > 0.5 ? 1 : -1));
      e.set(h1 * 6.28 + spin, h2 * 6.28 + spin * 0.7, h3 * 6.28);
      q.setFromEuler(e);
      s.set(size * (0.8 + 0.5 * h6), size * (0.6 + 0.4 * h2), size * (0.8 + 0.4 * h3));
      m.compose(p, q, s);
      this.rocks.setMatrixAt(i, m);
    }
    this.rocks.instanceMatrix.needsUpdate = true;
  }
}