// hud/text.js — every word on screen: the scream, the power meter, the subtitle, the end card and the watermark.
// Drawn with the 2D canvas API onto one frame-sized canvas, then laid over the finished display-space image as the
// very last pass. Everything is a pure function of film time, snapped to the frame so all sub-frames of a frame agree
// (the lettering stays crisp under motion blur, the way a drawn cel would).
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import * as ST from '../story.js';

const { T, FPS, clamp, inv, smooth, lerp, hash, hash2, keys, easeOut } = ST;

const FONTS = [
  ['Dela Gothic One', 'DelaGothicOne-Regular.ttf', { weight: '400' }],
  ['Chakra Petch', 'ChakraPetch-Bold.ttf', { weight: '700' }],
  ['Outfit', 'Outfit-Variable.ttf', { weight: '100 900' }],
  ['Bangers', 'Bangers-Regular.ttf', { weight: '400' }],
];
const SCREAM_FONT = '"Dela Gothic One", "Bangers", Impact, sans-serif';
const METER_FONT = '"Chakra Petch", "JetBrains Mono", monospace';
const SUB_FONT = '"Outfit", "Helvetica Neue", Arial, sans-serif';
const MONO_FONT = '"JetBrains Mono", Menlo, monospace';

// where the faces are while the ape screams (world metres): the fallback when a character can't be asked for its joints
const FACES = [
  { p: [0, 53, 33], R: 12.5 },            // ape: eyes, brow and the open mouth (he stands on the promenade until the hit)
  { p: [62, 58, 75], R: 10 },              // lizard: it glances at the camera at 12.05
];
// the scream's look per shot. big: the power-up close shots, as large as the frame allows; sky: the whole city, smaller and
// diagonal in the upper-left sky; echo: the lizard close-up, a small shaking echo tucked in a corner so its face owns the frame
const STYLE_OF = { C1: 'big', C2: 'big', C3: 'sky', D: 'echo' };
// what the words keep clear of, per style (cost weights): faces always; the lizard's body unless it fills the frame
const AVOID = {
  big: { face: 60, liz: 40, ape: 0 },
  sky: { face: 80, liz: 80, ape: 24 },
  echo: { face: 80, liz: 14, ape: 0 },
};
const DEG = Math.PI / 180;
// the film's own fallback framing (film.js), used for planning only when neither a test camera nor cam/shots.js exists
function fallbackCamera(t, S) {
  const u = S.shotU;
  const C = {
    A: { pos: [-10, 1.7, 290 - 10 * u], look: [-2, 12 + 34 * u, 30], fov: 62 },
    B: { pos: [7, 47, 64], look: [0, 51, 30], fov: 34 },
    C1: { pos: [-40, 6, 150], look: [0, 32, 30], fov: 52 },
    C2: { pos: [22 * Math.cos(u * 0.8), 28, 30 + 46 * Math.cos(u * 0.6) + 20], look: [0, 50, 30], fov: 42 },
    C3: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
    D: { pos: [96, 30, 145], look: [62, 44, 70], fov: 40 },
    E: { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },
    F: { pos: [78, 54, 112], look: [62, 57, 70], fov: 30 },
    G: { pos: [-200, 30, 260], look: [60, 34, -300], fov: 50 },
  }[S.shot];
  return { ...C, roll: 0 };
}

const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const rgb = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const CYAN = [70, 236, 255], GOLD = [255, 206, 64], RED = [255, 64, 40];
const levelColour = (k) => (k < 0.6 ? mix3(CYAN, GOLD, smooth(0.35, 0.6, k)) : mix3(GOLD, RED, smooth(0.82, 0.97, k)));

// a pass that lays the HUD canvas over whatever the composer holds (premultiplied alpha, no buffer swap)
class HudPass extends Pass {
  constructor(tex) {
    super();
    this.needsSwap = false;
    this.show = true;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tHud: { value: tex } },
      vertexShader: 'varying vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }\n',
      fragmentShader: 'uniform sampler2D tHud;\nvarying vec2 vUv;\nvoid main(){ gl_FragColor = texture2D(tHud, vUv); }\n',
      transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthTest: false, depthWrite: false,
    }));
  }
  render(renderer, writeBuffer, readBuffer) {
    if (!this.show) return;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    this.quad.render(renderer);
    renderer.autoClear = ac;
  }
  dispose() { this.quad.dispose(); this.quad.material.dispose(); }
}

export default class Hud {
  constructor(ctx) {
    this.ctx = ctx;
    const W = this.W = ctx.W, H = this.H = ctx.H;
    this.u = Math.min(W, H) / 1080;                   // 1 unit = 1 px at 1080 on the short side
    this.tall = H > W;
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H;
    this.g = this.cv.getContext('2d');
    // the meter is drawn on its own small canvas first, so it can be sliced and shifted when it glitches
    this.mcv = document.createElement('canvas');
    this.mcv.width = Math.ceil(600 * this.u); this.mcv.height = Math.ceil(250 * this.u);
    this.mg = this.mcv.getContext('2d');
    const tex = this.tex = new THREE.CanvasTexture(this.cv);
    tex.colorSpace = THREE.NoColorSpace;               // the composer already holds display (sRGB) values
    tex.premultiplyAlpha = true; tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    this.pass = new HudPass(tex);
    this.passes = [this.pass];
    this.pcam = new THREE.PerspectiveCamera(50, W / H, 0.1, 30000);
    this.v = new THREE.Vector3();
    this.plans = new Map();
    this.met = {};
    this.lastKey = null;
  }

  async init() {
    await Promise.all(FONTS.map(([family, file, desc]) => new FontFace(family, `url(./assets/fonts/${file})`, desc).load()
      .then((f) => document.fonts.add(f)).catch((e) => console.log(`[film] hud: font ${file} failed: ${e}`))));
    await document.fonts.ready;
    // glyph metrics of the scream letters at 100 px
    const g = this.g;
    g.font = `100px ${SCREAM_FONT}`;
    for (const ch of ['A', 'H', '!']) {
      const m = g.measureText(ch);
      this.met[ch] = { w: m.width / 100, asc: m.actualBoundingBoxAscent / 100, desc: m.actualBoundingBoxDescent / 100, l: m.actualBoundingBoxLeft / 100, r: m.actualBoundingBoxRight / 100 };
    }
    console.log('[film] hud metrics ' + JSON.stringify(this.met));
  }

  // ---------------------------------------------------------------- cameras and characters (for placement) ----
  camAt(t) {
    const film = this.ctx.film, S = ST.state(t);
    let c = null;
    try { c = film.test?.camera ? film.test.camera(t, S, film) : film.mods?.cam ? film.mods.cam.camera(t, S) : null; } catch { c = null; }
    return c ?? fallbackCamera(t, S);
  }
  setCam(cam, c) {
    cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.up.set(0, 1, 0); cam.lookAt(c.look[0], c.look[1], c.look[2]);
    if (c.roll) cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.aspect = this.W / this.H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return cam;
  }
  // world point + radius -> screen circle {x, y, r} in pixels, or null when behind the camera / far outside
  project(c, p, R) { return this.projectWith(this.setCam(this.pcam, c), p, R); }
  projectWith(cam, p, R) {
    const v = this.v.set(p[0], p[1], p[2]).applyMatrix4(cam.matrixWorldInverse);
    if (v.z > -2) return null;
    const d = -v.z;
    v.applyMatrix4(cam.projectionMatrix);
    const x = (v.x * 0.5 + 0.5) * this.W, y = (0.5 - v.y * 0.5) * this.H;
    const r = R / (d * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) * (this.H / 2);
    if (x < -r - this.W * 0.5 || x > this.W * 1.5 + r || y < -r - this.H * 0.5 || y > this.H * 1.5 + r) return null;
    return { x, y, r };
  }
  // the characters as they are (never creates a stand-in: only what the film already has)
  chars() { const f = this.ctx.film; return { ape: f?.mods?.ape ?? f?._ph?.ape ?? null, liz: f?.mods?.lizard ?? f?._ph?.lizard ?? null }; }
  // the joints the words keep clear of, read from the characters in their current pose
  readJoints(S) {
    const rd = (ch, n) => { try { const v = ch.joint(n, new THREE.Vector3()); return v && Number.isFinite(v.x + v.y + v.z) ? v : null; } catch { return null; } };
    const { ape, liz } = this.chars(), J = { gold: S?.gold ?? 0, ape: null, liz: null };
    if (ape?.joint && ape.root?.visible !== false) { J.ape = {}; for (const n of ['head', 'eyeL', 'eyeR', 'mouth', 'hairTop', 'chest']) J.ape[n] = rd(ape, n); }
    if (liz?.joint && liz.root?.visible !== false) { J.liz = {}; for (const n of ['head', 'eyeL', 'eyeR', 'mouth', 'chest', 'footL', 'footR']) J.liz[n] = rd(liz, n); }
    return J;
  }
  // the joints at other film times (for the per-shot layout): pose both characters there, read, then put them back.
  // Every character is a pure function of (t, S); the lizard re-poses itself to film.S when asked, so that is set too.
  sampleJoints(ts) {
    const film = this.ctx.film, { ape, liz } = this.chars(), list = [ape, liz].filter((c) => c?.update);
    const S0 = film?.S, out = [];
    try {
      for (const t of ts) {
        const S = ST.state(t);
        if (film) film.S = S;
        for (const c of list) { try { c.update(t, S); } catch { /* keep the others */ } }
        out.push(this.readJoints(S));
      }
    } finally {
      if (film) film.S = S0;
      if (S0) for (const c of list) { try { c.update(S0.t, S0); } catch { /* as it was */ } }
    }
    return out;
  }
  // screen circles the words keep off: the faces (both characters), the lizard's body, the ape's body; weighted per style
  obstacles(cam, J, style) {
    const A = AVOID[style] ?? AVOID.big, out = [];
    const add = (p, R, kind) => { if (!p) return; const w = A[kind]; if (!w) return; const q = this.projectWith(cam, [p.x, p.y, p.z], R); if (q) out.push({ x: q.x, y: q.y, r: q.r, w, kind }); };
    const mid = (a, b, k = 0.5) => (a && b ? a.clone().lerp(b, k) : null);
    if (J?.ape) {
      const a = J.ape;
      add(a.head, 10.5, 'face'); add(a.mouth, 6.5, 'face'); add(mid(a.eyeL, a.eyeR), 7, 'face');
      if (J.gold > 0.2) add(a.hairTop, 7, 'face');
      add(a.chest, 17, 'ape');
    } else add(new THREE.Vector3(...FACES[0].p), FACES[0].R, 'face');
    if (J?.liz) {
      const l = J.liz, ft = mid(l.footL, l.footR);
      add(l.head, 10, 'face'); add(l.mouth, 7, 'face'); add(mid(l.eyeL, l.eyeR), 6, 'face');
      add(mid(l.chest, l.head), 11, 'liz'); add(l.chest, 15, 'liz');
      add(mid(l.chest, ft, 0.5), 14, 'liz'); add(mid(l.chest, ft, 0.85), 11, 'liz');
    } else add(new THREE.Vector3(...FACES[1].p), FACES[1].R, 'face');
    return out;
  }

  // the meter box in frame pixels (top-left corner by default, top-right if a face sits there during the shot)
  meterBox(c) {
    const u = this.u, w = 560 * u, h = 236 * u, mx = (this.tall ? 0.05 : 0.035) * this.W;
    const top = this.tall ? 0.085 * this.H : 0.06 * this.H, low = this.tall ? 0.7 * this.H : 0.62 * this.H;
    return { x: c % 2 ? this.W - mx - w : mx, y: c >= 2 ? low : top, w, h };
  }

  // ---------------------------------------------------------------- the scream's words and their size ----
  word(nA) {
    const w = [];
    for (let i = 0; i < nA; i++) w.push({ ch: 'A', r: 0.74 + 0.26 * Math.pow(i / Math.max(1, nA - 1), 1.2), i });
    w.push({ ch: 'H', r: 1.05, i: nA }, { ch: '!', r: 1.1, i: nA + 1 }, { ch: '!', r: 1.1, i: nA + 2 });
    return w;
  }
  advOf(q) { return this.met[q.ch].w * q.r * 0.9; }
  widthOf(line) { return line.reduce((s, q) => s + this.advOf(q), 0); }
  // the lines and the font size for a band of length len and letter height h: one line while it fits, then the word wraps
  // onto a second, stepped line (the echo always stacks, so it stays a compact block in its corner)
  layout(P, nA, pw, ro, pop = 1) {
    const word = this.word(nA), capA = this.met.A.asc;
    const want = P.h * (0.86 + 0.22 * pw + 0.06 * ro) / capA;      // font px
    let lines = [word];
    if (P.style === 'echo' ? nA >= 4 : P.len / this.widthOf(word) < 0.8 * want) {
      const a2 = Math.max(1, Math.floor((nA - 2) / 2)); lines = [word.slice(0, nA - a2), word.slice(nA - a2)];
    }
    const wmax = Math.max(...lines.map((l) => this.widthOf(l)));
    const px0 = Math.min(P.len / wmax, want * pop);
    const lineH = capA * px0 * 1.22, lw = wmax * px0;
    const step = lines.length > 1 ? Math.min(0.1 * P.len, (P.len - lw) * 0.9 + 0.04 * P.len) : 0;
    const bow = (lines.length > 1 ? 0.045 : 0.07) * lw;
    // half extents of the drawn block in its own frame (letters, cream halo, extrusion)
    return { lines, px0, lineH, hw: (lw + Math.abs(step)) / 2 + 0.3 * px0, hh: (lineH * lines.length + bow) / 2 + 0.3 * px0 };
  }

  // One layout per shot, chosen from the shot's own camera and the characters' real joints sampled across its scream
  // frames: the band the scream runs along (centre, angle, length, letter height) and the meter's corner. Fixed for the shot.
  plan(shotId) {
    if (this.plans.has(shotId)) return this.plans.get(shotId);
    const style = STYLE_OF[shotId] ?? 'big';
    const sh = ST.SHOTS.find((s) => s.id === shotId);
    const a = Math.max(sh.t0, T.roar);
    let b = Math.max(a, Math.min(sh.t1, T.hit) - 1e-3);
    if (style === 'echo') b = Math.max(a, Math.min(b, T.hit - 0.1));   // the whip-pan to the ape is a blur: plan for the held frame
    const ts = []; for (let k = 0; k <= 6; k++) ts.push(lerp(a, b, k / 6));
    const Js = this.sampleJoints(ts);
    const W = this.W, H = this.H, u = this.u, tall = this.tall, SS = Math.min(W, H);
    const circles = [];
    ts.forEach((t, k) => { this.setCam(this.pcam, this.camAt(t)); circles.push(...this.obstacles(this.pcam, Js[k], style)); });
    const Sr = ST.state(b), nA = this.letterCount(b);
    // how much a block (centre, angle, half extents) covers what it must keep clear of
    const coverCost = (cx, cy, cs, sn, hw, hh) => {
      let cost = 0;
      for (const q of circles) {
        const dx = q.x - cx, dy = q.y - cy, lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs;
        const d = Math.hypot(lx - clamp(lx, -hw, hw), ly - clamp(ly, -hh, hh));
        cost += q.w * Math.max(0, q.r + 26 * u - d) / H;
      }
      return cost;
    };
    const edgeCost = (cx, cy, ex, ey) => (cy - ey < 0.04 * H ? (0.04 * H - (cy - ey)) / H * 6 : 0) + (cy + ey > 0.95 * H ? (cy + ey - 0.95 * H) / H * 6 : 0)
      + (cx - ex < 0.03 * W ? (0.03 * W - (cx - ex)) / W * 6 : 0) + (cx + ex > 0.97 * W ? (cx + ex - 0.97 * W) / W * 6 : 0);
    const bands = [];
    const band = (cx, cy, ad, len, h, extra, more = {}) => {
      const th = ad * DEG, cs = Math.cos(th), sn = Math.sin(th);
      const P = { style, len, h };
      const Lo = this.layout(P, nA, Sr.power, Sr.roar);
      const hw = Lo.hw, hh = Lo.hh, ex = Math.abs(cs) * hw + Math.abs(sn) * hh, ey = Math.abs(sn) * hw + Math.abs(cs) * hh;
      if (more.corner !== undefined) {                       // the echo hugs its corner
        const mx = 0.045 * W, top = (tall ? 0.05 : 0.07) * H, bot = (tall ? 0.085 : 0.11) * H;
        cx = more.corner % 2 ? W - mx - ex : mx + ex; cy = more.corner >= 2 ? H - bot - ey : top + ey;
      }
      const cost = coverCost(cx, cy, cs, sn, hw, hh) + edgeCost(cx, cy, ex, ey) + extra;
      const inside = (x, y, pad) => { const dx = x - cx, dy = y - cy; return Math.abs(dx * cs + dy * sn) < hw + pad && Math.abs(-dx * sn + dy * cs) < hh + pad; };
      bands.push({ cost, cx, cy, th, len, h, inside, ...more });
    };
    if (style === 'sky') {
      // smaller, rising diagonally through the sky at the upper left, clear of the ape's head and the lizard
      const h = 0.085 * SS;
      const cxs = tall ? [0.18, 0.22, 0.26, 0.3, 0.34, 0.38, 0.42] : [0.14, 0.2, 0.26, 0.32, 0.38];
      const cys = tall ? [0.09, 0.12, 0.15, 0.18, 0.21, 0.24, 0.27, 0.3, 0.33] : [0.14, 0.2, 0.26, 0.32, 0.38];
      const lens = tall ? [0.32, 0.38, 0.44, 0.5, 0.56] : [0.26, 0.32, 0.38];
      const px = tall ? 0.28 : 0.25, py = tall ? 0.2 : 0.25, lmax = lens[lens.length - 1];
      for (const cxn of cxs) for (const cyn of cys) for (const ad of [-34, -27, -20, -13, 12, 18]) for (const lk of lens) {
        band(cxn * W, cyn * H, ad, lk * W / Math.cos(ad * DEG), h, 2.5 * ((cxn - px) ** 2 + (cyn - py) ** 2) + 0.002 * Math.abs(Math.abs(ad) - 24) + (ad > 0 ? 0.06 : 0) + 0.45 * (1 - lk / lmax));
      }
    } else if (style === 'echo') {
      // small, in whichever corner keeps clear of the lizard's face (and the ape, and the meter)
      const h = 0.046 * SS, len = (tall ? 0.34 : 0.2) * W;
      for (let corner = 0; corner < 4; corner++) for (const ad of [-9, -5, 5, 9]) {
        band(0, 0, ad, len, h, [0, 0.015, 0.03, 0.04][corner] + (ad < 0 ? 0 : 0.01) + 0.001 * Math.abs(Math.abs(ad) - 6), { corner });
      }
    } else {
      // as big as the frame allows, on the side of the frame away from the faces
      const h = 0.15 * SS;
      const cys = tall ? [0.2, 0.27, 0.34, 0.41, 0.48, 0.55, 0.62, 0.69, 0.76, 0.82] : [0.22, 0.32, 0.42, 0.55, 0.66, 0.76, 0.84];
      const cxs = tall ? [0.5] : [0.26, 0.32, 0.5, 0.68, 0.74];
      const angs = tall ? [-30, -22, -14, -7, 14, 22] : [-16, -9, -4, 9, 16];
      const lks = tall ? [0.84] : [0.6, 0.46];
      const pref = tall ? 0.66 : 0.72;
      for (const cxn of cxs) for (const cyn of cys) for (const ad of angs) for (const lk of lks) {
        const cs = Math.cos(ad * DEG), sn = Math.sin(ad * DEG);
        const len = Math.min(lk * W / Math.abs(cs), 0.8 * H / Math.max(0.2, Math.abs(sn)));
        band(cxn * W, cyn * H, ad, len, h, 3 * (cyn - pref) ** 2 + (ad > 0 ? 0.03 : 0) + 0.0006 * Math.abs(Math.abs(ad) - 16) + (tall ? 0 : 0.15 * Math.abs(cxn - 0.5)) + (lk < 0.6 ? 0.12 : 0));
      }
    }
    // the meter's corner and the band are chosen together: neither may cover a face, and they must not overlap
    let best = null;
    const mPref = { big: [0, 0.02, 0.04, 0.06], sky: [0.12, 0, 1, 1], echo: [0, 0.02, 0.6, 0.6] }[style];
    const gi = style === 'big' ? 4 : 8, gj = style === 'big' ? 2 : 4;
    for (let c = 0; c < 4; c++) {
      const mb = this.meterBox(c);
      let cm = mPref[c];
      for (const q of circles) {
        const dx = Math.max(mb.x - q.x, 0, q.x - (mb.x + mb.w)), dy = Math.max(mb.y - q.y, 0, q.y - (mb.y + mb.h));
        cm += 60 * Math.max(0, q.r + 20 * u - Math.hypot(dx, dy)) / H;
      }
      for (const bd of bands) {
        let ov = 0;
        for (let i = 0; i <= gi; i++) for (let j = 0; j <= gj; j++) if (bd.inside(mb.x + mb.w * i / gi, mb.y + mb.h * j / gj, 14 * u)) ov++;
        const total = cm + bd.cost + (style === 'big' ? 1.5 : 4 * 15 / ((gi + 1) * (gj + 1))) * ov;
        if (!best || total < best.total) best = { total, style, cx: bd.cx, cy: bd.cy, th: bd.th, len: bd.len, h: bd.h, corner: bd.corner, meterSide: c };
      }
    }
    this.plans.set(shotId, best);
    if (this.ctx.film?.hudDebug) { best.circles = circles; console.log(`[film] hud plan ${shotId} ${JSON.stringify({ ...best, circles: undefined })}`); }
    return best;
  }
  // the smallest shift along the block's normal that clears every circle (continuous in where the circles are)
  clearShift(L, cx, cy, cs, sn, obs, pad) {
    if (!obs.length) return 0;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const l of L) {
      const dx = l.x - cx, dy = l.y - cy, lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs, e = l.px * 0.6;
      x0 = Math.min(x0, lx - e); x1 = Math.max(x1, lx + e); y0 = Math.min(y0, ly - e); y1 = Math.max(y1, ly + e);
    }
    const forb = [];
    for (const q of obs) {
      const dx = q.x - cx, dy = q.y - cy, ox = dx * cs + dy * sn, oy = -dx * sn + dy * cs;
      const R = q.r + pad, gx = Math.max(0, x0 - ox, ox - x1);
      if (gx >= R) continue;
      const ext = Math.sqrt(R * R - gx * gx);
      forb.push([oy - ext - y1, oy + ext - y0]);
    }
    const ok = (p) => forb.every(([lo, hi]) => p <= lo || p >= hi);
    if (ok(0)) return 0;
    let best = 0, found = false;
    for (const [lo, hi] of forb) for (const p of [lo, hi]) if (ok(p) && (!found || Math.abs(p) < Math.abs(best))) { best = p; found = true; }
    return best;
  }  // ------------------------------------------------------------------------------------------- per frame ----
  update(t, S) {
    const fi = Math.round(t * FPS), tq = fi / FPS;   // every sub-frame of a frame draws the same picture
    const Sq = Math.abs(tq - t) < 1e-6 ? S : ST.state(tq);
    const screaming = tq >= T.roar && tq < T.hit;
    const key = screaming || (tq >= 4.7 && tq < T.hit + 0.7) || (tq >= T.anyway - 0.05 && tq < 18.95) || tq >= T.title - 0.05 ? `f${fi}` : 'idle';
    if (key === this.lastKey) return;
    this.lastKey = key;
    const g = this.g, W = this.W, H = this.H;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.clearRect(0, 0, W, H);
    if (screaming) this.drawScream(g, tq, fi, Sq);
    this.drawMeter(g, tq, fi, Sq);
    this.drawSubtitle(g, tq);
    this.drawEndCard(g, tq, Sq);
    this.drawWatermark(g, tq, Sq);
    this.tex.needsUpdate = true;
  }

  // ------------------------------------------------------------------------------------------ the scream ----
  letterCount(tq) {
    const grow = keys([[T.roar, 0], [5.3, 0.16], [7.2, 0.46], [T.gold - 0.04, 0.6], [T.gold + 0.04, 0.82], [10.6, 1]], tq);
    return 2 + Math.floor(grow * 8 + 1e-6);          // "AAH!!" … "AAAAAAAAAAH!!"
  }

  drawScream(g, tq, fi, S) {
    const u = this.u, P = this.plan(ST.shotAt(tq).id), style = P.style;
    const pw = S.power, ro = S.roar;
    const nA = this.letterCount(tq);
    let age = 0; while (age < 6 && this.letterCount((fi - age - 1) / FPS) === nA) age++;   // frames since the last new letter
    const since = fi - Math.round(T.roar * FPS);                                             // frames since the scream began
    const capA = this.met.A.asc;
    const flashPop = 1 + 0.14 * S.goldFlash, entry = since < 4 ? [1.5, 1.22, 1.07, 1.0][since] : 1;
    const Lo = this.layout(P, nA, pw, ro, flashPop * entry), lines = Lo.lines, px0 = Lo.px0, lineH = Lo.lineH;
    // shake: per frame, stronger with the power (anime shake is on ones, not smooth); the echo shakes hard for its size
    const ampK = style === 'big' ? 1 : style === 'sky' ? 0.62 : 0.5;
    const amp = u * (4 + 18 * pw) * (0.5 + 0.5 * ro) * (1 + 1.5 * S.goldFlash) * ampK;
    const sdx = (hash(fi * 1.173 + 0.31) - 0.5) * 2 * amp, sdy = (hash(fi * 2.317 + 0.77) - 0.5) * 2 * amp;
    const th = P.th + (hash(fi * 0.917 + 5.1) - 0.5) * (style === 'echo' ? 0.07 : 0.03) * pw;
    const cs = Math.cos(th), sn = Math.sin(th);
    const cx = P.cx, cy = P.cy;
    // lay the letters out (unshaken), line by line, each along a gentle arc; the lines step to the right
    const L = [];
    const jit = u * (style === 'big' ? 2 + 8 * pw : style === 'sky' ? 1.5 + 5 * pw : 1 + 2.5 * pw);
    lines.forEach((line, li) => {
      const n2 = lines.length, lw = this.widthOf(line) * px0;
      const step = n2 > 1 ? (li - 0.5) * Math.min(0.1 * P.len, (P.len - lw) * 0.9 + 0.04 * P.len) : 0;
      const ly0 = (li - (n2 - 1) / 2) * lineH;
      let acc = -lw / 2;
      for (const q of line) {
        const adv = this.advOf(q) * px0, along = acc + adv / 2; acc += adv;
        const p = along / lw + 0.5;
        const bow = (n2 > 1 ? 0.045 : 0.07) * lw;
        const bulge = -bow * (1 - (2 * p - 1) ** 2), slope = bow * 4 * (2 * p - 1) / lw;
        const seed = q.i * 7.31 + (fi % 997) * 0.173;
        const ox = along + step + (hash(seed + 0.5) - 0.5) * 2 * jit;
        const oy = ly0 + bulge + (hash(q.i * 3.77 + 1.1) - 0.5) * 0.12 * q.r * px0 * capA + (hash(seed + 1.7) - 0.5) * 2 * jit;
        let k = 1;
        if (q.ch === 'A' && q.i === nA - 1 && age < 4 && since > 3) k = [1.4, 1.18, 1.05, 1][age];
        L.push({ ch: q.ch, x: cx + ox * cs - oy * sn, y: cy + ox * sn + oy * cs,
          rot: th + Math.atan(slope) + (hash(q.i * 5.13 + 2.9) - 0.5) * 0.16 + (hash(seed + 3.3) - 0.5) * 0.06 * (0.3 + pw),
          px: px0 * q.r * k, fresh: k > 1.1 });
      }
    });
    const W = this.W, H = this.H;
    const box = () => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const l of L) { const e = l.px * 0.62; x0 = Math.min(x0, l.x - e); x1 = Math.max(x1, l.x + e); y0 = Math.min(y0, l.y - e); y1 = Math.max(y1, l.y + e); }
      return { x0, x1, y0, y1 };
    };
    const move = (dx, dy, sc = 1, ox = 0, oy = 0) => { for (const l of L) { l.x = ox + (l.x - ox) * sc + dx; l.y = oy + (l.y - oy) * sc + dy; l.px *= sc; } };
    // the echo sits snug in its corner, whatever its size this frame
    if (style === 'echo') {
      const b = box(), mx = 0.045 * W, top = (this.tall ? 0.05 : 0.07) * H, bot = (this.tall ? 0.085 : 0.11) * H;
      move(P.corner % 2 ? W - mx - b.x1 : mx - b.x0, P.corner >= 2 ? H - bot - b.y1 : top - b.y0);
    }
    // never over a face (or, in the wide city shot, the lizard): the characters move a little within the shot, so measure
    // them this frame from the real camera and slide the block off along its normal if needed (continuous, no jumps)
    const cam = this.ctx.camera;
    const obs = cam ? this.obstacles(cam, this.readJoints(S), style).filter((o) => o.kind === 'face' || (style === 'sky' && o.kind === 'liz')) : [];
    this.lastObs = obs;
    {
      const b = box(), bcx = (b.x0 + b.x1) / 2, bcy = (b.y0 + b.y1) / 2;
      const p = this.clearShift(L, bcx, bcy, cs, sn, obs, 16 * u);
      if (p) move(-sn * p, cs * p);
    }
    // the shake, then never off the frame: shift the block back inside, and shrink it if it is still too big
    move(sdx, sdy);
    {
      const mg = 22 * u, b = box();
      const sc = Math.min(1, (W - 2 * mg) / (b.x1 - b.x0), (H - 2 * mg) / (b.y1 - b.y0));
      const bx = (b.x0 + b.x1) / 2, by = (b.y0 + b.y1) / 2, hw = (b.x1 - b.x0) * sc / 2, hh = (b.y1 - b.y0) * sc / 2;
      const nx = clamp(bx, mg + hw, W - mg - hw), ny = clamp(by, mg + hh, H - mg - hh);
      if (sc < 1 || nx !== bx || ny !== by) move(nx - bx, ny - by, sc, bx, by);
    }
    // last resort, when the frame edge pushed the block back onto a face: shrink it toward its corner farthest from the faces
    {
      const faces = obs.filter((o) => o.kind === 'face');
      const hits = (sc, ax, ay) => L.some((l) => faces.some((q) => Math.hypot(ax + (l.x - ax) * sc - q.x, ay + (l.y - ay) * sc - q.y) < l.px * sc * 0.55 + q.r + 8 * u));
      if (faces.length && hits(1, 0, 0)) {
        const b = box();
        let ax = b.x0, ay = b.y0, far = -Infinity;
        for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) {
          const d = Math.min(...faces.map((q) => Math.hypot(x - q.x, y - q.y) - q.r));
          if (d > far) { far = d; ax = x; ay = y; }
        }
        let lo = 0.3, hi = 1;
        for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (hits(m, ax, ay)) hi = m; else lo = m; }
        move(0, 0, lo, ax, ay);
      }
    }
    // the echo: two fainter, larger copies trailing the shake of the frames before (the sound bouncing round the city)
    if (style === 'echo') {
      const b = box(), ox = (b.x0 + b.x1) / 2, oy = (b.y0 + b.y1) / 2;
      for (const k of [2, 1]) {
        const sc = 1 + 0.13 * k + 0.05 * ((fi + k) % 3);
        const pdx = (hash((fi - k) * 1.173 + 0.31) - 0.5) * 2 * amp * 1.4 - sdx, pdy = (hash((fi - k) * 2.317 + 0.77) - 0.5) * 2 * amp * 1.4 - sdy;
        g.globalAlpha = k === 1 ? 0.3 : 0.13;
        for (const l of L) this.glyphPass(g, { ...l, x: ox + (l.x - ox) * sc, y: oy + (l.y - oy) * sc, px: l.px * sc }, 0, S, pdx, pdy);
      }
      g.globalAlpha = 1;
    }
    // a vibration double on the previous frame's shake, once the power is up
    if (pw > 0.45 && style !== 'echo') {
      const pdx = (hash((fi - 1) * 1.173 + 0.31) - 0.5) * 2 * amp * 1.6, pdy = (hash((fi - 1) * 2.317 + 0.77) - 0.5) * 2 * amp * 1.6;
      g.globalAlpha = 0.22 * smooth(0.45, 0.8, pw);
      for (const l of L) this.glyphPass(g, l, 0, S, pdx - sdx, pdy - sdy);
      g.globalAlpha = 1;
    }
    // layered: every halo, then every extruded body, then every face, so no letter ever covers another's face
    for (let pass = 1; pass <= 3; pass++) for (const l of L) this.glyphPass(g, l, pass, S, 0, 0);
    if (this.ctx.film?.hudDebug) this.drawDebug(g, P, L);
  }
  // planning overlay for tests (film.hudDebug): the shot's sampled circles (thin), this frame's (thick), the block's box
  drawDebug(g, P, L) {
    g.save(); g.globalAlpha = 1; g.lineWidth = 2;
    for (const q of P.circles ?? []) { g.strokeStyle = q.kind === 'face' ? 'rgba(255,0,0,0.35)' : q.kind === 'liz' ? 'rgba(0,255,0,0.35)' : 'rgba(0,128,255,0.35)'; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.stroke(); }
    g.lineWidth = 4;
    for (const q of this.lastObs ?? []) { g.strokeStyle = q.kind === 'face' ? '#ff0000' : '#00ff00'; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.stroke(); }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const l of L) { const e = l.px * 0.62; x0 = Math.min(x0, l.x - e); x1 = Math.max(x1, l.x + e); y0 = Math.min(y0, l.y - e); y1 = Math.max(y1, l.y + e); }
    g.strokeStyle = '#00ffff'; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.restore();
  }
  // one layer of a scream letter. 0: flat hot-orange double; 1: soft shadow + cream halo; 2: dark extruded body;
  // 3: front outline and the gold-orange face with a hard highlight band
  glyphPass(g, l, pass, S, dx, dy) {
    const px = l.px, m = this.met.A, base = px * m.asc * 0.5;   // baseline y so the caps are centred on 0
    g.save(); g.translate(l.x + dx, l.y + dy); g.rotate(l.rot); g.transform(1, 0, -0.16, 1, 0, 0);
    g.font = `${px.toFixed(1)}px ${SCREAM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.lineJoin = 'round'; g.lineCap = 'round';
    const ex = px * 0.05, ey = px * 0.08, steps = 5;
    if (pass === 0) {
      g.strokeStyle = S.gold > 0.5 ? '#ffd04a' : '#ff9a2a'; g.lineWidth = px * 0.2; g.strokeText(l.ch, 0, base);
      g.fillStyle = g.strokeStyle; g.fillText(l.ch, 0, base);
    } else if (pass === 1) {
      g.shadowColor = 'rgba(30,6,0,0.45)'; g.shadowBlur = px * 0.12; g.shadowOffsetX = px * 0.04; g.shadowOffsetY = px * 0.07;
      g.strokeStyle = '#fff8ea'; g.lineWidth = px * 0.32;
      g.strokeText(l.ch, ex, base + ey);
      g.shadowColor = 'rgba(0,0,0,0)';
      g.strokeText(l.ch, 0, base);
    } else if (pass === 2) {
      g.strokeStyle = '#1a0603'; g.lineWidth = px * 0.17;
      for (let k = steps; k >= 0; k--) g.strokeText(l.ch, ex * k / steps, base + ey * k / steps);
      for (let k = steps; k >= 1; k--) { g.fillStyle = k > steps / 2 ? '#5c1504' : '#922c07'; g.fillText(l.ch, ex * k / steps, base + ey * k / steps); }
    } else {
      g.strokeStyle = '#1a0603'; g.lineWidth = px * 0.07; g.strokeText(l.ch, 0, base);
      const gd = S.gold > 0.5, top = -px * m.asc * 0.5, bot = px * m.asc * 0.5;
      const gr = g.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0.0, '#fffef4');
      gr.addColorStop(0.17, gd ? '#fff7c0' : '#fff1a6');
      gr.addColorStop(0.41, gd ? '#ffdc50' : '#ffca36');
      gr.addColorStop(0.42, gd ? '#ffb41e' : '#ff9f16');
      gr.addColorStop(0.72, gd ? '#ff9012' : '#ff7a0c');
      gr.addColorStop(1.0, gd ? '#ec5a0e' : '#d8400c');
      g.fillStyle = gr; g.fillText(l.ch, 0, base);
      const wf = Math.max(l.fresh ? 0.5 : 0, S.goldFlash > 0.35 ? S.goldFlash : 0);
      if (wf > 0) { g.globalAlpha *= wf; g.fillStyle = '#fffbe8'; g.fillText(l.ch, 0, base); }
    }
    g.restore();
  }
  // ------------------------------------------------------------------------------------------- the meter ----
  drawMeter(g, tq, fi, S) {
    const t0 = 4.72, tEnd = T.hit + 0.62;
    if (tq < t0 || tq >= tEnd) return;
    const u = this.u, m = this.mg, MW = this.mcv.width, MH = this.mcv.height;
    const P = this.plan(ST.shotAt(Math.min(tq, T.hit - 1e-3)).id);
    const box = this.meterBox(P.meterSide);
    const boot = inv(t0, t0 + 0.4, tq);
    const hk = tq >= T.hit ? tq - T.hit : -1;                     // seconds since the hit
    const val = S.meter, k = val / 100;
    const col = levelColour(k), crit = val >= 90;
    const blink = (n) => Math.floor(fi / n) % 2 === 0;
    m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, MW, MH);
    m.setTransform(u, 0, 0, u, 0, 0);
    const PW = 520, PH = 206, ox = 10, oy = 10;                  // panel size in units, with room for the glow
    // panel shape with cut corners
    const shape = () => { m.beginPath(); m.moveTo(ox, oy); m.lineTo(ox + PW - 34, oy); m.lineTo(ox + PW, oy + 34); m.lineTo(ox + PW, oy + PH); m.lineTo(ox + 22, oy + PH); m.lineTo(ox, oy + PH - 22); m.closePath(); };
    // backing glass
    shape(); const bg = m.createLinearGradient(0, oy, 0, oy + PH);
    bg.addColorStop(0, 'rgba(8,22,38,0.62)'); bg.addColorStop(1, 'rgba(4,10,20,0.48)');
    m.fillStyle = bg; m.fill();
    m.save(); shape(); m.clip();
    m.fillStyle = 'rgba(160,240,255,0.05)'; for (let y = oy; y < oy + PH; y += 4) m.fillRect(ox, y, PW, 1.4);   // scanlines
    // a soft wash of the level colour from the bar up
    const wash = m.createLinearGradient(0, oy + PH, 0, oy + PH * 0.35);
    wash.addColorStop(0, rgb(col, 0.16 + (crit ? 0.1 : 0))); wash.addColorStop(1, rgb(col, 0));
    m.fillStyle = wash; m.fillRect(ox, oy, PW, PH);
    m.restore();
    // frame: thin outline drawn on during boot, bright corner brackets
    m.lineJoin = 'miter';
    m.strokeStyle = 'rgba(150,236,255,0.5)'; m.lineWidth = 1.6;
    m.setLineDash([2000 * boot, 2000]); shape(); m.stroke(); m.setLineDash([]);
    m.strokeStyle = rgb(mix3([200, 250, 255], col, 0.5), 0.95); m.lineWidth = 4;
    m.beginPath(); m.moveTo(ox - 2, oy + 30); m.lineTo(ox - 2, oy - 2); m.lineTo(ox + 30, oy - 2);
    m.moveTo(ox + PW + 2, oy + PH - 30); m.lineTo(ox + PW + 2, oy + PH + 2); m.lineTo(ox + PW - 30, oy + PH + 2); m.stroke();
    // header
    const on = boot >= 1 || [0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1][Math.min(11, Math.floor(boot * 12))];
    if (on) {
      m.font = `700 21px ${METER_FONT}`; m.textBaseline = 'alphabetic'; m.textAlign = 'left'; m.letterSpacing = '5px';
      m.fillStyle = '#c9f7ff'; m.fillText('POWER LEVEL', ox + 44, oy + 38);
      m.fillStyle = blink(4) || hk >= 0 ? rgb(crit || hk >= 0 ? RED : CYAN) : 'rgba(120,200,220,0.25)';
      m.beginPath(); m.moveTo(ox + 20, oy + 24); m.lineTo(ox + 32, oy + 31); m.lineTo(ox + 20, oy + 38); m.closePath(); m.fill();
      const status = hk >= 0 ? 'ERROR' : val < 1 ? 'SCANNING' : crit ? (blink(3) ? 'CRITICAL' : '') : val > 60 ? 'SURGING' : 'RISING';
      m.font = `700 15px ${METER_FONT}`; m.letterSpacing = '3px'; m.textAlign = 'right';
      m.fillStyle = hk >= 0 || crit ? rgb(RED, 0.95) : 'rgba(150,230,250,0.75)';
      m.fillText(status, ox + PW - 46, oy + 36);
      m.letterSpacing = '0px';
      // the number: two digits and a percent sign, with glitches that get worse as it climbs
      const n = Math.min(99, Math.floor(val));
      let txt = boot < 1 ? String(Math.floor(hash(fi * 3.1) * 100)).padStart(2, '0') : String(n).padStart(2, '0');
      const gl = hk >= 0 ? 1 : (hash(fi * 7.77 + 0.4) < 0.05 + 0.22 * k * k ? 1 : 0);
      if (hk >= 0) txt = '???';
      else if (gl) txt = txt.split('').map((d, i) => (hash2(fi, i + 3.3) < 0.5 ? String(Math.floor(hash2(fi, i + 9.1) * 10)) : d)).join('');
      const dx0 = ox + 22, dy0 = oy + 148;
      m.font = `700 112px ${METER_FONT}`; m.textAlign = 'left';
      const split = (gl ? 5 + 9 * k : 1.5 + 2.5 * k) * (hk >= 0 ? 2.5 : 1);
      m.globalCompositeOperation = 'lighter';
      m.fillStyle = 'rgba(255,40,80,0.7)'; m.fillText(txt, dx0 - split, dy0 + (gl ? 2 : 0));
      m.fillStyle = 'rgba(40,230,255,0.7)'; m.fillText(txt, dx0 + split, dy0 - (gl ? 2 : 0));
      m.globalCompositeOperation = 'source-over';
      m.shadowColor = rgb(hk >= 0 ? RED : col, 0.9); m.shadowBlur = 22;
      m.fillStyle = hk >= 0 ? '#ffd9d0' : rgb(mix3([255, 255, 255], col, 0.18 + 0.3 * k));
      m.fillText(txt, dx0, dy0);
      m.shadowBlur = 0;
      const tw = m.measureText(txt).width;
      m.font = `700 46px ${METER_FONT}`; m.fillStyle = rgb(mix3([220, 250, 255], col, 0.5));
      m.fillText('%', dx0 + tw + 8, dy0 - 4);
      // a scope trace of the last two seconds
      const gx0 = ox + 290, gx1 = ox + PW - 24, gy0 = oy + 60, gy1 = oy + 146;
      m.strokeStyle = 'rgba(150,236,255,0.18)'; m.lineWidth = 1;
      m.beginPath(); for (let i = 0; i <= 4; i++) { const y = lerp(gy0, gy1, i / 4); m.moveTo(gx0, y); m.lineTo(gx1, y); } m.stroke();
      m.beginPath();
      const NS = 48;
      for (let i = 0; i <= NS; i++) {
        const ts = tq - 2 + 2 * i / NS, mv = ts < t0 ? 0 : ST.state(Math.min(ts, tq)).meter / 100;
        const fiS = Math.round(ts * FPS);
        const noise = (hash(fiS * 1.91 + i * 0.37) - 0.5) * (0.05 + 0.18 * mv) * (hk >= 0 ? 4 : 1);
        const x = lerp(gx0, gx1, i / NS), y = lerp(gy1, gy0, clamp(mv + noise));
        i ? m.lineTo(x, y) : m.moveTo(x, y);
      }
      m.strokeStyle = rgb(col, 0.95); m.lineWidth = 2.4; m.shadowColor = rgb(col, 0.8); m.shadowBlur = 8; m.stroke(); m.shadowBlur = 0;
      // the segmented bar
      const N = 24, bx0 = ox + 22, bx1 = ox + PW - 22, by = oy + 164, bh = 20, gap = 4, sk = 7;
      const sw = (bx1 - bx0 - gap * (N - 1)) / N, lit = k * N;
      for (let i = 0; i < N; i++) {
        const x = bx0 + i * (sw + gap), f = clamp(lit - i);
        let a = boot < 1 ? 0 : f;
        if (hk >= 0) a = hash2(fi, i * 1.7) < 0.5 ? 1 : 0.1;
        else if (crit && i >= Math.floor(lit) - 2 && !blink(2)) a *= 0.45;
        m.beginPath(); m.moveTo(x + sk, by); m.lineTo(x + sw + sk, by); m.lineTo(x + sw, by + bh); m.lineTo(x, by + bh); m.closePath();
        m.fillStyle = 'rgba(140,230,255,0.06)'; m.fill();
        m.strokeStyle = 'rgba(140,230,255,0.22)'; m.lineWidth = 1; m.stroke();
        if (a > 0.01) {
          const c = hk >= 0 ? RED : levelColour((i + 0.5) / N);
          m.fillStyle = rgb(c, a); m.shadowColor = rgb(c, 0.9 * a); m.shadowBlur = 10; m.fill(); m.shadowBlur = 0;
        }
      }
      // ticks
      m.fillStyle = 'rgba(160,236,255,0.55)'; m.font = `700 12px ${METER_FONT}`; m.textAlign = 'center'; m.letterSpacing = '1px';
      for (const [f, s] of [[0, '0'], [0.25, '25'], [0.5, '50'], [0.75, '75'], [1, '100']]) {
        const x = lerp(bx0, bx1, f); m.fillRect(x - 0.75, by + bh + 4, 1.5, 6); m.fillText(s, x, by + bh + 22);
      }
      // the marker over the bar
      const mx = lerp(bx0, bx1, k);
      m.fillStyle = rgb(mix3([255, 255, 255], col, 0.4));
      m.beginPath(); m.moveTo(mx - 7, by - 12); m.lineTo(mx + 7, by - 12); m.lineTo(mx, by - 3); m.closePath(); m.fill();
      m.letterSpacing = '0px';
    }
    m.setTransform(1, 0, 0, 1, 0, 0);
    // composite: whole, or in shifted slices when it glitches; it fades and collapses after the hit
    let alpha = boot < 1 ? 0.35 + 0.65 * boot : 1, sy = 1;
    if (hk >= 0) { alpha *= 1 - smooth(0.3, 0.6, hk); sy = 1 - 0.97 * smooth(0.42, 0.6, hk); }
    const glitchy = hk >= 0 ? hk < 0.45 : hash(fi * 7.77 + 0.4) < 0.05 + 0.22 * k * k;
    g.save(); g.globalAlpha = alpha;
    const x0 = Math.round(box.x - 10 * u), y0 = box.y - 10 * u, cyc = y0 + MH / 2;
    if (!glitchy) g.drawImage(this.mcv, x0, cyc - MH * sy / 2, MW, MH * sy);
    else {
      const NSL = 9, strength = (hk >= 0 ? 34 : 10) * u;
      for (let i = 0; i < NSL; i++) {
        const sy0 = Math.floor(MH * i / NSL), sh = Math.ceil(MH / NSL);
        const off = hash2(fi, i * 2.3) < 0.55 ? (hash2(fi, i * 4.1 + 1) - 0.5) * 2 * strength : 0;
        g.drawImage(this.mcv, 0, sy0, MW, sh, x0 + off, cyc + (sy0 - MH / 2) * sy, MW, sh * sy);
      }
    }
    g.restore();
  }

  // -------------------------------------------------------------------------------------------- subtitle ----
  drawSubtitle(g, tq) {
    const a = smooth(T.anyway - 0.02, T.anyway + 0.1, tq) * (1 - smooth(18.6, 18.8, tq));
    if (a <= 0) return;
    const u = this.u, W = this.W, H = this.H;
    const size = (this.tall ? 70 : 54) * u, y = this.tall ? 0.745 * H : 0.875 * H;
    g.save(); g.globalAlpha = a;
    g.font = `500 ${size}px ${SUB_FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.letterSpacing = `${0.01 * size}px`;
    g.lineJoin = 'round';
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 16 * u; g.shadowOffsetY = 3 * u;
    g.strokeStyle = 'rgba(10,6,12,0.35)'; g.lineWidth = 5 * u; g.strokeText('…anyway.', W / 2, y);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 5 * u; g.shadowOffsetY = 1.5 * u;
    g.fillStyle = '#ffffff'; g.fillText('…anyway.', W / 2, y);
    g.restore();
  }

  // -------------------------------------------------------------------------------------------- end card ----
  drawEndCard(g, tq, S) {
    if (tq < T.title) return;
    const u = this.u, W = this.W, H = this.H, k = S.title;
    // a soft dark wash behind the words so they read over the bright sunset
    g.save();
    g.globalAlpha = k;
    g.fillStyle = 'rgba(6,4,14,0.18)'; g.fillRect(0, 0, W, H);
    const cy = this.tall ? 0.46 * H : 0.47 * H;
    const rg = g.createRadialGradient(W / 2, cy, 0, W / 2, cy, Math.max(W, H) * 0.55);
    rg.addColorStop(0, 'rgba(6,4,14,0.42)'); rg.addColorStop(0.45, 'rgba(6,4,14,0.18)'); rg.addColorStop(1, 'rgba(6,4,14,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.restore();
    const size = (this.tall ? 150 : 150) * u;
    g.save();
    g.font = `400 ${size}px ${SUB_FONT}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const sp = lerp(0.1, 0.035, easeOut(inv(T.title, T.title + 1.4, tq))) * size;
    g.letterSpacing = `${sp}px`;
    const dots = '…', word = 'anyway.';
    const wd = g.measureText(dots).width, ww = g.measureText(word).width;
    const x0 = W / 2 - (wd + ww) / 2;
    g.shadowColor = 'rgba(255,236,214,0.55)'; g.shadowBlur = 30 * u; g.shadowOffsetY = 0;
    g.fillStyle = '#ffffff';
    // the dots arrive one by one, then the word
    const nd = tq < T.title + 0.16 ? 1 : tq < T.title + 0.32 ? 2 : 3;
    g.save(); g.beginPath(); g.rect(x0 - 10 * u, 0, (wd - sp) * nd / 3 + 10 * u, H); g.clip();
    g.globalAlpha = smooth(T.title, T.title + 0.06, tq);
    g.fillText(dots, x0, cy); g.restore();
    const aw = smooth(T.title + 0.5, T.title + 0.85, tq);
    if (aw > 0) { g.globalAlpha = aw; g.fillText(word, x0 + wd + (1 - easeOut(aw)) * 30 * u, cy); }
    // a short rule and the credit line
    const ar = smooth(T.title + 0.8, T.title + 1.1, tq);
    if (ar > 0) {
      g.shadowBlur = 8 * u; g.shadowOffsetY = 1 * u; g.shadowColor = 'rgba(0,0,0,0.5)';
      g.globalAlpha = ar * 0.7; g.fillStyle = '#ffffff';
      const rw = 70 * u * easeOut(ar); g.fillRect(W / 2 - rw / 2, cy + 48 * u, rw, 2 * u);
      g.globalAlpha = ar * 0.92;
      g.font = `700 ${27 * u}px ${MONO_FONT}`; g.letterSpacing = `${0.16 * 27 * u}px`; g.textAlign = 'center';
      g.fillText('made in code · compilm.com', W / 2 + 0.08 * 27 * u, cy + 102 * u);
    }
    g.restore();
  }

  // ------------------------------------------------------------------------------------------- watermark ----
  drawWatermark(g, tq, S) {
    const a = 0.5 * (1 - S.title);
    if (a <= 0.01) return;
    const u = this.u, size = 23 * u;
    g.save(); g.globalAlpha = a;
    g.font = `700 ${size}px ${MONO_FONT}`; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.letterSpacing = `${0.2 * size}px`;
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6 * u; g.shadowOffsetY = 1 * u;
    g.fillStyle = '#ffffff';
    g.fillText('compilm', this.W - 40 * u + 0.2 * size, this.H - (this.tall ? 46 : 36) * u);
    g.restore();
  }
}