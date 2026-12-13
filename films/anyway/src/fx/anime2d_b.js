// fx/anime2d_b.js — screen-space anime effects, DIRECTION B: manga-panel energy.
// Runs on the display (sRGB) image after look/post's grade and before the hud. Two passes, each switched on only when needed:
//  • FxPass (colour frames)
//    - zoom punches (T.zoom1 3.3, T.zoom2 3.85, ~0.25 s): a 2-frame white flash crossed by ink-black radial strokes, then white
//      hand-inked tapered speed lines converging on the ape's eyes, re-drawn every 2 frames ("on twos"), a ~6 % screen zoom
//      punch, a radial zoom blur and a chromatic split
//    - C2 roar: faint focus lines on his face; at the gold flash (8.4) they burst gold
//    - after the hit (12.73–13.0): strong white speed lines chasing the ape, chromatic split, zoom blur
//    - the story's flashes (S.flash / S.flashColor) as a screen-blend overlay biased toward the event
//  • MangaPass (IMPACT FRAMES 12.6–12.73, 4 frames): the image freezes into a stark manga panel — ink outlines extracted
//    from the image (difference of Gaussians), solid blacks, 45° screentone halftone in the midtones, a red jagged impact star
//    behind the subject (the one colour), jagged burst speed lines; frames 1 and 3 print in negative, the first as a
//    two-level silhouette
// Deterministic: every random choice is a hash of the frame number, so all sub-frames of a frame agree.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { T, FPS, LAYOUT, clamp, smooth, hash } from '../story.js';

const VS = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const COMMON = `
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd3(uint a, uint b, uint c) { return float(pcg(a + pcg(b + pcg(c)))) * (1.0 / 4294967296.0); }
float hs(float id, float seed, float k) { return rnd3(uint(int(id) + 1048576), uint(int(seed) + 4096), uint(k)); }
// smooth periodic value noise along the circle (P cells)
float cnoise(float x, float P, float seed) {
  float u = x * P, i = floor(u), f = u - i; f = f * f * (3.0 - 2.0 * f);
  return mix(hs(mod(i, P), seed, 11.0), hs(mod(i + 1.0, P), seed, 11.0), f);
}
// One layer of hand-inked radial strokes converging on the focus: thick where they leave the frame, tapering to a needle at
// a jagged inner end; clustered (dense arcs and empty arcs), a few short strokes tapered at both ends. Returns coverage 0..1.
//   d: pixel offset from the focus, r = |d|, re = elliptical radius used for the clear zone
float strokes(vec2 d, float r, float re, float N, float seed, float w0, float r0, float jag, float dens, float taper) {
  float a = atan(d.y, d.x);
  float u = (a * 0.15915494 + 0.5) * N;
  float i0 = floor(u);
  float cov = 0.0;
  for (int k = -2; k <= 2; k++) {
    float id = i0 + float(k);
    float idw = mod(id + N, N);
    float cl = cnoise(idw / N, 9.0, seed);
    if (hs(idw, seed, 0.0) > dens * (0.25 + 1.05 * cl)) continue;
    float h1 = hs(idw, seed, 1.0), h2 = hs(idw, seed, 2.0), h3 = hs(idw, seed, 3.0), h4 = hs(idw, seed, 4.0);
    float th = id + 0.5 + (h1 - 0.5) * 0.8;
    float dist = abs(u - th) * (6.2831853 / N) * r;
    float rin = r0 * (1.0 + jag * (1.5 * h2 - 0.25 + 0.6 * cl));
    float tl = taper * (0.45 + 1.1 * h3);
    float tp = clamp((re - rin) / tl, 0.0, 1.0);
    float sh = 1.0;
    if (h4 < 0.2) { float len = taper * (1.2 + 2.6 * h1); sh = clamp((rin + len - re) / (0.6 * len), 0.0, 1.0); }
    float hw = w0 * (0.28 + 1.72 * h3 * h3) * pow(tp, 0.85) * sh;
    cov = max(cov, clamp(hw - dist + 0.5, 0.0, 1.0) * clamp(2.0 * hw, 0.0, 1.0));
  }
  return cov;
}
`;

// ---------------------------------------------------------------- colour-frame effects
const FX_FS = `
uniform sampler2D tDiffuse;
uniform vec2 res, focus, lfocus, clearE;
uniform float pxs, zoom, ca, blur, lines, seed, nFine, nBold, wFine, wBold, clearR, jag, dens, taper, darken, wflash, flash, frame, sketch;
uniform vec3 lineColor, flashColor;
uniform vec2 ffocus;
varying vec2 vUv;
${COMMON}
float lum(vec2 q) { return dot(texture(tDiffuse, q).rgb, vec3(0.299, 0.587, 0.114)); }
void main() {
  // zoom punch about the focus
  vec2 uvz = focus + (vUv - focus) / zoom;
  vec2 dpx = (uvz - focus) * res;
  float r = length(dpx);
  vec2 dir = dpx / max(r, 1e-3);
  float rn = r / (0.5 * length(res));
  vec2 caOff = dir * (ca * pxs) * min(rn, 1.6) / res;
  float bl = blur * smoothstep(clearR * pxs * 0.5, clearR * pxs * 2.8, r);
  vec3 c;
  if (bl < 1e-4 && ca < 1e-3) c = texture(tDiffuse, uvz).rgb;
  else {
    c = vec3(0.0);
    float dz = rnd3(uint(gl_FragCoord.x), uint(gl_FragCoord.y), uint(frame) + 7u);
    for (int i = 0; i < 10; i++) {
      float s = (float(i) + dz) * 0.1;
      vec2 q = focus + (uvz - focus) * (1.0 - bl * s);
      c += vec3(texture(tDiffuse, q + caOff).r, texture(tDiffuse, q).g, texture(tDiffuse, q - caOff).b);
    }
    c *= 0.1;
  }
  // focus darkening outside the clear zone, the white flash, then the strokes on top
  vec2 d = gl_FragCoord.xy - lfocus * res;
  float rr = length(d);
  float re = length(d * clearE);
  c *= 1.0 - darken * smoothstep(clearR * pxs, clearR * pxs * 2.8, re);
  c = mix(c, vec3(1.0, 0.99, 0.975), wflash);
  if (sketch > 0.001) {
    // the flash frame keeps the drawing: a Sobel outline of the image in ink
    vec2 o = vec2(1.3 * pxs) / res;
    float s00 = lum(uvz - o), s10 = lum(uvz + vec2(0.0, -o.y)), s20 = lum(uvz + vec2(o.x, -o.y));
    float s01 = lum(uvz + vec2(-o.x, 0.0)), s21 = lum(uvz + vec2(o.x, 0.0));
    float s02 = lum(uvz + vec2(-o.x, o.y)), s12 = lum(uvz + vec2(0.0, o.y)), s22 = lum(uvz + o);
    float gx = (s20 + 2.0 * s21 + s22) - (s00 + 2.0 * s01 + s02), gy = (s02 + 2.0 * s12 + s22) - (s00 + 2.0 * s10 + s20);
    c = mix(c, lineColor, smoothstep(0.16, 0.42, length(vec2(gx, gy))) * sketch);
  }
  if (lines > 0.001) {
    float cv = max(strokes(d, rr, re, nFine, seed, wFine * pxs, clearR * pxs, jag, dens, taper * pxs),
                   strokes(d, rr, re, nBold, seed + 101.0, wBold * pxs, clearR * pxs * 1.3, jag, dens * 0.55, taper * pxs * 1.8));
    c = mix(c, lineColor, cv * lines);
  }
  if (flash > 0.001) {
    vec2 a = (vUv - ffocus) * vec2(res.x / res.y, 1.0);
    float fr = 1.0 - 0.35 * smoothstep(0.0, 0.9, length(a));
    c = 1.0 - (1.0 - c) * (1.0 - clamp(flashColor * flash * fr, 0.0, 1.0));
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

// ---------------------------------------------------------------- manga panel (impact frames)
const LUMA_FS = `
uniform sampler2D tDiffuse;
uniform vec2 focus, jolt;
uniform float zoom;
varying vec2 vUv;
void main() {
  vec2 q = focus + (vUv - focus) / zoom + jolt;
  vec3 c = texture(tDiffuse, clamp(q, vec2(0.0), vec2(1.0))).rgb;
  float L = dot(c, vec3(0.299, 0.587, 0.114));
  gl_FragColor = vec4(L, L, L, 1.0);
}
`;
// separable Gaussian at three widths at once: rg = the two line sigmas (stride 1), b = the wide local mean (strided)
const BLUR_FS = `
uniform sampler2D tSrc;
uniform vec2 dir;
uniform vec3 sig;
uniform float radA, radB, strideB;
varying vec2 vUv;
void main() {
  vec2 accA = vec2(0.0), wsA = vec2(0.0);
  vec2 kA = 1.0 / (2.0 * sig.xy * sig.xy);
  for (int i = -8; i <= 8; i++) {
    float x = float(i);
    if (abs(x) > radA) continue;
    vec2 w = exp(-x * x * kA);
    accA += w * texture(tSrc, vUv + dir * x).rg; wsA += w;
  }
  float accB = 0.0, wsB = 0.0, kB = 1.0 / (2.0 * sig.z * sig.z);
  for (int i = -16; i <= 16; i++) {
    if (abs(float(i)) > radB) continue;
    float x = float(i) * strideB;
    float w = exp(-x * x * kB);
    accB += w * texture(tSrc, vUv + dir * x).b; wsB += w;
  }
  gl_FragColor = vec4(accA / wsA, accB / wsB, 1.0);
}
`;
const COMP_FS = `
uniform sampler2D tL, tB;
uniform vec2 res, focus;
uniform float pxs, mode, seed, frame, burst, starR, starSeed, starAmt, kRel, kLoc, lineGain, cell;
uniform vec2 sfocus;
uniform float nFine, nBold, wFine, wBold, clearR, jag, dens, taper;
uniform vec3 paper, ink, red;
varying vec2 vUv;
${COMMON}
void main() {
  float Ls = texture(tL, vUv).r;
  vec3 g = texture(tB, vUv).rgb;
  float mean = clamp(textureLod(tL, vec2(0.5), 16.0).r, 0.08, 0.9);
  // darkness 0 (paper) .. 1 (solid black): exposure-normalised (ratio to the frame's mean) plus local contrast against a
  // wide blur, so forms inside a dark mass still separate and any frame prints well
  float Lm = mix(Ls, g.x, 0.5);
  float rho = Lm / mean, loc = (Lm - g.z) / mean;
  float dark = clamp(0.36 - kRel * (rho - 1.0) - kLoc * loc, 0.0, 1.0);
  // ink outlines: difference of Gaussians on the dark side of edges, scaled by the frame's exposure
  float dog = (g.y - g.x) * lineGain / mean;
  float edge = smoothstep(0.3, 0.75, dog);
  // flat blacks + screentone levels (45° Euclidean dot that closes into a checkerboard)
  float beta = smoothstep(0.70, 0.74, dark);
  float lv = 0.18 * smoothstep(0.38, 0.42, dark) + 0.27 * smoothstep(0.55, 0.59, dark);
  vec2 q = mat2(0.70710678, 0.70710678, -0.70710678, 0.70710678) * gl_FragCoord.xy / (cell * pxs);
  float sp = 0.5 * (cos(6.2831853 * q.x) + cos(6.2831853 * q.y));
  float aa = fwidth(sp) * 0.75 + 1e-4;
  float tn = lv > 0.001 ? smoothstep(-aa, aa, sp - (1.0 - 2.0 * lv)) : 0.0;
  float sil = smoothstep(0.5, 0.56, dark);
  // mode 0: negative silhouette (two levels) with lines that flip against what they cross; the star sits on top
  // mode 1: positive manga panel (lines, screentone, solid blacks); the star sits behind the ink
  // mode 2: the same panel printed in negative
  float edge0 = smoothstep(0.18, 0.5, dog);
  float inkAmt = mode < 0.5 ? abs(sil - edge0) : max(max(beta, tn), edge);
  float negative = mode < 0.5 || mode > 1.5 ? 1.0 : 0.0;
  float solid = mode < 0.5 ? 0.0 : beta;
  float lineK = mode < 0.5 ? edge0 : edge;
  // the red impact star behind the subject (replaces the paper, never the ink) with a white-hot core
  vec2 d = gl_FragCoord.xy - sfocus * res;
  float r = length(d);
  float a = atan(d.y, d.x);
  float n = 13.0;
  float s = (a * 0.15915494 + 0.5) * n + 0.5;
  float i = floor(s), f = s - i;
  float Lt = 0.62 + 0.38 * hs(mod(f < 0.5 ? i : i + 1.0, n), starSeed, 21.0);
  float R = starR * pxs * mix(Lt, 0.4, pow(min(f, 1.0 - f) * 2.0, 0.55));
  float inStar = (1.0 - smoothstep(R - 1.0, R + 1.0, r)) * starAmt;
  float core = 1.0 - smoothstep(R * 0.42 - 1.0, R * 0.42 + 1.0, r);
  vec3 bg = mix(paper, ink, negative), fg = mix(ink, paper, negative);
  vec3 col = mix(bg, fg, inkAmt);
  col = mix(col, mix(red, mode < 0.5 ? ink : fg, max(lineK, solid)), inStar);
  col = mix(col, paper, core * starAmt);
  // jagged burst speed lines on top
  d = gl_FragCoord.xy - focus * res; r = length(d);
  float re = length(d * vec2(0.92, 1.0));
  float cv = max(strokes(d, r, re, nFine, seed, wFine * pxs, clearR * pxs, jag, dens, taper * pxs),
                 strokes(d, r, re, nBold, seed + 101.0, wBold * pxs, clearR * pxs * 1.15, jag, dens * 0.6, taper * pxs * 1.8));
  col = mix(col, fg, cv * burst);
  // paper fibre
  float pn = rnd3(uint(gl_FragCoord.x * 0.5), uint(gl_FragCoord.y * 0.5), uint(frame)) - 0.5;
  col += pn * 0.025;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const mat = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
const v2 = (x = 0, y = 0) => ({ value: new THREE.Vector2(x, y) });
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const f1 = (x = 0) => ({ value: x });

class FxPass extends Pass {
  constructor(w, h) {
    super();
    this.needsSwap = true;
    this.mat = mat(FX_FS, {
      tDiffuse: { value: null }, res: v2(), focus: v2(0.5, 0.5), lfocus: v2(0.5, 0.5), ffocus: v2(0.5, 0.5), clearE: v2(1, 1),
      pxs: f1(1), zoom: f1(1), ca: f1(0), blur: f1(0), lines: f1(0), seed: f1(0), nFine: f1(180), nBold: f1(44), wFine: f1(1.6), wBold: f1(4),
      clearR: f1(220), jag: f1(0.5), dens: f1(0.8), taper: f1(260), darken: f1(0), wflash: f1(0), flash: f1(0), frame: f1(0), sketch: f1(0),
      lineColor: v3(1, 1, 1), flashColor: v3(1, 1, 1),
    });
    this.quad = new FullScreenQuad(this.mat);
    this.setSize(w, h);
  }
  setSize(w, h) { this.mat.uniforms.res.value.set(w, h); this.mat.uniforms.pxs.value = Math.min(w, h) / 1080; }
  render(renderer, writeBuffer, readBuffer) {
    this.mat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.mat.dispose(); this.quad.dispose(); }
}

class MangaPass extends Pass {
  constructor(w, h) {
    super();
    this.needsSwap = true;
    this.luma = mat(LUMA_FS, { tDiffuse: { value: null }, focus: v2(0.5, 0.5), jolt: v2(), zoom: f1(1) });
    this.blur = mat(BLUR_FS, { tSrc: { value: null }, dir: v2(), sig: v3(1, 1.6, 14), radA: f1(4), radB: f1(15), strideB: f1(3) });
    this.comp = mat(COMP_FS, {
      tL: { value: null }, tB: { value: null }, res: v2(), focus: v2(0.5, 0.5),
      pxs: f1(1), mode: f1(1), seed: f1(0), frame: f1(0), burst: f1(1), starR: f1(330), starSeed: f1(0), starAmt: f1(1), sfocus: v2(0.5, 0.5),
      kRel: f1(0.85), kLoc: f1(1.2), lineGain: f1(16), cell: f1(6.5),
      nFine: f1(230), nBold: f1(58), wFine: f1(2.2), wBold: f1(6), clearR: f1(330), jag: f1(0.45), dens: f1(0.95), taper: f1(200),
      paper: v3(0.965, 0.955, 0.93), ink: v3(0.045, 0.04, 0.05), red: v3(0.86, 0.07, 0.1),
    });
    this.quad = new FullScreenQuad(this.luma);
    this.setSize(w, h);
  }
  setSize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    for (const rt of [this.rtL, this.rtA, this.rtB]) rt?.dispose();
    this.rtL = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };
    this.rtA = new THREE.WebGLRenderTarget(w, h, o); this.rtB = new THREE.WebGLRenderTarget(w, h, o);
    const pxs = Math.min(w, h) / 1080;
    this.pxs = pxs;
    this.comp.uniforms.res.value.set(w, h); this.comp.uniforms.pxs.value = pxs;
    const s1 = Math.max(0.5, 1.15 * pxs), s2 = s1 * 1.6, s3 = Math.max(2, 14 * pxs), stride = Math.max(1, s3 / 5);
    const bu = this.blur.uniforms;
    bu.sig.value.set(s1, s2, s3); bu.radA.value = Math.min(8, Math.ceil(3 * s2)); bu.strideB.value = stride; bu.radB.value = Math.min(16, Math.ceil(3 * s3 / stride));
  }
  draw(renderer, m, target) { this.quad.material = m; renderer.setRenderTarget(target); this.quad.render(renderer); }
  render(renderer, writeBuffer, readBuffer) {
    this.luma.uniforms.tDiffuse.value = readBuffer.texture;
    this.draw(renderer, this.luma, this.rtL);
    const b = this.blur.uniforms;
    b.tSrc.value = this.rtL.texture; b.dir.value.set(1 / this.w, 0); this.draw(renderer, this.blur, this.rtA);
    b.tSrc.value = this.rtA.texture; b.dir.value.set(0, 1 / this.h); this.draw(renderer, this.blur, this.rtB);
    const c = this.comp.uniforms;
    c.tL.value = this.rtL.texture; c.tB.value = this.rtB.texture;
    this.draw(renderer, this.comp, this.renderToScreen ? null : writeBuffer);
  }
  dispose() { for (const rt of [this.rtL, this.rtA, this.rtB]) rt?.dispose(); for (const m of [this.luma, this.blur, this.comp]) m.dispose(); this.quad.dispose(); }
}

// line looks per moment (pixel sizes at 1080 on the short side)
const LOOKS = {
  punch: { nFine: 190, nBold: 46, wFine: 1.7, wBold: 4.4, clearR: 250, clearE: [0.72, 1.0], jag: 0.55, dens: 0.82, taper: 280 },
  roar: { nFine: 160, nBold: 34, wFine: 1.9, wBold: 4.4, clearR: 320, clearE: [0.8, 1.0], jag: 0.5, dens: 0.62, taper: 320 },
  gold: { nFine: 200, nBold: 48, wFine: 1.8, wBold: 4.6, clearR: 330, clearE: [0.8, 1.0], jag: 0.6, dens: 0.85, taper: 300 },
  hit: { nFine: 220, nBold: 56, wFine: 2.0, wBold: 5.2, clearR: 190, clearE: [0.9, 1.0], jag: 0.6, dens: 0.9, taper: 240 },
};
const F = (t) => Math.ceil(t * FPS - 1e-3);              // the first frame index at or after film time t
const F_HIT = Math.round(T.hit * FPS), F_END = F(T.impactFramesEnd);
const INK = [0.05, 0.045, 0.06], WHITE = [1.0, 0.985, 0.96], GOLD = [1.0, 0.88, 0.55], AMBER = [0.5, 0.22, 0.04];

export default class Anime2DB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = null;                                      // screen-space only
    this.fx = new FxPass(ctx.W, ctx.H);
    this.manga = new MangaPass(ctx.W, ctx.H);
    this.fx.enabled = false; this.manga.enabled = false;
    this.passes = [this.fx, this.manga];
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._p = new THREE.Vector3();
  }

  // a world point on screen (uv, y up), or null when it's behind the camera
  toScreen(v) {
    const cam = this.ctx.camera;
    const e = this._b.copy(v).applyMatrix4(cam.matrixWorldInverse);
    if (e.z > -0.5) return null;
    const p = this._b.copy(v).project(cam);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    return [p.x * 0.5 + 0.5, p.y * 0.5 + 0.5];
  }

  // the mean of some character joints on screen, or null when missing / behind the camera
  screen(who, names) {
    try {
      const ch = this.ctx.get(who);
      if (!ch?.joint) return null;
      const v = this._p.set(0, 0, 0);
      for (const n of names) v.add(ch.joint(n, this._a));
      return this.toScreen(v.multiplyScalar(1 / names.length));
    } catch (e) { return null; }
  }

  // screen distance between the ape's eyes (in pixels at 1080 on the short side), for sizing the clear zone
  eyeSpan() {
    const a = this.screen('ape', ['eyeL']), b = this.screen('ape', ['eyeR']);
    if (!a || !b) return 0;
    const W = this.ctx.W, H = this.ctx.H, k = 1080 / Math.min(W, H);
    return Math.hypot((a[0] - b[0]) * W, (a[1] - b[1]) * H) * k;
  }

  update(t, S) {
    const fi = Math.round(t * FPS);                        // the frame this (sub)frame belongs to
    const fx = this.fx.mat.uniforms, mg = this.manga.comp.uniforms;
    const keep = (p, fb, m = 0.06) => (p ? [clamp(p[0], m, 1 - m), clamp(p[1], m, 1 - m)] : fb);

    // ---------------------------------------------------------------- impact frames: the manga panel
    if (fi >= F_HIT && fi < F_END) {
      const k = fi - F_HIT;
      // the contact point stays where the tail struck (the ape is already leaving the frame)
      const hit = keep(this.toScreen(this._p.set(...LAYOUT.apeChest)) ?? this.screen('ape', ['chest']), [0.5, 0.55], 0.15);
      this.fx.enabled = false; this.manga.enabled = true;
      const lu = this.manga.luma.uniforms;
      lu.focus.value.set(...hit);
      lu.zoom.value = 1 + 0.022 * k;
      lu.jolt.value.set((hash(fi * 3.1) - 0.5) * 0.014, (hash(fi * 5.7) - 0.5) * 0.01);
      mg.focus.value.set(hit[0] - lu.jolt.value.x, hit[1] - lu.jolt.value.y);
      mg.sfocus.value.copy(mg.focus.value);
      mg.mode.value = [0, 1, 2, 1][k];
      mg.seed.value = 500 + fi; mg.frame.value = fi; mg.starSeed.value = 900 + fi;
      mg.burst.value = [1, 1, 0.95, 0.75][k];
      mg.starR.value = 300 * (1 + 0.07 * k); mg.starAmt.value = 1;
      mg.clearR.value = 300 * (1 + 0.07 * k) * 0.95;
      return;
    }
    this.manga.enabled = false;

    let zoom = 1, ca = 0, blur = 0, lines = 0, wflash = 0, darken = 0, sketch = 0, look = LOOKS.punch, col = WHITE, seed = 0, clearR = null;
    let focus = null;

    // ---------------------------------------------------------------- zoom punches on the eyes
    for (const [n, t0] of [[0, T.zoom1], [1, T.zoom2]]) {
      const f0 = F(t0), df = fi - f0, dt = t - f0 / FPS;
      if (df < 0 || dt > 0.34) continue;
      const env = Math.exp(-Math.max(0, dt - 1 / FPS) / 0.085);
      zoom = Math.max(zoom, 1 + 0.06 * env);
      ca = Math.max(ca, 3.5 * env); blur = Math.max(blur, 0.075 * env);
      lines = Math.max(lines, df <= 2 ? 1 : 1 - smooth(0.08, 0.3, dt));
      darken = Math.max(darken, 0.22 * (1 - smooth(0.05, 0.3, dt)));
      wflash = Math.max(wflash, df === 0 ? 0.86 : df === 1 ? 0.4 : 0);
      sketch = df === 0 ? 0.9 : 0;
      col = df === 0 ? INK : WHITE;
      look = LOOKS.punch; seed = 100 + Math.floor(fi / 2) + 37 * n;
      focus = keep(this.screen('ape', ['eyeL', 'eyeR']) ?? this.screen('ape', ['head']), [0.5, 0.62]);
      // the clear zone holds both eyes: half the eye span plus a margin (horizontal), the ellipse does the rest
      const span = this.eyeSpan();
      clearR = clamp(span * 0.5 * look.clearE[0] * 1.8, look.clearR, 400);
    }

    // ---------------------------------------------------------------- C2 roar: faint focus lines, the gold burst
    if (S.shot === 'C2') {
      const g = fi >= F(T.gold) ? Math.exp(-(t - T.gold) * 5.5) : 0;
      const l = Math.max(0.62 * S.roar, 0.95 * g);
      if (l > lines) {
        lines = l; look = g > 0.08 ? LOOKS.gold : LOOKS.roar; seed = 300 + Math.floor(fi / 2);
        col = WHITE.map((w, i) => w + (GOLD[i] - w) * Math.min(1, g * 1.6));
        // while the gold flash bleaches the frame the strokes print in amber ink so they still read
        const amber = smooth(0.35, 0.6, S.flash);
        col = col.map((c, i) => c + (AMBER[i] - c) * amber);
        darken = Math.max(darken, 0.14 + 0.06 * g);
        focus = keep(this.screen('ape', ['head']), [0.5, 0.6]);
      }
      ca = Math.max(ca, 4 * g); blur = Math.max(blur, 0.05 * g);
    }

    // ---------------------------------------------------------------- after the impact frames: he's blasted away
    if (fi >= F_END && t < 13.1) {
      const dt = t - T.impactFramesEnd;
      const l = 1 - smooth(0.03, 0.3, dt);
      if (l > lines) { lines = l; look = LOOKS.hit; col = WHITE; seed = 700 + Math.floor(fi / 2); darken = Math.max(darken, 0.2 * l); }
      focus = keep(this.screen('ape', ['chest']), [0.5, 0.55], 0.1);
      ca = Math.max(ca, 6 * Math.exp(-Math.max(0, dt) * 7)); blur = Math.max(blur, 0.12 * Math.exp(-Math.max(0, dt) * 6));
      zoom = Math.max(zoom, 1 + 0.04 * Math.exp(-Math.max(0, dt) * 8));
    }

    // ---------------------------------------------------------------- the meteor strike: a split on the flash
    if (fi >= F(T.impact) && t < T.impact + 0.6) {
      const e = Math.exp(-(t - T.impact) * 6);
      ca = Math.max(ca, 4 * e); blur = Math.max(blur, 0.025 * e);
      focus = focus ?? keep(this.screen('ape', ['crystal']), [0.5, 0.5]);
    }

    // ---------------------------------------------------------------- the story's flashes
    const flash = S.flash * 0.92;
    let ff = null;
    if (flash > 0.003) {
      const fc = S.flashColor;
      fx.flashColor.value.set(fc[0], fc[1], fc[2]);
      ff = t >= T.hit ? this.screen('ape', ['chest']) : t >= T.gold - 0.05 ? this.screen('ape', ['head']) : this.screen('ape', ['crystal']);
      ff = keep(ff, [0.5, 0.5], 0);
    }

    const on = zoom > 1.0005 || ca > 0.05 || blur > 0.0005 || lines > 0.003 || wflash > 0.001 || flash > 0.003;
    this.fx.enabled = on;
    if (!on) return;
    focus = focus ?? ff ?? [0.5, 0.5];
    fx.focus.value.set(...focus); fx.lfocus.value.set(...focus); fx.ffocus.value.set(...(ff ?? focus));
    fx.zoom.value = zoom; fx.ca.value = ca; fx.blur.value = blur; fx.lines.value = lines; fx.wflash.value = wflash; fx.darken.value = darken;
    fx.sketch.value = sketch; fx.flash.value = flash; fx.frame.value = fi; fx.seed.value = seed;
    fx.lineColor.value.set(col[0], col[1], col[2]);
    for (const key of ['nFine', 'nBold', 'wFine', 'wBold', 'clearR', 'jag', 'dens', 'taper']) fx[key].value = look[key];
    if (clearR) fx.clearR.value = clearR;
    fx.clearE.value.set(...look.clearE);
  }
}