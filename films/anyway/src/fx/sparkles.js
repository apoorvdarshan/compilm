// fx/sparkles.js — anime sparkle accents (opt-in module: render the film with --with=sparkles).
//
// Crisp 4-point star glints with a soft glow: screen-aligned billboards anchored at world positions, drawn on twos (every
// drawing holds for 2 frames; all sub-frames of a frame share one drawing). One instanced draw call for everything.
//   1. sea: glints popping on the sun-glitter path. Candidates live in world-fixed cells of a grid aligned with the sun's
//      azimuth, in octave levels by distance (cell size ~ distance, hat-weighted between levels so the density is continuous),
//      and a cell only lights when a wave facet there could mirror the sun into the lens (Gaussian slope law, sigma ~ the
//      sea shader's), so the stars sit exactly on the glitter column and follow it as the camera moves.
//   2. wet street (shot A): the same law on the wet asphalt of the lane, smaller, rougher, fewer.
//   3. the crystal in the ape's shoulder: glints on the crystals' facet corners (vertices of ape.crystals, or around
//      joint('crystal') for other ape takes), a burst at the impact, cyan-white.
//   4. metal edges: chrome trim of the floating cars, the vending machines and lamps of fx/debris.js — a star pops when a
//      metal vertex normal mirrors the low sun (or the golden aura while it burns) into the lens as the debris tumbles.
//   5. the comedic "ting" at the lizard's eye when he glances at the camera (T.glance): a big 8-point star that pops,
//      turns and shrinks over five drawings, with two tiny satellites.
// Deterministic: a pure function of t (integer hashes of world cells, cycles and drawings); nothing carries between frames.
// The billboards hide themselves in mirror passes (sea / puddle reflections render from a camera below y = -0.3).
import * as THREE from 'three';
import { T, LAYOUT, FPS, clamp, smooth, lerp } from '../story.js';

const SEA = LAYOUT.seaLevel;
const ROAD_Y = 0.06;
const MAX = 1600;
const DEG = Math.PI / 180;
const DRAW = 2 / FPS;                                    // one drawing = 2 frames (on twos)

// 32-bit integer hash → [0, 1)
function ih(a, b = 0, c = 0, d = 0) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x3c6ef372, 0x165667b1) ^ Math.imul((c | 0) + 0x1b873593, 0x9e3779b1) ^ Math.imul((d | 0) + 0x6a09e667, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// a glint's life over its drawings: snaps on, peaks on the 2nd drawing, shrinks away
function env(x) { return x < 0 ? 0 : x < 0.22 ? 0.62 + 0.38 * (x / 0.22) : x < 1 ? 1 - 0.82 * Math.pow((x - 0.22) / 0.78, 1.35) : 0; }

const VS = /* glsl */`
attribute vec3 iPos;
attribute vec4 iA;      // x half-size (fraction of frame height), y rotation, z pull toward the camera (0..1), w 8-point amount
attribute vec4 iCol;    // rgb body tint, a intensity
attribute vec4 iGlow;   // rgb glow colour, a glow amount
uniform float uAspect;
uniform float uResY;
varying vec2 vUv;
varying vec4 vCol;
varying vec4 vGlow;
varying vec2 vShape;
void main() {
  vUv = position.xy; vCol = iCol; vGlow = iGlow;
  vShape = vec2(iA.w, iA.x * uResY);
  // mirror passes (sea and puddle reflections) render from a camera below the surface: no glints there
  if (cameraPosition.y < -0.3 || iCol.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 P = mix(iPos, cameraPosition, iA.z);
  vec4 clip = projectionMatrix * viewMatrix * vec4(P, 1.0);
  float c = cos(iA.y), s = sin(iA.y);
  vec2 q = position.xy;
  vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  clip.xy += r * (2.0 * iA.x) * vec2(1.0 / uAspect, 1.0) * clip.w;
  gl_Position = clip;
}
`;

const FS = /* glsl */`
varying vec2 vUv;
varying vec4 vCol;
varying vec4 vGlow;
varying vec2 vShape;    // x 8-point amount, y half-size in pixels
float astro(vec2 p, float a) { p = abs(p) + 1e-4; return pow(pow(p.x, a) + pow(p.y, a), 1.0 / a); }
float cover(float d, float w) { return clamp((w - d) / max(fwidth(d), 1e-4) + 0.5, 0.0, 1.0); }
// a tapered needle along x: full length 1, half-width w0 at the centre narrowing to a point
float needle(vec2 p, float w0, float k) { float s = clamp(abs(p.x), 0.0, 1.0); return cover(abs(p.y), w0 * pow(1.0 - s, k)); }
void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) discard;
  float px = max(vShape.y, 1.0);
  // long needles to the quad edge: at least ~1.1 px wide at the root so small glints stay crisp, not sub-pixel
  float w0 = max(0.045, 1.1 / px);
  float rays = max(needle(p, w0, 1.6), needle(p.yx, w0, 1.6));
  // the plump body (an astroid), tips at 0.5
  float bodyD = astro(p / 0.5, 0.62);
  float body = cover(bodyD, 1.0);
  // short diagonal rays for the 8-point variant
  vec2 pd = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  float diag = max(needle(pd / 0.42, w0 * 1.3 / 0.42, 1.4), needle(pd.yx / 0.42, w0 * 1.3 / 0.42, 1.4)) * step(abs(pd.x), 0.42) * step(abs(pd.y), 0.42);
  diag *= vShape.x;
  float m = max(body, max(rays * 0.9, diag * 0.75));
  // white-hot centre fading to the tint toward the tips
  float heat = exp(-r * r * 22.0);
  vec3 col = mix(vCol.rgb, vec3(1.0), 0.35 + 0.65 * heat) * m * (0.6 + 0.4 * (1.0 - smoothstep(0.0, 0.9, r)));
  col += vec3(1.0) * exp(-r * r * 140.0) * 1.5;
  // soft glow: a round halo plus a faint cross-shaped bloom along the rays
  float halo = exp(-r * 7.0) * 0.6 + exp(-r * r * 10.0) * 0.18;
  float crs = (exp(-abs(p.y) * 22.0) * (1.0 - abs(p.x)) + exp(-abs(p.x) * 22.0) * (1.0 - abs(p.y))) * 0.3;
  col += vGlow.rgb * vGlow.a * (halo + crs);
  col *= smoothstep(1.0, 0.92, r);
  gl_FragColor = vec4(col * vCol.a, 1.0);
}
`;

export default class Sparkles {
  constructor(ctx) {
    this.ctx = ctx;
    const quad = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aA = mk(4); this.aCol = mk(4); this.aGlow = mk(4);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iA', this.aA); g.setAttribute('iCol', this.aCol); g.setAttribute('iGlow', this.aGlow);
    g.instanceCount = 0;
    this.geo = g;
    this.U = { uAspect: { value: ctx.W / ctx.H }, uResY: { value: ctx.H } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 60;
    this.root = new THREE.Group(); this.root.name = 'sparkles'; this.root.add(this.mesh);
    ctx.scene.add(this.root);
    this.n = 0;
    // scratch
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3(); this._n = new THREE.Vector3(); this._h = new THREE.Vector3();
    this._m3 = new THREE.Matrix3(); this._pv = new THREE.Matrix4(); this._fwd = new THREE.Vector3(); this._right = new THREE.Vector3(); this._up = new THREE.Vector3();
    this.sun = new THREE.Vector3(); this.az = new THREE.Vector2();
    this.metal = null; this.crys = null;                 // candidate lists, gathered on the first update (other modules are built by then)
  }

  // ---------------------------------------------------------------- emit one star
  emit(x, y, z, size, rot, pull, eight, cr, cg, cb, inten, gr, gg, gb, glow) {
    if (this.n >= MAX || !(inten > 0.001) || !(size > 0)) return;
    const i = this.n++;
    if (this.debugScale) { size *= this.debugScale; cr = 1; cg = 0.1; cb = 0.1; }
    const P = this.aPos.array, A = this.aA.array, C = this.aCol.array, G = this.aGlow.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    A[i * 4] = size; A[i * 4 + 1] = rot; A[i * 4 + 2] = pull; A[i * 4 + 3] = eight;
    C[i * 4] = cr; C[i * 4 + 1] = cg; C[i * 4 + 2] = cb; C[i * 4 + 3] = inten;
    G[i * 4] = gr; G[i * 4 + 1] = gg; G[i * 4 + 2] = gb; G[i * 4 + 3] = glow;
  }

  // is a world point on screen (with a margin) and in front of the camera? returns its distance, or 0
  onScreen(x, y, z, margin = 0.08) {
    const C = this.cam.position;
    const ahead = (x - C.x) * this._fwd.x + (y - C.y) * this._fwd.y + (z - C.z) * this._fwd.z;
    if (ahead < 0.5) return 0;
    const v = this._v.set(x, y, z).applyMatrix4(this._pv);
    if (Math.abs(v.x) > 1 + margin || Math.abs(v.y) > 1 + margin) return 0;
    return Math.hypot(x - C.x, y - C.y, z - C.z);
  }

  // ---------------------------------------------------------------- 1 + 2: glints on a reflective horizontal surface
  surface(tq, cfg) {
    const C = this.cam.position, h = C.y - cfg.y;
    if (h < 0.3) return;
    const L = this.sun, alpha = Math.asin(clamp(L.y, -1, 1));
    const ax = this.az.x, az = this.az.y, lx = -az, lz = ax;
    const uC = C.x * ax + C.z * az, vC = C.x * lx + C.z * lz;
    const sig2 = 2 * cfg.sigma * cfg.sigma, tanHalf = Math.tan(this.cam.fov * DEG / 2);
    const fogD = this.fogD * (cfg.fogK ?? 1);
    for (let k = 0; k < cfg.levels; k++) {
      const c = cfg.c0 * Math.pow(2, k);
      const aLo = Math.max(cfg.dMin, c / cfg.kappa), aHi = Math.min(cfg.dMax, 4 * c / cfg.kappa);
      if (aLo >= aHi) continue;
      const iu0 = Math.floor((uC + aLo) / c), iu1 = Math.floor((uC + aHi) / c);
      for (let iu = iu0; iu <= iu1; iu++) {
        const a = (iu + 0.5) * c - uC;
        if (a <= 0) continue;
        const beta = Math.atan2(h, a);
        const W = a * (3.0 * cfg.sigma * (alpha + beta) + 0.006) + c;
        const iv0 = Math.floor((vC - W) / c), iv1 = Math.floor((vC + W) / c);
        for (let iv = iv0; iv <= iv1; iv++) {
          const s = cfg.salt + k * 101;
          const per = cfg.period[0] + (cfg.period[1] - cfg.period[0]) * ih(iu, iv, s, 1);
          const x0 = tq / per + ih(iv, iu, s, 2);
          const cyc = Math.floor(x0), age = (x0 - cyc) * per;
          const dur = cfg.on[0] + (cfg.on[1] - cfg.on[0]) * ih(iu, iv, cyc, s + 3);
          if (age >= dur) continue;
          const u = (iu + ih(iu, iv, cyc, s + 4)) * c, v = (iv + ih(iu, iv, cyc, s + 5)) * c;
          const x = u * ax + v * lx, z = u * az + v * lz;
          if (!cfg.mask(x, z)) continue;
          const dx = x - C.x, dz = z - C.z, dh = Math.hypot(dx, dz);
          const d = Math.hypot(dh, h);
          // a facet that mirrors the sun into the lens: the half vector's tilt from vertical
          const Vx = -dx / d, Vy = h / d, Vz = -dz / d;
          const Hx = Vx + L.x, Hy = Vy + L.y, Hz = Vz + L.z;
          if (Hy <= 1e-4) continue;
          const tan2 = (Hx * Hx + Hz * Hz) / (Hy * Hy);
          const Wp = Math.exp(-tan2 / sig2);
          if (Wp < 0.004) continue;
          const Wc = cfg.sigmaCore ? Math.exp(-tan2 / (2 * cfg.sigmaCore * cfg.sigmaCore)) : 0;
          const xh = Math.log2(dh * cfg.kappa / c) - 1, hat = Math.max(0, 1 - Math.abs(xh));
          if (hat <= 0) continue;
          const omega = c * c * (h / d) / (d * d);
          const ring = cfg.sigmaCore ? Wp * (1 - cfg.coreCut * Wc) + cfg.coreHero * Wc : Wp;
          const p = cfg.rho * omega * ring * hat * (cfg.near ? smooth(cfg.near[0], cfg.near[1], d) : 1);
          if (ih(iu, iv, cyc, s + 6) > p) continue;
          if (!this.onScreen(x, cfg.y, z)) continue;
          // looks
          const r1 = ih(iu, iv, cyc, s + 7), r2 = ih(iu, iv, cyc, s + 8), r3 = ih(iu, iv, cyc, s + 9);
          const hero = cfg.sigmaCore ? r3 < Wc * 0.8 : r3 < cfg.hero * Wp;
          const e = env(age / dur);
          const persp = clamp(Math.pow(cfg.dRef / d, 0.3), 0.7, 1.5);
          const size = (hero ? lerp(cfg.size[1] * 2.0, cfg.size[1] * 3.0, r1) : lerp(cfg.size[0], cfg.size[1], r1 * r1) * (0.7 + 0.5 * Wp)) * persp * (0.72 + 0.28 * e);
          const trans = Math.exp(-Math.pow(fogD * d, 2));
          const inten = lerp(cfg.inten[0], cfg.inten[1], r2) * e * (0.2 + 0.8 * Math.sqrt(trans)) * (0.55 + 0.45 * Wp) * (hero ? 1.25 : 1);
          // stay in front of the surface: pull just enough that the star's lower half clears it
          const delta = size * 2 * tanHalf;
          const tb = h / dh;
          const pull = clamp(1 - 0.9 * tb / Math.tan(Math.atan(tb) + delta * 1.1), 0.02, 0.92);
          const drawing = Math.floor(age / DRAW + 1e-4);
          const rot = (r2 - 0.5) * 0.22 + drawing * 0.05 * (r1 < 0.5 ? 1 : -1);
          const tn = cfg.tint, gl = cfg.glow;
          this.emit(x, cfg.y + 0.05, z, size, rot, pull, hero ? 1 : (r3 > 0.93 ? 0.6 : 0), tn[0], tn[1], tn[2], inten, gl[0], gl[1], gl[2], cfg.glowAmt * (hero ? 1.2 : 1));
        }
      }
    }
  }

  // ---------------------------------------------------------------- gather mesh-vertex candidates (crystal facets, metal trim)
  gather(meshes, perMesh, keep, seed) {
    const out = [];
    meshes.forEach((m, mi) => {
      const g = m.geometry, pa = g?.attributes?.position, na = g?.attributes?.normal;
      if (!pa || !na) return;
      const ok = [];
      for (let i = 0; i < pa.count; i++) if (keep(g, i)) ok.push(i);
      if (!ok.length) return;
      const n = Math.min(perMesh, ok.length);
      for (let j = 0; j < n; j++) {
        const i = ok[Math.floor(ih(seed, mi, j, 7) * ok.length)];
        out.push({ m, p: new THREE.Vector3(pa.getX(i), pa.getY(i), pa.getZ(i)), n: new THREE.Vector3(na.getX(i), na.getY(i), na.getZ(i)).normalize(), id: mi * 131 + j });
      }
    });
    return out;
  }

  prepare() {
    // crystal: the real ape exposes its crystal cluster (ape.crystals); other takes fall back to joint('crystal')
    const ape = this.ctx.get('ape');
    this.crys = [];
    const cm = [];
    ape?.crystals?.traverse?.((o) => { if (o.isMesh && !o.userData?.isOutline && o.geometry?.attributes?.normal) cm.push(o); });
    if (cm.length) this.crys = this.gather(cm, 12, (g, i) => g.attributes.position.getY(i) > -1.0, 11);
    this.crysGroup = ape?.crystalGroup ?? null;
    // metal: debris items (floating cars, the bus, vending machines, lamps)
    this.metal = [];
    const deb = this.ctx.film?.mods?.debris;
    for (const it of deb?.items ?? []) {
      if (!['car', 'bus', 'vending', 'lamp'].includes(it.kind)) continue;
      const ms = [];
      it.pivot?.traverse?.((o) => { if (o.isMesh && !o.userData?.isOutline && o.geometry?.attributes?.normal) ms.push(o); });
      const chrome = (g, i) => { const vm = g.attributes.vmat; return vm ? vm.getZ(i) > 0.85 : true; };
      const cands = this.gather(ms, it.kind === 'car' || it.kind === 'bus' ? 26 : 14, chrome, 300 + this.metal.length);
      for (const c of cands) { c.item = it; c.id += this.metal.length * 977; }
      this.metal.push(...cands);
    }
    this.debris = deb ?? null;
  }

  // ---------------------------------------------------------------- 3: crystal glints
  crystal(tq, t, S) {
    if (!(S.crystal > 0.05)) return;
    const ape = this.ctx.get('ape');
    if (!ape || ape.root?.visible === false) return;
    if (this.crysGroup && !this.crysGroup.visible) return;
    const C = this.cam.position, L = this.sun;
    const burst = S.impact >= 0 ? Math.exp(-S.impact * 2.2) : 0;
    const flick = 0.75 + 0.25 * Math.sin(t * 9.0) * Math.sin(t * 5.3 + 1);
    const list = this.crys;
    const tint = [0.78, 1.0, 1.0], glow = [0.25, 0.85, 1.0];
    const tanHalf = Math.tan(this.cam.fov * DEG / 2);
    const one = (x, y, z, nx, ny, nz, id, scale) => {
      const per = 0.42 + 0.5 * ih(id, 1, 901);
      const x0 = tq / per + ih(id, 2, 901), cyc = Math.floor(x0), age = (x0 - cyc) * per;
      const dur = (2 + Math.floor(ih(id, cyc, 903) * 3)) * DRAW;
      if (age >= dur) return;
      const d = this.onScreen(x, y, z); if (!d) return;
      let spec = 0.4;
      if (nx !== undefined) {
        const vx = (C.x - x) / d, vy = (C.y - y) / d, vz = (C.z - z) / d;
        const face = nx * vx + ny * vy + nz * vz;
        if (face < 0.08) return;
        const hx = vx + L.x, hy = vy + L.y, hz = vz + L.z, hl = Math.hypot(hx, hy, hz);
        spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 6);
      }
      const p = (0.42 + 0.6 * spec + 0.8 * burst) * S.crystal * flick;
      if (ih(id, cyc, 905) > p) return;
      const e = env(age / dur), r1 = ih(id, cyc, 907), r2 = ih(id, cyc, 909);
      const big = r2 < 0.12 + 0.3 * burst;
      const size = (big ? lerp(0.02, 0.03, r1) : lerp(0.007, 0.014, r1)) * scale * (0.75 + 0.25 * e) * clamp(Math.pow(60 / d, 0.35), 0.6, 1.6);
      const pull = clamp((1.2 + size * 2 * tanHalf * d) / d, 0, 0.6);
      this.emit(x, y, z, size, (r2 - 0.5) * 0.3 + Math.floor(age / DRAW) * 0.07, pull, big ? 1 : 0, tint[0], tint[1], tint[2], lerp(5, 9, r1) * e, glow[0], glow[1], glow[2], 1.1);
    };
    if (list.length) {
      const m3 = this._m3;
      let last = null;
      for (const c of list) {
        if (c.m !== last) { c.m.updateWorldMatrix(true, false); m3.getNormalMatrix(c.m.matrixWorld); last = c.m; }
        const w = this._w.copy(c.p).applyMatrix4(c.m.matrixWorld);
        const n = this._n.copy(c.n).applyMatrix3(m3).normalize();
        one(w.x, w.y, w.z, n.x, n.y, n.z, c.id, 1);
      }
    } else if (ape.joint) {
      const j = ape.joint('crystal', new THREE.Vector3());
      const toCam = new THREE.Vector3().copy(C).sub(j).normalize();
      for (let i = 0; i < 24; i++) {
        const a = ih(i, 3, 911) * Math.PI * 2, b = (ih(i, 4, 911) - 0.3) * 2.2, rr = 1.2 + 2.6 * ih(i, 5, 911);
        const o = this._h.set(Math.cos(a) * Math.cos(b), Math.sin(b) + 0.6, Math.sin(a) * Math.cos(b)).normalize();
        o.addScaledVector(toCam, 0.8).normalize();
        one(j.x + o.x * rr, j.y + o.y * rr, j.z + o.z * rr, undefined, undefined, undefined, 5000 + i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- 4: metal edges on the debris
  metalEdges(tq, t, S) {
    const deb = this.debris;
    if (!deb || !this.metal.length || deb.root?.visible === false) return;
    const C = this.cam.position, L = this.sun;
    // the golden aura is a second light while it burns (from the ape's chest)
    let aura = null, auraK = 0;
    if (S.power > 0.12 && !(S.hit > 0.3)) {
      const ape = this.ctx.get('ape');
      if (ape?.joint) { aura = ape.joint('chest', new THREE.Vector3()); auraK = smooth(0.12, 0.6, S.power); }
    }
    const m3 = this._m3, tanHalf = Math.tan(this.cam.fov * DEG / 2);
    let last = null;
    for (const c of this.metal) {
      if (c.item.pivot && !c.item.pivot.visible) continue;
      const per = 0.5 + 0.7 * ih(c.id, 1, 401);
      const x0 = tq / per + ih(c.id, 2, 401), cyc = Math.floor(x0), age = (x0 - cyc) * per;
      const dur = (2 + Math.floor(ih(c.id, cyc, 403) * 3)) * DRAW;
      if (age >= dur) continue;
      if (c.m !== last) { c.m.updateWorldMatrix(true, false); m3.getNormalMatrix(c.m.matrixWorld); last = c.m; }
      const w = this._w.copy(c.p).applyMatrix4(c.m.matrixWorld);
      const d = this.onScreen(w.x, w.y, w.z); if (!d) continue;
      const n = this._n.copy(c.n).applyMatrix3(m3).normalize();
      const vx = (C.x - w.x) / d, vy = (C.y - w.y) / d, vz = (C.z - w.z) / d;
      if (n.x * vx + n.y * vy + n.z * vz < 0.05) continue;
      const sp = (lx, ly, lz) => { const hx = vx + lx, hy = vy + ly, hz = vz + lz, hl = Math.hypot(hx, hy, hz); return Math.pow(Math.max(0, (n.x * hx + n.y * hy + n.z * hz) / hl), 22); };
      let ws = sp(L.x, L.y, L.z), gold = 0;
      if (aura) {
        const ax = aura.x - w.x, ay = aura.y - w.y, az = aura.z - w.z, al = Math.hypot(ax, ay, az);
        const wa = sp(ax / al, ay / al, az / al) * auraK * 1.2;
        if (wa > ws) { gold = 1; ws = wa; }
      }
      if (ih(c.id, cyc, 405) > ws * 2.2) continue;
      const e = env(age / dur), r1 = ih(c.id, cyc, 407), r2 = ih(c.id, cyc, 409);
      const big = r2 < 0.18;
      const size = (big ? lerp(0.015, 0.024, r1) : lerp(0.006, 0.012, r1)) * (0.75 + 0.25 * e) * clamp(Math.pow(40 / d, 0.3), 0.6, 1.5);
      const pull = clamp((0.5 + size * 2 * tanHalf * d) / d, 0, 0.5);
      const tint = gold ? [1.0, 0.86, 0.5] : [1.0, 0.95, 0.86], glow = gold ? [1.0, 0.7, 0.2] : [1.0, 0.68, 0.42];
      this.emit(w.x, w.y, w.z, size, (r2 - 0.5) * 0.25, pull, big ? 1 : 0, tint[0], tint[1], tint[2], lerp(6, 10, r1) * e, glow[0], glow[1], glow[2], 1.0);
    }
  }

  // ---------------------------------------------------------------- 5: the "ting" at the lizard's eye
  ting(tq, t, S) {
    const t0 = T.glance + 0.06;                      // his eyes land on the lens
    const age = tq - t0;
    if (age < -1e-4 || age > 5 * DRAW) return;
    const liz = this.ctx.get('lizard');
    if (!liz?.joint || liz.root?.visible === false) return;
    const C = this.cam.position;
    const eL = liz.joint('eyeL', new THREE.Vector3()), eR = liz.joint('eyeR', new THREE.Vector3());
    // the eye on the camera's side of his face, nudged to its upper outer corner in screen space
    const head = liz.joint('head', new THREE.Vector3());
    const vis = (e) => { const a = this._v.copy(e).sub(head).normalize(), b = this._h.copy(C).sub(e).normalize(); return a.dot(b); };
    const eye = vis(eL) >= vis(eR) ? eL : eR, other = eye === eL ? eR : eL;
    const d = eye.distanceTo(C);
    const right = this._right, up = this._up;
    const side = Math.sign(this._v.copy(eye).sub(other).dot(right)) || 1;
    const sep = Math.max(eye.distanceTo(other), 2);
    const p = this._w.copy(eye).addScaledVector(right, side * sep * 0.1).addScaledVector(up, sep * 0.12);
    const k = Math.floor(age / DRAW + 1e-4);          // drawing 0..4
    const SC = [0.42, 1.0, 0.86, 0.56, 0.26][k] ?? 0, IN = [1.0, 1.25, 1.0, 0.75, 0.45][k] ?? 0, RO = [0.0, 0.12, 0.24, 0.33, 0.4][k] ?? 0;
    const size = 0.058 * SC;
    const pull = clamp(5 / d, 0, 0.6);
    this.emit(p.x, p.y, p.z, size, RO, pull, 1, 1.0, 0.97, 0.9, 9 * IN, 1.0, 0.86, 0.55, 1.15);
    // two tiny satellites popping a drawing later
    if (k >= 1 && k <= 3) {
      const tanHalf = Math.tan(this.cam.fov * DEG / 2);
      const wpf = 2 * tanHalf * d;                   // metres per frame height at the eye
      const sat = [[0.034, 0.03, 0.42, 0.0], [-0.03, 0.04, 0.3, 0.5]];
      sat.forEach(([ox, oy, sz, ro], i) => {
        if (k === 3 && i === 1) return;
        const q = this._h.copy(p).addScaledVector(right, side * ox * wpf).addScaledVector(up, oy * wpf);
        const sk = [0, 1.0, 0.75, 0.4][k];
        this.emit(q.x, q.y, q.z, 0.022 * sz / 0.42 * sk, ro + k * 0.2, pull, 0, 1.0, 0.95, 0.85, 7 * sk, 1.0, 0.82, 0.5, 1.0);
      });
    }
  }

  update(t, S) {
    if (!this.metal) this.prepare();
    this.n = 0;
    const cam = this.cam = this.ctx.camera;
    this.U.uAspect.value = this.ctx.W / this.ctx.H; this.U.uResY.value = this.ctx.H;
    const fr = Math.round(t * FPS), tq = Math.floor(fr / 2) * DRAW;     // on twos: every sub-frame of a frame shares one drawing
    cam.updateMatrixWorld();
    this._pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    cam.getWorldDirection(this._fwd);
    this._right.setFromMatrixColumn(cam.matrixWorld, 0).normalize();
    this._up.setFromMatrixColumn(cam.matrixWorld, 1).normalize();
    const Lt = S.light ?? {};
    this.sun.copy(Lt.sunDir ?? new THREE.Vector3(-0.22, 0.035, -1)).normalize();
    this.az.set(this.sun.x, this.sun.z).normalize();
    this.fogD = this.ctx.scene.fog?.density ?? Lt.fogDensity ?? 0.00085;
    const sc = Lt.sunColor ?? new THREE.Color(1, 0.58, 0.34);
    const glowSun = [sc.r, sc.g * 1.05, sc.b * 1.05];

    // 1. the sea's glitter path
    const HB = LAYOUT.harbor, SH = LAYOUT.beach.z0;
    this.surface(tq, {
      y: SEA, sigma: 0.27, sigmaCore: 0.12, coreCut: 0.92, coreHero: 0.3, rho: 15000, kappa: 0.05, c0: 0.25, levels: 12, dMin: 6, dMax: 3600, dRef: 250, salt: 17,
      mask: (x, z) => z < SH - 2 || (x > HB.x0 + 10 && x < HB.x1 - 10 && z > HB.z0 + 10 && z < HB.z1 - 12),
      period: [0.55, 1.5], on: [3 * DRAW, 5 * DRAW], size: [0.0045, 0.0115], hero: 0.05, inten: [6, 11],
      tint: [1.0, 0.92, 0.76], glow: glowSun, glowAmt: 0.9, fogK: 1,
    });
    // 2. the wet lane in shot A
    if (S.shot === 'A') {
      const St = LAYOUT.street;
      this.surface(tq, {
        y: ROAD_Y, sigma: 0.24, rho: 420, kappa: 0.06, c0: 0.06, levels: 8, dMin: 2.5, dMax: 260, dRef: 20, salt: 29, near: [4, 16],
        mask: (x, z) => Math.abs(x - St.x) < St.width / 2 - 0.25 && z > St.z0 && z < St.z1,
        period: [0.6, 1.6], on: [2 * DRAW, 4 * DRAW], size: [0.0022, 0.0068], hero: 0.05, inten: [2.5, 6],
        tint: [1.0, 0.9, 0.88], glow: [0.95, 0.62, 0.62], glowAmt: 0.7, fogK: 1,
      });
    }
    // 3. crystal, 4. metal, 5. the eye ting
    this.crystal(tq, t, S);
    this.metalEdges(tq, t, S);
    this.ting(tq, t, S);

    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of [this.aPos, this.aA, this.aCol, this.aGlow]) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, Math.max(1, this.n) * a.itemSize); a.needsUpdate = true; }
  }
}