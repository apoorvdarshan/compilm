// anime2d — screen-space anime effects, drawn on display (sRGB) colour after the grade (look/post), before the hud.
//  1. focus / speed lines (集中線) converging on a screen point, redrawn every 2 frames: the two zoom punches (on the
//     ape's eyes), a mild flicker through the C2 roar with a burst at the gold flash, and strong at the hit.
//  2. impact frames 12.6–12.73: four frames of posterised black / white / red, inverted, with thick speed lines.
//  3. zoom punch: a ~6% snap scale-in on the zoom beats, smeared radially on the snap.
//  4. the flash overlay from S.flash / S.flashColor (screen blend, brightest around its source).
//  5. a chromatic split on impacts.
// Two passes: `warp` (zoom, smear, jolt, chromatic split) then `ink` (impact frames, lines, flash). Each switches itself
// off when it has nothing to draw, so most of the film costs nothing.
// Deterministic: the drawn layers (lines, impact frames) are keyed to the film frame n = round(t·FPS), so every
// sub-frame of a motion-blurred frame gets the identical drawing (a cel laid over the photography); the zoom and flash
// follow t smoothly and so pick up natural motion blur.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { T, FPS, LAYOUT, shotAt, state } from '../story.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const WARP_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform vec2 uCenter;     // zoom / smear centre (uv)
uniform float uZoom;      // 0.06 = 6% scale-in
uniform float uBlur;      // radial smear length (fraction of the distance to the centre)
uniform vec2 uCaCenter;   // chromatic split centre (uv)
uniform float uChroma;    // split in pixels at the frame corner
uniform vec2 uJolt;       // whole-image offset (uv)
varying vec2 vUv;

vec3 rgbAt(vec2 uv, vec2 ca) {
  return vec3(texture2D(tDiffuse, clamp(uv + ca, 0.0, 1.0)).r,
              texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).g,
              texture2D(tDiffuse, clamp(uv - ca, 0.0, 1.0)).b);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec2 uv = uCenter + (vUv - uCenter) / (1.0 + uZoom) + uJolt;
  vec2 dc = (uv - uCaCenter) * uRes;
  float rc = length(dc) / uRes.y;
  vec2 ca = dc / max(length(dc), 1.0) * uChroma * (uRes.y / 1920.0) * smoothstep(0.02, 0.62, rc) / uRes;
  vec3 col;
  if (uBlur > 0.0005) {
    vec2 d = uv - uCenter;
    float j = ign(gl_FragCoord.xy);
    vec3 acc = vec3(0.0);
    float ws = 0.0;
    for (int i = 0; i < 14; i++) {
      float k = (float(i) + j) / 14.0;
      float w = 1.0 - 0.75 * k;
      acc += rgbAt(uCenter + d * (1.0 - uBlur * k), ca) * w;
      ws += w;
    }
    col = acc / ws;
  } else {
    col = rgbAt(uv, ca);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const INK_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform vec2 uFocus;      // where the lines converge (uv)
uniform vec2 uEll;        // clear-zone ellipse radii (px)
uniform float uSeed;      // changes every 2 frames
uniform float uThin;      // opacity of the fine lines
uniform float uThick;     // opacity of the bold lines
uniform float uDensity;   // fraction of line slots drawn
uniform float uDensThick; // the same for the bold layer
uniform float uNThin;
uniform float uNThick;
uniform float uReach;     // how far strokes may dig into the clear zone
uniform vec3 uLineCol;
uniform float uDark;      // darkening toward the frame edge under the lines
uniform vec3 uDarkCol;
uniform float uImpact;    // 1 on an impact frame
uniform float uMode;      // which impact frame (0..3)
uniform float uFlash;
uniform vec3 uFlashCol;
uniform vec2 uFlashPos;   // flash source (uv)
varying vec2 vUv;
#define TAU 6.28318530718

float hsh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float luma(vec2 uv) { return dot(texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114)); }

// One layer of tapered focus lines: N wedge-shaped strokes around the focus. Each starts as a point near the
// clear-zone ellipse (some dig further in), swells to its full angular width and runs off the frame; the coverage is
// the exact box filter of the stroke across the pixel, so hairlines stay clean at any resolution.
float focusLines(vec2 p, vec2 ell, float N, float ang, float seed, float density, float reach) {
  float r = length(p);
  float rn = length(p / ell);
  float a = atan(p.y, p.x);
  float x = (a / TAU + 0.5) * N;
  // hand-drawn focus lines come in bundles: the density swells and thins around the circle
  float sd = fract(seed * 0.1317) * TAU;
  float bundle = 0.5 + 0.5 * sin(a * 7.0 + sd) * sin(a * 3.0 - 1.7 * sd + 0.6);
  density *= 0.55 + 0.75 * bundle;
  float i0 = floor(x);
  float cov = 0.0;
  for (int k = -1; k <= 1; k++) {
    float i = i0 + float(k);
    float id = mod(i + N, N);
    float hA = hsh(vec2(id, seed));
    float hB = hsh(vec2(id + 0.37, seed + 17.1));
    float hC = hsh(vec2(id + 0.71, seed + 41.3));
    float hD = hsh(vec2(id + 0.13, seed + 73.9));
    if (hD > density) continue;
    float c = i + 0.5 + (hA - 0.5) * 0.85;
    float lat = abs(x - c) * (TAU / N) * r;
    float rin = 1.0 + reach * (hB - 0.72);
    float len = 0.3 + 1.1 * hC;
    float tp = clamp((rn - rin) / len, 0.0, 1.0);
    float hw = ang * (0.28 + 2.4 * hC * hC * hC) * r * tp * tp;   // mostly hairlines, a few bold strokes
    float cv = max(0.0, min(lat + 0.5, hw) - max(lat - 0.5, -hw));
    cov = max(cov, cv * (0.78 + 0.22 * hB));
  }
  return cov;
}

void main() {
  vec2 p = (vUv - uFocus) * uRes;
  float rn = length(p / uEll);
  vec3 col = texture2D(tDiffuse, vUv).rgb;
  vec3 lcol = uLineCol;

  if (uImpact > 0.5) {
    // ---- impact frame: posterised, inverted, inked ----
    vec2 o = max(1.25, uRes.y / 1080.0 * 2.0) / uRes;
    float l00 = luma(vUv + vec2(-o.x, -o.y)), l10 = luma(vUv + vec2(0.0, -o.y)), l20 = luma(vUv + vec2(o.x, -o.y));
    float l01 = luma(vUv + vec2(-o.x, 0.0)),  l11 = luma(vUv),                   l21 = luma(vUv + vec2(o.x, 0.0));
    float l02 = luma(vUv + vec2(-o.x, o.y)),  l12 = luma(vUv + vec2(0.0, o.y)),  l22 = luma(vUv + vec2(o.x, o.y));
    float Lb = (l00 + l20 + l02 + l22 + 2.0 * (l10 + l01 + l21 + l12) + 4.0 * l11) / 16.0;
    float gx = (l20 + 2.0 * l21 + l22) - (l00 + 2.0 * l01 + l02);
    float gy = (l02 + 2.0 * l12 + l22) - (l00 + 2.0 * l10 + l20);
    float g = length(vec2(gx, gy));
    // the frame's mean brightness (a fixed sparse grid, identical for every pixel) sets the threshold
    float m = 0.0;
    for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++) m += luma(vec2((float(i) + 0.5) / 5.0, (float(j) + 0.5) / 5.0));
    m /= 25.0;
    float th = clamp(mix(0.42, m, 0.65), 0.18, 0.72);
    float aa = fwidth(Lb) * 0.8 + 0.006;
    float vLo = smoothstep(th * 0.62 - aa, th * 0.62 + aa, Lb);
    float v = smoothstep(th - aa, th + aa, Lb);
    float tHi = min(th * 1.5, 0.93);
    float vHi = smoothstep(tHi - aa, tHi + aa, Lb);
    float ink = smoothstep(0.12, 0.30, g);
    vec3 W = vec3(1.0), K = vec3(0.0), R = vec3(0.86, 0.03, 0.08);
    int mode = int(uMode + 0.5);
    if (mode == 0) {            // white-out: everything but the deepest shadow burns white, black ink, black lines
      col = mix(K, W, vLo);
      col = mix(col, K, ink * vLo);
      lcol = K;
    } else if (mode == 1) {     // negative: light goes black, shadow white, a red band between; white lines
      col = mix(W, R, vLo);
      col = mix(col, K, v);
      col = mix(col, K, ink * (1.0 - v));
      lcol = W;
    } else if (mode == 2) {     // red: shadow black, everything else red, a white-hot core; black lines
      col = mix(K, R, vLo);
      col = mix(col, vec3(1.0, 0.86, 0.8), vHi * smoothstep(0.55, 0.0, length(p / uEll) / 4.0));
      col = mix(col, K, ink * vLo);
      lcol = K;
    } else {                    // negative black / white; white lines
      col = mix(W, K, v);
      col = mix(col, K, ink * (1.0 - v));
      lcol = W;
    }
  } else if (uDark > 0.0) {
    col = mix(col, uDarkCol, uDark * smoothstep(0.9, 2.5, rn));
  }
  if (uFlash > 0.0) {
    float d = length((vUv - uFlashPos) * uRes) / uRes.y;
    float f = uFlash * mix(0.45, 1.0, exp(-d * d * 7.0));
    col = 1.0 - (1.0 - col) * (1.0 - clamp(f * uFlashCol, 0.0, 1.0));
  }

  float lm = 0.0;
  if (uThin > 0.0) lm = focusLines(p, uEll, uNThin, 0.0032, uSeed, uDensity, uReach) * uThin;
  if (uThick > 0.0) lm = max(lm, focusLines(p, uEll * 1.12, uNThick, 0.0125, uSeed + 5.0, uDensThick, uReach * 0.6) * uThick);
  col = mix(col, lcol, lm);
  gl_FragColor = vec4(col, 1.0);
}
`;

const v2 = (x = 0, y = 0) => ({ value: new THREE.Vector2(x, y) });
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const f1 = (x = 0) => ({ value: x });
const decay = (t, t0, k) => (t >= t0 ? Math.exp(-(t - t0) * k) : 0);

// the zoom punch: snap in over 2 frames, hold, ease back out
function punch(t, t0) {
  const d = t - t0, att = 0.067, hold = 0.1, rel = 0.24;
  if (d < 0) return 0;
  if (d < att) { const k = d / att; return 1 - (1 - k) ** 3; }
  if (d < att + hold) return 1;
  const k = Math.min(1, (d - att - hold) / rel);
  return 1 - k * k * (3 - 2 * k);
}
// the radial smear that sells the snap: strongest on the first sub-frames of the punch
const snap = (t, t0) => { const d = t - t0; return d >= 0 && d < 0.1 ? (1 - d / 0.1) ** 1.5 : 0; };
// lines for a punch, per drawn frame: full for ~5 frames, then thinning out by 0.27 s
const punchLines = (tf, t0) => { const d = tf - t0 + 1e-6; return d < 0 ? 0 : d < 0.17 ? 1 : Math.max(0, 1 - (d - 0.17) / 0.1); };

export default class Anime2D {
  constructor(ctx) {
    this.ctx = ctx;
    const W = ctx.W, H = ctx.H;
    this.warp = new ShaderPass(new THREE.ShaderMaterial({
      name: 'anime2d.warp', vertexShader: VERT, fragmentShader: WARP_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, uRes: v2(W, H), uCenter: v2(0.5, 0.5), uZoom: f1(), uBlur: f1(), uCaCenter: v2(0.5, 0.5), uChroma: f1(), uJolt: v2() },
    }));
    this.ink = new ShaderPass(new THREE.ShaderMaterial({
      name: 'anime2d.ink', vertexShader: VERT, fragmentShader: INK_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tDiffuse: { value: null }, uRes: v2(W, H), uFocus: v2(0.5, 0.5), uEll: v2(300, 340), uSeed: f1(), uThin: f1(), uThick: f1(), uDensity: f1(0.85), uDensThick: f1(0.5),
        uNThin: f1(220), uNThick: f1(48), uReach: f1(0.5), uLineCol: v3(1, 1, 1), uDark: f1(), uDarkCol: v3(0.02, 0.03, 0.08),
        uImpact: f1(), uMode: f1(), uFlash: f1(), uFlashCol: v3(1, 1, 1), uFlashPos: v2(0.5, 0.5),
      },
    }));
    this.passes = [this.warp, this.ink];
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._c = new THREE.Vector3();
    this._cam = new THREE.PerspectiveCamera(50, ctx.W / ctx.H, 0.1, 30000);
    this.camNow = ctx.camera;
    this.info = {};
  }

  // a world point on screen: { uv: [u, v], px: radius in pixels of a sphere of radius `rad` there }, or null if behind
  project(p, rad = 10) {
    const cam = this.camNow;
    const q = this._c.copy(p).applyMatrix4(cam.matrixWorldInverse);
    if (q.z > -0.5) return null;
    const dist = -q.z;
    const s = this._b.copy(p).project(cam);
    const pxPerM = this.ctx.H / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * dist);
    return { uv: [(s.x + 1) / 2, (s.y + 1) / 2], px: rad * pxPerM };
  }

  joint(name, rad) {
    const ape = this.ctx.get('ape');
    if (!ape?.joint) return null;
    try {
      if (name === 'eyes') {
        const a = ape.joint('eyeL', new THREE.Vector3()), b = ape.joint('eyeR', new THREE.Vector3());
        if (Number.isFinite(a.x) && Number.isFinite(b.x)) return this.project(a.add(b).multiplyScalar(0.5), rad);
        name = 'head';
      }
      if (name === 'contact') return this.project(this._a.set(...LAYOUT.apeChest), rad);   // where the tail lands: it stays put while he flies off
      return this.project(ape.joint(name, this._a), rad);
    } catch { return null; }
  }

  // The camera of the drawn frame (time tf), so every sub-frame converges its lines on the same point: the same choice
  // film.update makes (test camera, cam module) evaluated at tf; falls back to the live camera.
  frameCamera(tf) {
    const film = this.ctx.film;
    let c = null;
    try { const S2 = state(tf); c = film?.test?.camera ? film.test.camera(tf, S2, film) : film?.mods?.cam ? film.mods.cam.camera(tf, S2) : null; } catch { c = null; }
    if (!c) return this.ctx.camera;
    const cam = this._cam;
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look);
    if (c.roll) cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.aspect = this.ctx.W / this.ctx.H; cam.near = c.near ?? 0.1; cam.far = c.far ?? 30000;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return cam;
  }

  update(t, S) {
    const H = this.ctx.H;
    const n = Math.round(t * FPS), tf = n / FPS;           // the drawn frame this sub-frame belongs to
    const shot = shotAt(tf).id;
    const wu = this.warp.uniforms, iu = this.ink.uniforms;
    const nHit = Math.round(T.hit * FPS);
    const impact = tf >= T.hit && tf < T.impactFramesEnd;
    const mode = Math.max(0, Math.min(3, n - nHit));
    const clampUv = (uv, m = 0.06) => [Math.min(1 - m, Math.max(m, uv[0])), Math.min(1 - m, Math.max(m, uv[1]))];

    // ---- what the lines do this frame ----
    let L = null;
    const zl = shot === 'B' ? Math.max(punchLines(tf, T.zoom1), punchLines(tf, T.zoom2)) : 0;
    if (zl > 0) {
      L = { at: 'eyes', rad: 7, max: 0.16, thin: 0.95 * zl, thick: 0.95 * zl, density: 0.8, dThick: 0.22, col: [0.96, 0.99, 1.0], dark: 0.55 * zl, darkCol: [0.01, 0.03, 0.09], nThin: 260, nThick: 40, reach: 0.5 };
    } else if (shot === 'C2') {
      const burst = decay(tf, T.gold, 3.5);
      const amt = Math.max(0.3, burst);
      L = { at: 'head', rad: 17 - 4 * burst, max: 0.24, thin: Math.min(1, amt * 1.25), thick: 0.9 * burst, density: 0.5 + 0.35 * burst, dThick: 0.3 * burst, col: [1.0, 0.8 - 0.18 * burst, 0.4 - 0.25 * burst], dark: 0.12 + 0.3 * burst, darkCol: [0.12, 0.05, 0.01], nThin: 200, nThick: 46, reach: 0.4 };
    } else if (tf >= T.hit && tf < 13.0) {
      const k = impact ? 1 : 1 - Math.max(0, (tf - 12.86) / 0.17);
      L = { at: 'contact', rad: impact ? 9 : 16, max: impact ? 0.2 : 0.24, thin: (impact ? 1 : 0.8) * k, thick: (impact ? 1 : 0.85) * k, density: impact ? 0.95 : 0.82, dThick: impact ? 0.75 : 0.3, col: [1, 1, 1], dark: impact ? 0 : 0.5 * k, darkCol: [0.07, 0.01, 0.02], nThin: 240, nThick: 44, reach: impact ? 0.6 : 0.45 };
    }

    let focus = [0.5, 0.55];
    if (L) {
      this.camNow = this.frameCamera(tf);
      const pr = this.joint(L.at, L.rad);
      this.camNow = this.ctx.camera;
      if (pr) focus = clampUv(pr.uv);
      const rpx = Math.min(L.max * H, Math.max(0.06 * H, pr ? pr.px : 0.14 * H));
      iu.uFocus.value.set(focus[0], focus[1]);
      iu.uEll.value.set(Math.min(rpx, 0.3 * this.ctx.W), rpx * 1.12);
      iu.uSeed.value = Math.floor(n / 2) * 1.618 + 3.0;   // redrawn every 2 frames
      iu.uThin.value = L.thin; iu.uThick.value = L.thick; iu.uDensity.value = L.density; iu.uDensThick.value = L.dThick;
      iu.uNThin.value = L.nThin; iu.uNThick.value = L.nThick; iu.uReach.value = L.reach;
      iu.uLineCol.value.set(...L.col); iu.uDark.value = L.dark; iu.uDarkCol.value.set(...L.darkCol);
    } else { iu.uThin.value = 0; iu.uThick.value = 0; iu.uDark.value = 0; }
    iu.uImpact.value = impact ? 1 : 0; iu.uMode.value = mode;

    // ---- zoom punch, smear, jolt ----
    let zoom = 0, blur = 0, jolt = [0, 0], center = focus;
    if (shot === 'B') {
      zoom = 0.06 * punch(t, T.zoom1) + 0.065 * punch(t, T.zoom2);
      blur = 0.045 * snap(t, T.zoom1) + 0.05 * snap(t, T.zoom2);
      if (zoom > 0 && !L) { const pr = this.joint('eyes', 9); center = pr ? clampUv(pr.uv) : [0.5, 0.55]; }
    }
    if (impact) {
      zoom = [0.045, 0.055, 0.04, 0.05][mode];
      jolt = [[0, 0], [0.009, -0.006], [-0.007, 0.008], [0.004, 0.003]][mode];
      blur = 0;
    }
    // ---- chromatic split ----
    let chroma = 7 * decay(t, T.impact, 6) + 6 * decay(t, T.gold, 4.5)
      + (t >= T.impactFramesEnd ? 10 * decay(t, T.hit, 3.5) : 0)
      + (shot === 'B' ? 4 * (decay(t, T.zoom1, 7) + decay(t, T.zoom2, 7)) : 0);
    if (impact) chroma = 0;
    const caCenter = L || zoom > 0 ? center : [0.5, 0.5];
    wu.uCenter.value.set(center[0], center[1]); wu.uZoom.value = zoom; wu.uBlur.value = blur;
    wu.uCaCenter.value.set(caCenter[0], caCenter[1]); wu.uChroma.value = chroma; wu.uJolt.value.set(jolt[0], jolt[1]);

    // ---- flash: screen blend from S.flash, centred on its source ----
    let flash = impact ? 0 : (S.flash ?? 0) * 0.9;
    if (flash > 0.002) {
      const a = decay(t, T.impact, 7), g = decay(t, T.gold, 5) * 0.9, h = decay(t, T.hit, 9);
      const src = h >= a && h >= g ? 'contact' : g >= a ? 'head' : 'crystal';
      const pr = this.joint(src, 10);
      const fp = pr ? clampUv(pr.uv, -0.2) : [0.5, 0.6];
      iu.uFlashPos.value.set(fp[0], fp[1]);
      const fc = S.flashColor ?? [1, 1, 1]; iu.uFlashCol.value.set(fc[0], fc[1], fc[2]);
    } else flash = 0;
    iu.uFlash.value = flash;

    this.warp.enabled = zoom > 1e-4 || blur > 1e-4 || chroma > 0.05 || impact;
    this.ink.enabled = !!L || impact || flash > 0;
    this.info = { n, shot, impact, mode, zoom, blur, chroma, flash, lines: L ? L.at : null, focus };
  }
}