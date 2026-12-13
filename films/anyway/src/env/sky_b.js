// sky_b — DIRECTION B: a photographic magic-hour sky, graded into an anime palette, with painted cumulus on top.
//
//  base   Poly Haven CC0 HDRI "citrus_orchard_road_puresky" (4k): baked ONCE at init into a mipmapped half-float equirect,
//         yawed so its sun sits on story.light().sunDir and its sun clamped (no blow-out in the mips).
//  grade  per pixel: the photo's clouds are separated from its sky by local contrast (fine vs. mip-blurred luminance) and
//         blueness; the photo's own sky gradient is thrown away and replaced by a clean painted one (deep violet-blue
//         zenith → periwinkle → lavender → pink → hot gold horizon toward the sun, a pink belt over a blue earth shadow
//         inland); the clouds are re-lit with cel bands: hot gold/orange/pink on the lit side, lavender-blue in shadow,
//         gold silver linings near the sun. Bicubic sampling + fwidth-limited thresholds keep the edges crisp.
//  paint  four sculpted towering cumulus (2.5D lobes on the dome: per-lobe sphere normals, cel bands, crease occlusion,
//         cauliflower edges), the hero one rising behind the ape; high cirrus streaks on a 9 km plane; sun disc + glow.
//  power  a cloud vortex above the ape (funnel from y≈820 at the eye to ≈400 at r≈1100, centre (0,·,30)) forms with
//         S.power, spirals with t, a gold eye with S.gold, lightning flicker with S.flash.
//  env    this.envMap = PMREM of the graded sky (no vortex, sun disc left out), computed once at init.
// Deterministic: a pure function of t and S. The dome is a sphere around whatever camera renders it (the sea's mirrored
// camera too), drawn first with no depth test/write, so it never clips the 20 km sea.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { hash } from '../story.js';

const HDRI = 'citrus_orchard_road_puresky';
const MAX_PUFFS = 160;

// ---------------------------------------------------------------- shared GLSL
const COMMON = /* glsl */`
#define PI 3.14159265359
uniform sampler2D tBase;
uniform vec2 baseRes;
uniform float hdriGain, hasBase;
uniform vec3 sunDir;
uniform float uTime, power, gold, flash, envMode, dbg;
uniform vec3 flashCol;
uniform vec4 puffs[${MAX_PUFFS}];
uniform vec4 towerA[4];      // az frame: (cos az, sin az, puff start, puff count)
uniform vec4 towerB[4];      // bbox in tangent units: (x0, x1, y0, y1)
uniform vec4 towerC[4];      // (haze, warmth, seed, light-behind)
uniform vec4 towerD[4];      // (W, H, seed, 0)
uniform vec3 vortexC;

float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float h11(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float fbm3(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float n1(float x) { float i = floor(x), f = fract(x); return mix(h11(i), h11(i + 1.0), f * f * (3.0 - 2.0 * f)); }

vec2 dirToUv(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
vec4 cubicW(float v) { vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v; vec4 s = n * n * n; float x = s.x; float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x; float w = 6.0 - x - y - z; return vec4(x, y, z, w) * (1.0 / 6.0); }
vec3 bicubic(sampler2D t, vec2 uv, vec2 res, float lod) {
  uv = uv * res - 0.5; vec2 f = fract(uv); uv -= f;
  vec4 xc = cubicW(f.x), yc = cubicW(f.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw) / s) / res.xxyy;
  vec3 s0 = textureLod(t, o.xz, lod).rgb, s1 = textureLod(t, o.yz, lod).rgb, s2 = textureLod(t, o.xw, lod).rgb, s3 = textureLod(t, o.yw, lod).rgb;
  float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w);
  return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
}

// ---- the clean painted gradient (linear HDR, before post's tone curve) ----
vec3 skyGradient(vec3 d) {
  float y = d.y;
  float e = max(y, 0.0);
  vec2 hz = normalize(vec2(d.x, d.z) + 1e-5), hs = normalize(vec2(sunDir.x, sunDir.z));
  float az = dot(hz, hs);                         // 1 toward the sun, -1 away
  float sunSide = 0.5 + 0.5 * az;
  float ss2 = sunSide * sunSide, ss4 = ss2 * ss2;
  // vertical ramp (elevation in "tan-ish" units)
  vec3 zen = vec3(0.026, 0.040, 0.175);
  vec3 hi = vec3(0.060, 0.092, 0.330);
  vec3 mid = vec3(0.150, 0.150, 0.450);
  vec3 lowS = vec3(0.95, 0.42, 0.40);             // sun side pink-coral
  vec3 lowA = vec3(0.62, 0.38, 0.56);             // anti-sun: pink belt
  vec3 low = mix(lowA, lowS, ss2);
  vec3 c = mix(hi, zen, smoothstep(0.45, 1.0, e));
  c = mix(mid, c, smoothstep(0.08, 0.42, e));
  c = mix(low, c, smoothstep(0.010, 0.11 + 0.05 * ss2, e));
  // the horizon band: hot gold-orange toward the sun, a cool earth shadow away from it
  vec3 hotS = vec3(2.30, 1.05, 0.40);
  vec3 earth = vec3(0.30, 0.28, 0.48);
  float band = exp(-e / (0.035 + 0.03 * ss2));
  c = mix(c, hotS, band * ss4 * 0.95);
  c = mix(c, earth, exp(-e / 0.018) * (1.0 - ss2) * 0.55);
  // the sun's glow
  float cs = dot(d, sunDir);
  float a2 = max(0.0, 2.0 * (1.0 - cs));          // ~ angle^2
  c += vec3(1.30, 0.62, 0.26) * exp(-a2 / 0.09) * 1.2;
  c += vec3(2.60, 1.45, 0.62) * exp(-a2 / 0.012) * 1.4;
  c += vec3(4.0, 2.6, 1.4) * exp(-a2 / 0.0018) * 1.6;
  // a warm wash along the whole low sky toward the sun
  c += vec3(0.55, 0.20, 0.10) * exp(-e / 0.10) * ss4;
  return c;
}

// ---- the photo base, separated into sky and clouds, re-lit in the anime palette ----
vec3 gradeHdri(vec3 d, vec3 g, vec2 uv, float lod) {
  vec3 Hf = bicubic(tBase, uv, baseRes, max(lod, 0.0) + 1.5) * hdriGain;
  vec3 Hb = bicubic(tBase, uv, baseRes / 32.0, 5.0) * hdriGain;
  float lf = lum(Hf) + 1e-4, lb = lum(Hb) + 1e-4;
  float r = log2(lf / lb);                                    // local contrast: + brighter than its surroundings
  float blue = (Hf.b - Hf.r) / (Hf.r + Hf.g + Hf.b + 1e-4);   // clear sky is blue, clouds are grey/warm
  float blueB = (Hb.b - Hb.r) / (Hb.r + Hb.g + Hb.b + 1e-4);
  float e = max(d.y, 0.0);
  float cs = dot(d, sunDir);
  float sunNear = smoothstep(0.80, 0.995, cs);
  vec2 hz = normalize(vec2(d.x, d.z) + 1e-5), hs = normalize(vec2(sunDir.x, sunDir.z));
  float sunSide = 0.5 + 0.5 * dot(hz, hs);
  // cloudiness: less blue than a clear sky would be at this height, or brighter than the neighbourhood
  float clearBlue = mix(0.05, 0.22, smoothstep(0.02, 0.35, e));
  float cl = (clearBlue - blue) * 7.0 + r * 1.2 + (blueB - blue) * 3.0;
  float w = max(fwidth(cl) * 1.5, 0.10);
  float cover = smoothstep(0.78 - w, 0.78 + w, cl);
  float core = smoothstep(1.2 - w, 1.2 + w, cl);
  cover *= smoothstep(0.0, 0.035, e) * (1.0 - 0.5 * smoothstep(0.45, 0.9, e));
  cover *= 1.0 - 0.8 * smoothstep(0.82, 0.985, cs);                // the photo's clamped sun leaves contours: let the painted glow own it
  // lighting from the photo itself: brighter than surroundings = lit
  float lit = r * 1.4 + 0.25 * sunSide - 0.15;
  float lw = max(fwidth(lit) * 0.8, 0.03);
  float b1 = smoothstep(-0.10 - lw, -0.10 + lw, lit);
  float b2 = smoothstep(0.70 - lw * 2.0, 0.70 + lw * 2.0, lit);
  // palette varies with height and with the sun's direction
  vec3 shadowC = mix(vec3(0.34, 0.26, 0.52), vec3(0.12, 0.14, 0.40), smoothstep(0.05, 0.45, e));
  shadowC = mix(shadowC, vec3(0.42, 0.24, 0.40), sunSide * sunSide * (1.0 - smoothstep(0.0, 0.25, e)));
  vec3 midC = mix(vec3(0.62, 0.36, 0.58), vec3(1.0, 0.45, 0.44), sunSide * sunSide * (1.0 - smoothstep(0.03, 0.2, e)));
  midC = mix(midC, vec3(0.30, 0.28, 0.60), smoothstep(0.12, 0.6, e) * 0.85);
  vec3 litC = mix(vec3(1.25, 0.58, 0.64), vec3(2.4, 1.15, 0.52), sunSide * sunSide * sunSide * (1.0 - smoothstep(0.05, 0.3, e)));
  litC = mix(litC, vec3(0.95, 0.55, 0.78), smoothstep(0.15, 0.7, e) * 0.7);
  vec3 cc = mix(shadowC, midC, b1);
  cc = mix(cc, litC, b2);
  // keep a little of the photo's tonal life inside the cloud
  vec3 H0 = bicubic(tBase, uv, baseRes, max(lod, 0.0)) * hdriGain;
  float det = log2((lum(H0) + 1e-4) / lf);
  cc *= exp2(clamp(r, -1.5, 1.5) * 0.55 + clamp(det, -1.0, 1.0) * 0.7);
  // silver linings near the sun: thin cloud edges glow
  float edge = cover * (1.0 - core);
  cc += vec3(2.2, 1.3, 0.6) * edge * sunNear * sunNear * 0.15;
  return mix(g, cc, cover * mix(0.85, 0.55, smoothstep(0.3, 0.8, e)));
}

// ---- painted towering cumulus: 2.5D lobes on the dome ----
vec4 towers(vec3 d, out float towerMask) {
  vec3 col = vec3(0.0); float acc = 0.0;
  towerMask = 0.0;
  for (int ti = 0; ti < 4; ti++) {
    vec4 A = towerA[ti];
    if (A.w < 0.5) continue;
    vec3 F = vec3(A.y, 0.0, -A.x), E = vec3(A.x, 0.0, A.y);
    float fz = dot(d, F);
    if (fz < 0.3) continue;
    vec2 P = vec2(dot(d, E), d.y) / fz;
    vec4 B = towerB[ti];
    if (P.x < B.x || P.x > B.y || P.y < B.z || P.y > B.w) continue;
    vec4 C = towerC[ti];
    // find the front-most lobe covering P (later = in front)
    int start = int(A.z), cnt = int(A.w);
    int front = -1; float fcov = 0.0; vec2 fl = vec2(0.0); float fr = 1.0;
    float pw = fwidth(P.y) + fwidth(P.x);
    for (int i = 0; i < ${MAX_PUFFS}; i++) {
      if (i >= cnt) break;
      vec4 pf = puffs[start + i];
      vec2 q = P - pf.xy;
      float dist = length(q);
      if (dist > pf.z * 1.25) continue;
      float ang = atan(q.y, q.x);
      float re = pf.z * (1.0 + 0.045 * (n1(ang * 4.0 + pf.w * 17.0) - 0.5) * 2.0 + 0.012 * (n1(ang * 9.0 + pf.w * 5.0) - 0.5) * 2.0);
      float cv = smoothstep(pw, -pw, dist - re);
      if (cv > 0.0) { front = i; fcov = max(fcov, cv); fl = q / re; fr = re; }
    }
    if (front < 0) continue;
    // contact shadow: darken just under lobes that sit in front of the front one
    float occ = 0.0;
    for (int i = 0; i < ${MAX_PUFFS}; i++) {
      if (i >= cnt) break;
      if (i <= front) continue;
      vec4 pf = puffs[start + i];
      vec2 q = P - pf.xy;
      float dd = length(q) - pf.z;
      if (dd > pf.z * 0.6) continue;
      float below = smoothstep(0.35, -0.5, q.y / pf.z);        // mostly underneath the overhanging lobe
      occ = max(occ, below * (1.0 - smoothstep(0.0, pf.z * 0.55, dd)));
    }
    // normal: the whole tower's rounded body + the lobe's own bulge
    vec4 D = towerD[ti];
    float v = clamp(P.y / D.y, 0.0, 1.0);
    float halfW = D.x * 0.5 * (0.5 + 0.5 * pow(1.0 - v, 1.1));
    float lean = D.x * 0.10 * sin(v * 2.0 + D.z * 1.7) * v;
    float tx = clamp((P.x - lean) / halfW, -1.0, 1.0);
    float ty = smoothstep(0.70, 1.0, v);
    vec3 tN = normalize(vec3(tx, ty * 1.3 - 0.15, sqrt(max(0.0, 1.0 - tx * tx)) + 0.2));
    float rr = dot(fl, fl);
    vec3 lN = vec3(fl, sqrt(max(0.0, 1.0 - min(rr, 1.0))));
    vec3 n = normalize(tN * 0.85 + lN * 0.6);
    // sun in the tower frame (x right, y up, z toward the viewer), from the side and a little below
    vec3 S = vec3(dot(sunDir, E), sunDir.y, -dot(sunDir, F));
    vec3 Lt = normalize(vec3(S.x * 1.6, -0.12, S.z * C.w));
    float sh = dot(n, Lt) + 0.10 * (fbm3(P * 30.0 + C.z) - 0.5) * 2.0;
    float w = max(fwidth(sh) * 0.9, 0.02);
    float soft = smoothstep(-0.55, 0.20, sh);
    float b2 = smoothstep(0.22 - w, 0.22 + w, sh);
    float b3 = smoothstep(0.62 - w, 0.62 + w, sh);
    float warm = C.y;
    vec3 shadowC = mix(vec3(0.30, 0.26, 0.56), vec3(0.19, 0.21, 0.54), v);
    shadowC = mix(shadowC, vec3(0.14, 0.18, 0.50), smoothstep(0.2, 0.9, n.y) * 0.5);
    vec3 midC = mix(vec3(0.62, 0.40, 0.68), vec3(0.95, 0.48, 0.58), warm);
    vec3 litC = mix(vec3(1.30, 0.62, 0.66), vec3(1.95, 0.90, 0.54), warm);
    vec3 hotC = mix(vec3(1.9, 1.0, 0.80), vec3(3.0, 1.6, 0.72), warm);
    vec3 c = mix(shadowC, midC, soft * 0.75);
    c = mix(c, litC, b2);
    c = mix(c, hotC, b3);
    // each lobe rounds off toward its rim on the side away from the light
    float rim = smoothstep(0.55, 1.0, sqrt(min(rr, 1.0)));
    c *= 1.0 - 0.22 * rim * (1.0 - b2) * smoothstep(-0.2, 0.6, -dot(fl, normalize(Lt.xy + 1e-4)));
    c += vec3(0.30, 0.10, 0.03) * pow(1.0 - v, 2.0) * warm * (1.0 - b2);
    c = mix(c, vec3(0.12, 0.11, 0.28), occ * 0.7);
    // atmospheric haze toward the base
    vec3 hz = skyGradient(normalize(vec3(d.x, max(d.y, 0.004), d.z)));
    float haze = C.x * exp(-max(P.y, 0.0) / 0.09) + 0.06;
    c = mix(c, hz, clamp(haze, 0.0, 0.85));
    float cov = fcov * smoothstep(-0.005, 0.02, P.y);
    col = mix(col, c, cov * (1.0 - acc));
    acc = acc + cov * (1.0 - acc);
  }
  towerMask = acc;
  return vec4(col, acc);
}

// ---- high cirrus on a 9 km plane ----
vec4 cirrus(vec3 d) {
  if (d.y < 0.015) return vec4(0.0);
  vec2 p = d.xz * (9000.0 / d.y);
  mat2 R = mat2(0.94, 0.34, -0.34, 0.94);
  vec2 q = R * p;
  float f = fbm(vec2(q.x / 7000.0, q.y / 1600.0) + 3.1);
  float g = fbm(vec2(q.x / 2200.0, q.y / 520.0) + 7.7);
  float den = smoothstep(0.66, 0.86, f * 0.8 + g * 0.4);
  den *= smoothstep(0.015, 0.12, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
  float cs = dot(d, sunDir);
  vec2 hz = normalize(vec2(d.x, d.z) + 1e-5), hs = normalize(vec2(sunDir.x, sunDir.z));
  float sunSide = 0.5 + 0.5 * dot(hz, hs);
  vec3 c = mix(vec3(0.95, 0.52, 0.72), vec3(2.2, 1.15, 0.55), pow(sunSide, 3.0));
  c = mix(c, vec3(0.55, 0.45, 0.85), smoothstep(0.25, 0.8, d.y) * 0.6);
  return vec4(c, den * 0.55);
}

// ---- the power-up vortex above the ape ----
vec4 vortex(vec3 d, vec3 ro, out vec3 glow) {
  glow = vec3(0.0);
  if (power < 0.01 || d.y < 0.02) return vec4(0.0);
  float tt = (650.0 - ro.y) / d.y;
  if (tt < 0.0) return vec4(0.0);
  vec3 P = ro + d * tt; float r = length(P.xz - vortexC.xz);
  for (int i = 0; i < 2; i++) { float h = 830.0 - 0.38 * min(r, 1200.0); tt = (h - ro.y) / d.y; P = ro + d * tt; r = length(P.xz - vortexC.xz); }
  vec2 q = P.xz - vortexC.xz;
  float th = atan(q.y, q.x);
  float pw = smoothstep(0.0, 1.0, power);
  float rOut = mix(320.0, 1300.0, sqrt(pw));
  float rIn = mix(150.0, 115.0, pw);
  float spin = uTime * (0.22 + 0.30 * pw);
  float s = th + 2.2 * log(max(r, 1.0) / 150.0) - spin;
  float arms = 0.5 + 0.5 * cos(3.0 * s + 1.6 * fbm3(vec2(r / 300.0, th * 1.5)));
  float tex = fbm(vec2(s * 1.3, r / 160.0) + vec2(0.0, -uTime * 0.08));
  float den = arms * 0.45 + tex * 0.85 + 0.25 * (fbm3(vec2(s * 4.0, r / 50.0)) - 0.5);
  float th0 = mix(1.02, 0.62, pw);
  float w = max(fwidth(den) * 0.8, 0.015);
  float cov = smoothstep(th0 - w, th0 + w, den);
  cov *= smoothstep(rIn, rIn + 70.0, r) * (1.0 - smoothstep(rOut * 0.65, rOut, r)) * smoothstep(0.02, 0.1, d.y);
  float inner = 1.0 - smoothstep(rIn, rIn + 380.0, r);
  float band = smoothstep(th0 + 0.04, th0 + 0.22, den);
  vec3 body = mix(vec3(0.50, 0.34, 0.52), vec3(0.11, 0.09, 0.21), band);
  body = mix(body, vec3(2.4, 1.4, 0.5), inner * inner * (0.08 + 0.6 * gold) * (1.0 - band));
  body = mix(body, vec3(0.08, 0.06, 0.16), smoothstep(rOut * 0.3, rOut * 0.8, r) * band * 0.6);
  float fl = flash * (0.55 + 0.45 * sin(uTime * 97.0) * sin(uTime * 41.0));
  body += flashCol * fl * 1.4 * (1.0 - band * 0.5);
  float eye = exp(-pow(r / (rIn * 1.25), 2.0));
  glow = (vec3(3.0, 1.9, 0.7) * eye * (0.15 + 1.6 * gold) + flashCol * fl * exp(-r / 420.0) * 1.2) * pw;
  return vec4(body, cov * pw);
}

vec3 skyColor(vec3 d, vec3 ro, float lod, vec2 uv) {
  vec3 dd = d;
  float below = 0.0;
  if (d.y < 0.0) { below = smoothstep(0.0, 0.02, -d.y); dd = vec3(d.x, -d.y * 0.5, d.z); dd = normalize(dd); }
  vec3 g = skyGradient(dd);
  vec3 c = g;
  if (dbg > 0.5 && dbg < 1.5) { c = bicubic(tBase, uv, baseRes, max(lod, 0.0)) * hdriGain; return c; }
  if (dbg > 1.5) { vec3 Hf = bicubic(tBase, uv, baseRes, max(lod, 0.0) + 1.0) * hdriGain; vec3 Hb = bicubic(tBase, uv, baseRes / 32.0, 5.0) * hdriGain;
    float r = log2((lum(Hf) + 1e-4) / (lum(Hb) + 1e-4)); float blue = (Hf.b - Hf.r) / (Hf.r + Hf.g + Hf.b + 1e-4);
    return vec3(max(r, 0.0) * 2.0, max(blue, 0.0) * 4.0, max(-r, 0.0) * 2.0); }
  if (hasBase > 0.5) c = gradeHdri(dd, g, uv, lod);
  vec4 ci = cirrus(dd); c = mix(c, ci.rgb, ci.a);
  float tm; vec4 tw = towers(dd, tm); c = mix(c, tw.rgb, tw.a);
  if (envMode < 0.5) { vec3 gl; vec4 v = vortex(d, ro, gl); c = mix(c, v.rgb, v.a) + gl * (1.0 - 0.75 * v.a); }
  // sun disc (left out of the environment)
  float cs = dot(d, sunDir);
  float ang = acos(clamp(cs, -1.0, 1.0));
  float disc = smoothstep(0.0105, 0.0090, ang) * (1.0 - tm);
  vec3 discC = mix(vec3(18.0, 11.0, 5.0), vec3(40.0, 30.0, 16.0), smoothstep(0.0105, 0.0, ang));
  if (envMode < 0.5) c = mix(c, discC, disc);
  // below the horizon: a dim mirrored sky fading to a warm dark ground (only seen where nothing else is drawn)
  if (d.y < 0.0) {
    vec3 hzc = skyGradient(normalize(vec3(d.x, 0.002, d.z)));
    vec3 gnd = mix(hzc * 0.55, vec3(0.16, 0.11, 0.13), smoothstep(0.0, 0.25, -d.y));
    c = mix(c, gnd, below);
  }
  return c;
}
`;

const SKY_VS = /* glsl */`
uniform float radius;
varying vec3 vDir;
void main() {
  vDir = position;
  vec3 wp = cameraPosition + position * radius;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
const SKY_FS = /* glsl */`
varying vec3 vDir;
${COMMON}
void main() {
  vec3 d = normalize(vDir);
  vec2 uv = dirToUv(d);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
  float lod = 0.5 * log2(max(dot(dx * baseRes, dx * baseRes), dot(dy * baseRes, dy * baseRes)) + 1e-12);
  vec3 c = skyColor(d, cameraPosition, lod, uv);
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
}
`;
const QUAD_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
// equirect bake of the graded sky (for the environment map)
const ENV_FS = /* glsl */`
varying vec2 vUv;
uniform vec2 outRes;
${COMMON}
void main() {
  float phi = (vUv.x - 0.5) * 2.0 * PI, th = (vUv.y - 0.5) * PI;
  vec3 d = vec3(cos(phi) * cos(th), sin(th), sin(phi) * cos(th));
  float lod = log2(baseRes.x / outRes.x);
  vec3 c = skyColor(d, vec3(0.0, 2.0, 0.0), lod, vUv);
  gl_FragColor = vec4(min(c, vec3(24.0)), 1.0);
}
`;
// bake of the photo: yaw so its sun sits on the story's sun, clamp the sun so the mips stay clean
const BAKE_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tHdr;
uniform float yaw, clampL;
void main() {
  float u = vUv.x - yaw / (2.0 * PI);
  vec3 c = texture2D(tHdr, vec2(fract(u), vUv.y)).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (l > clampL) c *= (clampL + log(1.0 + l - clampL) * 0.3) / l;
  gl_FragColor = vec4(c, 1.0);
}
`.replace('uniform float yaw', '#define PI 3.14159265359\nuniform float yaw');

// ---------------------------------------------------------------- puffs (deterministic)
function towerPuffs(seed, W, H) {
  const out = [];
  let k = 0;
  const R = () => hash(seed * 71.3 + (k++) * 7.77);
  const half = (v) => W * 0.5 * (0.5 + 0.5 * Math.pow(1 - v, 1.1));
  const lean = (v) => W * 0.10 * Math.sin(v * 2.0 + seed * 1.7) * v;
  // interior fill (back)
  for (let v = 0.05; v < 0.86; v += 0.12) out.push([lean(v), v * H, half(v) * 0.95, R()]);
  // base skirt: flat and wide
  for (let i = 0; i < 6; i++) { const u = i / 5 - 0.5; const r = H * (0.09 + 0.05 * R()); out.push([u * W * 1.1 + (R() - 0.5) * W * 0.06, r * 0.25, r, R()]); }
  // side billows, bottom → top (upper ones overhang the ones below)
  for (let v = 0.12; v < 0.80; v += 0.13 + 0.04 * R()) {
    for (const sd of [-1, 1]) {
      const rl = H * (0.13 + 0.07 * R()) * (1 - 0.3 * v);
      out.push([lean(v) + sd * (half(v) - rl * (0.45 + 0.2 * R())), v * H + (R() - 0.5) * rl * 0.5, rl, R()]);
    }
    if (R() > 0.4) { const rl = H * (0.10 + 0.06 * R()); out.push([lean(v) + (R() - 0.5) * half(v), v * H + rl * 0.3, rl, R()]); }
  }
  // cauliflower crown (front)
  const capR = half(0.88) * 1.1, cy = H - capR * 0.9;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + 0.7 * i / 4) + (R() - 0.5) * 0.3;
    const rl = capR * (0.5 + 0.25 * R());
    out.push([lean(0.92) + Math.cos(a) * capR * 0.6, cy + Math.sin(a) * capR * 0.5, rl, R()]);
  }
  out.push([lean(0.95), H - capR * 0.6, capR * 0.62, R()]);
  return out;
}

export default class SkyB {
  constructor(ctx) {
    this.ctx = ctx;
    const L = ctx.ST.light(0);
    this.sunDir = L.sunDir.clone().normalize();
    // towers: az (deg, from -z toward +x), width, height (tangent units), haze, warmth, light-behind factor
    const T = [
      { az: 9, W: 0.40, H: 0.60, haze: 0.50, warm: 0.85, behind: 0.25, seed: 3 },
      { az: -50, W: 0.30, H: 0.40, haze: 0.70, warm: 0.70, behind: 0.45, seed: 11 },
      { az: 55, W: 0.26, H: 0.30, haze: 0.80, warm: 0.55, behind: 0.6, seed: 23 },
      { az: 168, W: 0.44, H: 0.46, haze: 0.60, warm: 0.40, behind: 1.0, seed: 37 },
    ];
    const puffs = [], tA = [], tB = [], tC = [], tD = [];
    for (const t of T) {
      const p = towerPuffs(t.seed, t.W, t.H);
      const start = puffs.length;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const q of p) { if (puffs.length >= MAX_PUFFS) break; puffs.push(new THREE.Vector4(q[0], q[1], q[2], q[3])); x0 = Math.min(x0, q[0] - q[2] * 1.3); x1 = Math.max(x1, q[0] + q[2] * 1.3); y0 = Math.min(y0, q[1] - q[2] * 1.3); y1 = Math.max(y1, q[1] + q[2] * 1.3); }
      const a = THREE.MathUtils.degToRad(t.az);
      tA.push(new THREE.Vector4(Math.cos(a), Math.sin(a), start, puffs.length - start));
      tB.push(new THREE.Vector4(x0, x1, Math.max(y0, -0.02), y1));
      tC.push(new THREE.Vector4(t.haze, t.warm, t.seed, t.behind));
      tD.push(new THREE.Vector4(t.W, t.H, t.seed, 0));
    }
    while (puffs.length < MAX_PUFFS) puffs.push(new THREE.Vector4());
    this.uniforms = {
      tBase: { value: null }, baseRes: { value: new THREE.Vector2(4096, 2048) }, hdriGain: { value: 1 }, hasBase: { value: 0 },
      sunDir: { value: this.sunDir }, uTime: { value: 0 }, power: { value: 0 }, gold: { value: 0 }, flash: { value: 0 },
      flashCol: { value: new THREE.Color(1, 1, 1) }, envMode: { value: 0 }, dbg: { value: 0 },
      puffs: { value: puffs }, towerA: { value: tA }, towerB: { value: tB }, towerC: { value: tC }, towerD: { value: tD },
      vortexC: { value: new THREE.Vector3(0, 650, 30) }, radius: { value: 20000 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.uniforms,
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    });
    const geo = new THREE.SphereGeometry(1, 96, 48);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -100000; this.mesh.name = 'sky_b';
    this.root = new THREE.Group(); this.root.name = 'sky_b'; this.root.add(this.mesh);
    ctx.scene.add(this.root);
    this.envMap = null;
  }

  async init() {
    const r = this.ctx.renderer;
    let hdr = null;
    try { hdr = await this.ctx.hdr(HDRI); } catch (e) { console.log('[sky_b] hdri missing, painted sky only: ' + e.message); }
    if (hdr) {
      hdr.minFilter = THREE.LinearFilter; hdr.magFilter = THREE.LinearFilter; hdr.generateMipmaps = false;
      hdr.wrapS = THREE.RepeatWrapping; hdr.needsUpdate = true;
      const W = hdr.image.width, H = hdr.image.height, data = hdr.image.data;
      // find the photo's sun: the brightest pixels (half floats compare like uints when positive)
      const isHalf = data instanceof Uint16Array;
      let best = 0, bi = 0;
      for (let i = 0; i < W * H; i++) { const v = data[i * 4 + 1]; if (v > best) { best = v; bi = i; } }
      const thr = isHalf ? THREE.DataUtils.fromHalfFloat(best) * 0.5 : best * 0.5;
      let sx = 0, sy = 0, sn = 0;
      const by = Math.floor(bi / W), bx = bi % W;
      for (let y = Math.max(0, by - 40); y < Math.min(H, by + 40); y++) for (let x = bx - 60; x < bx + 60; x++) {
        const xx = (x + W) % W, v = isHalf ? THREE.DataUtils.fromHalfFloat(data[(y * W + xx) * 4 + 1]) : data[(y * W + xx) * 4 + 1];
        if (v >= thr) { sx += x + 0.5; sy += y + 0.5; sn++; }
      }
      const pu = (sx / sn) / W, pv = 1 - (sy / sn) / H;          // texture uv (flipY: top row is v = 1)
      const phiH = (pu - 0.5) * 2 * Math.PI;
      const phiS = Math.atan2(this.sunDir.z, this.sunDir.x);
      let yaw = phiS - phiH;                                        // rotate the photo by yaw about +y
      this.hdriSun = { u: pu, v: pv, elevDeg: (pv - 0.5) * 180, yawDeg: THREE.MathUtils.radToDeg(yaw) };
      console.log('[sky_b] photo sun at elev ' + this.hdriSun.elevDeg.toFixed(2) + '°, yaw ' + this.hdriSun.yawDeg.toFixed(1) + '°');
      // median-ish sky level for normalisation: mean luminance of the upper hemisphere (sampled)
      let sum = 0, n = 0;
      for (let y = 0; y < H / 2; y += 8) for (let x = 0; x < W; x += 8) {
        const i = (y * W + x) * 4; const g = isHalf ? THREE.DataUtils.fromHalfFloat(data[i + 1]) : data[i + 1];
        if (g < thr * 0.02) { sum += g; n++; }
      }
      const mean = sum / Math.max(1, n);
      this.uniforms.hdriGain.value = 0.35 / Math.max(mean, 1e-4);
      this.baseRT = new THREE.WebGLRenderTarget(W, H, {
        type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping,
      });
      const bake = new FullScreenQuad(new THREE.ShaderMaterial({
        vertexShader: QUAD_VS, fragmentShader: BAKE_FS, depthTest: false, depthWrite: false,
        uniforms: { tHdr: { value: hdr }, yaw: { value: yaw }, clampL: { value: mean * 12 } },
      }));
      const prev = r.getRenderTarget();
      r.setRenderTarget(this.baseRT); bake.render(r); r.setRenderTarget(prev);
      bake.material.dispose(); bake.dispose(); hdr.dispose();
      this.uniforms.tBase.value = this.baseRT.texture;
      this.uniforms.baseRes.value.set(W, H);
      this.uniforms.hasBase.value = 1;
    }
    // environment: the graded sky as an equirect, then PMREM (once)
    const EW = 1024, EH = 512;
    const envRT = new THREE.WebGLRenderTarget(EW, EH, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const envMat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VS, fragmentShader: ENV_FS, depthTest: false, depthWrite: false,
      uniforms: { ...this.uniforms, envMode: { value: 1 }, power: { value: 0 }, outRes: { value: new THREE.Vector2(EW, EH) } },
    });
    const q = new FullScreenQuad(envMat);
    const prev = r.getRenderTarget();
    r.setRenderTarget(envRT); q.render(r); r.setRenderTarget(prev);
    envRT.texture.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(r);
    this.envRT = pmrem.fromEquirectangular(envRT.texture);
    this.envMap = this.envRT.texture;
    pmrem.dispose(); q.dispose(); envMat.dispose(); envRT.dispose();
  }

  update(t, S) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.power.value = S.power ?? 0;
    u.gold.value = S.gold ?? 0;
    u.flash.value = S.flash ?? 0;
    const fc = S.flashColor ?? [1, 1, 1];
    u.flashCol.value.setRGB(fc[0], fc[1], fc[2]);
    if (S.light?.sunDir) u.sunDir.value.copy(S.light.sunDir).normalize();
  }
}