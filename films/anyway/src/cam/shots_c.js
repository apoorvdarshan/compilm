// cam_c — take C of the camera plan: "…anyway" as FOUND FOOTAGE.
// The trailer's epic grammar, re-shot by the people who happened to be there:
//   A  a phone held up in the lane, walking toward the giant; it stops and whips up after the meteor (lens breathing = autofocus hunt)
//   B  a TV crew's long lens on a rooftop: creeping zoom, focus breathing, two crash zooms on the ape's face (3.3, 3.85)
//   C1 a reporter on the plaza, low and heroic — the aura's shockwave (5.0) knocks the camera to the ground, dutch, still rolling;
//      when the dust swallows the plaza (5.9) a jump cut to the crew's second camera up on a roof
//   C2 the news helicopter orbiting the scream, banking, rotor buzz; the sun slides behind his head as the hair goes gold (8.4)
//   C3 the helicopter's wide over the whole city, zooming out… and the bored lizard drifts in at the edge of frame
//   D  a crooked CCTV camera on a rooftop, locked off: the lizard glances straight into it, the tail whips, the camera rattles
//   E  a phone on the shore tracking the ape out to sea, settling on the sunset; the house thumps down upside down in front of it
//   F  then, for "…anyway.", one perfectly composed, perfectly still close-up, the low sun glowing beside his head
//   G  a calm locked wide of the sunset bay for the end card
// camera(t, S) -> { pos, look, fov, roll, near, far, shadow }. A pure function of film time t (and S): every wobble is seeded
// noise of t, character positions are read from the rigs posed at t (never from a previous frame).
import * as THREE from 'three';
import { T, LAYOUT, apeFlight, smooth, lerp, inv, hash, easeOutBack } from '../story.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const arr = (v) => [v.x, v.y, v.z];
const sm = smooth;
// a decaying wobble that starts at t0 (focus hunts, recoil)
const osc = (t, t0, k, f) => (t > t0 ? Math.exp(-(t - t0) * k) * Math.sin(2 * Math.PI * f * (t - t0)) : 0);

// smooth seeded value noise in [-1, 1], and a few octaves of it (deterministic, no Math.random)
function vn(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); const a = hash(i * 0.7311 + s * 19.19), b = hash((i + 1) * 0.7311 + s * 19.19); return (a + (b - a) * u) * 2 - 1; }
function fbm(x, s, o = 3) { let sum = 0, amp = 1, n = 0, f = 1; for (let k = 0; k < o; k++) { sum += amp * vn(x * f + k * 3.7, s + k * 7.31); n += amp; amp *= 0.5; f *= 2.07; } return sum / n; }

// the meteor's dive (same law as fx/meteor.js): from the crystal back along MDIR, d(tau) = 190 tau + 40 tau^2
const MDIR = new THREE.Vector3(-0.207, 0.773, -0.599).normalize();
const mDist = (t) => { const tau = Math.max(T.impact - t, 0); return 190 * tau + 40 * tau * tau; };
// the anime crash zoom: 0 before t0, slams to 1 in ~0.1 s with an overshoot
const punch = (t, t0, d = 0.1) => { const u = inv(t0, t0 + d, t); return u <= 0 ? 0 : easeOutBack(u, 2.6); };

// turn pos->look by small yaw / pitch angles (radians) around the camera's own axes
function aim(pos, look, yaw, pitch) {
  const f = look.clone().sub(pos); const d = f.length(); f.divideScalar(d);
  const r = V().crossVectors(f, UP).normalize(), u = V().crossVectors(r, f);
  return pos.clone().addScaledVector(f, d).addScaledVector(r, Math.tan(yaw) * d).addScaledVector(u, Math.tan(pitch) * d);
}
const dirYP = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

export default class CamC {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = null;
    this._ciCache = null;
  }

  get aspect() { return this.ctx.W / this.ctx.H; }
  // shots are designed for 9:16; wider frames get a narrower vertical lens so the subject keeps its size
  fa(fovP) { const A = this.aspect; if (A <= 0.5626) return fovP; const k = Math.pow(0.5625 / A, 0.42); return (2 * Math.atan(Math.tan((fovP * DEG) / 2) * k)) / DEG; }
  // horizontal screen positions designed for 9:16 pulled toward the centre on wider frames
  sx(x) { const A = this.aspect; return A <= 0.5626 ? x : x * Math.pow(0.5625 / A, 0.55); }

  // ---- characters, posed at t (never a previous frame) --------------------------------------------------------------
  ape(t, S) { const a = this.ctx.get('ape'); try { a?.update?.(t, S); } catch (e) { /* stand-in */ } return a; }
  jointOr(ch, name, fallback, maxDev = 30) {
    try { const v = ch?.joint?.(name, V()); if (v && Number.isFinite(v.x + v.y + v.z) && v.distanceTo(fallback) < maxDev) return v; } catch (e) { /* missing joint */ }
    return fallback.clone();
  }
  // the lizard turns its head toward the camera on the glance / "anyway", so pose it with THIS frame's camera position
  lizard(t, S, camPos) {
    const l = this.ctx.get('lizard');
    const cp = this.ctx.camera.position, keep = cp.clone();
    cp.copy(camPos); this.ctx.camera.updateMatrixWorld();
    try { l?.update?.(t, S); } catch (e) { /* stand-in */ }
    return { l, restore: () => cp.copy(keep) };
  }
  // where the meteor strikes: the crystal as posed at the moment of impact (constant; same rule as fx/meteor.js)
  ci() {
    if (this._ciCache) return this._ciCache;
    const met = this.ctx.get('meteor');
    if (met?.Ci?.isVector3) return (this._ciCache = met.Ci.clone());
    let c = V(LAYOUT.crystal[0], LAYOUT.crystal[1], LAYOUT.crystal[2] + 3);
    try { const a = this.ctx.get('ape'); if (a) { a.update?.(T.impact, this.ctx.ST.state(T.impact)); c = this.jointOr(a, 'crystal', c, 20); } } catch (e) { /* layout */ }
    return (this._ciCache = c);
  }

  // ---- operators ------------------------------------------------------------------------------------------------------
  // handheld: slow drift + breathing + a little high-frequency tremor (degrees of amplitude)
  hand(t, amp, rate, seed) {
    const y = fbm(t * rate, seed) * 0.8 + vn(t * rate * 5.3, seed + 3) * 0.2;
    const p = fbm(t * rate * 1.13, seed + 11) * 0.8 + vn(t * rate * 6.1, seed + 13) * 0.2 + 0.25 * Math.sin(t * 2 * Math.PI * 0.28 + seed);
    const r = fbm(t * rate * 0.8, seed + 23);
    return { yaw: y * amp * DEG, pitch: p * amp * 0.75 * DEG, roll: r * amp * 0.7 * DEG };
  }
  // the story's shake (metres of jitter at 100 m) as an angular rattle
  shk(t, S, gain) {
    const a = (S.shake / 100) * gain;
    return { yaw: fbm(t * 15, 101, 2) * a, pitch: fbm(t * 16.7, 202, 2) * a, roll: fbm(t * 12.3, 303, 2) * a * 0.6 };
  }
  // put P1 at ndc (x1, y1) and P2 at ndc x = x2: returns the look point and the vertical fov (degrees)
  solveTwo(pos, P1, x1, y1, P2, x2) {
    const A = this.aspect;
    const m = P1.clone().add(P2).multiplyScalar(0.5).sub(pos);
    let yaw = Math.atan2(m.x, -m.z), pitch = Math.atan2(m.y, Math.hypot(m.x, m.z)), th = Math.tan(30 * DEG);
    const tc = (P, f, r, u) => { const d = P.clone().sub(pos); const z = d.dot(f); return [d.dot(r) / z, d.dot(u) / z]; };
    for (let i = 0; i < 10; i++) {
      const f = dirYP(yaw, pitch), r = V().crossVectors(f, UP).normalize(), u = V().crossVectors(r, f);
      const [a1, b1] = tc(P1, f, r, u), [a2] = tc(P2, f, r, u);
      th = Math.max(0.05, (a2 - a1) / ((x2 - x1) * A));
      yaw += Math.atan(a1) - Math.atan(x1 * A * th);
      pitch += Math.atan(b1) - Math.atan(y1 * th);
    }
    return { look: pos.clone().addScaledVector(dirYP(yaw, pitch), 100), fov: (2 * Math.atan(th)) / DEG };
  }

  update() { /* the film reads camera(t, S) */ }

  camera(t, S) {
    const f = this[S.shot] ?? this.G;
    const c = f.call(this, t, S);
    return {
      pos: arr(c.pos), look: arr(c.look), fov: c.fov, roll: c.roll ?? 0,
      near: c.near ?? 0.1, far: c.far ?? 30000,
      shadow: { center: c.shadow[0], radius: c.shadow[1] },
    };
  }
  // compose: handheld + story shake on top of a framing
  out(pos, look, fov, roll, hh, sk, extra = {}) {
    const yaw = (hh?.yaw ?? 0) + (sk?.yaw ?? 0) + (extra.yaw ?? 0), pitch = (hh?.pitch ?? 0) + (sk?.pitch ?? 0) + (extra.pitch ?? 0);
    return { pos, look: aim(pos, look, yaw, pitch), fov, roll: roll + (hh?.roll ?? 0) + (sk?.roll ?? 0) };
  }

  // ---- A 0.0–2.6: a phone in the lane --------------------------------------------------------------------------------
  A(t, S) {
    const tStop = 0.7, tau = 0.2;                                     // walking up the lane until he sees it
    const walked = t < tStop ? t : tStop + tau * (1 - Math.exp(-(t - tStop) / tau));
    const spd = t < tStop ? 1 : Math.exp(-(t - tStop) / tau);
    const step = Math.PI * 1.85 * t;
    const pos = V(-9.2 + 0.05 * spd * Math.sin(step) + 0.03 * fbm(t * 0.6, 1),
      1.5 - 0.035 * spd * Math.abs(Math.cos(step)) + 0.015 * fbm(t * 0.8, 2), 236 - 1.3 * walked);
    // aim: the far end of the lane with the giant in it -> the meteor (followed a beat late) -> the struck shoulder
    const Ci = this.ci();
    const lane = V(-3.5, 17, 30);
    const met = Ci.clone().addScaledVector(MDIR, mDist(t - 0.14));
    const look = lane.clone().lerp(met, sm(0.62, 1.05, t)).lerp(Ci.clone().add(V(5, -5, 0)), sm(1.9, 2.4, t));
    // phone zoom: two pinch-zoom steps once he's on it, a flinch back out at the hit; every step makes the lens breathe
    let fov = 68 - 7 * sm(1.12, 1.19, t) - 6 * sm(1.36, 1.43, t) + 9 * sm(2.19, 2.3, t);
    fov += 1.3 * osc(t, 0.0, 4, 2.6) + 1.2 * osc(t, 1.19, 6, 4.2) + 1.0 * osc(t, 1.43, 6, 4.6) + 1.6 * osc(t, 2.3, 5, 3.4);
    const hh = this.hand(t, 0.6 + 0.5 * spd, 1.7, 10);
    const kick = osc(t, T.impact, 6, 2.2);                           // the flinch
    hh.roll += 0.9 * DEG * spd * Math.sin(step * 0.5) + 4 * DEG * kick;
    return { ...this.out(pos, look, this.fa(fov), 0, hh, this.shk(t, S, 1.0), { pitch: 4.5 * DEG * kick, yaw: -2.5 * DEG * kick }),
      near: 0.08, shadow: [[-8, 26, 150], 80] };
  }

  // ---- B 2.6–4.4: the TV crew's long lens ----------------------------------------------------------------------------
  B(t, S) {
    const ape = this.ape(t, S);
    const eL = this.jointOr(ape, 'eyeL', V(-5, 48.9, 40.6), 12), eR = this.jointOr(ape, 'eyeR', V(2.5, 48.9, 40.6), 12);
    const cr = this.jointOr(ape, 'crystal', V(-12.3, 49.8, 36.5), 12);
    const eyes = eL.clone().add(eR).multiplyScalar(0.5);
    const pos = V(-38 + 1.0 * fbm(t * 0.3, 21), 37 + 0.5 * fbm(t * 0.27, 22), 210);
    const p1 = punch(t, T.zoom1), p2 = punch(t, T.zoom2);
    const wide = eyes.clone().lerp(cr, 0.3).add(V(1.5, -4, 0));           // face + the glowing shoulder + the veins
    const look = wide.lerp(eyes.clone().add(V(0, -1.8, 0)), p1).lerp(eyes.clone().add(V(0, -0.4, 0)), p2);
    const dist = pos.distanceTo(look);
    const ext = lerp(lerp(lerp(56, 50, sm(2.6, 3.28, t)), 30, p1), 18, p2);   // vertical extent (m) at 9:16
    let fov = (2 * Math.atan(ext / 2 / dist)) / DEG;
    fov *= 1 + 0.035 * osc(t, 2.6, 3.5, 2.8) + 0.05 * osc(t, T.zoom1 + 0.1, 6, 4.4) + 0.05 * osc(t, T.zoom2 + 0.1, 6, 4.8);
    const hh = this.hand(t, 0.07, 2.4, 30);
    const jolt = osc(t, T.zoom1, 14, 6) + osc(t, T.zoom2, 14, 6);           // the punches rattle the tripod head
    return { ...this.out(pos, look, this.fa(fov), 0, hh, this.shk(t, S, 0.25), { pitch: 0.25 * DEG * jolt, yaw: 0.12 * DEG * jolt }),
      near: 2, shadow: [arr(eyes.clone().lerp(cr, 0.4)), 32] };
  }

  // ---- C1 4.4–7.2: the reporter on the plaza, knocked flat by the aura ----------------------------------------------
  C1(t, S) {
    if (t >= 5.9 + 1 / 60) {
      // the dust storm swallows the plaza: jump cut (on a frame boundary) to the crew's second camera up on a roof,
      // shooting over the dust as the cars and rocks start to float
      const pos = V(-18 + 0.08 * fbm(t * 0.6, 44), 38 + 0.05 * fbm(t * 0.8, 45), 148);
      const look = V(-2, 40 + 5 * sm(5.9, 7.2, t), 30);
      const hh = this.hand(t, 0.45, 1.3, 46);
      return { ...this.out(pos, look, this.fa(lerp(50, 47, sm(5.9, 7.2, t))), -1.5 * DEG, hh, this.shk(t, S, 1.1)), shadow: [[0, 30, 50], 95] };
    }
    const k = t - T.auraIgnite;
    const knock = k > 0 ? 1 - Math.exp(-k * 10) : 0;                         // thrown back and down
    const bounce = osc(t, T.auraIgnite + 0.06, 6, 3.4);
    const pos = V(-8 + 0.05 * fbm(t * 0.8, 41) - 1.2 * knock, lerp(1.6, 0.45, knock) + 0.18 * bounce + 0.02 * fbm(t * 1.3, 42), 76 + 0.5 * (t - 4.4) + 3.2 * knock);
    const look = V(-2, lerp(33, 39, sm(4.4, 5.3, t)) + 5 * sm(5.6, 7.2, t), 30);
    const hh = this.hand(t, lerp(0.4, 0.75, knock), 1.5, 40);
    const fov = lerp(64, 78, sm(T.auraIgnite, T.auraIgnite + 0.12, t));
    return { ...this.out(pos, look, this.fa(fov), lerp(0, 7 * DEG, knock) + 6 * DEG * bounce, hh, this.shk(t, S, 1.1), { pitch: 7 * DEG * bounce }),
      near: 0.08, shadow: [[0, 30, 50], 95] };
  }

  // ---- C2 7.2–9.4: the news helicopter orbiting the scream ----------------------------------------------------------
  C2(t, S) {
    // the sun (12.4° west of -z) passes right behind his head at the gold flash
    const th = (12.4 + 21 * (t - T.gold)) * DEG;
    const R = 130 - 8 * sm(7.2, 9.4, t);
    const pos = V(R * Math.sin(th), 58 + 1.5 * Math.sin(t * 0.9) + 0.6 * fbm(t * 0.5, 51), 30 + R * Math.cos(th));
    const look = V(0, 47 + 7 * S.gold, 30);
    const buzz = { yaw: (0.1 * vn(t * 9, 52) + 0.5 * fbm(t * 0.45, 53)) * DEG, pitch: (0.1 * vn(t * 10.3, 54) + 0.4 * fbm(t * 0.5, 55)) * DEG, roll: 0.5 * fbm(t * 0.4, 56) * DEG };
    const fov = 30 + 7 * sm(T.gold, T.gold + 0.25, t) * (1 - 0.4 * sm(T.gold + 0.4, 9.4, t)) + 2.5 * osc(t, T.gold, 5, 2);
    return { ...this.out(pos, look, this.fa(fov), -6.5 * DEG, buzz, this.shk(t, S, 2.2)), shadow: [[0, 45, 30], 75] };
  }

  // ---- C3 9.4–12.0: the helicopter's wide over the city; the zoom-out finds the lizard at the edge ----------------------
  C3(t, S) {
    const u = sm(9.4, 12.0, t);
    const pos = V(-44 + 12 * u + 1.2 * fbm(t * 0.4, 61), 104 - 4 * u + 1.0 * fbm(t * 0.35, 62), 206 - 8 * u);
    const zr = sm(9.5, 10.8, t);                                              // zooming out…
    const apeC = V(0, 33, 30), liz = V(62, 57, 80);
    const { look, fov } = this.solveTwo(pos, apeC, this.sx(lerp(0.02, -0.16, zr)), lerp(0.02, -0.06, zr), liz, this.sx(lerp(1.3, 0.8, zr)));
    const buzz = { yaw: (0.06 * vn(t * 9, 63) + 0.3 * fbm(t * 0.4, 64)) * DEG, pitch: (0.06 * vn(t * 10.3, 65) + 0.25 * fbm(t * 0.45, 66)) * DEG, roll: 0.4 * fbm(t * 0.35, 67) * DEG };
    return { ...this.out(pos, look, fov, -2.5 * DEG, buzz, this.shk(t, S, 0.7)), shadow: [[25, 30, 80], 150] };
  }

  // ---- D 12.0–13.0: CCTV on a rooftop, locked off --------------------------------------------------------------------
  D(t, S) {
    const pos = V(98, 66, 152);
    const look = V(36, 32, 58);
    const sk = this.shk(t, S, 0.9);
    const rattle = osc(t, T.hit, 9, 7.5);
    return { ...this.out(pos, look, this.fa(70), 2.2 * DEG, null, sk, { pitch: 0.8 * DEG * rattle }), shadow: [[36, 30, 60], 95] };
  }

  // ---- E 13.0–16.0: the ape leaves. Two phones, one jump cut (at 14.15, a frame boundary) -----------------------------
  E(t, S) {
    if (t < 14.15) {
      // E1: someone on the promenade, phone up, tracking the ape tumbling out over the sea (clear sky, the dust is behind)
      const pos = V(56 + 0.05 * fbm(t * 0.7, 71), 2.0 + 0.03 * fbm(t * 0.9, 72), 16);
      const ua = Math.max(0, inv(T.hit, T.splash, t - 0.1));
      const fp = apeFlight(Math.min(1, ua)).pos;
      const track = V(fp[0], fp[1] + 14, fp[2]);                              // keep him in the upper half
      const fov = lerp(60, 40, sm(13.15, 13.95, t)) + 1.2 * osc(t, 13.95, 6, 4.4) + 1.4 * osc(t, 13.0, 5, 3);
      const hh = this.hand(t, 0.85, 1.8, 70);
      return { ...this.out(pos, track, this.fa(fov), 0, hh, this.shk(t, S, 1.0)), near: 0.1, shadow: [[60, 10, -40], 120] };
    }
    // E2: from a balcony behind the plaza: the sunset, the twinkle and the splash on the horizon — and the house slams
    // down upside down right in front of the lens (T.landed)
    const pos = V(-44 + 0.04 * fbm(t * 0.7, 73), 16 + 0.03 * fbm(t * 0.9, 74), 104);
    const look = pos.clone().addScaledVector(dirYP(8 * DEG, -8 * DEG), 300);
    const hh = this.hand(t, 0.4, 1.4, 75);
    const thump = osc(t, T.landed, 8, 5.5);
    return { ...this.out(pos, look, this.fa(74), 0, hh, this.shk(t, S, 1.0), { pitch: -1.6 * DEG * thump, yaw: 0.5 * DEG * thump }),
      shadow: [[-30, 8, 70], 70] };
  }

  // ---- F 16.0–19.4: the composed close-up for "…anyway." -----------------------------------------------------------
  F(t, S) {
    const anchor = V(61.8, 55.8, 85.6);                                       // his eyes, standing
    const a = -7.2 * DEG;                                                     // the low sun sits ~5° left of his head
    const dcf = V(Math.sin(a), 0, -Math.cos(a));
    const dist = lerp(118, 90, sm(16.0, 18.7, t));                           // a slow, steady push on a long lens
    const ext = 2 * dist * Math.tan(10 * DEG);
    const pos = anchor.clone().addScaledVector(dcf, -dist).add(V(0, -5, 0));
    const L = this.lizard(t, S, pos);
    const eyesLive = this.jointOr(L.l, 'eyeL', anchor, 25).add(this.jointOr(L.l, 'eyeR', anchor, 25)).multiplyScalar(0.5);
    L.restore();
    const look = anchor.clone().lerp(eyesLive, 0.55 + 0.25 * sm(18.4, 19.4, t)).add(V(0, -0.17 * ext, 0));
    const fl = { yaw: 0.025 * fbm(t * 0.3, 81) * DEG, pitch: 0.02 * fbm(t * 0.33, 82) * DEG, roll: 0 };
    return { ...this.out(pos, look, this.fa(20), 0, fl, null), shadow: [arr(anchor.clone().add(V(0, -12, -4))), 42] };
  }

  // ---- G 19.4–21.0: calm wide for the end card -------------------------------------------------------------------------
  G(t, S) {
    const u = inv(19.4, 21.0, t);
    const pos = V(30, 42 + 1.0 * u, 252 - 3 * u);
    const look = V(30, 27, -300);
    return { ...this.out(pos, look, this.fa(62), 0, null, null), shadow: [[40, 20, 110], 200] };
  }
}