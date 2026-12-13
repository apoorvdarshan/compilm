// look/post.js — the film's finish. In: the linear HDR scene (scene-referred). Out: display sRGB (the renderer does no conversion).
//
//  1. Bloom pyramid at half resolution: soft-knee threshold + Karis-averaged 13-tap prefilter (no fireflies from the sun or
//     sparkles), 13-tap downsamples, 9-tap tent upsamples, 8 levels with energy-normalised weights → a wide, soft anime glow
//     on the sun, lamps, aura and crystal; the threshold sits above lit cel-shaded surfaces so the characters stay crisp.
//     A small "mist" share of the whole image rides the same pyramid (a Pro-Mist diffusion on bright skies).
//     The alpha channel carries a second, higher threshold for halation (red-orange bleed just outside very bright edges).
//  2. One uber pass at full resolution: radial chromatic aberration at the edges → bloom + mist + halation → exposure →
//     hue-preserving filmic tone curve (Lottes 2016: toe, linear-ish mids matched to the fallback grade, long gentle shoulder,
//     soft path to white only for the hottest values) → magic-hour grade in display space (lavender-blue mids and shadows,
//     warm saturated highlights, vibrance, blacks lifted toward navy) → cool vignette → animated film grain (also dithers
//     the 8-bit output so sky gradients never band).
// Deterministic: grain is seeded by the frame number (the same for every sub-frame of a frame). Flashes belong to anime2d.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// ---- the look, in one place -------------------------------------------------------------------------------------------
export const LOOK = {
  // bloom (values are exposure-scaled scene radiance)
  threshold: 1.3, knee: 0.9, bloom: 0.75, clampMax: 40, mist: 0.02,
  weights: [0.3, 0.24, 0.18, 0.12, 0.08, 0.045, 0.025, 0.012],   // half-res … 1/256-res; wide levels give the soft glow
  // halation
  hThreshold: 2.2, hKnee: 1.2, halation: 0.55, halationTint: [1.0, 0.34, 0.12],
  // tone curve (Lottes): contrast, shoulder, scene value that reaches white, mid grey in → out (display linear)
  contrast: 1.64, shoulder: 0.968, hdrMax: 18, midIn: 0.18, midOut: 0.238,
  tmSat: 1.05, crossSat: 2.0, crosstalk: 7.0,
  // grade (display space, sRGB-encoded values)
  gammaV: [1.0, 0.988, 1.055], gain: [1.035, 1.0, 0.94],
  shadowTint: [-0.022, -0.012, 0.042], highTint: [0.03, 0.008, -0.03],
  vibrance: 0.26, lift: [0.022, 0.02, 0.06],
  vignette: 0.42, vignetteColor: [0.62, 0.56, 0.86],
  grain: 0.032, ca: 1.7,                                          // ca: pixels of red/blue split at the corners (at 1080 wide)
};

function lottes(a, d, hdrMax, midIn, midOut) {
  const ad = a * d;
  const midInA = Math.pow(midIn, a), midInAD = Math.pow(midIn, ad), hdrA = Math.pow(hdrMax, a), hdrAD = Math.pow(hdrMax, ad);
  const b = (-midInA + hdrA * midOut) / ((hdrAD - midInAD) * midOut);
  const c = (hdrAD * midInA - hdrA * midInAD * midOut) / ((hdrAD - midInAD) * midOut);
  return [b, c];
}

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
`;

// 13-tap downsample (Jimenez 2014). The prefilter variant adds exposure, NaN guard, clamp, Karis average and the thresholds.
const DOWN_FS = (prefilter) => `
uniform sampler2D tSrc;
uniform vec2 texel;
uniform float exposure, threshold, knee, clampMax, bloomGain, mistK, hThreshold, hKnee;
varying vec2 vUv;
${COMMON}
vec4 S(vec2 o) {
  vec4 c = texture(tSrc, vUv + o * texel);
${prefilter ? `  vec3 v = safe3(c.rgb) * exposure;
  float m = max(v.r, max(v.g, v.b));
  if (m > clampMax) v *= clampMax / m;
  return vec4(v, 1.0);` : `  return c;`}
}
void main() {
  vec4 a = S(vec2(-2.0, -2.0)), b = S(vec2(0.0, -2.0)), c = S(vec2(2.0, -2.0));
  vec4 d = S(vec2(-1.0, -1.0)), e = S(vec2(1.0, -1.0));
  vec4 f = S(vec2(-2.0, 0.0)), g = S(vec2(0.0, 0.0)), h = S(vec2(2.0, 0.0));
  vec4 i = S(vec2(-1.0, 1.0)), j = S(vec2(1.0, 1.0));
  vec4 k = S(vec2(-2.0, 2.0)), l = S(vec2(0.0, 2.0)), m = S(vec2(2.0, 2.0));
  vec4 b0 = (d + e + i + j) * 0.25, b1 = (a + b + f + g) * 0.25, b2 = (b + c + g + h) * 0.25, b3 = (f + g + k + l) * 0.25, b4 = (g + h + l + m) * 0.25;
${prefilter ? `  float w0 = 0.5 / (1.0 + luma(b0.rgb)), w1 = 0.125 / (1.0 + luma(b1.rgb)), w2 = 0.125 / (1.0 + luma(b2.rgb)), w3 = 0.125 / (1.0 + luma(b3.rgb)), w4 = 0.125 / (1.0 + luma(b4.rgb));
  vec3 col = (b0.rgb * w0 + b1.rgb * w1 + b2.rgb * w2 + b3.rgb * w3 + b4.rgb * w4) / (w0 + w1 + w2 + w3 + w4);
  vec3 bright = softKnee(col, threshold, knee);
  float hb = luma(softKnee(col, hThreshold, hKnee));
  gl_FragColor = vec4(bright * bloomGain + col * mistK, hb);` : `  gl_FragColor = b0 * 0.5 + (b1 + b2 + b3 + b4) * 0.125;`}
}
`;

const TENT = `
vec4 tent(sampler2D t, vec2 uv, vec2 o) {
  vec4 s = texture(t, uv + vec2(-o.x, -o.y)) + texture(t, uv + vec2(o.x, -o.y)) + texture(t, uv + vec2(-o.x, o.y)) + texture(t, uv + vec2(o.x, o.y));
  s += 2.0 * (texture(t, uv + vec2(0.0, -o.y)) + texture(t, uv + vec2(0.0, o.y)) + texture(t, uv + vec2(-o.x, 0.0)) + texture(t, uv + vec2(o.x, 0.0)));
  s += 4.0 * texture(t, uv);
  return s * (1.0 / 16.0);
}
`;

const UP_FS = `
uniform sampler2D tLow, tCur;
uniform vec2 lowTexel;
uniform float wCur, wLow;
varying vec2 vUv;
${TENT}
void main() {
  vec4 lo = tent(tLow, vUv, lowTexel);
  vec4 cu = texture(tCur, vUv);
  gl_FragColor = vec4(cu.rgb * wCur + lo.rgb * wLow, cu.a);
}
`;

const FINAL_FS = `
uniform sampler2D tScene, tBloom, tH1, tH2;
uniform vec2 res, bloomTexel, h1Texel, h2Texel;
uniform float exposure, mistK, ca, hThreshold, hKnee, halation;
uniform vec3 halationTint;
uniform float tmA, tmD, tmB, tmC, tmSat, tmCrossSat, tmCrosstalk;
uniform vec3 gammaV, gain, shadowTint, highTint, lift, vignetteColor;
uniform float vibrance, vignette, grain, frame;
varying vec2 vUv;
${COMMON}
${TENT}
float curve(float x) { float z = pow(x, tmA); return z / (pow(z, tmD) * tmB + tmC); }
// hue-preserving tone map on the peak channel, with a soft cross-talk to white for the hottest values (Lottes 2016)
vec3 tonemap(vec3 c) {
  float peak = max(max(c.r, c.g), max(c.b, 1e-6));
  vec3 ratio = c / peak;
  float tp = min(curve(peak), 1.0);
  ratio = pow(ratio, vec3(tmSat / tmCrossSat));
  ratio = mix(ratio, vec3(1.0), pow(tp, tmCrosstalk));
  ratio = pow(ratio, vec3(tmCrossSat));
  return ratio * tp;
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd(uvec3 p) { return float(pcg(p.x + pcg(p.y + pcg(p.z)))) * (1.0 / 4294967296.0); }

void main() {
  // chromatic aberration: red pushed out, blue pulled in, growing with r^2 (ca = pixels of split at the corners)
  vec2 d = vUv - 0.5;
  vec2 dp = d * res;
  float r2 = dot(dp, dp) / dot(0.5 * res, 0.5 * res);
  vec2 off = dp / max(length(dp), 1e-3) * ca * r2 / res;
  vec3 c = vec3(texture(tScene, vUv + off).r, texture(tScene, vUv).g, texture(tScene, vUv - off).b);
  c = safe3(c) * exposure;
  // halation: the blurred very-bright map minus the sharp one = light bleeding just outside bright edges
  float hs = luma(softKnee(c, hThreshold, hKnee));
  float hb = 0.55 * tent(tH1, vUv, h1Texel).a + 0.45 * tent(tH2, vUv, h2Texel).a;
  // bloom + mist (the pyramid already holds mist * scene), energy-conserving for the mist share
  vec3 bl = safe3(tent(tBloom, vUv, bloomTexel).rgb);
  c = c * (1.0 - mistK) + bl + halationTint * (max(hb - hs, 0.0) * halation);
  // tone
  c = tonemap(c);
  // vignette, display-linear, tinted toward cool lavender rather than black
  vec2 q = d * 2.0 * vec2(1.0, 0.94);
  float vw = smoothstep(0.45, 1.55, length(q));
  c *= mix(vec3(1.0), vignetteColor, vignette * vw * vw * (3.0 - 2.0 * vw));
  // grade, display space
  vec3 g = toSRGB(clamp(c, 0.0, 1.0));
  g = pow(g, 1.0 / gammaV);
  g *= gain;
  float L = luma(g);
  g += shadowTint * (1.0 - smoothstep(0.0, 0.62, L)) + highTint * smoothstep(0.42, 1.0, L);
  L = luma(g);
  float mx = max(g.r, max(g.g, g.b)), mn = min(g.r, min(g.g, g.b));
  g = mix(vec3(L), g, 1.0 + vibrance * (1.0 - clamp((mx - mn) * 1.4, 0.0, 1.0)));
  g = clamp(g, 0.0, 1.0);
  g = g + lift * (1.0 - g);
  // grain: triangular mono noise + a little colour, strongest in the mids; one pattern per frame
  uvec3 p = uvec3(uvec2(gl_FragCoord.xy), uint(frame) * 3u + 17u);
  float n0 = rnd(p) + rnd(p + uvec3(0u, 0u, 7919u)) - 1.0;
  vec3 nc = vec3(rnd(p + uvec3(0u, 0u, 104729u)), rnd(p + uvec3(0u, 0u, 130363u)), rnd(p + uvec3(0u, 0u, 154858u))) - 0.5;
  L = luma(g);
  g += grain * (0.4 + 2.4 * L * (1.0 - L)) * (n0 + nc * 0.45);
  gl_FragColor = vec4(g, 1.0);
}
`;

const mat = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
const rtOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, generateMipmaps: false };

class FinishPass extends Pass {
  constructor(w, h) {
    super();
    this.needsSwap = true;
    this.frame = 0; this.exposure = 1;
    const v2 = () => ({ value: new THREE.Vector2() });
    this.pre = mat(DOWN_FS(true), { tSrc: { value: null }, texel: v2(), exposure: { value: 1 }, threshold: { value: 1 }, knee: { value: 0.5 }, clampMax: { value: 40 }, bloomGain: { value: 1 }, mistK: { value: 0 }, hThreshold: { value: 2 }, hKnee: { value: 1 } });
    this.down = mat(DOWN_FS(false), { tSrc: { value: null }, texel: v2() });
    this.up = mat(UP_FS, { tLow: { value: null }, tCur: { value: null }, lowTexel: v2(), wCur: { value: 1 }, wLow: { value: 1 } });
    const c3 = () => ({ value: new THREE.Vector3() });
    this.fin = mat(FINAL_FS, {
      tScene: { value: null }, tBloom: { value: null }, tH1: { value: null }, tH2: { value: null },
      res: v2(), bloomTexel: v2(), h1Texel: v2(), h2Texel: v2(),
      exposure: { value: 1 }, mistK: { value: 0 }, ca: { value: 0 }, hThreshold: { value: 2 }, hKnee: { value: 1 }, halation: { value: 0 }, halationTint: c3(),
      tmA: { value: 1.5 }, tmD: { value: 0.97 }, tmB: { value: 1 }, tmC: { value: 0 }, tmSat: { value: 1 }, tmCrossSat: { value: 2 }, tmCrosstalk: { value: 6 },
      gammaV: c3(), gain: c3(), shadowTint: c3(), highTint: c3(), lift: c3(), vignetteColor: c3(),
      vibrance: { value: 0 }, vignette: { value: 0 }, grain: { value: 0 }, frame: { value: 0 },
    });
    this.quad = new FullScreenQuad(this.pre);
    this.levels = [];
    this.setSize(w, h);
  }

  setSize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    for (const l of this.levels) { l.down.dispose(); l.up?.dispose(); }
    this.levels = [];
    let lw = Math.max(1, Math.ceil(w / 2)), lh = Math.max(1, Math.ceil(h / 2));
    while (this.levels.length < 8 && Math.min(lw, lh) >= 4) {
      this.levels.push({ w: lw, h: lh, down: new THREE.WebGLRenderTarget(lw, lh, rtOpts), up: null });
      lw = Math.max(1, Math.ceil(lw / 2)); lh = Math.max(1, Math.ceil(lh / 2));
    }
    for (let i = 0; i < this.levels.length - 1; i++) { const l = this.levels[i]; l.up = new THREE.WebGLRenderTarget(l.w, l.h, rtOpts); }
  }

  draw(renderer, m, target) { this.quad.material = m; renderer.setRenderTarget(target); this.quad.render(renderer); }

  render(renderer, writeBuffer, readBuffer) {
    const L = LOOK, lv = this.levels, N = lv.length;
    const src = readBuffer.texture;
    // prefilter: full → half
    const pu = this.pre.uniforms;
    pu.tSrc.value = src; pu.texel.value.set(1 / this.w, 1 / this.h);
    pu.exposure.value = this.exposure; pu.threshold.value = L.threshold; pu.knee.value = L.knee; pu.clampMax.value = L.clampMax;
    pu.bloomGain.value = L.bloom; pu.mistK.value = L.mist; pu.hThreshold.value = L.hThreshold; pu.hKnee.value = L.hKnee;
    this.draw(renderer, this.pre, lv[0].down);
    // downsample chain
    const du = this.down.uniforms;
    for (let i = 1; i < N; i++) { du.tSrc.value = lv[i - 1].down.texture; du.texel.value.set(1 / lv[i - 1].w, 1 / lv[i - 1].h); this.draw(renderer, this.down, lv[i].down); }
    // upsample chain with normalised per-level weights
    const wts = lv.map((_, i) => L.weights[Math.min(i, L.weights.length - 1)]);
    const sum = wts.reduce((a, b) => a + b, 0);
    const uu = this.up.uniforms;
    for (let i = N - 2; i >= 0; i--) {
      const low = i === N - 2 ? lv[N - 1].down : lv[i + 1].up;
      uu.tLow.value = low.texture; uu.tCur.value = lv[i].down.texture;
      uu.lowTexel.value.set(1 / lv[i + 1].w, 1 / lv[i + 1].h);
      uu.wCur.value = wts[i] / sum; uu.wLow.value = i === N - 2 ? wts[N - 1] / sum : 1;
      this.draw(renderer, this.up, lv[i].up);
    }
    // final uber pass
    const fu = this.fin.uniforms;
    fu.tScene.value = src; fu.tBloom.value = lv[0].up.texture; fu.tH1.value = lv[1].down.texture; fu.tH2.value = lv[2].down.texture;
    fu.res.value.set(this.w, this.h);
    fu.bloomTexel.value.set(1 / lv[0].w, 1 / lv[0].h); fu.h1Texel.value.set(1 / lv[1].w, 1 / lv[1].h); fu.h2Texel.value.set(1 / lv[2].w, 1 / lv[2].h);
    fu.exposure.value = this.exposure; fu.mistK.value = L.mist; fu.ca.value = L.ca * (this.w / 1080);
    fu.hThreshold.value = L.hThreshold; fu.hKnee.value = L.hKnee; fu.halation.value = L.halation; fu.halationTint.value.set(...L.halationTint);
    const [b, c] = lottes(L.contrast, L.shoulder, L.hdrMax, L.midIn, L.midOut);
    fu.tmA.value = L.contrast; fu.tmD.value = L.shoulder; fu.tmB.value = b; fu.tmC.value = c;
    fu.tmSat.value = L.tmSat; fu.tmCrossSat.value = L.crossSat; fu.tmCrosstalk.value = L.crosstalk;
    fu.gammaV.value.set(...L.gammaV); fu.gain.value.set(...L.gain); fu.shadowTint.value.set(...L.shadowTint); fu.highTint.value.set(...L.highTint);
    fu.lift.value.set(...L.lift); fu.vignetteColor.value.set(...L.vignetteColor);
    fu.vibrance.value = L.vibrance; fu.vignette.value = L.vignette; fu.grain.value = L.grain; fu.frame.value = this.frame;
    this.draw(renderer, this.fin, this.renderToScreen ? null : writeBuffer);
  }

  dispose() {
    for (const l of this.levels) { l.down.dispose(); l.up?.dispose(); }
    for (const m of [this.pre, this.down, this.up, this.fin]) m.dispose();
    this.quad.dispose();
  }
}

export default class Post {
  constructor(ctx) {
    this.ctx = ctx;
    this.finish = new FinishPass(ctx.W, ctx.H);
    this.passes = [this.finish];
    this.look = LOOK;
  }

  update(t, S) {
    // one grain pattern per frame (sub-frames of a frame share it, so motion blur doesn't average the grain away)
    this.finish.frame = Math.round(t * (this.ctx.ST.FPS ?? 30));
    this.finish.exposure = S.light?.exposure ?? 1;
  }
}