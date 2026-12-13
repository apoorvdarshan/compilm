// …anyway — on-screen text, take B: trailer-parody typography.
// Every piece of text is drawn with Canvas 2D on each (sub)frame as a pure function of t and S, uploaded as one
// premultiplied texture (plus a quarter-res glow layer) and composited by a display-space pass that runs last.
//   1 SCREAM    "AAAAAAAAAAH!!" as stacked manga onomatopoeia (4.6–12.6): pops in letter by letter, grows and shakes
//               with S.roar / S.power, turns gold at the 8.4 flash, dodges the faces on screen, and at the instant the
//               tail hits (12.6) it cracks and shatters into tumbling shards.
//   2 METER     an over-designed anime HUD (hexagons, scanlines, "POWER LEVEL") reading S.meter; the number overflows
//               to ERROR at the gold flash, recalibrates, climbs to 99 %, then glitches out and dies at the hit.
//   3 SUBTITLE  "…anyway." in classic movie-subtitle style, lower third (16.9–18.8).
//   4 TITLE     blockbuster end card: gold metallic "…anyway." with a lens glint, "made in code · compilm.com".
//   5 MARK      a small, quiet "compilm" watermark.
// Fonts (OFL, from github.com/google/fonts): Knewave, Orbitron, Share Tech Mono, Fira Sans, Cinzel, Oswald.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { T, clamp, inv, smooth, lerp, hash, hash2, state as storyState } from '../story.js';

const FONTS = [
  ['HudB Knewave', 'Knewave-Regular.ttf', {}],
  ['HudB Orbitron', 'Orbitron-Variable.ttf', { weight: '400 900' }],
  ['HudB Mono', 'ShareTechMono-Regular.ttf', {}],
  ['HudB Fira', 'FiraSans-Medium.ttf', { weight: '500' }],
  ['HudB Cinzel', 'Cinzel-Variable.ttf', { weight: '400 900' }],
  ['HudB Oswald', 'Oswald-Variable.ttf', { weight: '200 700' }],
];
const F_SCREAM = '"HudB Knewave", Impact, sans-serif';
const F_HUD = '"HudB Orbitron", sans-serif';
const F_MONO = '"HudB Mono", monospace';
const F_SUB = '"HudB Fira", Arial, sans-serif';
const F_TITLE = '"HudB Cinzel", serif';
const F_SMALL = '"HudB Oswald", sans-serif';

const INK = '#0a0612';
const CYAN = [120, 238, 255], GOLD = [255, 205, 80], RED = [255, 64, 72], AMBER = [255, 168, 52];
const easeOutBack = (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const easeOut3 = (x) => 1 - Math.pow(1 - x, 3);
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a.toFixed(3)})`;
const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789#%&@$*+<>/\\=';

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h)); return c; }
function mkTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace;
  return t;
}
function hexPath(c, x, y, r, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3; const px = x + r * Math.cos(a), py = y + r * Math.sin(a); if (i) c.lineTo(px, py); else c.moveTo(px, py); }
  c.closePath();
}
// text that "decodes": unrevealed characters flicker through random glyphs (deterministic, 30 Hz)
function decode(str, t, t0, dur, seed) {
  if (t >= t0 + dur) return str;
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const tIn = t0 + dur * 0.35 * (i / str.length), tSet = t0 + dur * (0.45 + 0.55 * hash(seed + i * 1.7));
    if (ch === ' ' || t >= tSet) out += ch;
    else if (t < tIn) out += ' ';
    else out += GLYPHS[Math.floor(hash(seed * 3.1 + i * 7.3 + Math.floor(t * 30) * 0.37) * GLYPHS.length)];
  }
  return out;
}

// ---------------------------------------------------------------- the compositing pass (display space, drawn last)
const OverlayShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D tOver; uniform sampler2D tGlow;
    uniform float glowGain; uniform vec4 gRect; uniform float gAmt; uniform float gSeed;
    varying vec2 vUv;
    float h11(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
    void main(){
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      vec2 uv = vUv;
      float inside = step(gRect.x, uv.x) * step(uv.x, gRect.z) * step(gRect.y, uv.y) * step(uv.y, gRect.w);
      float g = gAmt * inside;
      vec4 o; vec4 r; vec4 b;
      if (g > 0.001) {
        float rows = 30. + 40. * h11(gSeed);
        float band = floor(uv.y * rows + h11(gSeed * 1.3) * 9.);
        float on = step(0.66 - 0.36 * g, h11(band * 1.91 + gSeed * 7.3));
        uv.x += (h11(band * 3.7 + gSeed) - 0.5) * 0.10 * g * on;
        float sh = 0.0035 * g + 0.006 * g * on;
        o = texture2D(tOver, uv); r = texture2D(tOver, uv + vec2(sh, 0.)); b = texture2D(tOver, uv - vec2(sh, 0.));
      } else { o = texture2D(tOver, uv); r = o; b = o; }
      vec3 c;
      c.r = base.r * (1. - r.a) + r.r;
      c.g = base.g * (1. - o.a) + o.g;
      c.b = base.b * (1. - b.a) + b.b;
      c += texture2D(tGlow, vUv).rgb * glowGain;
      gl_FragColor = vec4(c, 1.);
    }
`,
};
class OverlayPass extends Pass {
  constructor(over, glow) {
    super();
    this.material = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tOver: { value: over }, tGlow: { value: glow }, glowGain: { value: 1 }, gRect: { value: new THREE.Vector4() }, gAmt: { value: 0 }, gSeed: { value: 0 } },
      vertexShader: OverlayShader.vertexShader, fragmentShader: OverlayShader.fragmentShader, depthTest: false, depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (this.clear) renderer.clear();
    this.fsQuad.render(renderer);
  }
  dispose() { this.material.dispose(); this.fsQuad.dispose(); }
}

// stacked layout of the scream: rows of letters, each row bigger and tilted (em units of the base font size)
const ROWS_PORTRAIT = [
  { s: 'AAAAA', k: 0.88, rot: -0.085, dx: 0.0 },
  { s: 'AAAAAH!!', k: 1.0, rot: -0.06, dx: 0.42 },
];
const ROWS_WIDE = ROWS_PORTRAIT;

export default class HudB {
  constructor(ctx) {
    this.ctx = ctx;
    const W = this.W = ctx.W, H = this.H = ctx.H;
    this.portrait = H >= W;
    this.u = Math.min(W, H) / 1080;
    this.cv = mkCanvas(W, H); this.g = this.cv.getContext('2d');
    this.gw = Math.max(2, Math.round(W / 4)); this.gh = Math.max(2, Math.round(H / 4));
    this.glowA = mkCanvas(this.gw, this.gh); this.ga = this.glowA.getContext('2d');
    this.glowB = mkCanvas(this.gw, this.gh); this.gb = this.glowB.getContext('2d');
    this.overTex = mkTex(this.cv); this.glowTex = mkTex(this.glowB);
    this.pass = new OverlayPass(this.overTex, this.glowTex);
    this.passes = [this.pass];
    // the meter panel lives in its own layer (so it can glow and glitch as one piece)
    this.MW = 660; this.MH = 330;
    this.mc = mkCanvas(this.MW * this.u, this.MH * this.u); this.mx = this.mc.getContext('2d');
    this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.v3 = new THREE.Vector3();
    this.debug = false;
  }

  async init() {
    await Promise.all(FONTS.map(([family, file, desc]) => new FontFace(family, `url(./assets/fonts/${file})`, desc).load()
      .then((f) => document.fonts.add(f)).catch((e) => console.log(`[film] hud_b: font ${file} failed: ${e}`))));
    await Promise.all(FONTS.map(([family]) => document.fonts.load(`700 40px "${family}"`, 'AH!…%09')));
    await document.fonts.ready;
    this.buildScream();
    this.buildTitle();
    this.shardCoverage();
    // brushed-metal streaks for the title (deterministic)
    this.brush = mkCanvas(512, 64); const b = this.brush.getContext('2d');
    for (let i = 0; i < 260; i++) {
      const y = hash(i * 1.37) * 64, a = 0.05 + 0.25 * hash(i * 2.11), l = 40 + 300 * hash(i * 3.3);
      b.fillStyle = hash(i * 5.7) > 0.5 ? `rgba(255,250,230,${a})` : `rgba(60,30,0,${a})`;
      b.fillRect(hash(i * 4.1) * 512 - 40, y, l, 0.6 + hash(i * 6.2));
    }
  }

  // ------------------------------------------------------------------ scream layout, its layer canvas and the shards
  buildScream() {
    const probe = mkCanvas(8, 8).getContext('2d');
    probe.font = `100px ${F_SCREAM}`;
    const rows = this.portrait ? ROWS_PORTRAIT : ROWS_WIDE;
    const L = []; let y = 0, idx = 0;
    rows.forEach((row, r) => {
      let x = row.dx; const cs = Math.cos(row.rot), sn = Math.sin(row.rot);
      [...row.s].forEach((ch, j) => {
        const k = row.k * (1 + 0.035 * j);
        const adv = probe.measureText(ch).width / 100 * k;
        const a = x + adv * 0.5;
        L.push({ ch, k, x: a * cs, y: y + a * sn + (hash(idx * 13.7) - 0.5) * 0.07 * k, rot: row.rot * 0.4 + (hash(idx * 7.7 + 2) - 0.5) * 0.24, i: idx });
        x += adv * (ch === '!' ? 1.02 : 0.97); idx++;
      });
      y += 0.45 * (row.k + (rows[r + 1]?.k ?? row.k)) * 1.08;
    });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const l of L) { const r = 0.5 * l.k; x0 = Math.min(x0, l.x - r); x1 = Math.max(x1, l.x + r + 0.08 * l.k); y0 = Math.min(y0, l.y - r - 0.1 * l.k); y1 = Math.max(y1, l.y + r + 0.12 * l.k); }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    for (const l of L) { l.x -= mx; l.y -= my; }
    this.letters = L; this.bw = x1 - x0; this.bh = y1 - y0;
    const W = this.W, H = this.H;
    this.F = this.portrait ? Math.min(0.92 * W / this.bw, 0.34 * H / this.bh) : Math.min(0.44 * W / this.bw, 0.52 * H / this.bh);
    const SMAX = 1.32;
    this.sc = mkCanvas(this.bw * this.F * SMAX + 1.1 * this.F, this.bh * this.F * SMAX + 1.1 * this.F);
    this.sx = this.sc.getContext('2d');
    this.sil = mkCanvas(this.sc.width, this.sc.height); this.silx = this.sil.getContext('2d');
    // radial fracture: spokes x rings, corners shared so the shards tile the text exactly at the moment of impact
    const sw = this.sc.width, sh = this.sc.height, cx = sw * 0.56, cy = sh * 0.52, R = Math.hypot(sw, sh) * 0.62;
    const K = 15, rings = [0, 0.045, 0.11, 0.2, 0.32, 0.48, 0.7, 1.05];
    const ang = []; for (let k = 0; k < K; k++) ang.push(((k + (hash(k * 3.7 + 1) - 0.5) * 0.8) / K) * Math.PI * 2);
    const P = (k, j) => { const kk = ((k % K) + K) % K; const rr = j === 0 ? 0 : rings[j] * (0.72 + 0.56 * hash2(kk + 3, j * 1.3)) * R; const a = ang[kk] + (j ? (hash2(kk, j) - 0.5) * 0.12 : 0); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]; };
    const shards = [];
    const add = (pts) => {
      let mx2 = 0, my2 = 0; for (const p of pts) { mx2 += p[0]; my2 += p[1]; } mx2 /= pts.length; my2 /= pts.length;
      let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const p of pts) { bx0 = Math.min(bx0, p[0]); by0 = Math.min(by0, p[1]); bx1 = Math.max(bx1, p[0]); by1 = Math.max(by1, p[1]); }
      bx0 = Math.max(0, Math.floor(bx0) - 2); by0 = Math.max(0, Math.floor(by0) - 2); bx1 = Math.min(sw, Math.ceil(bx1) + 2); by1 = Math.min(sh, Math.ceil(by1) + 2);
      if (bx1 <= bx0 || by1 <= by0) return;
      const n = shards.length, dxr = mx2 - cx, dyr = my2 - cy, dl = Math.hypot(dxr, dyr) || 1, rn = clamp(dl / R);
      const a = Math.atan2(dyr, dxr) + (hash(n * 9.1) - 0.5) * 0.5;
      shards.push({ pts, cx: mx2, cy: my2, bx: bx0, by: by0, bw: bx1 - bx0, bh: by1 - by0,
        dx: Math.cos(a), dy: Math.sin(a), speed: (0.55 + 0.9 * hash(n * 2.3)) * (1.3 - 0.75 * rn),
        spin: (hash(n * 4.7) - 0.5) * 16, flip0: hash(n * 5.9) * 6.28, flipW: (5 + 16 * hash(n * 6.1)) * (hash(n * 7.7) > 0.5 ? 1 : -1), zs: (hash(n * 8.3) - 0.35) * 1.6 });
    };
    for (let k = 0; k < K; k++) for (let j = 0; j < rings.length - 1; j++) {
      const a = P(k, j), b = P(k + 1, j), c = P(k + 1, j + 1), d = P(k, j + 1);
      if (j === 0) { add([a, c, d]); continue; }
      if (hash2(k + 11, j * 2.7) > 0.5) { add([a, b, c]); add([a, c, d]); } else add([a, b, c, d]);
    }
    this.shards = shards; this.fractureC = [cx, cy];
  }

  shardCoverage() {
    const tf = T.hit - 0.001, Sf = storyState(tf);
    this.renderScream(tf, Sf, 0.78 + 0.22 * Sf.power);
    const sc = this.sc, data = this.sx.getImageData(0, 0, sc.width, sc.height).data, step = Math.max(2, Math.round(3 * this.u));
    const inside = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    for (const s of this.shards) {
      let n = 0, hit = 0;
      for (let y = s.by; y < s.by + s.bh; y += step) for (let x = s.bx; x < s.bx + s.bw; x += step) { if (!inside(s.pts, x, y)) continue; n++; if (data[((y | 0) * sc.width + (x | 0)) * 4 + 3] > 40) hit++; }
      s.cov = n ? hit / n : 0;
    }
    this.shards = this.shards.filter((s) => s.cov > 0.01);
  }

  screamColors(gold, flash) {
    const W3 = [255, 255, 255];
    const th = {
      ext: mixc([28, 36, 104], [150, 26, 30], gold),
      top: mixc([255, 255, 255], [255, 252, 222], gold),
      mid: mixc([214, 248, 255], [255, 212, 70], gold),
      bot: mixc([86, 214, 255], [255, 112, 22], gold),
    };
    if (flash > 0) for (const k of ['top', 'mid', 'bot']) th[k] = mixc(th[k], W3, flash);
    return th;
  }

  glyph(c, ch, size, th, alpha) {
    c.globalAlpha = alpha;
    c.font = `${size.toFixed(1)}px ${F_SCREAM}`;
    const by = 0.34 * size, ex = 0.07 * size, ey = 0.10 * size, N = 3;
    c.lineWidth = 0.29 * size; c.strokeStyle = INK; c.strokeText(ch, ex, by + ey);
    c.strokeStyle = rgba(th.ext); c.lineWidth = 0.21 * size;
    for (let k = N; k >= 1; k--) { const f = k / N; c.strokeText(ch, ex * f, by + ey * f); }
    c.lineWidth = 0.25 * size; c.strokeStyle = INK; c.strokeText(ch, 0, by);
    c.lineWidth = 0.165 * size; c.strokeStyle = '#ffffff'; c.strokeText(ch, 0, by);
    c.lineWidth = 0.062 * size; c.strokeStyle = INK; c.strokeText(ch, 0, by);
    const gr = c.createLinearGradient(0, by - 0.74 * size, 0, by + 0.02 * size);
    gr.addColorStop(0, rgba(th.top)); gr.addColorStop(0.42, rgba(th.mid)); gr.addColorStop(1, rgba(th.bot));
    c.fillStyle = gr; c.fillText(ch, 0, by);
    c.globalAlpha = 1;
  }

  // draws the scream into its own layer at film time t (scale s = current size relative to the base layout)
  renderScream(t, S, s) {
    const c = this.sx, sc = this.sc, F = this.F * s;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, sc.width, sc.height);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.miterLimit = 2;
    const q = Math.floor(t * 20);
    const shakeA = 0.008 + 0.045 * S.power + 0.018 * S.roar;
    const th = this.screamColors(S.gold, Math.min(1, S.goldFlash * 1.4));
    c.translate(sc.width / 2, sc.height / 2);
    c.rotate(-0.045);
    for (const l of this.letters) {
      const i = l.i;
      const p = clamp((t - (T.roar + 0.02 + i * 0.042)) / 0.17);
      if (p <= 0) continue;
      const pop = easeOutBack(p, 2.4);
      const jx = (hash(i * 7.13 + q * 1.31) - 0.5) * 2 * shakeA, jy = (hash(i * 3.71 + q * 2.17 + 9) - 0.5) * 2 * shakeA;
      const jr = (hash(i * 5.3 + q * 0.7 + 3) - 0.5) * 0.14 * S.power;
      c.save();
      c.translate((l.x + jx) * F, (l.y + jy) * F);
      c.rotate(l.rot + jr + (1 - p) * 0.6);
      this.glyph(c, l.ch, F * l.k * pop, th, Math.min(1, p * 2.5));
      c.restore();
    }
  }

  // where the scream block sits: an authored spot per shot, pushed off any face it would cover (continuous in the faces)
  placeScream(S, s, withApe) {
    const W = this.W, H = this.H, m = 0.03 * Math.min(W, H);
    const bw = this.bw * this.F * s, bh = this.bh * this.F * s;
    const spot = (this.portrait
      ? { C1: [0.5, 0.17], C2: [0.5, 0.16], C3: [0.5, 0.2], D: [0.5, 0.2] }
      : { C1: [0.26, 0.3], C2: [0.25, 0.3], C3: [0.26, 0.3], D: [0.26, 0.3] })[S.shot] ?? [0.5, 0.2];
    let cx = spot[0] * W, cy = spot[1] * H, k = 1;
    const faces = this.faces(withApe);
    this._faces = faces;
    for (const f of faces) {
      const nx = clamp(f.x, cx - bw * k / 2, cx + bw * k / 2), ny = clamp(f.y, cy - bh * k / 2, cy + bh * k / 2);
      if (Math.hypot(f.x - nx, f.y - ny) >= f.r) continue;
      if (this.portrait) {
        const up = f.y > cy;
        const room = up ? f.y - f.r - m : H - (f.y + f.r) - m;   // space between the face and the frame edge
        k = Math.min(k, Math.max(0.42, room / bh));
        cy = up ? Math.max(m + bh * k / 2, f.y - f.r - bh * k / 2) : Math.min(H - m - bh * k / 2, f.y + f.r + bh * k / 2);
      } else {
        const left = f.x > cx;
        const room = left ? f.x - f.r - m : W - (f.x + f.r) - m;
        k = Math.min(k, Math.max(0.42, room / bw));
        cx = left ? Math.max(m + bw * k / 2, f.x - f.r - bw * k / 2) : Math.min(W - m - bw * k / 2, f.x + f.r + bw * k / 2);
      }
    }
    return { cx, cy, k };
  }

  // faces on screen (pixels): the ape's head with its hair, the lizard's head
  faces(withApe) {
    const out = [], cam = this.ctx.camera, W = this.W, H = this.H;
    const proj = (p, rWorld) => {
      const v = this.v3.copy(p).applyMatrix4(cam.matrixWorldInverse);
      if (v.z > -1) return null;                                   // behind the camera
      const d = -v.z, f = 1 / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
      const x = (v.x / d) * f / cam.aspect, y = (v.y / d) * f;
      return { x: (x * 0.5 + 0.5) * W, y: (0.5 - y * 0.5) * H, r: rWorld / d * f * 0.5 * H };
    };
    const add = (o) => { if (o && o.x > -o.r && o.x < W + o.r && o.y > -o.r && o.y < H + o.r) out.push(o); };
    try {
      if (withApe) {
        const ape = this.ctx.get('ape');
        if (ape?.root?.visible !== false && ape?.joint) {
          const head = ape.joint('head', this.v.set(0, 0, 0)).clone(); let top = null;
          try { top = ape.joint('hairTop', this.v2.set(0, 0, 0)).clone(); } catch { top = null; }
          const c = top ? head.clone().lerp(top, 0.4) : head;
          const rW = top ? Math.max(9, head.distanceTo(top) * 0.75 + 4) : 9;
          const o = proj(c, rW); if (o) { o.r += 0.03 * Math.min(W, H); add(o); }
        }
      }
      const liz = this.ctx.get('lizard');
      if (liz?.root?.visible !== false && liz?.joint) {
        const o = proj(liz.joint('head', this.v.set(0, 0, 0)).clone(), 9); if (o) { o.r += 0.03 * Math.min(W, H); add(o); }
      }
    } catch (e) { /* characters without joints: nothing to dodge */ }
    return out;
  }

  drawScream(t, S) {
    const g = this.g;
    if (t >= T.roar && t < T.hit) {
      const s = (0.78 + 0.22 * S.power + 0.05 * S.roar * Math.max(0, Math.sin(t * 17))) * (1 + 0.16 * S.goldFlash);
      const pl = this.placeScream(S, s, true);
      this.renderScream(t, S, s * pl.k);
      const q = Math.floor(t * 24), sh = (0.004 + 0.01 * S.shake) * Math.min(this.W, this.H);
      const ox = Math.round(pl.cx - this.sc.width / 2 + (hash(q * 1.7) - 0.5) * sh), oy = Math.round(pl.cy - this.sc.height / 2 + (hash(q * 2.9 + 4) - 0.5) * sh);
      if (S.power > 0.35) { g.globalAlpha = 0.22 * S.power; g.drawImage(this.sc, ox + Math.round(0.012 * this.W * S.power), oy - Math.round(0.006 * this.W)); g.globalAlpha = 1; }
      g.drawImage(this.sc, ox, oy);
    } else if (t >= T.hit && t < T.hit + 0.62) {
      const tf = T.hit - 0.001, Sf = storyState(tf);
      const s = (0.78 + 0.22 * Sf.power);
      const pl = this.placeScream(S, s, false);
      this.renderScream(tf, Sf, s * pl.k);
      this.drawShards(t - T.hit, pl, S);
    }
  }

  drawShards(tau, pl, S) {
    const g = this.g, sc = this.sc, ox = pl.cx - sc.width / 2, oy = pl.cy - sc.height / 2;
    const impact = S.impactFrame;
    let src = sc;
    if (impact) { const c = this.silx; c.clearRect(0, 0, sc.width, sc.height); c.filter = 'brightness(0)'; c.drawImage(sc, 0, 0); c.filter = 'none'; src = this.sil; }
    const big = Math.max(this.W, this.H), grav = 1.5 * this.H, u = this.u;
    const crack = 1 - smooth(0.0, 0.09, tau);
    const fade = 1 - smooth(0.17, 0.55, tau);
    if (fade <= 0) return;
    for (const s of this.shards) {
      const d = 1.25 * big * s.speed * (1 - Math.exp(-3.4 * tau)) / 3.4;
      const px = s.cx + s.dx * d, py = s.cy + s.dy * d + 0.5 * grav * tau * tau;
      const fl = tau < 0.03 ? 1 : Math.cos(s.flip0 + s.flipW * tau);
      const zs = 1 + s.zs * tau;
      const glint = Math.pow(Math.max(0, 1 - Math.abs(fl - 0.35) * 3), 3);
      g.save();
      g.globalAlpha = fade;
      g.translate(ox + px, oy + py); g.rotate(s.spin * tau); g.scale(zs, zs * Math.max(0.06, Math.abs(fl))); g.translate(-s.cx, -s.cy);
      g.beginPath(); s.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
      g.save(); g.clip();
      g.drawImage(src, s.bx, s.by, s.bw, s.bh, s.bx, s.by, s.bw, s.bh);
      if (fl < 0 && !impact) { g.fillStyle = 'rgba(16,8,30,0.5)'; g.fill(); }
      g.restore();
      const ea = Math.max(crack, glint * 0.9, impact ? 0.9 : 0);
      if (ea > 0.02) { g.lineWidth = (1.1 + 1.6 * crack) * u / Math.max(0.3, zs); g.strokeStyle = `rgba(255,255,255,${ea.toFixed(3)})`; g.stroke(); }
      g.restore();
    }
  }

  // ------------------------------------------------------------------------------------------- the power meter HUD
  meterTheme(t, S) {
    let col = mixc(CYAN, GOLD, S.gold);
    const err = t >= T.gold && t < T.gold + 0.8;
    if (err) col = mixc(col, RED, 0.85);
    return { col, err };
  }

  meterNumber(t, S) {
    if (t >= T.hit) { const v = 99 * (1 - easeOut3(inv(T.hit, T.hit + 0.32, t))); return { txt: String(Math.floor(v)).padStart(2, '0'), pct: true }; }
    if (t >= T.gold && t < T.gold + 0.08) { const v = lerp(52, 9999, Math.pow(inv(T.gold, T.gold + 0.08, t), 2)); return { txt: String(Math.floor(v)), pct: true, over: true }; }
    if (t >= T.gold + 0.08 && t < T.gold + 0.8) return { txt: 'ERROR', pct: false, error: true };
    if (t >= T.gold + 0.8 && t < T.gold + 1.0) return { txt: decode(String(Math.floor(S.meter)).padStart(2, '0'), t, T.gold + 0.8, 0.2, 77), pct: true };
    return { txt: String(Math.floor(S.meter)).padStart(2, '0'), pct: true };
  }

  drawMeter(t, S) {
    const tOn = 4.8, tOff = T.hit + 0.5;
    if (t < tOn - 0.05 || t >= tOff) return null;
    const c = this.mx, u = this.u, MW = this.MW, MH = this.MH;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.mc.width, this.mc.height);
    c.setTransform(u, 0, 0, u, 0, 0);
    const boot = clamp((t - tOn) / 0.55);
    const { col, err } = this.meterTheme(t, S);
    const lvl = clamp(S.meter / 100);
    const blink = (hz, duty = 0.5) => (t * hz) % 1 < duty;
    const C = (a) => rgba(col, a);
    // ---- panel: chamfered plate, translucent, with scanlines
    const ch = 22;
    c.save();
    c.beginPath(); c.moveTo(ch, 0); c.lineTo(MW - 120, 0); c.lineTo(MW - 104, 14); c.lineTo(MW, 14); c.lineTo(MW, MH - ch); c.lineTo(MW - ch, MH); c.lineTo(0, MH); c.lineTo(0, ch); c.closePath();
    const grd = c.createLinearGradient(0, 0, MW, MH);
    grd.addColorStop(0, `rgba(4,12,28,${0.62 * boot})`); grd.addColorStop(1, `rgba(6,8,22,${0.36 * boot})`);
    c.fillStyle = grd; c.fill();
    c.clip();
    // honeycomb texture
    c.strokeStyle = C(0.07 * boot); c.lineWidth = 1;
    for (let yy = 0, r = 0; yy < MH + 20; yy += 15, r++) for (let xx = (r % 2) * 13; xx < MW + 20; xx += 26) { hexPath(c, xx, yy, 8.5, Math.PI / 6); c.stroke(); }
    // scanlines and a sweeping scan bar
    c.fillStyle = `rgba(0,0,0,${0.28 * boot})`; for (let yy = 0; yy < MH; yy += 3) c.fillRect(0, yy, MW, 1.2);
    const sy = ((t * 0.7) % 1) * (MH + 80) - 40;
    const sg = c.createLinearGradient(0, sy - 40, 0, sy + 6); sg.addColorStop(0, C(0)); sg.addColorStop(1, C(0.16 * boot));
    c.fillStyle = sg; c.fillRect(0, sy - 40, MW, 46);
    c.restore();
    // frame lines draw on
    const draw = (x0, y0, x1, y1, k) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(lerp(x0, x1, k), lerp(y0, y1, k)); c.stroke(); };
    c.strokeStyle = C(0.9); c.lineWidth = 2.2;
    const kb = easeOut3(boot);
    draw(0, ch, 0, MH, kb); draw(0, MH, MW - ch, MH, kb); draw(ch, 0, MW - 120, 0, kb); draw(MW, 14, MW, MH - ch, kb);
    c.lineWidth = 1; c.strokeStyle = C(0.45);
    draw(ch, 0, 0, ch, kb); draw(MW - 120, 0, MW - 104, 14, kb); draw(MW - 104, 14, MW, 14, kb); draw(MW, MH - ch, MW - ch, MH, kb);
    // corner brackets outside the plate
    c.strokeStyle = C(0.95); c.lineWidth = 3;
    const br = (x, y, sx, sy) => { c.beginPath(); c.moveTo(x + sx * 26, y); c.lineTo(x, y); c.lineTo(x, y + sy * 26); c.stroke(); };
    if (boot > 0.3) { br(-10, -10, 1, 1); br(MW + 10, MH + 10, -1, -1); br(-10, MH + 10, 1, -1); }
    // ruler along the bottom with a moving marker
    c.strokeStyle = C(0.55); c.lineWidth = 1;
    for (let i = 0; i <= 50; i++) { const x = 230 + i * 8.4; if (x > MW - 30) break; const hgt = i % 10 === 0 ? 10 : i % 5 === 0 ? 7 : 4; c.beginPath(); c.moveTo(x, MH - 12); c.lineTo(x, MH - 12 - hgt * boot); c.stroke(); }
    // ---- the big hexagon with the number
    const hx = 128, hy = 168, hr = 104 * (0.4 + 0.6 * easeOutBack(clamp(boot * 1.4), 1.8));
    c.save();
    c.translate(hx, hy);
    c.rotate(t * 0.6);
    c.strokeStyle = C(0.6); c.lineWidth = 2;
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r0 = hr + 14, r1 = hr + (i % 4 === 0 ? 24 : 19); c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.stroke(); }
    c.rotate(-t * 1.5);
    c.strokeStyle = C(0.35); c.lineWidth = 1.2; c.setLineDash([18, 9, 3, 9]); c.beginPath(); c.arc(0, 0, hr + 31, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.rotate(t * 0.9);
    // arc gauge (270°) filling with the level
    const a0 = Math.PI * 0.75, a1 = a0 + Math.PI * 1.5;
    c.lineCap = 'butt';
    c.strokeStyle = C(0.18); c.lineWidth = 9; c.beginPath(); c.arc(0, 0, hr + 2, a0, a1); c.stroke();
    const ag = c.createLinearGradient(-hr, hr, hr, -hr); ag.addColorStop(0, rgba(CYAN, 1)); ag.addColorStop(0.6, rgba(GOLD, 1)); ag.addColorStop(1, rgba(RED, 1));
    c.strokeStyle = err ? rgba(RED, blink(12) ? 1 : 0.4) : ag; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, hr + 2, a0, a0 + (a1 - a0) * (err ? 1 : lvl) * boot); c.stroke();
    // hexagon plates
    hexPath(c, 0, 0, hr - 8, 0);
    const hf = c.createRadialGradient(0, -hr * 0.3, 4, 0, 0, hr);
    hf.addColorStop(0, rgba(mixc(col, [255, 255, 255], 0.2), 0.32)); hf.addColorStop(1, `rgba(2,6,16,0.55)`);
    c.fillStyle = hf; c.fill();
    c.strokeStyle = C(0.95); c.lineWidth = 3; c.stroke();
    hexPath(c, 0, 0, hr - 18, 0); c.strokeStyle = C(0.35); c.lineWidth = 1; c.stroke();
    // number
    const num = this.meterNumber(t, S);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    if (num.error) {
      c.font = `900 40px ${F_HUD}`; c.letterSpacing = '2px';
      c.fillStyle = rgba(RED, blink(9, 0.7) ? 1 : 0.35); c.fillText('ERROR', 0, 14);
      c.font = `400 13px ${F_MONO}`; c.letterSpacing = '2px'; c.fillStyle = rgba([255, 200, 200], 0.9); c.fillText('OVERFLOW 0xFF', 0, 40);
    } else {
      const big = num.txt.length > 2 ? 54 : 74;
      c.font = `900 ${big}px ${F_HUD}`; c.letterSpacing = '0px';
      const wN = c.measureText(num.txt).width;
      c.fillStyle = '#ffffff';
      c.fillText(num.txt, num.pct ? -12 : 0, 24);
      if (num.pct) { c.font = `700 28px ${F_HUD}`; c.fillStyle = C(1); c.textAlign = 'left'; c.fillText('%', wN / 2 - 8, 24); c.textAlign = 'center'; }
      c.font = `400 13px ${F_MONO}`; c.letterSpacing = '3px'; c.fillStyle = C(0.85);
      c.fillText(t >= T.gold + 0.8 ? 'LIMIT BREAK' : 'OUTPUT', 0, 52);
    }
    c.restore();
    c.letterSpacing = '0px';
    // ---- right column: title, honeycomb level bar, readouts
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = `800 34px ${F_HUD}`; c.letterSpacing = '3px'; c.fillStyle = '#ffffff';
    c.fillText(decode('POWER LEVEL', t, tOn, 0.6, 11), 262, 66);
    c.font = `400 14px ${F_MONO}`; c.letterSpacing = '3px'; c.fillStyle = C(0.85);
    c.fillText(decode(err ? '!! SENSOR SATURATED !!' : S.gold > 0.5 ? 'SUBJECT-01 // FORM: GOLD' : 'SUBJECT-01 // CRYSTAL SYNC', t, tOn + 0.15, 0.6, 23), 264, 90);
    c.fillStyle = C(0.9); c.fillRect(262, 100, 62 * boot, 3); c.fillStyle = C(0.35); c.fillRect(330, 101, 300 * boot, 1);
    // honeycomb cells: two staggered rows of 13
    const N = 26, lit = Math.round(lvl * N);
    for (let i = 0; i < N; i++) {
      const row = i % 2, col2 = Math.floor(i / 2);
      const x = 278 + col2 * 26 + row * 13, y = 128 + row * 22, r = 12.5;
      if (!(boot * N > i * 0.8)) continue;
      hexPath(c, x, y, r, Math.PI / 6);
      const on = err ? blink(10) : i < lit;
      const cc = err ? RED : mixc(CYAN, i / N > 0.55 ? (i / N > 0.85 ? RED : GOLD) : CYAN, S.gold > 0.5 ? 1 : clamp((i / N - 0.4) * 3));
      if (on) { c.fillStyle = rgba(cc, i === lit - 1 && blink(8) ? 0.55 : 0.92); c.fill(); }
      c.strokeStyle = rgba(on ? [255, 255, 255] : col, on ? 0.7 : 0.35); c.lineWidth = 1.2; c.stroke();
    }
    // readouts
    c.font = `400 17px ${F_MONO}`; c.letterSpacing = '2px';
    const temp = Math.round(1200 + 5200 * S.power + 40 * Math.sin(t * 13));
    const lines = err
      ? [['VALUE', '> MAX_INT'], ['CORE TEMP', '#####'], ['LIMITER', 'FAILURE']]
      : [['OUTPUT', `${(S.meter).toFixed(1).padStart(5, '0')} %`], ['CORE TEMP', `${temp.toLocaleString('en-US')} K`], ['LIMITER', S.meter > 70 ? 'RELEASED' : 'ENGAGED']];
    lines.forEach(([k, v], i) => {
      const y = 196 + i * 25;
      c.fillStyle = C(0.75); c.fillText(decode(k, t, tOn + 0.2 + i * 0.06, 0.5, 40 + i), 264, y);
      c.textAlign = 'right'; c.fillStyle = (i === 2 && S.meter > 70 && blink(3)) || err ? rgba(err ? RED : AMBER, 1) : '#ffffff';
      c.fillText(decode(v, t, tOn + 0.3 + i * 0.06, 0.5, 50 + i), 628, y); c.textAlign = 'left';
      c.fillStyle = C(0.2); c.fillRect(264, y + 7, 364, 1);
    });
    // warning chip with hazard stripes
    if ((S.meter > 84 || err) && blink(err ? 6 : 2.5, 0.62)) {
      const x = 264, y = 268, w = 200, h = 26;
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      c.fillStyle = rgba(err ? RED : AMBER, 0.95); c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(10,6,0,0.85)'; for (let i = -2; i < 14; i++) { c.beginPath(); c.moveTo(x + i * 18, y + h); c.lineTo(x + i * 18 + 9, y + h); c.lineTo(x + i * 18 + 9 + h, y); c.lineTo(x + i * 18 + h, y); c.closePath(); c.fill(); }
      c.fillStyle = rgba(err ? RED : AMBER, 1); c.fillRect(x + 40, y + 3, 120, h - 6);
      c.font = `900 16px ${F_HUD}`; c.letterSpacing = '4px'; c.fillStyle = '#120800'; c.textAlign = 'center'; c.fillText(err ? 'OVERLOAD' : 'WARNING', x + 100, y + 19);
      c.restore(); c.textAlign = 'left';
    }
    c.font = `400 11px ${F_MONO}`; c.letterSpacing = '2px'; c.fillStyle = C(0.5);
    c.fillText(`SYS.${String(Math.floor(t * 30) % 1000).padStart(3, '0')}  //  K-SCALE  //  REC`, 486, 286);
    c.letterSpacing = '0px';
    // ---- alpha: boot flicker on, glitch flicker off after the hit
    let a = clamp((t - (tOn - 0.05)) / 0.12);
    if (boot < 1 && hash(Math.floor(t * 30) * 1.3) < 0.25 * (1 - boot)) a *= 0.3;
    if (t >= T.hit) { const k = inv(T.hit, tOff, t); a *= (1 - k) * (hash(Math.floor(t * 30) * 2.7 + 1) < 0.35 + 0.5 * k ? 0.15 : 1); }
    return a;
  }

  // ---------------------------------------------------------------------------------------------------- subtitle
  drawSubtitle(t) {
    if (t < T.anyway || t >= 18.8) return;
    const g = this.g, W = this.W, H = this.H;
    const a = Math.min(clamp((t - T.anyway) / 0.05), clamp((18.8 - t) / 0.05));
    const size = this.portrait ? 0.056 * W : 0.052 * H;
    const y = this.portrait ? 0.795 * H : 0.885 * H;
    g.save();
    g.globalAlpha = a;
    g.font = `500 ${size.toFixed(1)}px ${F_SUB}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.letterSpacing = `${(0.01 * size).toFixed(2)}px`;
    g.lineJoin = 'round';
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 0.14 * size; g.shadowOffsetY = 0.05 * size;
    g.lineWidth = 0.13 * size; g.strokeStyle = 'rgba(0,0,0,0.92)'; g.strokeText('…anyway.', W / 2, y);
    g.shadowColor = 'transparent';
    g.fillStyle = '#ffffff'; g.fillText('…anyway.', W / 2, y);
    g.restore();
  }

  // ------------------------------------------------------------------------------------------------------ end card
  buildTitle() {
    const W = this.W, p = mkCanvas(8, 8).getContext('2d');
    p.font = `900 100px ${F_TITLE}`; p.letterSpacing = '6px';
    const w100 = p.measureText('…ANYWAY.').width;
    this.titleSize = (this.portrait ? 0.86 : 0.52) * W / (w100 / 100) * 0.92;
    this.tc = mkCanvas(W, this.titleSize * 2.2); this.tx = this.tc.getContext('2d');
  }

  drawTitle(t, S) {
    if (t < T.title - 0.15) return null;
    const g = this.g, W = this.W, H = this.H, u = this.u;
    const dk = smooth(T.title - 0.15, T.title + 0.45, t);
    const vg = g.createRadialGradient(W / 2, H * 0.47, 0.1 * Math.min(W, H), W / 2, H * 0.47, 0.75 * Math.max(W, H));
    vg.addColorStop(0, `rgba(6,3,8,${0.58 * dk})`); vg.addColorStop(0.5, `rgba(4,2,5,${0.8 * dk})`); vg.addColorStop(1, `rgba(0,0,0,${0.95 * dk})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    const tu = inv(T.title, T.end, t);
    const a = smooth(T.title, T.title + 0.6, t);
    if (a <= 0) return null;
    const c = this.tx, tc = this.tc, size = this.titleSize * (1.07 - 0.07 * easeOut3(tu));
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, tc.width, tc.height);
    const cx = tc.width / 2, by = tc.height * 0.62;
    const track = (0.035 + 0.05 * tu) * size;
    c.font = `900 ${size.toFixed(1)}px ${F_TITLE}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = `${track.toFixed(2)}px`;
    const txt = '…ANYWAY.';
    c.fillStyle = '#2a1404'; c.fillText(txt, cx, by + 0.03 * size);
    c.fillStyle = '#fff3c4'; c.fillText(txt, cx, by - 0.012 * size);
    const top = by - 0.7 * size;
    const mg = c.createLinearGradient(0, top, 0, by + 0.02 * size);
    mg.addColorStop(0.00, '#fff8dc'); mg.addColorStop(0.22, '#f3cf72'); mg.addColorStop(0.46, '#a8701c'); mg.addColorStop(0.50, '#5a3608');
    mg.addColorStop(0.53, '#f7dc8c'); mg.addColorStop(0.72, '#d29a35'); mg.addColorStop(0.9, '#8f5a14'); mg.addColorStop(1.0, '#e8c070');
    c.fillStyle = mg; c.fillText(txt, cx, by);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.5; c.fillStyle = c.createPattern(this.brush, 'repeat'); c.fillRect(0, 0, tc.width, tc.height); c.globalAlpha = 1;
    const gs = inv(T.title + 0.2, T.title + 0.85, t);
    if (gs > 0 && gs < 1) {
      const wTxt = c.measureText(txt).width, gx = cx - wTxt * 0.65 + wTxt * 1.3 * gs;
      const gg = c.createLinearGradient(gx - 0.5 * size, 0, gx + 0.5 * size, 0);
      gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.45, 'rgba(255,250,225,0.55)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.95)'); gg.addColorStop(0.55, 'rgba(255,250,225,0.55)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      c.save(); c.translate(gx, by - 0.35 * size); c.transform(1, 0, -0.45, 1, 0, 0); c.translate(-gx, -(by - 0.35 * size));
      c.fillStyle = gg; c.fillRect(gx - size, 0, 2 * size, tc.height); c.restore();
    }
    c.globalCompositeOperation = 'source-over';
    c.lineWidth = Math.max(1, 0.008 * size); c.strokeStyle = 'rgba(255,236,180,0.35)'; c.strokeText(txt, cx, by);
    const cs = (this.portrait ? 0.03 * W : 0.026 * H);
    const ca = smooth(T.title + 0.22, T.title + 0.55, t);
    c.font = `300 ${cs.toFixed(1)}px ${F_SMALL}`; c.letterSpacing = `${(0.34 * cs).toFixed(2)}px`;
    const cy2 = by + 0.62 * size, credit = 'made in code · compilm.com';
    const cw = c.measureText(credit).width;
    c.globalAlpha = ca; c.fillStyle = '#ecdcb4'; c.fillText(credit, cx + 0.17 * cs, cy2);
    const hl = (x0, x1) => { const lg = c.createLinearGradient(x0, 0, x1, 0); lg.addColorStop(0, 'rgba(236,206,140,0)'); lg.addColorStop(1, 'rgba(236,206,140,0.8)'); c.fillStyle = lg; c.fillRect(Math.min(x0, x1), cy2 - 0.36 * cs, Math.abs(x1 - x0), Math.max(1, 1.3 * u)); };
    hl(cx - cw / 2 - 0.18 * W, cx - cw / 2 - 0.4 * cs); hl(cx + cw / 2 + 0.18 * W, cx + cw / 2 + 0.4 * cs);
    c.globalAlpha = 1;
    const ty = H * (this.portrait ? 0.47 : 0.48) - by;
    g.save(); g.globalAlpha = a; g.drawImage(tc, 0, Math.round(ty)); g.restore();
    const fk = Math.exp(-Math.pow((t - (T.title + 0.5)) / 0.2, 2));
    if (fk > 0.01) {
      const fx = W * 0.5 + 0.06 * size, fy = ty + by - 0.62 * size;
      g.save(); g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(fx, fy, 0, fx, fy, 0.5 * size);
      rg.addColorStop(0, `rgba(255,252,240,${1.0 * fk})`); rg.addColorStop(0.12, `rgba(255,226,160,${0.5 * fk})`); rg.addColorStop(1, 'rgba(255,180,90,0)');
      g.fillStyle = rg; g.fillRect(fx - size, fy - size, 2 * size, 2 * size);
      const streak = (len, th, al) => { const sg = g.createLinearGradient(fx - len, 0, fx + len, 0); sg.addColorStop(0, 'rgba(140,200,255,0)'); sg.addColorStop(0.5, `rgba(255,252,240,${al})`); sg.addColorStop(1, 'rgba(140,200,255,0)'); g.fillStyle = sg; g.fillRect(fx - len, fy - th / 2, 2 * len, th); };
      streak(0.95 * W, 2.4 * u, 0.75 * fk); streak(0.42 * W, 10 * u, 0.45 * fk); streak(0.18 * W, 22 * u, 0.25 * fk);
      g.save(); g.translate(fx, fy);
      for (const ang of [Math.PI / 4, -Math.PI / 4]) { g.save(); g.rotate(ang); const dg = g.createLinearGradient(-0.3 * size, 0, 0.3 * size, 0); dg.addColorStop(0, 'rgba(255,230,180,0)'); dg.addColorStop(0.5, `rgba(255,248,230,${0.55 * fk})`); dg.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = dg; g.fillRect(-0.3 * size, -0.8 * u, 0.6 * size, 1.6 * u); g.restore(); }
      g.restore();
      // ghosts along the line through the frame centre
      for (let i = 1; i <= 4; i++) { const k2 = [-0.35, -0.8, 0.45, 1.25][i - 1]; const gx2 = fx + (W / 2 - fx) * (1 + k2) * 1.6, gy2 = fy + (H / 2 - fy) * (1 + k2) * 1.6; const rr = (0.03 + 0.03 * i) * W; const gg2 = g.createRadialGradient(gx2, gy2, rr * 0.6, gx2, gy2, rr); gg2.addColorStop(0, `rgba(120,190,255,${0.06 * fk})`); gg2.addColorStop(0.85, `rgba(255,200,120,${0.1 * fk})`); gg2.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gg2; g.beginPath(); g.arc(gx2, gy2, rr, 0, Math.PI * 2); g.fill(); }
      const vs = g.createLinearGradient(0, fy - 0.35 * size, 0, fy + 0.35 * size); vs.addColorStop(0, 'rgba(255,240,200,0)'); vs.addColorStop(0.5, `rgba(255,250,235,${0.8 * fk})`); vs.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = vs; g.fillRect(fx - 1.2 * u, fy - 0.35 * size, 2.4 * u, 0.7 * size);
      g.restore();
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const sp = 0.02 + 0.05 * hash(i * 3.3), x = (hash(i * 1.7) + 0.02 * Math.sin(t * (0.6 + hash(i)) + i)) * W, y = ((hash(i * 2.9) - (t - T.title) * sp) % 1 + 1) % 1 * H;
      const tw = 0.5 + 0.5 * Math.sin(t * (3 + 4 * hash(i * 5.1)) + i * 2.0), r = (0.8 + 2.2 * hash(i * 4.4)) * u;
      g.fillStyle = `rgba(255,${Math.round(180 + 50 * hash(i))},${Math.round(90 + 60 * hash(i * 7))},${(0.55 * a * tw).toFixed(3)})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return { ty, a };
  }

  drawMark(t) {
    const a = 0.34 * (1 - smooth(T.title - 0.3, T.title + 0.2, t));
    if (a <= 0.005) return;
    const g = this.g, W = this.W, H = this.H, s = (this.portrait ? 0.024 * W : 0.022 * H);
    g.save();
    g.globalAlpha = a;
    g.font = `500 ${s.toFixed(1)}px ${F_SMALL}`; g.letterSpacing = `${(0.3 * s).toFixed(2)}px`; g.textAlign = 'right'; g.textBaseline = 'top';
    g.fillStyle = '#ffffff';
    const x = W - (this.portrait ? 0.05 * W : 0.03 * W), y = this.portrait ? 0.035 * H : 0.05 * H;
    g.fillText('compilm', x, y);
    g.restore();
  }

  // ---------------------------------------------------------------------------------------------------- per frame
  update(t, S) {
    const t0 = this.timing ? performance.now() : 0;
    this.draw(t, S);
    if (this.timing) { const gl = this.ctx.renderer.getContext(); this.ctx.renderer.initTexture(this.overTex); this.ctx.renderer.initTexture(this.glowTex); gl.finish(); console.log(`[test] hud_b frame ${t.toFixed(2)}: ${(performance.now() - t0).toFixed(1)} ms (draw + upload)`); }
  }

  draw(t, S) {
    const g = this.g, W = this.W, H = this.H;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    const ga = this.ga; ga.setTransform(1, 0, 0, 1, 0, 0); ga.clearRect(0, 0, this.gw, this.gh);
    let glow = false;
    this._faces = null;
    this.drawScream(t, S);
    const ma = this.drawMeter(t, S);
    let gAmt = 0, rect = [0, 0, 0, 0];
    if (ma != null && ma > 0) {
      const mw = this.mc.width, mh = this.mc.height;
      const mx = Math.round(this.portrait ? 0.045 * W : 0.03 * W), my = Math.round(this.portrait ? 0.655 * H : H - 0.07 * H - mh);
      g.globalAlpha = ma; g.drawImage(this.mc, mx, my); g.globalAlpha = 1;
      ga.globalAlpha = ma * 0.9; ga.drawImage(this.mc, mx / 4, my / 4, mw / 4, mh / 4); ga.globalAlpha = 1; glow = true;
      rect = [(mx - 20) / W, 1 - (my + mh + 20) / H, (mx + mw + 20) / W, 1 - (my - 20) / H];
      const e1 = t >= T.gold && t < T.gold + 0.9 ? Math.exp(-(t - T.gold) * 3.2) : 0;
      const e2 = t >= T.hit ? 0.6 + 0.4 * hash(Math.floor(t * 30)) : 0;
      const e0 = t < 5.3 ? 0.5 * (1 - clamp((t - 4.8) / 0.5)) : 0;
      gAmt = Math.max(e0, e1 * 0.9, e2);
    }
    this.drawSubtitle(t);
    const ti = this.drawTitle(t, S);
    if (ti) { ga.globalAlpha = ti.a * 0.85; ga.drawImage(this.tc, 0, ti.ty / 4, this.tc.width / 4, this.tc.height / 4); ga.globalAlpha = 1; glow = true; }
    this.drawMark(t);
    if (this.debug && this._faces) { g.strokeStyle = 'magenta'; g.lineWidth = 2; for (const f of this._faces) { g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.stroke(); } }
    const gb = this.gb; gb.setTransform(1, 0, 0, 1, 0, 0); gb.clearRect(0, 0, this.gw, this.gh);
    if (glow) { gb.filter = `blur(${Math.max(1, 3 * this.u).toFixed(1)}px)`; gb.drawImage(this.glowA, 0, 0); gb.filter = 'none'; }
    const un = this.pass.material.uniforms;
    un.gAmt.value = gAmt; un.gSeed.value = Math.floor(t * 24) % 97; un.gRect.value.set(rect[0], rect[1], rect[2], rect[3]); un.glowGain.value = 0.9;
    this.overTex.needsUpdate = true; this.glowTex.needsUpdate = true;
  }
}