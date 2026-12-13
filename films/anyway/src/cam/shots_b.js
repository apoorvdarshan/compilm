// cam_b — DIRECTION B: the bolder, punchier camera plan for "…anyway".
//   A  eye-level handheld up the lane, tilting up to ride the meteor down onto the ape's shoulder (a flinch at impact)
//   B  telephoto on the crystal, tilt up the veins, a DOLLY-ZOOM (vertigo) on the face as the eyes go white (3.25),
//      then two anime CRASH ZOOMS (3.3 face, 3.85 eye)
//   C1 low heroic wide from the plaza floor, ape centred, kicked back by the aura burst (5.0), slow push + dutch
//   C2 close orbit with heavy shake that WHIPS 270° round him through the gold flash (8.4) and settles on the new look
//   C3 ultra-wide from mid-air over the city; a slow creeping push toward the bored lizard at the frame edge
//   D  medium low angle on the lizard (he glances into the lens), WHIP-PAN riding the tail into the hit (12.6)
//   E  LOCKED-OFF static wide out to sea: the tiny twinkle, the distant splash, the house thudding down in front
//   F  slow deadpan push on the lizard for "…anyway.", he turns and wanders out of frame
//   G  calm wide sunset over the bay for the end card
// Everything is a pure function of (t, S): no state between frames (frames render out of order, sub-frames go back).
import * as THREE from 'three';
import { T, LAYOUT, clamp, lerp, hash, apeFlight, state as storyState } from '../story.js';

const D2R = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sat = (x) => clamp(x, 0, 1);
const ss = (a, b, x) => { const u = sat((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const s5 = (a, b, x) => { const u = sat((x - a) / (b - a)); return u * u * u * (u * (u * 6 - 15) + 10); };
const pulse = (dt, k) => (dt >= 0 ? Math.exp(-dt * k) : 0);
const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const lerpAng = (a, b, w) => a + wrapPi(b - a) * w;
// anime crash-zoom: snaps 0 -> 1 in `dur` seconds with a little overshoot, then settles
const punch = (t, t0, dur = 0.075) => {
  if (t <= t0) return 0;
  const u = (t - t0) / dur;
  if (u < 1) { const e = 1 - Math.pow(1 - u, 3); return e * 1.07; }
  return 1 + 0.07 * Math.exp(-(u - 1) * 2.2) * Math.cos((u - 1) * 2.4);
};
// smooth deterministic noise in [-1, 1]
function vnoise(x, seed) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i * 1.37 + seed * 97.13), hash((i + 1) * 1.37 + seed * 97.13), u) * 2 - 1;
}
const fbm = (x, seed) => 0.6 * vnoise(x, seed) + 0.28 * vnoise(x * 2.11 + 3.1, seed + 11) + 0.12 * vnoise(x * 4.37 + 7.7, seed + 23);

// yaw = atan2(x, z) (yaw grows toward screen-left for an upright camera), pitch = asin(y)
const dirYP = (yaw, pitch, out = V()) => { const c = Math.cos(pitch); return out.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); };
const ypOf = (d) => { const l = d.length() || 1; return [Math.atan2(d.x, d.z), Math.asin(clamp(d.y / l, -1, 1))]; };

export default class CamB {
  constructor(ctx) {
    this.ctx = ctx;
    this.aspect = ctx.W / ctx.H;
    this.wk = sat((this.aspect - 0.5625) / (1.7778 - 0.5625));     // 0 = 9:16 portrait .. 1 = 16:9
    this._v = V(); this._w = V();
    // the meteor's path (same physics as fx/meteor.js) so shot A can ride it even if that module is off
    this.mDir = V(-0.207, 0.773, -0.599).normalize();
    this.Ci = V(LAYOUT.crystal[0], LAYOUT.crystal[1], LAYOUT.crystal[2] + 3);
    // rest proportions of whichever ape / lizard is loaded (posed at a calm moment, camera-independent)
    this.apeFace = V(0, 52, 38); this.apeEyeDist = 6.5; this.lizEyeDist = 7; this.lizHeadRest = V(62, 58, 78); this.lizRootRest = V(...LAYOUT.lizard);
    try {
      const ape = ctx.get('ape');
      if (ape) {
        ape.update?.(T.impact, storyState(T.impact)); ape.joint('crystal', this.Ci);
        ape.update?.(1.0, storyState(1.0));
        const eL = ape.joint('eyeL', V()), eR = ape.joint('eyeR', V());
        if (Number.isFinite(eL.x) && eL.distanceTo(eR) > 0.5) { this.apeFace.copy(eL).add(eR).multiplyScalar(0.5); this.apeEyeDist = eL.distanceTo(eR); }
      }
    } catch (e) { console.log('[cam_b] ape calibration failed: ' + e.message); }
    try {
      const liz = ctx.get('lizard');
      if (liz) {
        liz.update?.(10.0, storyState(10.0));
        const h = liz.joint('head', V()), eL = liz.joint('eyeL', V()), eR = liz.joint('eyeR', V());
        const ed = eL.distanceTo(eR); if (ed > 0.3 && ed < 40) this.lizEyeDist = ed;
        if (Number.isFinite(h.x)) this.lizHeadRest.copy(ed > 0.3 ? eL.add(eR).multiplyScalar(0.5) : h);
        if (liz.root) this.lizRootRest.copy(liz.root.position);
      }
    } catch (e) { console.log('[cam_b] lizard calibration failed: ' + e.message); }
    console.warn(`[cam_b] liz eyes ${this.lizEyeDist.toFixed(1)} m; ape face ${this.apeFace.toArray().map((v) => v.toFixed(1))} eyes ${this.apeEyeDist.toFixed(1)} m; lizard eyes ${this.lizHeadRest.toArray().map((v) => v.toFixed(1))}`);
    this.root = null;
  }

  // ------------------------------------------------------------------ helpers
  fov(p, k = 0.78) { return 2 * Math.atan(Math.tan(p * D2R / 2) * lerp(1, k, this.wk)) / D2R; }       // portrait fov -> this aspect
  // frame height (m at the subject) that holds a subject W wide and H tall at this aspect
  fit(W, H) { return Math.max(W / this.aspect, H); }
  fovFor(heightAtD, d) { return 2 * Math.atan(heightAtD / 2 / Math.max(d, 0.1)) / D2R; }
  // a look point that puts `subject` at NDC (sx, sy) for a camera at pos with vertical fov (deg)
  lookFor(pos, subject, sx, sy, fovDeg) {
    const [yaw, pitch] = ypOf(this._v.copy(subject).sub(pos));
    const tv = Math.tan(fovDeg * D2R / 2), th = tv * this.aspect;
    return pos.clone().add(dirYP(yaw + Math.atan(sx * th), pitch - Math.atan(sy * tv)).multiplyScalar(100));
  }
  joint(who, name, fb) {
    try { const c = this.ctx.get(who); if (c?.joint) { const v = c.joint(name, V()); if (Number.isFinite(v.x) && Number.isFinite(v.y)) return v; } } catch (e) { /* fall back */ }
    return fb.clone();
  }
  // pose the characters at t before reading joints (the film updates modules only after asking for the camera).
  // Only camera-independent data is read back: ape joints (the ape never looks at the lens) and the lizard's ROOT
  // (its head may aim at the camera, so its framing uses its calibrated rest head + root motion instead)
  pose(t, S) {
    for (const n of ['ape', 'lizard']) { try { this.ctx.get(n)?.update?.(t, S); } catch (e) { /* the film reports it */ } }
  }
  meteorHead(t) {
    const tau = Math.max(T.impact - t, 0), d = 190 * tau + 40 * tau * tau;
    return this.Ci.clone().addScaledVector(this.mDir, d);
  }
  apeFaceNow() {
    const eL = this.joint('ape', 'eyeL', this.apeFace), eR = this.joint('ape', 'eyeR', this.apeFace);
    const mid = eL.clone().add(eR).multiplyScalar(0.5);
    const head = this.joint('ape', 'head', this.apeFace.clone().add(V(0, 1, -6)));
    const fwd = mid.clone().sub(head); fwd.y = 0; if (fwd.lengthSq() < 0.5) fwd.set(0, 0, 1); fwd.normalize();
    return { mid, eL, eR, head, fwd };
  }
  lizRoot() {
    const liz = this.ctx.get('lizard');
    return liz?.root ? liz.root.position.clone() : this.lizRootRest.clone();
  }

  // ------------------------------------------------------------------ the shots
  A(t, S) {
    const u = sat(t / 2.6);
    const z = 287 - 13.5 * (1.25 * u - 0.25 * u * u);
    const walk = 1 - ss(1.9, 2.5, t);                                   // the step bob dies as the meteor lands
    const ph = t * 2 * Math.PI * 1.85;
    const pos = V(LAYOUT.street.x - 1.3 - 0.5 * u + 0.035 * Math.sin(ph * 0.5) * walk, 1.6 + 0.028 * Math.sin(ph) * walk - 0.012 * walk, z);
    const fov = this.fov(62, 0.74);
    // look up the lane at the ape, then ride the meteor down onto the shoulder
    const lane = V(-3, 13, 30);
    const m = t < T.impact ? this.meteorHead(t) : this.joint('ape', 'crystal', this.Ci);
    const sy = lerp(0.6, 0.12, ss(1.2, 2.12, t));
    const [y0, p0] = ypOf(lane.clone().sub(pos));
    const [y1, p1] = ypOf(this.lookFor(pos, m, 0, sy, fov).sub(pos));
    const w = ss(0.5, 1.15, t);
    const yaw = lerpAng(y0, y1, 0.55 * w), pitch = lerp(p0, p1, w);
    const look = pos.clone().add(dirYP(yaw, pitch).multiplyScalar(100));
    const flinch = pulse(t - T.impact, 7);
    return { pos, look, fov: fov + 5 * flinch * (1 - pulse(t - T.impact, 40)), roll: 0.004 * Math.sin(ph * 0.5) * walk, hand: 0.35, shakeK: 1.0, near: 0.1,
      shadow: { center: [-10, 4, z - 42], radius: 60 } };
  }

  B(t, S) {
    const f = this.apeFaceNow();
    const cr = this.joint('ape', 'crystal', this.Ci);
    const [fy] = ypOf(f.fwd);
    const p1 = punch(t, T.zoom1), p2 = punch(t, T.zoom2);
    const vert = s5(2.92, 3.29, t);                                     // the dolly-zoom
    const tele = ss(2.6, 2.95, t);
    const e = this.apeEyeDist;
    const Hf0 = lerp(this.fit(5.6 * e, 5.0 * e), this.fit(4.5 * e, 4.4 * e), tele);   // crystal + neck -> the whole head
    const Hf1 = this.fit(2.5 * e, 1.9 * e) * lerp(1, 0.94, ss(3.4, 3.85, t));        // punch 1: the face fills the frame
    const az = lerp(-24, -9, ss(2.6, 3.25, t)) * D2R + lerp(0, -3 * D2R, Math.min(p2, 1));
    const camSide = dirYP(fy + az, 0);
    const near = f.eL.dot(camSide) > f.eR.dot(camSide) ? f.eL : f.eR;   // the eye nearer the lens
    const Hf2 = (this.wk > 0.5 ? this.fit(1.6 * e, 0.7 * e) : this.fit(1.12 * e, 0.8 * e)) * lerp(1, 0.9, ss(3.95, 4.4, t));   // punch 2: the eye (both in 16:9)
    let Hf = lerp(Hf0, Hf1, p1); Hf = lerp(Hf, Hf2, p2);
    let d = lerp(lerp(22 * e, 20.5 * e, tele), 7 * e, vert);
    d = lerp(d, 6.4 * e, ss(T.zoom1, 3.85, t)); d -= 0.35 * e * Math.min(p2, 1) + 0.25 * e * ss(3.9, 4.4, t);
    // where the lens points: crystal + neck first, rising with the veins to the face, then the eye
    let tgt = cr.clone().lerp(f.mid, 0.5).add(V(0, -2, 0)).lerp(f.mid, ss(2.66, 3.05, t));
    tgt = tgt.lerp(this._w.copy(near).lerp(f.mid, this.wk), Math.min(p2, 1));
    const el = lerp(-7, -4, vert) * D2R;
    const pos = tgt.clone().addScaledVector(dirYP(fy + az, el), d);
    const fov = this.fovFor(Hf, d);
    const sy = lerp(lerp(-0.05, 0.1, ss(2.66, 3.05, t)), 0.04, Math.min(p1, 1)) * (1 - Math.min(p2, 1));
    const look = this.lookFor(pos, tgt, 0, sy, fov);
    const roll = lerp(0.03, -0.015, vert) + 0.06 * Math.min(p2, 1);
    return { pos, look, fov: Math.max(4, fov), roll, hand: 0.22, shakeK: 1.25 + 1.2 * ss(3.9, 4.4, t), near: 0.5, shadow: { center: f.mid.toArray(), radius: 45 } };
  }

  C1(t, S) {
    const kick = pulse(t - T.auraIgnite, 5.5);
    const push = ss(4.4, 7.2, t);
    const pos = V(-6 + 2 * push, 2.3 + 1.4 * push, 97 - 8 * push + 3.2 * kick);
    const fov = this.fov(72, 0.8) + 6 * kick;
    const look = this.lookFor(pos, V(0, 29, 30), 0, -0.06, fov);
    const roll = -0.045 * ss(5.0, 7.2, t) + 0.02 * kick;
    return { pos, look, fov, roll, hand: 0.25, shakeK: 1.6, near: 0.3, shadow: { center: [0, 20, 55], radius: 110 } };
  }

  C2(t, S) {
    const f = this.apeFaceNow();
    const chest = this.joint('ape', 'chest', V(0, 36, 36));
    const O = chest.clone().lerp(f.mid, 0.55);
    const sp = s5(8.3, 9.02, t);                                        // the 270° whip
    const v0 = -20 * D2R / 1.1;                                         // slow drift speed (rad/s)
    const th0 = lerp(-50, -28, this.wk) * D2R;
    const th = th0 + v0 * (t - 7.2) - 270 * D2R * sp;
    const bell = Math.sin(Math.PI * sp);
    const R = lerp(94, 84, ss(9.0, 9.4, t)) + 10 * bell;
    const y = lerp(40, 34, ss(9.0, 9.4, t)) + 14 * bell;
    const pos = V(O.x + R * Math.sin(th), y, O.z + R * Math.cos(th));
    const fov = this.fov(lerp(46, 42, ss(9.0, 9.4, t)) + 8 * bell, 0.78);
    const look = this.lookFor(pos, O, 0, lerp(0.0, -0.08, ss(8.9, 9.4, t)), fov);
    const roll = 0.2 * bell + 0.03 * Math.sin(t * 1.3);
    return { pos, look, fov, roll, hand: 0.3, shakeK: 1.9, near: 0.5, shadow: { center: [O.x, 30, O.z], radius: 85 } };
  }

  C3(t, S) {
    const u = ss(9.4, 12.0, t);
    const creep = Math.pow(sat((t - 9.4) / 2.6), 1.5);                  // creeping, gathering pace
    const ape = V(0, 40, 30), liz = this.lizHeadRest.clone().add(V(0, -6, 0));
    const P0 = V(-66, 84, 252);
    const pos = P0.clone().lerp(liz, 0.26 * creep);
    const fov = this.fov(lerp(76, 60, creep), 0.62);
    const M = ape.clone().lerp(liz, lerp(0.16, 0.56, creep));
    const look = this.lookFor(pos, M, 0, -0.2, fov);
    return { pos, look, fov, roll: lerp(0.0, 0.015, u), hand: 0.12, shakeK: 0.7, near: 1, shadow: { center: [31, 20, 60], radius: 190 } };
  }

  D(t, S) {
    const pos = V(-3, 22, 98);
    const head = this.lizRoot().add(this.lizHeadRest).sub(this.lizRootRest);
    const lizC = head.clone().add(V(0, -10, 0));
    const fl = apeFlight(Math.min(1, Math.max(0, S.fly)));
    const apeFly = V(fl.pos[0], fl.pos[1] + 32, fl.pos[2]);
    const apeTgt = t < T.hit ? V(0, 34, 30) : V(0, 34, 30).lerp(apeFly, 0.55 * ss(T.hit + 0.04, 13.0, t));
    const fovL = this.fov(46, 0.8), fovA = this.fov(58, 0.8);
    const [yl, pl] = ypOf(this.lookFor(pos, lizC, -0.05, -0.12, fovL).sub(pos));
    const [ya, pa] = ypOf(this.lookFor(pos, apeTgt.clone().add(V(0, 6, 0)), -0.08, 0.0, fovA).sub(pos));
    // the whip: eases in with the tail, lands hard on contact with a small overshoot
    const wp = sat((t - 12.31) / (T.hit - 0.012 - 12.31));
    let w = Math.pow(wp * wp * (3 - 2 * wp), 1.35);
    if (t > T.hit - 0.012) w = 1 + 0.06 * Math.exp(-(t - T.hit) * 9) * Math.sin(Math.max(0, t - T.hit) * 30);
    const yaw = lerpAng(yl, ya, w), pitch = lerp(pl, pa, w);
    const look = pos.clone().add(dirYP(yaw, pitch).multiplyScalar(100));
    const fov = lerp(fovL, fovA, sat(w)) - 4 * pulse(t - T.hit, 10);
    return { pos, look, fov, roll: 0.02 - 0.05 * Math.sin(Math.PI * sat(w)), hand: 0.18, shakeK: 1.4, near: 0.5, shadow: { center: [31, 25, 55], radius: 95 } };
  }

  E(t, S) {
    // locked off. Only the house thud nudges it.
    const pos = V(-36, 7, 117);
    const fov = this.fov(58, 0.7);
    const house = V(...LAYOUT.house), splash = V(...LAYOUT.splash);
    const [yh] = ypOf(house.clone().sub(pos)), [ys] = ypOf(splash.clone().sub(pos));
    const yaw = lerpAng(yh, ys, 0.52);
    const thud = pulse(t - T.landed, 16);
    const look = pos.clone().add(dirYP(yaw, 6.5 * D2R - 0.006 * thud * Math.cos(Math.max(0, t - T.landed) * 45)).multiplyScalar(100));
    return { pos, look, fov, roll: 0, hand: 0, shakeK: 0, near: 0.5, shadow: { center: [-30, 4, 60], radius: 90 } };
  }

  F(t, S) {
    const headNow = this.lizRoot().add(this.lizHeadRest).sub(this.lizRootRest);
    const head0 = this.lizHeadRest.clone();
    const tgt = head0.clone().lerp(headNow, 0.5);
    const push = ss(16.0, 18.6, t) * 0.85 + 0.15 * sat((t - 16.0) / 3.4);
    const e = this.lizEyeDist;
    const d = lerp(10 * e, 7 * e, push);
    const pos = head0.clone().addScaledVector(dirYP(-8 * D2R, -5 * D2R), d);
    pos.y = Math.max(pos.y, 20);
    const fov = this.fovFor(lerp(this.fit(3.6 * e, 3.2 * e), this.fit(2.6 * e, 2.3 * e), push), d);
    const look = this.lookFor(pos, tgt, 0, 0.1, fov);
    return { pos, look, fov, roll: 0, hand: 0.1, shakeK: 0.5, near: 0.5, shadow: { center: head0.toArray(), radius: 60 } };
  }

  G(t, S) {
    const u = ss(19.4, 21.0, t);
    const pos = V(-70 - 10 * u, 13 + 2 * u, 36);
    const fov = this.fov(52, 0.72);
    const look = pos.clone().add(dirYP(Math.PI + 16 * D2R, 3.5 * D2R).multiplyScalar(100));
    return { pos, look, fov, roll: 0, hand: 0.08, shakeK: 0, near: 1, shadow: { center: [-140, 5, -40], radius: 260 } };
  }

  // ------------------------------------------------------------------ the camera
  camera(t, S) {
    const id = S.shot;
    const fn = (this[id] ?? this.G).bind(this);
    this.pose(t, S);
    const c = fn(t, S);
    // handheld drift + shake (screen-consistent: scaled by the lens)
    const pos = c.pos;
    let [yaw, pitch] = ypOf(c.look.clone().sub(pos));
    const lens = clamp(c.fov / 45, 0.25, 1.3);
    const hand = (c.hand ?? 0) * D2R * lens;
    const seed = { A: 1, B: 2, C1: 3, C2: 4, C3: 5, D: 6, E: 7, F: 8, G: 9 }[id] ?? 1;
    yaw += hand * fbm(t * 0.75, seed * 7 + 1) + hand * 0.35 * fbm(t * 2.1, seed * 7 + 2);
    pitch += hand * 0.8 * fbm(t * 0.7, seed * 7 + 3) + hand * 0.3 * fbm(t * 2.3, seed * 7 + 4);
    let roll = (c.roll ?? 0) + hand * 0.6 * fbm(t * 0.5, seed * 7 + 5);
    const sh = (S.shake ?? 0) * (c.shakeK ?? 1) * 0.01 * lens;        // S.shake: metres at 100 m
    if (sh > 0) {
      yaw += sh * (0.75 * fbm(t * 9.5, seed + 40) + 0.35 * fbm(t * 19, seed + 41));
      pitch += sh * (0.75 * fbm(t * 10.5, seed + 42) + 0.35 * fbm(t * 21, seed + 43));
      roll += sh * 0.5 * fbm(t * 8, seed + 44);
    }
    const look = pos.clone().add(dirYP(yaw, pitch).multiplyScalar(100));
    return { pos: pos.toArray(), look: look.toArray(), fov: c.fov, roll, near: c.near ?? 0.3, far: 30000, shadow: c.shadow };
  }

  update() { /* the film applies camera(t, S) */ }
}