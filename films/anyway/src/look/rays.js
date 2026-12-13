// look/rays.js — crepuscular rays and anime lens flares, drawn on the linear HDR image BEFORE look/post
// (so post's bloom, tone curve and grade apply on top). One Pass, everything but the final composite at quarter res.
//
//  1. God rays: the sun (story.light().sunDir, at infinity) is projected to the screen. A prefilter keeps the bright sky
//     around it (soft-knee luminance threshold, so the backlit ape, buildings and clouds occlude naturally; weighted by the
//     angle to the sun from each pixel's real view ray, damped below the horizon so the sea glitter doesn't streak).
//     Three radial-blur passes toward the sun (12 taps each, spans 1/144, 1/12, 1 → ~1700 effective taps, dithered),
//     tinted with the sun colour and faded as the sun leaves the frame (rays still pour in from just outside).
//  2. Sun flare (analytic, Shinkai style): the sun's visible fraction is measured on the GPU every frame (64 taps on the
//     disc into a 1×1 target, so a cloud bar, the ape or a roof hides it) and drives a ghost chain through the centre
//     (round + hexagonal aperture ghosts with a slight chromatic split and rim), a long thin anamorphic streak,
//     a crisp diffraction starburst and a faint iris ring.
//  3. Screen-space pseudo flare (Chapman): a high-threshold quarter-res bright pass (the sun's own area masked out: the
//     analytic flare owns it) → flipped ghosts + aspect-correct halo with chromatic distortion → blurred; plus a long
//     horizontal streak from the same bright pass. The meteor, the aura, the gold flash and lightning flare by themselves.
// Deterministic: a pure function of the frame's camera, S and t. No state between frames.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const RAYS = {
  // god rays (scene radiance units, linear)
  rayThreshold: 1.5, rayKnee: 0.8, rayClamp: 6.0, raySigma: 0.085, rayWide: 0.22, rayHorizon: 0.06,
  rayIntensity: 0.7, rayLen: 0.97, rayTint: [1.0, 0.86, 0.72], rayFalloff: 0.42, beams: 0.85,
  // analytic sun flare
  flare: 1.0, ghosts: 0.75, streak: 5.0, burst: 5.0, ring: 0.07,
  // screen-space pseudo flare
  pfThreshold: 4.0, pfKnee: 2.0, pfClamp: 9, pfGhosts: 0.022, pfHalo: 0.012, pfDispersal: 0.34, pfHaloWidth: 0.46,
  pfStreak: 0.04, pfSunMask: [0.06, 0.2], pfAutoGain: 10, debug: 0,
};

const VS = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const COMMON = `
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 safe3(vec3 c) { return (any(isnan(c)) || any(isinf(c))) ? vec3(0.0) : max(c, vec3(0.0)); }
vec3 softKnee(vec3 c, float th, float kn) {
  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - th + kn, 0.0, 2.0 * kn);
  rq = rq * rq / (4.0 * kn + 1e-5);
  return c * (max(rq, br - th) / max(br, 1e-5));
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

// camera ray for a screen uv (world space)
const RAY = `
uniform vec3 camR, camU, camF;
uniform vec2 tanXY;
vec3 viewRay(vec2 uv) { vec2 n = uv * 2.0 - 1.0; return normalize(camF + camR * n.x * tanXY.x + camU * n.y * tanXY.y); }
`;

// 1. sun visibility: fraction of the sun disc that shows (64 golden-angle taps), into a 1×1 target
const VIS_FS = `
uniform sampler2D tScene, tBright;
uniform vec2 sunUv, discUv;
varying vec2 vUv;
${COMMON}
void main() {
  float s = 0.0, e = 0.0;
  for (int i = 0; i < 64; i++) {
    float fi = float(i);
    vec2 uv = vec2(fract(fi * 0.7548777 + 0.1), fract(fi * 0.5698403 + 0.3));
    e += luma(textureLod(tBright, uv, 2.0).rgb);
  }
  for (int i = 0; i < 64; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 64.0) * 0.85;
    float a = fi * 2.39996323;
    vec2 uv = sunUv + vec2(cos(a), sin(a)) * r * discUv;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    vec3 c = safe3(textureLod(tScene, clamp(uv, 0.0, 1.0), 0.0).rgb);
    float sunlike = 1.0 - smoothstep(0.32, 0.5, c.b / max(c.r, 1e-4));   // the disc is (48, 26, 9): not the aura or a flash
    s += inside * smoothstep(3.0, 14.0, luma(c)) * sunlike;
  }
  gl_FragColor = vec4(s / 64.0, e / 64.0, 0.0, 1.0);
}
`;

// 2. prefilters at quarter res (4 bilinear taps = the 4×4 block)
const PRE_FS = (flare) => `
uniform sampler2D tScene;
uniform vec2 texel;
uniform vec3 sunDir;
uniform float thr, knee, clampMax, sigma, wide, horizon, mask0, mask1;
varying vec2 vUv;
${COMMON}
${RAY}
void main() {
  vec3 c = 0.25 * (safe3(texture(tScene, vUv + texel * vec2(-1.0, -1.0)).rgb) + safe3(texture(tScene, vUv + texel * vec2(1.0, -1.0)).rgb)
                 + safe3(texture(tScene, vUv + texel * vec2(-1.0, 1.0)).rgb) + safe3(texture(tScene, vUv + texel * vec2(1.0, 1.0)).rgb));
  float m = max(c.r, max(c.g, c.b));
  if (m > clampMax) c *= clampMax / m;
  vec3 b = softKnee(c, thr, knee);
  vec3 rd = viewRay(vUv);
  float ang = acos(clamp(dot(rd, sunDir), -1.0, 1.0));
${flare ? `  float azA = acos(clamp(dot(normalize(rd.xz + vec2(1e-6, 0.0)), normalize(sunDir.xz + vec2(1e-6, 0.0))), -1.0, 1.0));
  b *= smoothstep(mask0, mask1, rd.y < sunDir.y ? azA * 1.3 : ang);` : `  b *= exp(-ang / sigma) + wide * exp(-ang / (sigma * 4.0));
  b *= mix(horizon, 1.0, smoothstep(-0.012, 0.004, rd.y));
  b *= 1.0 - smoothstep(0.45, 0.8, c.b / max(c.r, 1e-4));              // sky light only: cyan flashes and lightning don't make sun rays`}
  gl_FragColor = vec4(b, 1.0);
}
`;

// 3. radial blur toward the sun (normalised box along the ray, so the glow falls off ~1/r and occluders cut shafts)
const RADIAL_FS = `
uniform sampler2D tSrc;
uniform vec2 sunUv, res;
uniform float span, dither;
varying vec2 vUv;
${COMMON}
void main() {
  vec2 d = (sunUv - vUv) * span;
  float j = (ign(gl_FragCoord.xy) - 0.5) * dither;
  vec3 s = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5 + j) / 12.0;
    vec2 uv = vUv + d * k;
    float w = 1.0 - 0.35 * k;
    vec2 e = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    s += texture(tSrc, clamp(uv, 0.0, 1.0)).rgb * w * e.x * e.y;
    wsum += w;
  }
  gl_FragColor = vec4(s / wsum, 1.0);
}
`;

// 4. pseudo flare features (Chapman 2013): flipped ghosts + halo, chromatic distortion, aspect-correct
const GHOST_FS = `
uniform sampler2D tSrc;
uniform vec2 texel;
uniform float aspect, dispersal, haloWidth, ghostK, haloK;
varying vec2 vUv;
${COMMON}
vec3 chroma(vec2 uv, vec2 dir, float amt) {
  vec2 o = dir * amt;
  vec2 a = uv - o, b = uv + o;
  vec3 c = vec3(texture(tSrc, a).r, texture(tSrc, uv).g, texture(tSrc, b).b);
  vec2 ea = step(vec2(0.0), a) * step(a, vec2(1.0)), eb = step(vec2(0.0), b) * step(b, vec2(1.0)), e = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return c * vec3(ea.x * ea.y, e.x * e.y, eb.x * eb.y);
}
const vec3 GT[6] = vec3[6](vec3(1.0, 0.86, 0.62), vec3(0.62, 0.95, 1.0), vec3(1.0, 0.7, 0.9), vec3(0.75, 1.0, 0.78), vec3(0.8, 0.78, 1.0), vec3(1.0, 0.95, 0.8));
void main() {
  vec2 tc = 1.0 - vUv;
  vec2 gv = (0.5 - tc) * dispersal;
  vec2 dir = normalize(gv + 1e-6);
  vec3 r = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    vec2 o = tc + gv * float(i);
    vec2 q = (o - 0.5) * vec2(aspect, 1.0);
    float w = 1.0 - clamp(length(q) / 0.62, 0.0, 1.0);
    w = w * w * w * w;
    r += chroma(o, dir, 0.012 * float(i + 1)) * w * GT[i];
  }
  r *= ghostK;
  // halo: a ring of the flipped image pushed out from the centre (circular on screen)
  vec2 qd = (tc - 0.5) * vec2(aspect, 1.0);
  vec2 hd = normalize(qd + 1e-6);
  vec2 hv = hd * haloWidth * 0.5 / vec2(aspect, 1.0);
  vec2 ho = tc + hv;
  float hr = length((ho - 0.5) * vec2(aspect, 1.0));
  float hw = smoothstep(0.0, 0.18, hr) * (1.0 - smoothstep(0.18, 0.5, hr));
  r += chroma(ho, hd, 0.02) * hw * haloK;
  gl_FragColor = vec4(r, 1.0);
}
`;

// 5. separable blur (9 taps, Gaussian-ish) and a long exponential horizontal streak
const BLUR_FS = `
uniform sampler2D tSrc;
uniform vec2 step2;
varying vec2 vUv;
void main() {
  vec3 s = texture(tSrc, vUv).rgb * 0.227;
  s += (texture(tSrc, vUv + step2).rgb + texture(tSrc, vUv - step2).rgb) * 0.1945;
  s += (texture(tSrc, vUv + step2 * 2.0).rgb + texture(tSrc, vUv - step2 * 2.0).rgb) * 0.1216;
  s += (texture(tSrc, vUv + step2 * 3.0).rgb + texture(tSrc, vUv - step2 * 3.0).rgb) * 0.054;
  s += (texture(tSrc, vUv + step2 * 4.0).rgb + texture(tSrc, vUv - step2 * 4.0).rgb) * 0.0162;
  gl_FragColor = vec4(s, 1.0);
}
`;
const STREAK_FS = `
uniform sampler2D tSrc;
uniform vec2 step2;
uniform float falloff;
varying vec2 vUv;
void main() {
  vec3 s = texture(tSrc, vUv).rgb;
  float ws = 1.0;
  for (int i = 1; i <= 6; i++) {
    float w = exp(-float(i) * falloff);
    s += (texture(tSrc, vUv + step2 * float(i)).rgb + texture(tSrc, vUv - step2 * float(i)).rgb) * w;
    ws += 2.0 * w;
  }
  gl_FragColor = vec4(s / ws, 1.0);
}
`;

// 6. composite at full res: scene + rays + analytic sun flare + pseudo flare + streaks
const COMP_FS = `
uniform sampler2D tScene, tRays, tGhost, tStreak, tVis;
uniform vec2 sunUv, rayTexel;
uniform float aspect, raysK, rayFade, sunOn, ghostsK, streakK, burstK, ringK, pfK, pfStreakK, time, px, rayFalloff, beamsK, autoGain, debug;
uniform vec3 rayTint, sunCol;
varying vec2 vUv;
${COMMON}
// bicubic B-spline from 4 bilinear taps, so the quarter-res buffers upsample without blocks
vec3 smoothTex(sampler2D t, vec2 uv, vec2 tx) {
  vec2 p = uv / tx - 0.5;
  vec2 f = fract(p); vec2 i = floor(p);
  vec2 w0 = (1.0 / 6.0) * (-f * f * f + 3.0 * f * f - 3.0 * f + 1.0);
  vec2 w1 = (1.0 / 6.0) * (3.0 * f * f * f - 6.0 * f * f + 4.0);
  vec2 w2 = (1.0 / 6.0) * (-3.0 * f * f * f + 3.0 * f * f + 3.0 * f + 1.0);
  vec2 w3 = (1.0 / 6.0) * (f * f * f);
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (w1 / g0) - 1.0 + i + 0.5, h1 = (w3 / g1) + 1.0 + i + 0.5;
  vec3 a = texture(t, vec2(h0.x, h0.y) * tx).rgb, b = texture(t, vec2(h1.x, h0.y) * tx).rgb;
  vec3 c = texture(t, vec2(h0.x, h1.y) * tx).rgb, d = texture(t, vec2(h1.x, h1.y) * tx).rgb;
  return g0.y * (g0.x * a + g1.x * b) + g1.y * (g0.x * c + g1.x * d);
}
float hash1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
float vnoise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash1(i), hash1(i + 1.0), f); }
float hexD(vec2 q, float r) {
  const vec3 k = vec3(-0.8660254, 0.5, 0.57735027);
  q = abs(q);
  q -= 2.0 * min(dot(k.xy, q), 0.0) * k.xy;
  q -= vec2(clamp(q.x, -k.z * r, k.z * r), r);
  return length(q) * sign(q.y);
}
// ghost chain: x = position along sun→centre→mirror (1 = the sun, 0 = centre, -1 = mirror point), y = radius (screen
// heights), z = shape (0 disc, 1 hexagon, 2 ring), w = strength
const int NG = 10;
const vec4 G[10] = vec4[10](
  vec4(0.72, 0.016, 0.0, 0.9), vec4(0.48, 0.038, 1.0, 0.55), vec4(0.30, 0.012, 0.0, 1.1), vec4(0.10, 0.06, 1.0, 0.32),
  vec4(-0.18, 0.026, 0.0, 0.7), vec4(-0.36, 0.06, 2.0, 0.42), vec4(-0.52, 0.04, 1.0, 0.5), vec4(-0.70, 0.016, 0.0, 1.0),
  vec4(-0.92, 0.075, 1.0, 0.25), vec4(-1.18, 0.03, 0.0, 0.6));
const vec3 GC[10] = vec3[10](
  vec3(1.0, 0.78, 0.5), vec3(0.55, 0.9, 1.0), vec3(1.0, 0.92, 0.7), vec3(0.85, 0.62, 1.0),
  vec3(0.6, 1.0, 0.75), vec3(1.0, 0.55, 0.6), vec3(0.5, 0.82, 1.0), vec3(1.0, 0.85, 0.55),
  vec3(0.7, 0.62, 1.0), vec3(0.6, 1.0, 0.9));
float ghostShape(vec2 q, float r, float shape) {
  if (shape < 0.5) {
    float d = length(q) / r;
    return (1.0 - smoothstep(0.82, 1.0, d)) * (0.55 + 0.45 * smoothstep(0.35, 0.95, d));
  }
  if (shape < 1.5) {
    vec2 rq = mat2(0.9659, 0.2588, -0.2588, 0.9659) * q;
    float d = hexD(rq, r) / r;
    return (1.0 - smoothstep(-0.12, 0.0, d)) * (0.6 + 0.4 * smoothstep(-0.6, -0.04, d));
  }
  float d = abs(length(q) / r - 1.0);
  return 1.0 - smoothstep(0.0, 0.06, d);
}
void main() {
  vec3 c = safe3(texture(tScene, vUv).rgb);
  // god rays
  vec3 rays = smoothTex(tRays, vUv, rayTexel);
  {
    vec2 A0 = vec2(aspect, 1.0);
    vec2 dv = (vUv - sunUv) * A0;
    float rd0 = length(dv);
    // painterly beams: an angular pattern around the sun (two octaves, drifting slowly) carves the glow into shafts
    float an = atan(dv.y, dv.x);
    float bm = 0.62 * vnoise1(an * 9.0 + time * 0.05 + 3.0) + 0.38 * vnoise1(an * 23.0 - time * 0.08 + 11.0);
    bm = smoothstep(0.3, 0.8, bm);
    float beam = mix(1.0, 0.12 + 1.75 * bm * bm, beamsK * smoothstep(0.02, 0.12, rd0));
    c += rays * rayTint * raysK * rayFade * beam * exp(-rd0 / rayFalloff);
  }
  // the analytic sun flare
  float vis = texture(tVis, vec2(0.5)).r * sunOn;
  if (vis > 0.001) {
    vec2 A = vec2(aspect, 1.0);
    vec2 p = (vUv - 0.5) * A;
    vec2 s = (sunUv - 0.5) * A;
    vec3 fl = vec3(0.0);
    // ghosts: a slight chromatic split (red a touch larger than blue)
    float sl = length(s);
    for (int i = 0; i < NG; i++) {
      vec4 g = G[i];
      vec2 q = p - s * g.x;
      float r = g.y * (0.8 + 0.4 * smoothstep(0.0, 0.7, sl));
      if (dot(q, q) > r * r * 1.6) continue;
      vec3 sh = vec3(ghostShape(q, r * 1.025, g.z), ghostShape(q, r, g.z), ghostShape(q, r * 0.975, g.z));
      fl += sh * GC[i] * g.w;
    }
    fl *= ghostsK * (0.55 + 0.45 * smoothstep(0.05, 0.5, sl));
    // anamorphic streak: a hair-thin warm core and a softer, cooler sheath
    vec2 d = p - s;
    float ax = abs(d.x);
    float cw = max(0.0007, 0.6 * px);
    float core = exp(-abs(d.y) / cw) * (exp(-ax / 0.55) * 0.55 + exp(-ax / 0.12) * 0.6);
    float sheath = exp(-abs(d.y) / 0.006) * (exp(-ax / 0.3) * 0.12 + exp(-ax / 0.05) * 0.3);
    fl += (core * vec3(1.0, 0.86, 0.72) + sheath * vec3(0.95, 0.62, 0.62)) * streakK;
    // starburst: crisp diffraction spikes (14 long + 14 short), lengths twinkling slowly
    float r = length(d);
    float a = atan(d.y, d.x) + 0.21;
    float K = 14.0;
    float sec = a / 6.2831853 * K;
    float id = floor(sec + 0.5);
    float fa = (sec - id) / K * 6.2831853;
    float idw = mod(id, K);
    float len = mix(0.09, 0.34, hash1(idw) * hash1(idw + 7.0)) * (0.85 + 0.15 * sin(time * 1.7 + idw * 2.3));
    float wdt = max(mix(0.0016, 0.0004, clamp(r / len, 0.0, 1.0)), 0.7 * px);
    float sp = (1.0 - smoothstep(0.0, wdt, abs(sin(fa)) * r)) * exp(-r / (len * 0.3)) * smoothstep(0.004, 0.014, r);
    float sec2 = sec + 0.5;
    float id2 = floor(sec2 + 0.5);
    float fa2 = (sec2 - id2) / K * 6.2831853;
    float len2 = mix(0.03, 0.09, hash1(mod(id2, K) + 31.0));
    float sp2 = (1.0 - smoothstep(0.0, max(0.0005, 0.6 * px), abs(sin(fa2)) * r)) * exp(-r / (len2 * 0.4)) * smoothstep(0.004, 0.014, r);
    fl += (sp + 0.6 * sp2) * vec3(1.0, 0.9, 0.75) * burstK;
    // iris ring around the sun: faint, with a spectral edge
    float rr = r / 0.2;
    vec3 ring = vec3(1.0 - smoothstep(0.0, 0.035, abs(rr - 1.03)), 1.0 - smoothstep(0.0, 0.035, abs(rr - 1.0)), 1.0 - smoothstep(0.0, 0.035, abs(rr - 0.97)));
    fl += ring * vec3(1.0, 0.8, 0.9) * ringK;
    c += fl * sunCol * vis;
  }
  // screen-space pseudo flare (hot transient sources) + their streaks
  float eg = 1.0 / (1.0 + texture(tVis, vec2(0.5)).g * autoGain);
  c += smoothTex(tGhost, vUv, rayTexel) * pfK * eg;
  c += texture(tStreak, vUv).rgb * pfStreakK * vec3(0.85, 0.9, 1.0) * eg;
  if (debug > 0.5 && vUv.x < 0.3 && vUv.y > 0.97) { vec4 dv = texture(tVis, vec2(0.5)); c = vUv.y > 0.985 ? vec3(step(vUv.x / 0.3, dv.r) * 3.0, 0.0, 0.0) : vec3(0.0, step(vUv.x / 0.3, dv.g), 0.0); }
  gl_FragColor = vec4(c, 1.0);
}
`;

const mat = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
const rtOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, generateMipmaps: false };
const v2 = () => ({ value: new THREE.Vector2() });
const v3 = () => ({ value: new THREE.Vector3() });
const f1 = (v = 0) => ({ value: v });

class RaysPass extends Pass {
  constructor(w, h) {
    super();
    this.needsSwap = true;
    this.state = { sunUv: new THREE.Vector2(0.5, 2), sunOn: 0, rayFade: 0, sunDir: new THREE.Vector3(0, 0, -1), camR: new THREE.Vector3(1, 0, 0), camU: new THREE.Vector3(0, 1, 0), camF: new THREE.Vector3(0, 0, -1), tanXY: new THREE.Vector2(1, 1), discUv: new THREE.Vector2(0.01, 0.01), sunCol: new THREE.Color(1, 0.7, 0.45), time: 0 };
    const rayU = () => ({ camR: v3(), camU: v3(), camF: v3(), tanXY: v2() });
    this.vis = mat(VIS_FS, { tScene: { value: null }, tBright: { value: null }, sunUv: v2(), discUv: v2() });
    this.preR = mat(PRE_FS(false), { tScene: { value: null }, texel: v2(), sunDir: v3(), thr: f1(), knee: f1(), clampMax: f1(), sigma: f1(), wide: f1(), horizon: f1(), mask0: f1(), mask1: f1(), ...rayU() });
    this.preF = mat(PRE_FS(true), { tScene: { value: null }, texel: v2(), sunDir: v3(), thr: f1(), knee: f1(), clampMax: f1(), sigma: f1(), wide: f1(), horizon: f1(), mask0: f1(), mask1: f1(), ...rayU() });
    this.radial = mat(RADIAL_FS, { tSrc: { value: null }, sunUv: v2(), res: v2(), span: f1(1), dither: f1(1) });
    this.ghost = mat(GHOST_FS, { tSrc: { value: null }, texel: v2(), aspect: f1(1), dispersal: f1(0.3), haloWidth: f1(0.45), ghostK: f1(1), haloK: f1(1) });
    this.blur = mat(BLUR_FS, { tSrc: { value: null }, step2: v2() });
    this.streak = mat(STREAK_FS, { tSrc: { value: null }, step2: v2(), falloff: f1(0.3) });
    this.comp = mat(COMP_FS, {
      tScene: { value: null }, tRays: { value: null }, tGhost: { value: null }, tStreak: { value: null }, tVis: { value: null },
      sunUv: v2(), rayTexel: v2(), aspect: f1(1), raysK: f1(), rayFade: f1(), sunOn: f1(), ghostsK: f1(), streakK: f1(), burstK: f1(), ringK: f1(),
      pfK: f1(), pfStreakK: f1(), time: f1(), px: f1(), rayTint: v3(), sunCol: v3(), rayFalloff: f1(0.5), beamsK: f1(0), autoGain: f1(0), debug: f1(0),
    });
    this.quad = new FullScreenQuad(this.comp);
    this.visRT = new THREE.WebGLRenderTarget(1, 1, { ...rtOpts, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.q = [];
    this.setSize(w, h);
  }

  setSize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    for (const r of this.q) r.dispose();
    this.qw = Math.max(8, Math.ceil(w / 4)); this.qh = Math.max(8, Math.ceil(h / 4));
    this.q = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(this.qw, this.qh, rtOpts));
  }

  draw(renderer, m, target) { this.quad.material = m; renderer.setRenderTarget(target); this.quad.render(renderer); }

  setRay(u) {
    const s = this.state;
    u.camR.value.copy(s.camR); u.camU.value.copy(s.camU); u.camF.value.copy(s.camF); u.tanXY.value.copy(s.tanXY);
  }

  render(renderer, writeBuffer, readBuffer) {
    const L = RAYS, s = this.state, src = readBuffer.texture;
    const [qA, qB, qC, qD, qE, qF] = this.q;
    const qtx = new THREE.Vector2(1 / this.qw, 1 / this.qh);
    const ftx = new THREE.Vector2(1 / this.w, 1 / this.h);
    // god-ray source + radial blur (three passes, coarse spans last)
    let pu = this.preR.uniforms;
    pu.tScene.value = src; pu.texel.value.copy(ftx); pu.sunDir.value.copy(s.sunDir); this.setRay(pu);
    pu.thr.value = L.rayThreshold; pu.knee.value = L.rayKnee; pu.clampMax.value = L.rayClamp; pu.sigma.value = L.raySigma; pu.wide.value = L.rayWide; pu.horizon.value = L.rayHorizon;
    this.draw(renderer, this.preR, qA);
    const ru = this.radial.uniforms; ru.sunUv.value.copy(s.sunUv); ru.res.value.set(this.qw, this.qh);
    const spans = [L.rayLen / 144, L.rayLen / 12, L.rayLen];
    let a = qA, b = qB;
    for (let i = 0; i < 3; i++) { ru.tSrc.value = a.texture; ru.span.value = spans[i]; ru.dither.value = i === 2 ? 1 : 0.5; this.draw(renderer, this.radial, b); [a, b] = [b, a]; }
    const raysTex = a;
    // pseudo flare: bright pass (sun area masked) → ghosts + halo → blur
    pu = this.preF.uniforms;
    pu.tScene.value = src; pu.texel.value.copy(ftx); pu.sunDir.value.copy(s.sunDir); this.setRay(pu);
    pu.thr.value = L.pfThreshold; pu.knee.value = L.pfKnee; pu.clampMax.value = L.pfClamp; pu.mask0.value = L.pfSunMask[0]; pu.mask1.value = L.pfSunMask[1];
    this.draw(renderer, this.preF, qC);
    // sun visibility (R) + how much hot light there is on screen (G, for the pseudo flare's auto gain)
    const vu = this.vis.uniforms; vu.tScene.value = src; vu.tBright.value = qC.texture; vu.sunUv.value.copy(s.sunUv); vu.discUv.value.copy(s.discUv);
    this.draw(renderer, this.vis, this.visRT);
    const gu = this.ghost.uniforms;
    gu.tSrc.value = qC.texture; gu.texel.value.copy(qtx); gu.aspect.value = this.w / this.h; gu.dispersal.value = L.pfDispersal; gu.haloWidth.value = L.pfHaloWidth;
    gu.ghostK.value = 1; gu.haloK.value = L.pfHalo / Math.max(L.pfGhosts, 1e-4);
    this.draw(renderer, this.ghost, qD);
    const bu = this.blur.uniforms;
    bu.tSrc.value = qD.texture; bu.step2.value.set(1.5 / this.qw, 0); this.draw(renderer, this.blur, qE);
    bu.tSrc.value = qE.texture; bu.step2.value.set(0, 1.5 / this.qh); this.draw(renderer, this.blur, qD);
    // horizontal streaks for every hot source: three exponential passes of growing reach
    const su = this.streak.uniforms;
    su.tSrc.value = qC.texture; su.step2.value.set(1 / this.qw, 0); su.falloff.value = 0.35; this.draw(renderer, this.streak, qE);
    su.tSrc.value = qE.texture; su.step2.value.set(6 / this.qw, 0); su.falloff.value = 0.45; this.draw(renderer, this.streak, qF);
    su.tSrc.value = qF.texture; su.step2.value.set(36 / this.qw, 0); su.falloff.value = 0.55; this.draw(renderer, this.streak, qE);
    // composite
    const cu = this.comp.uniforms;
    cu.tScene.value = src; cu.tRays.value = raysTex.texture; cu.tGhost.value = qD.texture; cu.tStreak.value = qE.texture; cu.tVis.value = this.visRT.texture;
    cu.sunUv.value.copy(s.sunUv); cu.rayTexel.value.copy(qtx); cu.aspect.value = this.w / this.h;
    cu.raysK.value = L.rayIntensity; cu.rayFade.value = s.rayFade; cu.sunOn.value = s.sunOn * L.flare;
    cu.ghostsK.value = L.ghosts; cu.streakK.value = L.streak; cu.burstK.value = L.burst; cu.ringK.value = L.ring;
    cu.pfK.value = L.pfGhosts; cu.pfStreakK.value = L.pfStreak; cu.time.value = s.time; cu.px.value = 1 / this.h;
    cu.rayFalloff.value = L.rayFalloff; cu.beamsK.value = L.beams; cu.autoGain.value = L.pfAutoGain; cu.debug.value = L.debug;
    cu.rayTint.value.set(...L.rayTint); cu.sunCol.value.set(s.sunCol.r, s.sunCol.g, s.sunCol.b);
    this.draw(renderer, this.comp, this.renderToScreen ? null : writeBuffer);
  }

  dispose() {
    for (const r of this.q) r.dispose();
    this.visRT.dispose();
    for (const m of [this.vis, this.preR, this.preF, this.radial, this.ghost, this.blur, this.streak, this.comp]) m.dispose();
    this.quad.dispose();
  }
}

export default class Rays {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = null;                                   // draws nothing in the scene: a post pass only
    this.pass = new RaysPass(ctx.W, ctx.H);
    this.passes = [this.pass];
    this.look = RAYS;
  }

  update(t, S) {
    const cam = this.ctx.camera, st = this.pass.state;
    const L = S.light ?? this.ctx.ST.light(t);
    cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements;
    st.camR.set(e[0], e[1], e[2]).normalize();
    st.camU.set(e[4], e[5], e[6]).normalize();
    st.camF.set(-e[8], -e[9], -e[10]).normalize();
    const tanY = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / (cam.zoom || 1);
    const tanX = tanY * cam.aspect;
    st.tanXY.set(tanX, tanY);
    const sd = st.sunDir.copy(L.sunDir).normalize();
    // the sun on screen (at infinity: project its direction through the camera basis)
    const z = sd.dot(st.camF);
    const front = z > 1e-3;
    const sx = sd.dot(st.camR) / Math.max(z, 1e-3) / tanX, sy = sd.dot(st.camU) / Math.max(z, 1e-3) / tanY;
    st.sunUv.set(front ? sx * 0.5 + 0.5 : 0.5, front ? sy * 0.5 + 0.5 : 4);
    // disc radius in uv (sky.js draws it 0.0115 rad wide)
    st.discUv.set(0.0115 / tanX * 0.5, 0.0115 / tanY * 0.5);
    // how far outside the frame the sun is (in screen heights): rays fade over ~0.35, the flare over ~0.08
    const ox = Math.max(0, Math.abs(st.sunUv.x - 0.5) - 0.5) * cam.aspect, oy = Math.max(0, Math.abs(st.sunUv.y - 0.5) - 0.5);
    const out = front ? Math.hypot(ox, oy) : 9;
    const facing = THREE.MathUtils.smoothstep(z, 0.05, 0.35);
    st.rayFade = facing * Math.exp(-out / 0.35);
    st.sunOn = front ? facing * (1 - THREE.MathUtils.smoothstep(out, 0.0, 0.08)) : 0;
    st.sunCol.copy(L.sunColor ?? new THREE.Color(1, 0.6, 0.35));
    const m = Math.max(st.sunCol.r, st.sunCol.g, st.sunCol.b) || 1;
    st.sunCol.multiplyScalar(1 / m);
    st.sunCol.lerp(new THREE.Color(1, 1, 1), 0.45);
    st.time = t;
  }
}