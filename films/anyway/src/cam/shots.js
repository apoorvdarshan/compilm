// …anyway — the cinematography. camera(t, S) is a pure function of film time: no state carried between frames.
// Every shot is composed for the 9:16 frame (1080x1920); other aspects keep the subject by adapting the fov.
// Each shot returns pos / look / fov (vertical, degrees) / roll (radians) / near, plus a sun-shadow box fitted
// to what that shot needs to see crisp (snapped to the shadow-map texel grid so shadows don't crawl).
//   A  street: eye level in the lane, gliding north; tilts up as the meteor comes in, lands on the ape's shoulder
//   B  tight low angle on the ape: crystal -> veins -> white eyes; two anime zoom punches (3.3, 3.85)
//   C1 low heroic wide from the plaza floor, ape centred, slow push-in
//   C2 orbit at 26-36 m up, 56-68 m out, heavy shake, recoil at the gold flash (8.4)
//   C3 ultra-wide from mid-air over the city: the power-up centre, the bored lizard at the right edge
//   D  medium low angle on the lizard: glance at the lens, tail whips out frame-left, whip-pan to the ape at 12.6
//   E  from the plaza edge out to sea: tracks the ape into the sunset, holds for the twinkle and the splash;
//      the upside-down house lands in the foreground
//   F  slow push on the lizard's deadpan face ("…anyway."), holds while he turns away
//   G  calm wide sunset over the bay for the end card
import * as THREE from 'three';
import { T, LAYOUT, APE, LIZARD, apeFlight, clamp, inv, smooth, lerp, keys, hash, light, state } from '../story.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** vertical fov (degrees) of a lens of focal length f on the LONG side of the vertical frame (36 mm film equivalent) */
export const mm = (f) => (2 * Math.atan(18 / f)) / DEG;
const easeInOut = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const easeInOut5 = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };

// ---- deterministic smooth noise (1D gradient noise from story.hash), continuous in t so sub-frames blur correctly
function grad(i, seed) { return hash(i * 0.7310 + seed * 13.171) * 2 - 1; }
function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return 2.2 * (grad(i, seed) * f * (1 - u) + grad(i + 1, seed) * (f - 1) * u);
}
function fbm(x, seed, oct = 3) {
  let s = 0, a = 1, n = 0, fr = 1;
  for (let o = 0; o < oct; o++) { s += a * noise1(x * fr + o * 17.3, seed + o * 31.7); n += a; a *= 0.5; fr *= 2.17; }
  return s / n;
}

// zoom punch: 0 before t0, snaps to 1 in `dur` seconds with an overshoot, settles by ~dur*2.5
function punch(t, t0, dur = 0.075, over = 0.12) {
  if (t < t0) return 0;
  const x = (t - t0) / dur;
  if (x < 1) { const e = 1 - Math.pow(1 - x, 3); return e * (1 + over); }
  return 1 + over * Math.exp(-(x - 1) * 1.6) * Math.cos((x - 1) * 1.9);
}

// sun-shadow box: three.js builds the shadow camera with z = sunDir, x = up × z, y = z × x
const SUN = light(0).sunDir.clone().normalize();
const LX = new THREE.Vector3().crossVectors(UP, SUN).normalize();
const LY = new THREE.Vector3().crossVectors(SUN, LX).normalize();
function shadowBox(points, radius) {
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, w = 0;
  for (const p of points) {
    const u = p.dot(LX), v = p.dot(LY);
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); w += p.dot(SUN);
  }
  w /= points.length;
  const texel = (2 * radius) / 4096;                            // film.js uses a 4096 shadow map
  const uc = Math.round((u0 + u1) / 2 / texel) * texel, vc = Math.round((v0 + v1) / 2 / texel) * texel;
  const c = new THREE.Vector3().addScaledVector(LX, uc).addScaledVector(LY, vc).addScaledVector(SUN, w);
  return { center: [c.x, c.y, c.z], radius };
}
const box = (x0, x1, y0, y1, z0, z1) => [V(x0, y0, z0), V(x1, y0, z0), V(x0, y1, z0), V(x1, y1, z0), V(x0, y0, z1), V(x1, y0, z1), V(x0, y1, z1), V(x1, y1, z1)];

// a direction from yaw (0 = looking toward -z, positive = toward +x / screen-right when facing the sea) and pitch
const dirYP = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const yawOf = (d) => Math.atan2(d.x, -d.z);
const pitchOf = (d) => Math.atan2(d.y, Math.hypot(d.x, d.z));
function slerpDir(a, b, k) {
  const an = a.clone().normalize(), bn = b.clone().normalize();
  const d = clamp(an.dot(bn), -1, 1), om = Math.acos(d);
  if (om < 1e-5) return an;
  const s = Math.sin(om);
  return an.multiplyScalar(Math.sin((1 - k) * om) / s).add(bn.multiplyScalar(Math.sin(k * om) / s));
}

// tan(vfov/2) needed so every point sits inside the frame (composed for 9:16), with the camera rolled by `roll`
function fitTan(pos, look, pts, roll = 0, aspect = 9 / 16) {
  const f = look.clone().sub(pos).normalize();
  const r = new THREE.Vector3().crossVectors(f, UP).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  const c = Math.cos(roll), s = Math.sin(roll);
  let m = 0;
  for (const p of pts) {
    const d = p.clone().sub(pos), z = d.dot(f);
    if (z < 0.5) continue;
    const x0 = d.dot(r) / z, y0 = d.dot(u) / z;
    m = Math.max(m, Math.abs(-s * x0 + c * y0), Math.abs(c * x0 + s * y0) / aspect);
  }
  return m;
}
const fovOfTan = (k) => (2 * Math.atan(k)) / DEG;
// a sampled track { t0, dt, p: [Vector3] }: linear lookup, and a smoothed one (triangle window of half-width w seconds)
function trackLin(tr, t) {
  const f = clamp((t - tr.t0) / tr.dt, 0, tr.p.length - 1.001), i = Math.floor(f);
  return tr.p[i].clone().lerp(tr.p[i + 1], f - i);
}
function trackSmooth(tr, t, w) {
  if (!(w > 0)) return trackLin(tr, t);
  const acc = new THREE.Vector3(); let n = 0;
  for (let k = -6; k <= 6; k++) { const a = 1 - Math.abs(k) / 7; acc.addScaledVector(trackLin(tr, t + (k / 6) * w), a); n += a; }
  return acc.multiplyScalar(1 / n);
}

export default class Cameras {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = null;                                           // the camera module draws nothing
    this.aspect = ctx.W / ctx.H;
    this.measured = false;
    const A = LAYOUT.ape, L = LAYOUT.lizard, h = APE.height, lh = LIZARD.height;
    // rest-pose targets from the story's sizes (replaced by the real characters' joints when they exist)
    this.J = {
      apeHead: V(A[0], h - 7, A[2]), apeEyes: V(A[0], h - 6, A[2] + 7), apeMouth: V(A[0], h - 10, A[2] + 7),
      apeChest: V(A[0], 38, A[2] + 6), apeCrystal: V(-11, 46, A[2] + 3), apeHair: V(A[0], h + 1, A[2]),
      lizHead: V(L[0], lh - 6, L[2] + 6), lizEyes: V(L[0], lh - 4, L[2] + 9), lizMouth: V(L[0], lh - 9, L[2] + 12), lizChest: V(L[0], 38, L[2] + 8),
    };
  }

  // Measure the real characters once (pose them at a reference time, read their joints). The film re-poses every
  // module right after the camera, so this leaves no trace; offsets beyond 12 m are ignored as nonsense.
  measure() {
    this.measured = true;
    const take = (key, v) => { if (v && Number.isFinite(v.x) && v.distanceTo(this.J[key]) < 12) this.J[key].copy(v); };
    const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
    const film = this.ctx.film, savedS = film?.S, cam = this.ctx.camera, savedPos = cam?.position.clone();
    // characters may re-pose themselves to film.S.t inside joint(): point film.S at the time being sampled
    const poseAt = (ch, t) => { const S = state(t); if (film) film.S = S; ch.update?.(t, S); };
    try {
      const ape = this.ctx.get('ape');
      if (ape?.joint) {
        poseAt(ape, 3.3);
        const j = (n) => ape.joint(n, new THREE.Vector3());
        take('apeHead', j('head')); take('apeEyes', mid(j('eyeL'), j('eyeR'))); take('apeMouth', j('mouth'));
        take('apeChest', j('chest')); take('apeCrystal', j('crystal')); take('apeHair', j('hairTop'));
        // the flight (E): his chest from the hit to the splash, as the real character draws it
        const tr = { t0: T.hit, dt: 0.05, p: [] };
        for (let t = T.hit; t <= T.splash + 0.1; t += tr.dt) { poseAt(ape, t); const v = ape.joint('chest', new THREE.Vector3()); if (!Number.isFinite(v.x)) throw new Error('bad'); tr.p.push(v); }
        if (tr.p.length > 4) this.apeTr = tr;
      }
    } catch (e) { /* keep the defaults */ }
    try {
      const liz = this.ctx.get('lizard');
      if (liz?.joint) {
        if (cam) cam.position.set(68, 44, 168);                 // F's camera: the lizard looks at it during "...anyway."
        poseAt(liz, 16.4);
        const j = (n) => liz.joint(n, new THREE.Vector3());
        take('lizHead', j('head')); take('lizEyes', mid(j('eyeL'), j('eyeR'))); take('lizMouth', j('mouth')); take('lizChest', j('chest'));
        const tr = { t0: 15.6, dt: 0.05, p: [] };
        for (let t = tr.t0; t <= 19.9; t += tr.dt) { poseAt(liz, t); const v = liz.joint('head', new THREE.Vector3()); if (!Number.isFinite(v.x)) throw new Error('bad'); tr.p.push(v); }
        if (tr.p.length > 4) this.lizTr = tr;
      }
    } catch (e) { /* keep the defaults */ }
    if (film) film.S = savedS;
    if (cam && savedPos) cam.position.copy(savedPos);
  }

  // the ape's chest in flight: the measured track when we have it, else the story's arc
  apeTrack(t) { return this.apeTr ? trackSmooth(this.apeTr, t, 0.08) : this.apeBody(t); }

  // where the ape's body is while flying (root from story.apeFlight, lifted to the chest and turned by the tumble)
  apeBody(t) {
    const S = state(t);
    if (!(S.flying || S.splash > 0)) return this.J.apeChest.clone();
    const f = apeFlight(Math.min(1, S.fly));
    const off = V(0, 32, 0).applyAxisAngle(V(1, 0, 0), f.spin * 0.5);
    return V(...f.pos).add(V(0, 16, 0)).add(off.multiplyScalar(0.5));
  }

  camera(t, S) {
    if (!this.measured) this.measure();
    const fn = this[S.shot] ?? this.G;
    const c = fn.call(this, t, S);
    // ---- handheld drift + shake (angles), applied around the shot's own framing
    const f = c.look.clone().sub(c.pos); const dist = f.length(); f.normalize();
    const right = new THREE.Vector3().crossVectors(f, UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, f);
    const hh = (c.hand ?? 0.1) * DEG;                            // slow operator drift
    let yaw = hh * fbm(t * 0.55, 1.3), pit = hh * 0.8 * fbm(t * 0.6, 2.9), roll = (c.roll ?? 0) + hh * 0.6 * fbm(t * 0.45, 4.1);
    const fovK = Math.sqrt(c.fov / 50);                          // keep the felt shake similar from close-ups to wides
    const sk = (S.shake ?? 0) * 0.01 * (c.shake ?? 1) * fovK;    // story: metres of jitter at 100 m
    if (sk > 0) {
      yaw += sk * fbm(t * 9.5, 7.7, 2); pit += sk * fbm(t * 10.5, 8.8, 2); roll += sk * 0.7 * fbm(t * 8.3, 9.9, 2);
    }
    const look = c.pos.clone().addScaledVector(f, dist).addScaledVector(right, Math.tan(yaw) * dist).addScaledVector(up, Math.tan(pit) * dist);
    // ---- aspect: the shots are framed for 9:16; wider frames shrink the vertical fov gently, narrower ones keep the width
    const a = this.aspect, base = 9 / 16;
    const g = a <= base ? base / a : Math.pow(base / a, 0.33);
    const fov = (2 * Math.atan(Math.tan((c.fov * DEG) / 2) * g)) / DEG;
    return {
      pos: [c.pos.x, c.pos.y, c.pos.z], look: [look.x, look.y, look.z], fov, roll, near: c.near ?? 0.5,
      shadow: c.shadow ?? { center: [look.x, look.y, look.z], radius: 160 },
    };
  }

  // ---------------------------------------------------------------- A 0.0–2.6 the lane
  A(t, S) {
    const L = LAYOUT.street, u = clamp(t / 2.6);
    const z = 290 - 14 * (0.7 * u + 0.3 * (1 - (1 - u) * (1 - u)));            // a steady glide that eases a little
    const walk = 1 - 0.65 * smooth(1.3, 2.3, t);                                  // the bob settles as we stop to look
    const ph = 2 * Math.PI * 1.8 * t;
    const pos = V(L.x - 0.25 + 0.06 * Math.sin(ph * 0.5 + 0.7) * walk, 1.6 + 0.024 * walk * Math.sin(ph) - 0.01 * walk, z);
    const cr = this.J.apeCrystal;
    const toC = cr.clone().sub(pos);
    const pc = pitchOf(toC) / DEG, yc = yawOf(toC) / DEG;
    // the hit framing: his crystal shoulder and face through the gap in the lane trees, a little low so the
    // meteor's last dive has sky above it
    const fp = cr.clone().lerp(this.J.apeHead, 0.55).add(V(0, -3, 0));
    const toF = fp.clone().sub(pos);
    const pf = pitchOf(toF) / DEG, yf = yawOf(toF) / DEG;
    // down the lane -> up into the sky to meet the meteor (fx/meteor.js: enters upper left ~0.55 s, ~34° up) ->
    // follow its dive while the lens pushes in on the ape -> hold on him for the hit
    const pitch = keys([[0, -4.5], [0.5, -4], [1.15, pc + 1.5], [1.7, pf + 2.4], [2.1, pf], [2.6, pf + 0.3]], t);
    const yaw = keys([[0, 1.5], [0.5, 1.0], [1.15, -4.0], [1.7, yf - 1.0], [2.1, yf], [2.6, yf + 0.15]], t);
    const look = pos.clone().addScaledVector(dirYP(yaw * DEG, pitch * DEG), 100);
    // lens (mm): wide down the lane, then a long push onto the ape as the meteor dives, a small punch on the hit
    const lens = keys([[0, 23], [0.9, 23], [1.45, 27], [2.1, 64], [2.6, 68]], t);
    const fov = mm(lens) * (1 - 0.09 * clamp(punch(t, T.impact, 0.06, 0.25)));
    const roll = (0.35 * Math.sin(ph * 0.5 + 0.2) * walk - 0.6 * smooth(0.9, 1.8, t) * (1 - smooth(1.8, 2.4, t))) * DEG;
    return { pos, look, fov, roll, near: 0.08, hand: 0.12, shake: 1.0,
      shadow: { center: [-10, 6, 225], radius: 48 } };
  }

  // ---------------------------------------------------------------- B 2.6–4.4 tight on the ape
  B(t, S) {
    const E = this.J.apeEyes, C = this.J.apeCrystal, M = this.J.apeMouth, Hr = this.J.apeHair;
    // low angle from his front-left (screen-left = the crystal side), far enough back that the whole face (15.5 m
    // wide) plus the shoulder crystal fit even at the tightest punch; creeping in a little
    const creep = easeInOut((t - 2.6) / 1.8);
    const dir = V(-0.31, -0.17, 0.94).normalize();
    const pos = E.clone().addScaledVector(dir, lerp(63, 57, creep)).add(V(lerp(-1.5, 0, creep), 0, 0));
    // what must stay in frame at the tightest punch: both cheeks, the crown, the chin, the crystal and its glow
    const hw = 7.75;
    const pts = [V(E.x - hw, E.y, E.z - 3), V(E.x + hw, E.y, E.z - 3), V(E.x - hw * 0.8, E.y + 6, E.z - 4), V(E.x + hw * 0.8, E.y + 6, E.z - 4),
      Hr.clone().add(V(0, 1, 0)), M.clone().add(V(0, -3.5, 0)), C.clone().add(V(-3, 0, 0)), C.clone().add(V(0, 3, 0)), C.clone().add(V(0, -3, 0))];
    const bb = pts.reduce((a, p) => { a.min.min(p); a.max.max(p); return a; }, { min: V(1e9, 1e9, 1e9), max: V(-1e9, -1e9, -1e9) });
    const aimT = bb.min.clone().add(bb.max).multiplyScalar(0.5).add(V(0, -1.2, 0));
    // the aim climbs from the glowing shoulder up the neck to the face as the veins crawl
    const climb = easeInOut5(inv(2.72, 3.28, t));
    const shoulder = C.clone().lerp(M, 0.4).add(V(0.5, -1, 0));
    const p1 = punch(t, T.zoom1), p2 = punch(t, T.zoom2);
    const aim = shoulder.clone().lerp(aimT, Math.max(climb * 0.85, clamp(p1)));
    const roll = (-2.5 * clamp(p1) + 4.5 * clamp(p2) + 1.5 * (1 - climb)) * DEG;
    // lens: 1.45x the tight fit before the punches, 1.2x after the first, the fit (with a 10% margin) after the second
    const tight = fitTan(pos, aimT, pts, 4.5 * DEG) * 1.1;
    const fov = fovOfTan(tight * 1.45 * Math.pow(1.2 / 1.45, p1) * Math.pow(1 / 1.2, p2));
    return { pos, look: aim, fov, roll, near: 1, hand: 0.22, shake: 1.2,
      shadow: shadowBox(box(-26, 18, 26, 66, 18, 50), 32) };
  }

  // ---------------------------------------------------------------- C1 4.4–7.2 low heroic wide
  C1(t, S) {
    const u = inv(4.4, 7.2, t), e = 0.25 * u + 0.75 * easeInOut(u);
    const pos = V(-5.5, 4.2, 99).lerp(V(-3.5, 5.0, 87), e);
    const look = V(0, 30, 30).lerp(V(0, 34, 30), smooth(4.8, 7.2, t));
    const fov = lerp(mm(19.5), mm(20.5), e);
    return { pos, look, fov, roll: -0.8 * DEG, near: 0.2, hand: 0.1, shake: 1.0,
      shadow: shadowBox(box(-42, 42, 0, 72, -5, pos.z + 2), 62) };
  }

  // ---------------------------------------------------------------- C2 7.2–9.4 orbit, the gold flash
  C2(t, S) {
    const u = inv(7.2, 9.4, t);
    const ang = lerp(-36, 24, 0.15 * u + 0.85 * easeInOut(u)) * DEG + 0.06 * smooth(8.4, 9.0, t);
    const rec = easeInOut5(inv(T.gold, T.gold + 0.35, t));                       // the blast pushes us back
    const R = lerp(64, 56, u) + 13 * rec;
    const h = lerp(26, 33, u) + 5 * rec;
    const A = LAYOUT.ape;
    const pos = V(A[0] + Math.sin(ang) * R, h, A[2] + Math.cos(ang) * R);
    const look = V(A[0], 46 + 6 * S.gold + 2 * rec, A[2]);
    const fov = mm(30) + 7 * rec - 2.5 * u;
    const roll = (lerp(-3.5, 2.5, u) + 2.0 * Math.sin(rec * Math.PI)) * DEG;
    return { pos, look, fov, roll, near: 1, hand: 0.3, shake: 1.7,
      shadow: shadowBox(box(-36, 36, 0, 80, 4, 56), 52) };
  }

  // ---------------------------------------------------------------- C3 9.4–12.0 the whole city… and the lizard
  C3(t, S) {
    const u = inv(9.4, 12.0, t), e = easeInOut(u);
    const pos = V(-2, 46, 182).lerp(V(5, 49, 172), 0.3 * u + 0.7 * e);
    const look = V(13, 39, 40).lerp(V(18, 40, 44), smooth(9.6, 11.6, t));
    const fov = lerp(mm(16.5), mm(17.5), e);
    return { pos, look, fov, roll: 0.6 * DEG, near: 2, hand: 0.08, shake: 0.8,
      shadow: shadowBox(box(-160, 190, 0, 90, -30, 250), 240) };
  }

  // ---------------------------------------------------------------- D 12.0–13.0 glance, flick, whip-pan
  D(t, S) {
    const pos = V(43, 31, 120).lerp(V(41.5, 31.5, 116.5), easeInOut(inv(12.0, 12.55, t)));
    const face = this.J.lizEyes.clone().lerp(this.J.lizMouth, 0.4).add(V(0, -4.5, 0));
    const toFace = face.clone().sub(pos);
    // the whip: 12.50 -> 12.60, landing on the ape's chest at contact
    const chest = this.J.apeChest.clone().add(V(0, -2, 0));
    const toApe = chest.clone().sub(pos);
    const w = easeInOut5(inv(12.5, 12.6, t));
    let dir = slerpDir(toFace, toApe, w);
    // after the hit: chase him off toward the sea (close at first, then letting him pull away)
    if (t > T.hit) {
      const body = this.apeBody(t).sub(pos);
      const k = 0.85 * smooth(T.impactFramesEnd - 0.02, T.impactFramesEnd + 0.1, t) - 0.2 * smooth(12.85, 13.0, t);
      dir = slerpDir(dir, body, k);
    }
    const glance = punch(t, T.glance + 0.03, 0.06, 0.05);                         // tiny comic push when he looks at us
    const fov = mm(38) * (1 - 0.07 * glance * (1 - w)) * (1 + 0.12 * w) * (1 + 0.15 * smooth(T.hit, 12.95, t));
    const roll = (-1.2 + 5 * Math.sin(w * Math.PI) - 2 * w) * DEG;
    const look = pos.clone().addScaledVector(dir.normalize(), 80);
    const L = LAYOUT.lizard;
    const lizBox = box(L[0] - 30, L[0] + 30, 0, 70, L[2] - 30, L[2] + 30), apeBox = box(-30, 30, 0, 70, 0, 60);
    const sb = shadowBox(w < 0.5 ? lizBox : apeBox, 56);
    return { pos, look, fov, roll, near: 1, hand: 0.14, shake: 1.0, shadow: sb };
  }

  // ---------------------------------------------------------------- E 13.0–16.0 bye
  E(t, S) {
    const u = inv(13.0, 16.0, t);
    const pos = V(-37.5, 12.5, 119).lerp(V(-36.5, 11.5, 114.5), easeInOut(u));
    const ape = this.apeTrack(Math.min(t, T.splash - 0.02));
    // the hold: the sun at the left edge, the upside-down house landing low centre (LAYOUT.house), his fall line
    // (the twinkle, then the splash) in the right third
    const hold = pos.clone().addScaledVector(dirYP(4.5 * DEG, 1.0 * DEG), 1000);
    // early on lean toward him so the tumble reads, then settle into the hold before the house lands (14.4)
    const lean = 0.45 * (1 - smooth(13.3, 14.2, t));
    const dir = slerpDir(hold.clone().sub(pos), ape.clone().sub(pos), lean);
    const look = pos.clone().addScaledVector(dir, 200);
    const fov = keys([[13.0, 50], [13.4, 52], [14.25, 69], [16.0, 70]], t);
    const roll = keys([[13.0, -2.2], [14.2, -0.4], [16, 0]], t) * DEG;
    return { pos, look, fov, roll, near: 0.5, hand: 0.09, shake: 0.6,
      shadow: shadowBox(box(-80, 25, 0, 30, 30, pos.z + 3), 72) };
  }

  // ---------------------------------------------------------------- F 16.0–19.4 "…anyway."
  F(t, S) {
    // his head, smoothed (no walk bob in the camera): measured from the real lizard, else the rest pose
    const hd = this.lizTr ? trackSmooth(this.lizTr, t, 0.35) : this.J.lizHead.clone();
    const h0 = this.lizTr ? trackSmooth(this.lizTr, 16.0, 0.35) : this.J.lizHead.clone();
    // a slow push for the line, then ease back as he turns toward us and wanders off (18.4+)
    const push = easeInOut(inv(16.0, 18.4, t)), back = easeInOut(inv(18.3, 19.4, t));
    const dist = lerp(92, 85, push) + 11 * back;
    // in front of him, a touch right, below his eyes (a gentle low angle); the camera trails part of his sideways move
    const off = V(0.07, -0.13, 1).normalize().multiplyScalar(dist);
    const pos = V(lerp(h0.x, hd.x, 0.6), lerp(h0.y, hd.y, 0.5), lerp(h0.z, hd.z, 0.6)).add(off);
    // head in the upper third, chest in the lower third (the subtitle sits there)
    const look = hd.clone().add(V(0, -0.11 * dist, 0));
    const fov = 34;
    const L = LAYOUT.lizard;
    return { pos, look, fov, roll: 0, near: 1, hand: 0.05, shake: 0.4,
      shadow: shadowBox(box(L[0] - 27, L[0] + 38, 15, 72, L[2] - 20, L[2] + 35), 44) };
  }

  // ---------------------------------------------------------------- G 19.4–21.0 end card
  G(t, S) {
    const u = inv(19.4, 21.0, t);
    const pos = V(-74, 30, 166).lerp(V(-70, 31, 160), u);
    const look = V(-160, 70, -600).lerp(V(-158, 72, -600), u);
    return { pos, look, fov: mm(26), roll: 0, near: 1, hand: 0.03, shake: 0,
      shadow: shadowBox(box(-260, 110, 0, 60, -30, 170), 220) };
  }
}