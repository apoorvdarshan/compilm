// look/post_c.js — the film's finish, take C: "norio-real" Shinkai photography.
// Input: the linear HDR frame (scene radiance, NoToneMapping). Output: display sRGB (the renderer does no conversion).
// One Pass (everything chained inside it, like a colourist's node tree):
//  1. Glow pyramid (half res → 1/128): a soft-knee bright pass with a soft Karis average (no firefly pumping, but small
//     hot lamps keep their energy), a faint "mist" fraction of the whole frame (veiling glare, like a Pro-Mist 1/8 filter)
//     and 13-tap down / 3×3 tent up filters. Every level has its own weight AND tint: the near levels lean red-orange
//     (film halation round lamps and backlit edges), the wide levels lean golden (the warm skirt round street lamps and
//     the sky behind leaves in norio's frames). The threshold sits above cel-shaded midtones, so characters stay crisp.
//  2. Clarity: a small blurred copy (1/4 res) drives a midtone-only local-contrast lift → crisp micro-contrast without
//     sharpening halos on the ink lines.
//  3. Composite (full res): lateral chromatic aberration growing toward the frame edge, exposure (S.light.exposure ×
//     a per-shot trim), bloom, a soft optical vignette, then the tone curve: a Lottes-style filmic curve on the max-RGB
//     norm (hue-preserving, contrast toe, gentle shoulder) with crosstalk "path to white" so lamps and the sun's core
//     roll off to warm white instead of clipping to flat orange.
//  4. Magic-hour grade in display space: violet-lifted blacks (deep but never crushed: norio's black floor ≈ 0.055),
//     warm-rose midtones, peach-gold highlights, vibrance (pastel skies gain colour, cel colours don't go neon).
//  5. Fine animated grain (≈1 px at 1080 wide, keyed to the frame number so every sub-frame of a motion-blurred
//     frame shares it) + triangular dither (no banding in the sky gradients).
// Measured on norio's frames (sRGB luma): p01 .055, p25 .13, p50 .20, p75 .32, p95 .60, p99 .83, p99.9 .97; shadows
// neutral-violet (36,33,34), mids rose (100,80,78), highlights peach (221,178,154); HSV saturation ≈ .32; lamp halo
// warm gold (229,211,156)→(152,120,92), linear falloff ≈ e^(−r/4% of the short side) with a wide skirt to ~16%.
// Deterministic: a pure function of the frame (t, S); nothing carried between frames.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const LOOK = {
  // glow (scene-linear units)
  threshold: 1.25, knee: 0.6, karis: 6.0, clampMax: 48.0, mist: 0.03,
  hot: 1.6, hotLo: 2.0, hotHi: 9.0,   // extra glow for hot sources (lamps, sun, meteor, bolts): ×(1 + hot) above hotHi
  bloom: 0.6,          // strength of the glow
  conserve: 0.85,      // how much of the bright light the glow takes away from where it came from (1 = energy-conserving)
  // per level (0 = half res … 6 = 1/128): weight and tint
  levelW: [0.35, 0.45, 0.6, 0.8, 0.75, 0.4, 0.16],
  levelTint: [[1.0, 1.0, 1.0], [1.0, 0.95, 0.9], [1.0, 0.9, 0.8], [1.0, 0.88, 0.76], [1.0, 0.89, 0.78], [1.0, 0.9, 0.82], [1.0, 0.92, 0.86]],
  // clarity (local contrast, midtones only)
  clarity: 0.3,
  // lens
  ca: 2.2,            // lateral chromatic aberration at the frame corner, px at 1080 wide
  vignette: 0.22,     // light loss in the far corners (linear)
  // exposure: S.light.exposure × 2^(base + shot trim)
  ev: 0.0,
  // highlight protection: a deterministic meter (log-average of this very frame) pulls exposure down only when a
  // frame is far brighter than normal (the gold power-up whiting out), never up; normal shots are untouched
  meterRef: 0.3, meterStrength: 0.7, meterMaxEV: 1.3,
  shotEV: { A: 0, B: 0, C1: -0.1, C2: -0.1, C3: -0.1, D: -0.1, E: 0, F: -0.4, G: 0 },
  // tone curve (Lottes 2016 on the max-RGB norm)
  // fitted to norio's frames (with the lift): scene .012→.062, .035→.132, .088→.241, .18→.372, .4→.566, 1→.792, 3→.945, 10→.991 (sRGB)
  contrast: 1.46, shoulder: 1.0, hdrMax: 32.0, midIn: 0.18, midOut: 0.10,
  crosstalk: 4.5, sat: 1.0, crossSat: 2.2,
  wb: [1.0, 0.985, 0.945],               // scene white balance, a touch warm
  // grade (display space)
  hueViolet: 18, hueRose: 22,            // degrees: violet → blue, mauve/pink → warm rose-peach
  lift: [0.033, 0.030, 0.041],           // black floor, violet (norio's darkest pixels sit at ≈ .05)
  shadowTint: [0.955, 0.985, 1.07],      // split-tone: shadows lean cool violet
  gamma: [0.995, 1.0, 1.01],
  gain: [1.0, 0.975, 0.93],              // peach-gold highlights
  midTint: [1.02, 0.99, 0.965],          // rose mids
  vibrance: 0.15, saturation: 1.03,
  // grain & dither
  grain: 0.022, grainChroma: 0.25, dither: 1.0,
  debug: 0,           // 1 = bloom only, 2 = no grade (curve only), 3 = clarity mask
};

const N_LEVELS = 7;

const VS = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const COMMON = `
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 safe3(vec3 c) { return (any(isnan(c)) || any(isinf(c))) ? vec3(0.0) : clamp(c, vec3(0.0), vec3(60000.0)); }
`;

// full res → half res: 13-tap (Jimenez), each tap clamped + bright-passed, groups combined with a soft Karis weight
const PRE_FS = COMMON + `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uTh, uKnee, uKaris, uClamp, uMist, uHot, uHotLo, uHotHi;
varying vec2 vUv;
vec3 bright(vec2 uv) {
  vec3 c = safe3(texture2D(tSrc, uv).rgb);
  float br = max(c.r, max(c.g, c.b));
  c *= min(1.0, uClamp / max(br, 1e-4));
  br = min(br, uClamp);
  float rq = clamp(br - uTh + uKnee, 0.0, 2.0 * uKnee);
  rq = rq * rq / (4.0 * uKnee + 1e-5);
  float k = max(rq, br - uTh) / max(br, 1e-5);
  return (c * k + c * uMist) * (1.0 + uHot * smoothstep(uHotLo, uHotHi, br));
}
float kw(vec3 c) { return 1.0 / (1.0 + luma(c) / uKaris); }
void main() {
  vec2 t = uTexel;
  vec3 A = bright(vUv + t * vec2(-2.0, -2.0)), B = bright(vUv + t * vec2(0.0, -2.0)), C = bright(vUv + t * vec2(2.0, -2.0));
  vec3 D = bright(vUv + t * vec2(-1.0, -1.0)), E = bright(vUv + t * vec2(1.0, -1.0));
  vec3 F = bright(vUv + t * vec2(-2.0, 0.0)), G = bright(vUv), H = bright(vUv + t * vec2(2.0, 0.0));
  vec3 I = bright(vUv + t * vec2(-1.0, 1.0)), J = bright(vUv + t * vec2(1.0, 1.0));
  vec3 K = bright(vUv + t * vec2(-2.0, 2.0)), L = bright(vUv + t * vec2(0.0, 2.0)), M = bright(vUv + t * vec2(2.0, 2.0));
  vec3 g0 = (D + E + I + J) * 0.25, g1 = (A + B + F + G) * 0.25, g2 = (B + C + G + H) * 0.25, g3 = (F + G + K + L) * 0.25, g4 = (G + H + L + M) * 0.25;
  float w0 = 0.5 * kw(g0), w1 = 0.125 * kw(g1), w2 = 0.125 * kw(g2), w3 = 0.125 * kw(g3), w4 = 0.125 * kw(g4);
  vec3 o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  gl_FragColor = vec4(o, 1.0);
}
`;

// plain 13-tap downsample (also used for the clarity copy, from the unthresholded frame when uRaw = 1)
const DOWN_FS = COMMON + `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uRaw, uClamp;
varying vec2 vUv;
vec3 tap(vec2 uv) { vec3 c = texture2D(tSrc, uv).rgb; if (uRaw > 0.5) { c = safe3(c); c = min(c, vec3(uClamp)); } return c; }
void main() {
  vec2 t = uTexel;
  vec3 A = tap(vUv + t * vec2(-2.0, -2.0)), B = tap(vUv + t * vec2(0.0, -2.0)), C = tap(vUv + t * vec2(2.0, -2.0));
  vec3 D = tap(vUv + t * vec2(-1.0, -1.0)), E = tap(vUv + t * vec2(1.0, -1.0));
  vec3 F = tap(vUv + t * vec2(-2.0, 0.0)), G = tap(vUv), H = tap(vUv + t * vec2(2.0, 0.0));
  vec3 I = tap(vUv + t * vec2(-1.0, 1.0)), J = tap(vUv + t * vec2(1.0, 1.0));
  vec3 K = tap(vUv + t * vec2(-2.0, 2.0)), L = tap(vUv + t * vec2(0.0, 2.0)), M = tap(vUv + t * vec2(2.0, 2.0));
  vec3 o = (D + E + I + J) * 0.125 + (A + C + K + M) * 0.03125 + (B + F + H + L) * 0.0625 + G * 0.125;
  gl_FragColor = vec4(o, 1.0);
}
`;

// 3×3 tent upsample of the coarser level + this level × its weight/tint
const UP_FS = `
uniform sampler2D tLow;
uniform sampler2D tCur;
uniform vec2 uTexelLow;
uniform vec3 uW;
uniform float uHasLow;
varying vec2 vUv;
vec3 tent(sampler2D s, vec2 uv, vec2 t) {
  vec3 o = texture2D(s, uv).rgb * 4.0;
  o += (texture2D(s, uv + vec2(-t.x, 0.0)).rgb + texture2D(s, uv + vec2(t.x, 0.0)).rgb + texture2D(s, uv + vec2(0.0, -t.y)).rgb + texture2D(s, uv + vec2(0.0, t.y)).rgb) * 2.0;
  o += texture2D(s, uv - t).rgb + texture2D(s, uv + t).rgb + texture2D(s, uv + vec2(t.x, -t.y)).rgb + texture2D(s, uv + vec2(-t.x, t.y)).rgb;
  return o / 16.0;
}
void main() {
  vec3 o = texture2D(tCur, vUv).rgb * uW;
  if (uHasLow > 0.5) o += tent(tLow, vUv, uTexelLow);
  gl_FragColor = vec4(o, 1.0);
}
`;

const COMP_FS = COMMON + `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tBlur;
uniform sampler2D tMeter;
uniform float uMeterRef, uMeterK, uMeterMax;
uniform vec2 uRes;
uniform vec2 uBloomTexel;
uniform vec2 uBlurTexel;
uniform float uExposure, uBloom, uConserve, uClarity, uCA, uVig;
uniform float uTh, uKnee, uClamp, uMist, uHueV, uHueR, uHot, uHotLo, uHotHi;
uniform vec3 uWB, uShadowTint;
uniform float uA, uD, uB, uC, uCross, uSat, uCrossSat;
uniform vec3 uLift, uGamma, uGain, uMidTint;
uniform float uVibrance, uSaturation;
uniform float uGrain, uGrainChroma, uDither, uSeed, uGrainScale;
uniform float uDebug;
varying vec2 vUv;

vec3 tent(sampler2D s, vec2 uv, vec2 t) {
  vec3 o = texture2D(s, uv).rgb * 4.0;
  o += (texture2D(s, uv + vec2(-t.x, 0.0)).rgb + texture2D(s, uv + vec2(t.x, 0.0)).rgb + texture2D(s, uv + vec2(0.0, -t.y)).rgb + texture2D(s, uv + vec2(0.0, t.y)).rgb) * 2.0;
  o += texture2D(s, uv - t).rgb + texture2D(s, uv + t).rgb + texture2D(s, uv + vec2(t.x, -t.y)).rgb + texture2D(s, uv + vec2(-t.x, t.y)).rgb;
  return o / 16.0;
}
float curve(float x) { x = max(x, 0.0); return pow(x, uA) / (pow(x, uA * uD) * uB + uC); }
// Lottes: tone-map the max-RGB peak, keep the hue ratio, crosstalk toward white as the peak saturates
vec3 tonemap(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 1e-7) return vec3(0.0);
  vec3 ratio = c / peak;
  float tp = clamp(curve(peak), 0.0, 1.0);
  ratio = pow(max(ratio, 0.0), vec3(uSat / uCrossSat));
  ratio = mix(ratio, vec3(1.0), pow(tp, uCross));
  ratio = pow(ratio, vec3(uCrossSat));
  return tp * ratio;
}
vec3 toSRGB(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

void main() {
  vec2 uv = vUv;
  // ---- lens: lateral chromatic aberration, zero in the centre, growing toward the edge ----
  vec2 dc = (uv - 0.5) * uRes;
  float rr = length(dc) / (0.5 * length(uRes));          // 0 centre .. 1 corner
  float caPx = uCA * smoothstep(0.25, 1.0, rr) * rr;
  vec3 c;
  if (caPx > 0.2) {
    vec2 off = normalize(dc + 1e-4) * caPx / uRes;
    c = vec3(texture2D(tScene, uv - off).r, texture2D(tScene, uv).g, texture2D(tScene, uv + off * 0.9).b);
  } else c = texture2D(tScene, uv).rgb;
  c = safe3(c);
  vec3 bl = tent(tBloom, uv, uBloomTexel);
  vec3 bk = tent(tBlur, uv, uBlurTexel);

  // the light the glow spreads is taken from where it came from (same bright pass as the pyramid)
  {
    vec3 cc = c;
    float br = max(cc.r, max(cc.g, cc.b));
    cc *= min(1.0, uClamp / max(br, 1e-4));
    br = min(br, uClamp);
    float rq = clamp(br - uTh + uKnee, 0.0, 2.0 * uKnee);
    rq = rq * rq / (4.0 * uKnee + 1e-5);
    vec3 bp = (cc * (max(rq, br - uTh) / max(br, 1e-5)) + cc * uMist) * (1.0 + uHot * smoothstep(uHotLo, uHotHi, br));
    c -= bp * uBloom * uConserve;
  }
  // highlight protection from the frame's own meter (soft, only downward)
  float mlog = texture2D(tMeter, vec2(0.5)).r;
  float over = mlog - log2(uMeterRef);
  float evp = -min(uMeterMax, uMeterK * (over > 0.0 ? over + 0.0 : 0.0) * smoothstep(0.0, 0.6, over));
  float ex = uExposure * exp2(evp);
  c *= ex * uWB; bl *= ex * uWB; bk *= ex;

  // ---- clarity: midtone local contrast in log luminance (no halos on ink lines: clamped, midtone-weighted) ----
  float L = luma(c), Lb = luma(bk);
  float lm = log2(max(L, 1e-5) + 0.002);
  float mid = smoothstep(-9.0, -5.0, lm) * (1.0 - smoothstep(-1.2, 1.2, lm));
  float ratio = clamp((L + 0.004) / (Lb + 0.004), 0.5, 2.0);
  float boost = pow(ratio, uClarity * mid);
  c *= boost;

  // ---- glow ----
  c += bl * uBloom;

  // ---- optical vignette (cos^4-ish, elliptical to the frame) ----
  vec2 q = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.0;
  float vr = dot(q, q) / dot(vec2(uRes.x / uRes.y, 1.0), vec2(uRes.x / uRes.y, 1.0));
  c *= 1.0 - uVig * smoothstep(0.15, 1.0, vr);

  if (uDebug > 0.5 && uDebug < 1.5) { gl_FragColor = vec4(toSRGB(bl * uBloom / (1.0 + bl * uBloom)), 1.0); return; }
  if (uDebug > 2.5) { gl_FragColor = vec4(vec3(mid), 1.0); return; }

  // ---- tone curve ----
  vec3 d = tonemap(max(c, 0.0));
  vec3 e = toSRGB(d);
  if (uDebug < 1.5) {
    // ---- hue: violet leans blue, mauve/pink leans warm (Shinkai's blue-vs-peach dusk instead of lavender) ----
    {
      float Y0 = dot(e, vec3(0.2126, 0.7152, 0.0722));
      vec2 cbcr = vec2((e.b - Y0) / 1.8556, (e.r - Y0) / 1.5748);
      float ch = length(cbcr);
      if (ch > 1e-4) {
        float h = degrees(atan(cbcr.y, cbcr.x));
        float wv = 0.5 + 0.5 * cos(3.14159 * clamp((h - 26.0) / 30.0, -1.0, 1.0));
        float wr = 0.5 + 0.5 * cos(3.14159 * clamp((h - 75.0) / 42.0, -1.0, 1.0));
        float dh = radians(-uHueV * wv + uHueR * wr) * smoothstep(0.01, 0.06, ch);
        float cs = cos(dh), sn = sin(dh);
        cbcr = vec2(cbcr.x * cs - cbcr.y * sn, cbcr.x * sn + cbcr.y * cs);
        e = vec3(Y0 + 1.5748 * cbcr.y, Y0 - 0.1873 * cbcr.x - 0.4681 * cbcr.y, Y0 + 1.8556 * cbcr.x);
        e = max(e, 0.0);
      }
    }
    // ---- magic-hour grade (display space) ----
    float Y = dot(e, vec3(0.2126, 0.7152, 0.0722));
    // rose midtones
    float mw = smoothstep(0.05, 0.4, Y) * (1.0 - smoothstep(0.5, 0.95, Y));
    e *= mix(vec3(1.0), uMidTint, mw);
    // split-tone: cool violet shadows
    e *= mix(uShadowTint, vec3(1.0), smoothstep(0.02, 0.32, Y));
    // lift / gamma / gain (ASC-like)
    e = uLift + (1.0 - uLift) * e;
    e = pow(max(e, 0.0), 1.0 / uGamma);
    e = mix(e, e * uGain, smoothstep(0.35, 1.0, Y));
    // vibrance + saturation
    float Y2 = dot(e, vec3(0.2126, 0.7152, 0.0722));
    float mx = max(e.r, max(e.g, e.b)), mn = min(e.r, min(e.g, e.b));
    float s = (mx - mn) / max(mx, 1e-4);
    float vib = 1.0 + uVibrance * (1.0 - s) * (1.0 - smoothstep(0.75, 1.0, Y2));
    e = mix(vec3(Y2), e, uSaturation * vib);
  }
  e = clamp(e, 0.0, 1.0);

  // ---- grain (luminance-weighted, mostly mono) + dither ----
  vec2 px = floor(gl_FragCoord.xy);
  float n1 = h12(px + uSeed * 37.13) + h12(px * 1.37 + uSeed * 11.7 + 3.1) - 1.0;   // triangular, -1..1
  float n2 = h12(px + uSeed * 19.7 + 7.7) - 0.5;
  float n3 = h12(px + uSeed * 23.1 + 13.3) - 0.5;
  float Yg = dot(e, vec3(0.2126, 0.7152, 0.0722));
  float gw = (0.55 + 0.45 * sin(3.14159 * clamp(Yg, 0.0, 1.0))) * (1.0 - 0.6 * smoothstep(0.8, 1.0, Yg));
  vec3 gn = vec3(n1) + uGrainChroma * vec3(n2, 0.0, n3);
  e += gn * uGrain * uGrainScale * gw;
  float dt = (h12(px + 91.7 + uSeed) + h12(px.yx + 17.3 + uSeed) - 1.0) / 255.0;
  e += dt * uDither;
  gl_FragColor = vec4(clamp(e, 0.0, 1.0), 1.0);
}
`;

// 1×1 meter: centre-weighted log-average luminance of the 1/4-res copy (16×16 taps)
const METER_FS = COMMON + `
uniform sampler2D tSrc;
varying vec2 vUv;
void main() {
  float acc = 0.0, ws = 0.0;
  for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) {
    vec2 uv = (vec2(float(i), float(j)) + 0.5) / 16.0;
    vec2 d = (uv - 0.5) * 2.0;
    float w = 1.0 - 0.5 * dot(d, d) * 0.5;
    acc += log2(luma(texture2D(tSrc, uv).rgb) + 1e-3) * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 0.0, 0.0, 1.0);
}
`;

// a tiny float copy of the HDR frame for the luminance probe (test scenes only)
const PROBE_FS = `
uniform sampler2D tSrc;
varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0); }
`;

function lottes(a, d, hdrMax, midIn, midOut) {
  const ad = a * d;
  const b = (-Math.pow(midIn, a) + Math.pow(hdrMax, a) * midOut) / ((Math.pow(hdrMax, ad) - Math.pow(midIn, ad)) * midOut);
  const c = (Math.pow(hdrMax, ad) * Math.pow(midIn, a) - Math.pow(hdrMax, a) * Math.pow(midIn, ad) * midOut) / ((Math.pow(hdrMax, ad) - Math.pow(midIn, ad)) * midOut);
  return { b, c };
}

class FinishPass extends Pass {
  constructor(W, H, owner) {
    super();
    this.owner = owner;
    this.needsSwap = true;
    this.quad = new FullScreenQuad();
    const rt = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    this.down = []; this.up = [];
    let w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    for (let i = 0; i < N_LEVELS; i++) {
      this.down.push(rt(w, h)); this.up.push(rt(w, h));
      w = Math.max(1, Math.ceil(w / 2)); h = Math.max(1, Math.ceil(h / 2));
    }
    this.blurA = rt(Math.ceil(W / 2), Math.ceil(H / 2));
    this.blurB = rt(Math.ceil(W / 4), Math.ceil(H / 4));
    this.meterRT = rt(1, 1, THREE.FloatType);
    this.probeRT = rt(Math.max(8, Math.round(W / 8)), Math.max(8, Math.round(H / 8)), THREE.FloatType);
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.mPre = mat(PRE_FS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uTh: { value: 1 }, uKnee: { value: 0.5 }, uKaris: { value: 6 }, uClamp: { value: 48 }, uMist: { value: 0.04 }, uHot: { value: 0 }, uHotLo: { value: 2 }, uHotHi: { value: 9 } });
    this.mDown = mat(DOWN_FS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uRaw: { value: 0 }, uClamp: { value: 48 } });
    this.mUp = mat(UP_FS, { tLow: { value: null }, tCur: { value: null }, uTexelLow: { value: new THREE.Vector2() }, uW: { value: new THREE.Vector3(1, 1, 1) }, uHasLow: { value: 0 } });
    this.mProbe = mat(PROBE_FS, { tSrc: { value: null } });
    this.mMeter = mat(METER_FS, { tSrc: { value: null } });
    this.mComp = mat(COMP_FS, {
      tScene: { value: null }, tBloom: { value: null }, tBlur: { value: null }, tMeter: { value: null },
      uMeterRef: { value: 0.36 }, uMeterK: { value: 0.55 }, uMeterMax: { value: 1.2 },
      uRes: { value: new THREE.Vector2(W, H) }, uBloomTexel: { value: new THREE.Vector2() }, uBlurTexel: { value: new THREE.Vector2() },
      uExposure: { value: 1 }, uBloom: { value: 0.5 }, uConserve: { value: 0.85 }, uClarity: { value: 0.2 }, uCA: { value: 2 }, uVig: { value: 0.2 },
      uTh: { value: 1 }, uKnee: { value: 0.5 }, uClamp: { value: 48 }, uMist: { value: 0.03 }, uHueV: { value: 0 }, uHueR: { value: 0 }, uWB: { value: new THREE.Vector3(1, 1, 1) },
      uHot: { value: 0 }, uHotLo: { value: 2 }, uHotHi: { value: 9 }, uShadowTint: { value: new THREE.Vector3(1, 1, 1) },
      uA: { value: 1.4 }, uD: { value: 0.98 }, uB: { value: 1 }, uC: { value: 0 }, uCross: { value: 3 }, uSat: { value: 1 }, uCrossSat: { value: 2 },
      uLift: { value: new THREE.Vector3() }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uMidTint: { value: new THREE.Vector3(1, 1, 1) },
      uVibrance: { value: 0.2 }, uSaturation: { value: 1 },
      uGrain: { value: 0.02 }, uGrainChroma: { value: 0.25 }, uDither: { value: 1 }, uSeed: { value: 0 }, uGrainScale: { value: 1 },
      uDebug: { value: 0 },
    });
    this.W = W; this.H = H;
  }

  draw(renderer, material, target) {
    this.quad.material = material;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }

  render(renderer, writeBuffer, readBuffer) {
    const P = this.owner.params, o = this.owner;
    const src = readBuffer.texture;
    const iw = readBuffer.width, ih = readBuffer.height;
    // ---- probe (test scenes): log the linear luminance distribution of the input ----
    if (o.probe) this.runProbe(renderer, src);
    // ---- glow pyramid ----
    let u = this.mPre.uniforms;
    u.tSrc.value = src; u.uTexel.value.set(1 / iw, 1 / ih); u.uTh.value = P.threshold; u.uKnee.value = P.knee; u.uKaris.value = P.karis; u.uClamp.value = P.clampMax; u.uMist.value = P.mist;
    u.uHot.value = P.hot; u.uHotLo.value = P.hotLo; u.uHotHi.value = P.hotHi;
    this.draw(renderer, this.mPre, this.down[0]);
    u = this.mDown.uniforms; u.uRaw.value = 0;
    for (let i = 1; i < N_LEVELS; i++) {
      const s = this.down[i - 1];
      u.tSrc.value = s.texture; u.uTexel.value.set(1 / s.width, 1 / s.height);
      this.draw(renderer, this.mDown, this.down[i]);
    }
    u = this.mUp.uniforms;
    let tw = [0, 0, 0];
    for (let i = N_LEVELS - 1; i >= 0; i--) {
      const w = P.levelW[i] ?? 0, tint = P.levelTint[i] ?? [1, 1, 1];
      u.uW.value.set(w * tint[0], w * tint[1], w * tint[2]);
      tw[0] += w * tint[0]; tw[1] += w * tint[1]; tw[2] += w * tint[2];
      u.tCur.value = this.down[i].texture;
      if (i < N_LEVELS - 1) { const lo = this.up[i + 1]; u.tLow.value = lo.texture; u.uTexelLow.value.set(1 / lo.width, 1 / lo.height); u.uHasLow.value = 1; }
      else { u.tLow.value = null; u.uHasLow.value = 0; }
      this.draw(renderer, this.mUp, this.up[i]);
    }
    // ---- clarity copy: raw frame → 1/2 → 1/4 ----
    u = this.mDown.uniforms; u.uRaw.value = 1; u.uClamp.value = 16.0;
    u.tSrc.value = src; u.uTexel.value.set(1 / iw, 1 / ih); this.draw(renderer, this.mDown, this.blurA);
    u.uRaw.value = 0; u.tSrc.value = this.blurA.texture; u.uTexel.value.set(1 / this.blurA.width, 1 / this.blurA.height); this.draw(renderer, this.mDown, this.blurB);
    this.mMeter.uniforms.tSrc.value = this.blurB.texture; this.draw(renderer, this.mMeter, this.meterRT);
    // ---- composite ----
    const c = this.mComp.uniforms;
    const lum = (tw[0] * 0.2126 + tw[1] * 0.7152 + tw[2] * 0.0722) || 1;
    c.tScene.value = src; c.tBloom.value = this.up[0].texture; c.tBlur.value = this.blurB.texture; c.tMeter.value = this.meterRT.texture;
    c.uMeterRef.value = P.meterRef; c.uMeterK.value = P.meterStrength; c.uMeterMax.value = P.meterMaxEV;
    c.uRes.value.set(iw, ih);
    c.uBloomTexel.value.set(1 / this.up[0].width, 1 / this.up[0].height);
    c.uBlurTexel.value.set(1 / this.blurB.width, 1 / this.blurB.height);
    c.uExposure.value = o.exposure;
    c.uBloom.value = P.bloom / lum; c.uConserve.value = P.conserve * lum;
    c.uTh.value = P.threshold; c.uKnee.value = P.knee; c.uClamp.value = P.clampMax; c.uMist.value = P.mist;
    c.uHueV.value = P.hueViolet; c.uHueR.value = P.hueRose; c.uWB.value.set(...P.wb);
    c.uHot.value = P.hot; c.uHotLo.value = P.hotLo; c.uHotHi.value = P.hotHi; c.uShadowTint.value.set(...P.shadowTint);
    c.uClarity.value = P.clarity; c.uCA.value = P.ca * (iw / 1080); c.uVig.value = P.vignette;
    const k = lottes(P.contrast, P.shoulder, P.hdrMax, P.midIn, P.midOut);
    c.uA.value = P.contrast; c.uD.value = P.shoulder; c.uB.value = k.b; c.uC.value = k.c;
    c.uCross.value = P.crosstalk; c.uSat.value = P.sat; c.uCrossSat.value = P.crossSat;
    c.uLift.value.set(...P.lift); c.uGamma.value.set(...P.gamma); c.uGain.value.set(...P.gain); c.uMidTint.value.set(...P.midTint);
    c.uVibrance.value = P.vibrance; c.uSaturation.value = P.saturation;
    c.uGrain.value = P.grain; c.uGrainChroma.value = P.grainChroma; c.uDither.value = P.dither;
    c.uSeed.value = o.frame % 997; c.uGrainScale.value = Math.min(1, Math.max(0.35, iw / 1080));
    c.uDebug.value = P.debug;
    this.draw(renderer, this.mComp, this.renderToScreen ? null : writeBuffer);
  }

  runProbe(renderer, src) {
    const r = this.probeRT;
    this.mProbe.uniforms.tSrc.value = src;
    this.draw(renderer, this.mProbe, r);
    const buf = new Float32Array(r.width * r.height * 4);
    renderer.readRenderTargetPixels(r, 0, 0, r.width, r.height, buf);
    const n = r.width * r.height, Ls = new Float32Array(n);
    let mx = 0, sat = 0;
    for (let i = 0; i < n; i++) {
      const R = buf[i * 4], G = buf[i * 4 + 1], B = buf[i * 4 + 2];
      Ls[i] = 0.2126 * R + 0.7152 * G + 0.0722 * B; mx = Math.max(mx, R, G, B);
    }
    Ls.sort();
    const q = (p) => Ls[Math.min(n - 1, Math.floor(p * n))].toFixed(4);
    let lg = 0; for (let i = 0; i < n; i++) lg += Math.log(Ls[i] + 1e-4); lg = Math.exp(lg / n);
    console.log(`[test] probe t=${this.owner.t.toFixed(2)} shot=${this.owner.shot} p01=${q(0.01)} p05=${q(0.05)} p25=${q(0.25)} p50=${q(0.5)} p75=${q(0.75)} p95=${q(0.95)} p99=${q(0.99)} p999=${q(0.999)} max=${mx.toFixed(2)} geo=${lg.toFixed(4)}`);
  }

  setSize() { /* fixed film resolution */ }
  dispose() { [...this.down, ...this.up, this.blurA, this.blurB, this.meterRT, this.probeRT].forEach((t) => t.dispose()); this.quad.dispose(); }
}

export default class PostC {
  constructor(ctx) {
    this.ctx = ctx;
    this.params = LOOK;
    this.exposure = 1; this.frame = 0; this.t = 0; this.shot = 'A'; this.probe = false;
    this.pass = new FinishPass(ctx.W, ctx.H, this);
    this.passes = [this.pass];
  }
  update(t, S) {
    const P = this.params;
    this.t = t; this.shot = S.shot;
    this.frame = Math.round(t * this.ctx.ST.FPS);       // grain keyed to the frame: every sub-frame shares it
    const ev = P.ev + (P.shotEV[S.shot] ?? 0);
    this.exposure = (S.light?.exposure ?? 1) * Math.pow(2, ev);
  }
}