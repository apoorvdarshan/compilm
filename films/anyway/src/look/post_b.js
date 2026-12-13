// look/post_b — DIRECTION B: a painterly anime-print finish.
// Input: the linear HDR frame (half float). Output: display sRGB (the renderer does no conversion).
//  1. bloom: a 7-level dual-filter glow (13-tap Karis-weighted prefilter, tent upsampling) on what rises above a soft
//     threshold, so lights, the sun, sky glare and the aura glow wide and soft while cel-shaded characters stay crisp.
//     Each level carries its own tint: neutral near the source, warm orange-red halation at the edge radius, a pink
//     haze in the widest levels (film halation + magic-hour air).
//  2. film diffusion: a second, low-threshold mid-radius glow (a pro-mist filter): highlights bleed softly into
//     their surroundings, the image breathes.
//  3. lens: slight lateral chromatic aberration toward the frame edges; exposure from S.light.exposure.
//  4. tone: a log contrast around mid grey (hue kept), then a hue-preserving filmic shoulder that rolls off gently
//     and only bleaches toward white for real overexposure (no washed-out sky, no clipped flat whites).
//  5. Shinkai magic-hour grade in display space: teal-blue deep shadows -> lavender shadows -> pink upper mids ->
//     gold highlights (luma-neutral split toning), blacks lifted toward blue, vibrance + extra warm-highlight
//     saturation, a very subtle soft posterisation of the deep shadows only (painted shadow flats).
//  6. print: a faint procedural paper / canvas tooth (<=3%), a soft violet vignette, fine animated grain
//     (keyed to the film frame so every motion-blur sub-frame shares it).
// Flashes belong to anime2d; nothing here flashes.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FPS } from '../story.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// --- glow chain: downsample (the first pass prefilters: exposure, clamp, soft threshold, Karis average) ---
const DOWN_FRAG = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uPrefilter;
uniform float uExposure;
uniform float uThreshold;
uniform float uKnee;
uniform float uClampMax;
varying vec2 vUv;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 pre(vec3 c) {
  c = min(max(c, 0.0) * uExposure, vec3(uClampMax));
  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  rq = rq * rq / (4.0 * uKnee + 1e-5);
  return c * (max(rq, br - uThreshold) / max(br, 1e-5));
}
vec3 tap(vec2 o) {
  vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb;
  return uPrefilter > 0.5 ? pre(c) : c;
}
vec3 grp(vec3 a, vec3 b, vec3 c, vec3 d, out float w) {
  vec3 m = (a + b + c + d) * 0.25;
  w = 1.0 / (1.0 + lum(m));
  return m;
}
void main() {
  vec3 A = tap(vec2(-2.0, 2.0)), B = tap(vec2(0.0, 2.0)), C = tap(vec2(2.0, 2.0));
  vec3 D = tap(vec2(-2.0, 0.0)), E = tap(vec2(0.0, 0.0)), F = tap(vec2(2.0, 0.0));
  vec3 G = tap(vec2(-2.0, -2.0)), H = tap(vec2(0.0, -2.0)), I = tap(vec2(2.0, -2.0));
  vec3 J = tap(vec2(-1.0, 1.0)), K = tap(vec2(1.0, 1.0)), L = tap(vec2(-1.0, -1.0)), M = tap(vec2(1.0, -1.0));
  vec3 o;
  if (uPrefilter > 0.5) {
    float w0, w1, w2, w3, w4;
    vec3 g0 = grp(J, K, L, M, w0), g1 = grp(A, B, D, E, w1), g2 = grp(B, C, E, F, w2);
    vec3 g3 = grp(D, E, G, H, w3), g4 = grp(E, F, H, I, w4);
    w0 *= 0.5; w1 *= 0.125; w2 *= 0.125; w3 *= 0.125; w4 *= 0.125;
    o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else {
    o = (J + K + L + M) * 0.125 + (A + C + G + I) * 0.03125 + (B + D + F + H) * 0.0625 + E * 0.125;
  }
  gl_FragColor = vec4(o, 1.0);
}
`;

// --- glow chain: tent upsample of the coarser (accumulated) level + this level's own contribution ---
const UP_FRAG = /* glsl */`
uniform sampler2D tLow;
uniform sampler2D tCur;
uniform vec2 uTexelLow;
uniform float uRadius;
uniform vec3 uLowW;
uniform vec3 uCurW;
varying vec2 vUv;
void main() {
  vec2 d = uTexelLow * uRadius;
  vec3 s = texture2D(tLow, vUv + vec2(-d.x, d.y)).rgb + texture2D(tLow, vUv + vec2(d.x, d.y)).rgb
         + texture2D(tLow, vUv + vec2(-d.x, -d.y)).rgb + texture2D(tLow, vUv + vec2(d.x, -d.y)).rgb;
  s += 2.0 * (texture2D(tLow, vUv + vec2(0.0, d.y)).rgb + texture2D(tLow, vUv + vec2(0.0, -d.y)).rgb
            + texture2D(tLow, vUv + vec2(-d.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(d.x, 0.0)).rgb);
  s += 4.0 * texture2D(tLow, vUv).rgb;
  gl_FragColor = vec4(s * (1.0 / 16.0) * uLowW + texture2D(tCur, vUv).rgb * uCurW, 1.0);
}
`;

// --- a static paper / canvas tooth in film pixels, generated once (stored in .r, roughly -1..1) ---
const PAPER_FRAG = /* glsl */`
uniform vec2 uRes;
varying vec2 vUv;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; }
  return s;
}
void main() {
  vec2 px = vUv * vec2(1080.0, 1920.0);
  // canvas weave: over-under threads ~4.4 film px apart, gently wandering
  vec2 w = px / 4.4 + vec2(fbm(px * 0.013), fbm(px * 0.013 + 7.3)) * 2.2;
  float tx = abs(sin(w.x * 3.14159265)), ty = abs(sin(w.y * 3.14159265));
  float ou = step(0.0, sin(w.x * 1.5707963) * sin(w.y * 1.5707963));
  float weave = mix(tx, ty, ou) - 0.6;
  weave *= smoothstep(0.55, 0.95, uRes.y / 1920.0);          // fades out at preview sizes (it would alias)
  // paper fibres: thin stretched streaks at a few angles
  float fib = 0.0;
  for (int k = 0; k < 3; k++) {
    float a = float(k) * 2.094 + 0.37;
    vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * px;
    fib += vnoise(vec2(q.x * 0.28, q.y * 0.022) + float(k) * 13.7) - 0.5;
  }
  // pulp tooth: mottled density at ~20-150 px
  float tooth = fbm(px * 0.012) - 0.5;
  float fine = vnoise(px * 0.45) - 0.5;
  float v = weave * 0.55 + fib * 0.45 + tooth * 1.1 + fine * 0.35;
  gl_FragColor = vec4(v, 0.0, 0.0, 1.0);
}
`;

// --- the finish ---
const COMP_FRAG = /* glsl */`
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tDiff;
uniform sampler2D tPaper;
uniform sampler2D tAdapt;
uniform vec2 uAdaptTexel;
uniform float uAdapt;
uniform vec2 uRes;
uniform vec2 uBloomTexel;
uniform vec2 uDiffTexel;
uniform float uExposure;
uniform float uBloom;
uniform float uDiff;
uniform float uContrast;
uniform float uShoulder;
uniform float uDesat;
uniform float uCA;
uniform vec3 uShadMul;
uniform vec3 uTealMul;
uniform float uShadAmt;
uniform vec3 uHigh;
uniform vec3 uTop;
uniform vec3 uLift;
uniform float uSat;
uniform float uVib;
uniform float uWarmSat;
uniform float uPoster;
uniform float uPaper;
uniform float uVig;
uniform vec3 uVigCol;
uniform float uGrain;
uniform float uFrame;
uniform float uSharp;
uniform int uDebug;
varying vec2 vUv;

float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }

// hue-preserving filmic shoulder on the max channel; bleaches toward white only with real overexposure
vec3 tonemap(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak <= uShoulder) return c;
  float u = (peak - uShoulder) / (1.0 - uShoulder);
  float np = uShoulder + (1.0 - uShoulder) * u / (1.0 + u);
  vec3 r = c * (np / peak);
  float g = 1.0 - 1.0 / (uDesat * (peak - np) + 1.0);
  return mix(r, vec3(np), g);
}
vec3 tent4(sampler2D t, vec2 uv, vec2 tx) {
  return 0.25 * (texture2D(t, uv + vec2(-0.5, -0.5) * tx).rgb + texture2D(t, uv + vec2(0.5, -0.5) * tx).rgb
               + texture2D(t, uv + vec2(-0.5, 0.5) * tx).rgb + texture2D(t, uv + vec2(0.5, 0.5) * tx).rgb);
}
vec3 falseColour(float y) {
  if (y < 0.03) return vec3(0.05, 0.0, 0.15);
  if (y < 0.09) return vec3(0.1, 0.1, 0.6);
  if (y < 0.18) return vec3(0.0, 0.45, 0.9);
  if (y < 0.35) return vec3(0.0, 0.7, 0.4);
  if (y < 0.7) return vec3(0.5, 0.85, 0.1);
  if (y < 1.0) return vec3(1.0, 0.95, 0.1);
  if (y < 2.0) return vec3(1.0, 0.6, 0.0);
  if (y < 4.0) return vec3(1.0, 0.1, 0.0);
  if (y < 8.0) return vec3(1.0, 0.0, 0.8);
  return vec3(1.0);
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * uRes;
  float rn = length(p) / (0.5 * uRes.y);                 // 0 centre, ~1.15 at the corners of a 9:16 frame
  // lens: lateral chromatic aberration growing toward the edges (red outward, blue inward)
  vec2 dir = p / max(length(p), 1.0);
  vec2 off = dir * (uCA * (uRes.y / 1920.0) * rn * rn / 1.32) / uRes;
  vec3 col = vec3(texture2D(tScene, uv - off).r, texture2D(tScene, uv).g, texture2D(tScene, uv + off).b);
  col = max(col, 0.0);
  // crisp lines: a gentle 1-px unsharp mask on the photography (counteracts the diffusion softness)
  if (uSharp > 0.0) {
    vec2 tx = 1.0 / uRes;
    vec3 nb = texture2D(tScene, uv + vec2(tx.x, 0.0)).rgb + texture2D(tScene, uv - vec2(tx.x, 0.0)).rgb
            + texture2D(tScene, uv + vec2(0.0, tx.y)).rgb + texture2D(tScene, uv - vec2(0.0, tx.y)).rgb;
    vec3 c0 = texture2D(tScene, uv).rgb;
    float l0 = lum(c0), lb = lum(nb) * 0.25;
    float detail = clamp((l0 - lb) / (0.25 + l0 + lb), -0.25, 0.25);   // relative, so bright edges do not ring
    col *= 1.0 + uSharp * detail;
  }
  col *= uExposure;
  if (uDebug == 1) { gl_FragColor = vec4(falseColour(lum(col)), 1.0); return; }
  vec3 bl = tent4(tBloom, uv, uBloomTexel);
  vec3 df = tent4(tDiff, uv, uDiffTexel);
  if (uDebug == 2) { col = bl * uBloom + df * uDiff; }
  else col += bl * uBloom + df * uDiff;
  // local adaptation: where a wide neighbourhood is flooded with light (the aura at full blast) ease the exposure
  // a little, so it stays saturated gold instead of bleaching (the widest glow levels are the neighbourhood)
  float La = lum(tent4(tAdapt, uv, uAdaptTexel));
  col *= 1.0 / (1.0 + uAdapt * La);
  // filmic contrast in log around mid grey, on luminance only (hues kept)
  float L = lum(col);
  col *= pow(max(L, 1e-5) / 0.18, uContrast - 1.0);
  vec3 g = toSRGB(tonemap(col));
  if (uDebug == 3) { gl_FragColor = vec4(g, 1.0); return; }

  // --- Shinkai magic-hour grade (display space) ---
  float Y = lum(g);
  // shadows: multiplicative toning keeps the darks deep and saturated (navy, not milky): lavender-blue for most
  // things, teal for foliage and other greens (so they stay lush instead of going grey)
  float green = clamp((g.g - max(g.r, g.b)) * 7.0, 0.0, 1.0);
  float wSh = (1.0 - smoothstep(0.02, 0.34, Y)) * uShadAmt;
  g *= mix(vec3(1.0), mix(uShadMul, uTealMul, green), wSh);
  // highlights: luma-neutral offsets, pink in the upper mids, gold at the top
  float wHi = smoothstep(0.42, 0.68, Y) * (1.0 - smoothstep(0.78, 0.96, Y));
  float wTop = smoothstep(0.70, 0.96, Y);
  g += uHigh * wHi + uTop * wTop;
  g = max(g, 0.0);
  // vibrance, plus extra saturation in the warm highlights
  float mx = max(g.r, max(g.g, g.b)), mn = min(g.r, min(g.g, g.b));
  float sat = (mx - mn) / max(mx, 1e-4);
  float Y2 = lum(g);
  float warm = clamp((g.r - g.b) * 2.5, 0.0, 1.0) * smoothstep(0.30, 0.75, Y2);
  float s = uSat + uVib * (1.0 - sat) * (1.0 - sat) + uWarmSat * warm;
  g = max(mix(vec3(Y2), g, s), 0.0);
  // a very subtle soft posterisation of the deep shadows only (painted shadow flats)
  float Yp = lum(g);
  float n = 16.0;
  float q = Yp * n;
  float Yq = (floor(q) + smoothstep(0.3, 0.7, fract(q))) / n;
  float pm = (1.0 - smoothstep(0.07, 0.22, Yp)) * uPoster;
  g *= mix(1.0, clamp(Yq / max(Yp, 1e-4), 0.0, 2.0), pm);
  // blacks lifted slightly toward blue
  g = g + uLift * (1.0 - g);
  // print: paper / canvas tooth, strongest in the mid tones
  float Yf = lum(g);
  float pap = clamp(texture2D(tPaper, uv).r, -1.3, 1.3);          // x uPaper: at most ~3% in the mid tones
  g *= 1.0 + pap * uPaper * (0.3 + 2.8 * Yf * (1.0 - Yf));
  // vignette, toward violet
  float v = smoothstep(0.5, 1.3, rn) * uVig;
  g *= mix(vec3(1.0), uVigCol, v);
  // fine animated grain: soft 1-2 px clumps + per-pixel sparkle, mostly luminance, keyed to the film frame
  vec2 fp = floor(gl_FragCoord.xy);
  float fr = uFrame;
  float h0 = hash13(vec3(fp, fr * 1.618 + 0.5));
  float h1 = hash13(vec3(fp + vec2(17.0, 59.0), fr * 1.618 + 3.7));
  vec2 cp = floor(fp * 0.5);
  float h2 = hash13(vec3(cp, fr * 2.718 + 9.1));
  float gn = (h0 + h1 - 1.0) * 0.65 + (h2 - 0.5) * 0.7;
  float hc = hash13(vec3(fp + vec2(91.0, 7.0), fr * 1.618 + 5.3)) - 0.5;
  float gw = uGrain * (0.35 + 2.6 * Yf * (1.0 - Yf)) * (uRes.y / 1920.0 * 0.5 + 0.5);
  g += gw * (vec3(gn) + vec3(hc, -hc * 0.5, hc * 0.2) * 0.35);
  gl_FragColor = vec4(clamp(g, 0.0, 1.0), 1.0);
}
`;

// a hue (degrees) as a luma-neutral chroma offset of strength s (display space)
function tint(hueDeg, s) {
  const c = new THREE.Color().setHSL(((hueDeg % 360) + 360) % 360 / 360, 1, 0.5);
  const y = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return new THREE.Vector3((c.r - y) * s, (c.g - y) * s, (c.b - y) * s);
}
const lumOf = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const normTint = (c) => { const y = lumOf(c); return new THREE.Vector3(c[0] / y, c[1] / y, c[2] / y); };

const BLOOM_LEVELS = 7, DIFF_LEVELS = 5;
const mkRT = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
  type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
});

class Chain {
  // weights[i] (scalar) and tints[i] (rgb, luma 1) per level i (0 = half resolution)
  constructor(levels, weights, tints) {
    this.levels = levels; this.down = []; this.up = [];
    const sum = weights.reduce((a, b) => a + b, 0);
    this.w = weights.map((x, i) => normTint(tints[i]).multiplyScalar(x / sum));
  }
  setSize(w, h) {
    for (const rt of [...this.down, ...this.up]) rt.dispose();
    this.down = []; this.up = [];
    let cw = w, ch = h;
    for (let i = 0; i < this.levels; i++) {
      cw = Math.max(1, Math.ceil(cw / 2)); ch = Math.max(1, Math.ceil(ch / 2));
      this.down.push(mkRT(cw, ch));
      if (i < this.levels - 1) this.up.push(mkRT(cw, ch));
    }
  }
  dispose() { for (const rt of [...this.down, ...this.up]) rt.dispose(); }
}

class PostBPass extends Pass {
  constructor(w, h) {
    super();
    this.needsSwap = true;
    this.debug = 0;
    this.quad = new FullScreenQuad(null);
    const mat = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false });
    this.matDown = mat(DOWN_FRAG, {
      tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uPrefilter: { value: 0 }, uExposure: { value: 1 },
      uThreshold: { value: 1 }, uKnee: { value: 0.5 }, uClampMax: { value: 40 },
    });
    this.matUp = mat(UP_FRAG, {
      tLow: { value: null }, tCur: { value: null }, uTexelLow: { value: new THREE.Vector2() }, uRadius: { value: 1 },
      uLowW: { value: new THREE.Vector3(1, 1, 1) }, uCurW: { value: new THREE.Vector3(1, 1, 1) },
    });
    this.matPaper = mat(PAPER_FRAG, { uRes: { value: new THREE.Vector2(w, h) } });
    this.matComp = mat(COMP_FRAG, {
      tScene: { value: null }, tBloom: { value: null }, tDiff: { value: null }, tPaper: { value: null },
      tAdapt: { value: null }, uAdaptTexel: { value: new THREE.Vector2() }, uAdapt: { value: 0.4 },
      uRes: { value: new THREE.Vector2(w, h) }, uBloomTexel: { value: new THREE.Vector2() }, uDiffTexel: { value: new THREE.Vector2() },
      uExposure: { value: 1 }, uBloom: { value: 0.14 }, uDiff: { value: 0.10 }, uContrast: { value: 1.14 },
      uShoulder: { value: 0.52 }, uDesat: { value: 0.05 }, uCA: { value: 2.2 },
      uShadMul: { value: normTint([0.88, 0.92, 1.24]) }, uTealMul: { value: normTint([0.80, 1.0, 1.10]) }, uShadAmt: { value: 0.75 },
      uHigh: { value: tint(350, 0.03) }, uTop: { value: tint(38, 0.04) },
      uLift: { value: new THREE.Vector3(0.012, 0.016, 0.034) },
      uSat: { value: 1.06 }, uVib: { value: 0.22 }, uWarmSat: { value: 0.22 },
      uPoster: { value: 0.35 }, uPaper: { value: 0.022 }, uVig: { value: 0.22 }, uVigCol: { value: new THREE.Vector3(0.78, 0.76, 0.92) },
      uGrain: { value: 0.026 }, uFrame: { value: 0 }, uSharp: { value: 0.35 }, uDebug: { value: 0 },
    });
    // bloom: neutral near the source, warm halation at the edge radius, pink haze widest
    this.bloom = new Chain(BLOOM_LEVELS, [0.55, 0.7, 0.85, 0.95, 1.05, 1.1, 1.0], [
      [1.0, 0.94, 0.88], [1.0, 0.80, 0.64], [1.0, 0.70, 0.50], [1.0, 0.70, 0.55], [1.0, 0.74, 0.66], [1.0, 0.78, 0.80], [0.96, 0.80, 0.94],
    ]);
    this.bloomP = { threshold: 1.25, knee: 0.6, clamp: 36 };
    // film diffusion + edge halation: low threshold, mid radius; warm orange-red in the tight levels, so bright
    // edges (sky against rooftops and foliage, windows, lamps) bleed a warm fringe into the dark side
    this.diff = new Chain(DIFF_LEVELS, [0.35, 0.75, 1.0, 0.9, 0.6], [
      [1.0, 0.80, 0.66], [1.0, 0.76, 0.60], [1.0, 0.82, 0.72], [1.0, 0.88, 0.84], [1.0, 0.9, 0.92],
    ]);
    this.diffP = { threshold: 0.9, knee: 0.45, clamp: 6 };
    this.exposure = 1;
    this.bloomBoost = 1;
    this.paperRT = null;
    this.setSize(w, h);
  }

  setSize(w, h) {
    this.w = w; this.h = h;
    this.bloom.setSize(w, h); this.diff.setSize(w, h);
    if (this.paperRT) this.paperRT.dispose();
    this.paperRT = mkRT(w, h); this.paperDirty = true;
    this.matComp.uniforms.uRes.value.set(w, h);
    this.matPaper.uniforms.uRes.value.set(w, h);
  }

  draw(renderer, mat, target) { this.quad.material = mat; renderer.setRenderTarget(target); this.quad.render(renderer); }

  runChain(renderer, src, srcW, srcH, chain, P) {
    const d = this.matDown.uniforms;
    d.uExposure.value = this.exposure; d.uThreshold.value = P.threshold; d.uKnee.value = P.knee; d.uClampMax.value = P.clamp;
    let tex = src, tw = srcW, th = srcH;
    for (let i = 0; i < chain.levels; i++) {
      d.tSrc.value = tex; d.uTexel.value.set(1 / tw, 1 / th); d.uPrefilter.value = i === 0 ? 1 : 0;
      this.draw(renderer, this.matDown, chain.down[i]);
      tex = chain.down[i].texture; tw = chain.down[i].width; th = chain.down[i].height;
    }
    const u = this.matUp.uniforms;
    for (let i = chain.levels - 2; i >= 0; i--) {
      const low = i === chain.levels - 2 ? chain.down[i + 1] : chain.up[i + 1];
      u.tLow.value = low.texture; u.tCur.value = chain.down[i].texture;
      u.uTexelLow.value.set(1 / low.width, 1 / low.height); u.uRadius.value = 1.0;
      if (i === chain.levels - 2) u.uLowW.value.copy(chain.w[i + 1]); else u.uLowW.value.set(1, 1, 1);
      u.uCurW.value.copy(chain.w[i]);
      this.draw(renderer, this.matUp, chain.up[i]);
    }
    return chain.up[0];
  }

  render(renderer, writeBuffer, readBuffer) {
    const autoClear = renderer.autoClear; renderer.autoClear = false;
    if (this.paperDirty) { this.draw(renderer, this.matPaper, this.paperRT); this.paperDirty = false; }
    const src = readBuffer.texture, sw = readBuffer.width, sh = readBuffer.height;
    const b = this.runChain(renderer, src, sw, sh, this.bloom, this.bloomP);
    const df = this.runChain(renderer, src, sw, sh, this.diff, this.diffP);
    const c = this.matComp.uniforms;
    c.tScene.value = src; c.tBloom.value = b.texture; c.tDiff.value = df.texture; c.tPaper.value = this.paperRT.texture;
    c.uBloomTexel.value.set(1 / b.width, 1 / b.height); c.uDiffTexel.value.set(1 / df.width, 1 / df.height);
    const ad = this.bloom.up[3]; c.tAdapt.value = ad.texture; c.uAdaptTexel.value.set(1 / ad.width, 1 / ad.height);
    c.uRes.value.set(sw, sh);
    c.uExposure.value = this.exposure;
    c.uDebug.value = this.debug | 0;
    const base = c.uBloom.value; c.uBloom.value = base * this.bloomBoost;
    this.draw(renderer, this.matComp, this.renderToScreen ? null : writeBuffer);
    c.uBloom.value = base;
    renderer.autoClear = autoClear;
  }

  dispose() {
    this.bloom.dispose(); this.diff.dispose(); this.paperRT?.dispose();
    for (const m of [this.matDown, this.matUp, this.matPaper, this.matComp]) m.dispose();
    this.quad.dispose();
  }
}

export default class PostB {
  constructor(ctx) {
    this.ctx = ctx;
    this.pass = new PostBPass(ctx.W, ctx.H);
    this.passes = [this.pass];
  }

  update(t, S) {
    const P = this.pass;
    P.exposure = S.light?.exposure ?? 1;
    // the aura's air glows more as the power builds (no flashes here: anime2d owns them)
    P.bloomBoost = 1 + 0.12 * (S.power ?? 0);
    P.matComp.uniforms.uFrame.value = Math.round(t * FPS);
  }
}