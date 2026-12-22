// s02 (97..168): she putters past a moon asleep in a rice field, leaves, one empty beat, squeak, backs the scooter in, stares.
import { stage, lerp, smooth } from './s01.js';
const A = 91, Z = 174;                          // six frames either side of the cut
const PASS = 119, BRAKE = 138, STOP = 160;      // CUES.ride_by, CUES.brake, and the last step back (back_in = 152 is step three)
const ROAD = 0.5, V = 6.2, END = 1.2;           // road top, riding speed m/s, where the scooter stops
const STEP = 3, STEPS = 5, STRIDE = 0.4, WALK = STOP - STEP * STEPS;
const hash = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// Scooter origin along the road; it jumps from "gone" to "about to back in" while nobody can see it.
function roadX(f) {
  if (f < 142) return 0.2 + V * (f - PASS) / 24;
  const u = Math.min(STEPS, Math.max(0, (f - WALK) / STEP)), k = Math.floor(u);
  return END + STRIDE * (STEPS - k - lerp(u - k, smooth(u - k), 0.5));
}

export async function build(K) {
  K.setGlobals({ dusk: 0.16, glow: 0.3 });
  const { frog } = await stage(K, A, Z);        // same field, moon, snore and frog as s01 and s03
  if (frog.look) for (const [f, y] of [[A, -0.5], [108, -0.5], [128, 0.5], [146, 0.5], [156, 0.35], [Z, 0.3]]) frog.look(f, y, 0);

  // ---- girl and scooter
  const scooter = await K.asset('scooter'), girl = await K.asset('girl');
  const S = [], G = [], SR = [], GR = [];
  for (let f = A; f <= Z; f++) {
    const x = roadX(f), ride = f < 142, walk = f > WALK && f < STOP, t = f - STOP;
    const bump = ride ? 0.016 * Math.sin(f * 2.1) + 0.01 * Math.sin(f * 3.7) : 0, rock = t > 0 ? 0.035 * Math.exp(-t / 3) * Math.sin(t * 1.5) : 0;
    const hop = f > 162 && f < 167 ? 0.12 * Math.sin(Math.PI * (f - 162) / 5) : 0, step = walk ? 0.035 * Math.abs(Math.sin(Math.PI * (f - WALK) / STEP)) : 0;
    S.push([f, [x + rock, ride ? 0 : -0.12, ROAD + bump]]); SR.push([f, [ride ? 0 : 0.03 + (walk ? 0.03 * Math.sin(f * 1.05) : 0), 0, 0]]);
    G.push([f, [x, ride ? 0 : 0.3, ROAD + bump * 1.6 + step + hop]]); GR.push([f, [0, walk ? -0.07 : 0, f > 161 ? 0.35 * smooth((f - 161) / 4) : 0]]);
    scooter.roll?.(f, x, 'LINEAR');
  }
  K.key(scooter.root, 'location', S, 'LINEAR'); K.key(scooter.root, 'rotation_euler', SR, 'LINEAR'); K.key(girl.root, 'location', G, 'LINEAR'); K.key(girl.root, 'rotation_euler', GR, 'LINEAR');
  scooter.light?.(A, 0.7); scooter.light?.(Z, 0.7); scooter.putter?.(A, 141);
  if (girl.pose) {
    girl.pose(A, 'ride', 0); girl.pose(PASS, 'ride', 0.15); girl.pose(141, 'ride', 0.6);
    // walking backwards is the walk played in reverse, so the passing pose is given by hand
    for (let i = 0; i <= STEPS; i++) { const f = WALK + i * STEP, b = i % 2; if (i) girl.pose(f - STEP / 2, b ? 'passPushA' : 'passPushB', 1.18); if (i < STEPS) girl.pose(f, b ? 'pushA' : 'pushB', 1.18); }
    girl.pose(STOP, 'pushA', 0.1); girl.pose(162, 'pushA', 0); girl.pose(165, 'stand', 1); girl.pose(Z, 'stand', 0.92);
  }
  if (girl.look) // eyes on the road; half a glance just as she leaves ("wait..."); backs in deadpan; then the head comes round
    for (const [f, y, p] of [[A, 0, 0], [121, 0, 0], [126, 1.1, 0.08], [141, 1.1, 0.08], [143, 0, 0], [160, 0, 0], [161, -0.12, -0.05], [164, 1.35, 0.2], [Z, 1.32, 0.28]]) girl.look(f, y, p);
  if (girl.face) { // deadpan all the way back; the mouth drops with the head turn
    for (let f = WALK; f <= STOP; f += STEP / 2) girl.face(f, { mouth: 'flat', eyes: 'dot', brow: 0.1 });
    girl.face(162, { mouth: 'flat', eyes: 'dot', brow: 0.3 }); for (const f of [164, 165, Z]) girl.face(f, { mouth: 'o', eyes: 'dot', brow: 1 });
  }

  // ---- dust: exhaust putts behind her, then the brake cloud rolling in from off screen. Each puff is one lumpy little cloud.
  const dust = K.toon(['#FFF3DC', '#F2B4B4'], { name: 's02_dust', rim: 0, soft: 0.08 }); let n = 0;
  const puff = (f0, life, from, to, r, w = 0.03) => {
    const id = n++, v = [], f = [], NA = 14, NB = 9; // a big middle lobe and five round it, flat at the bottom
    for (let q = 0; q < 6; q++) { const a = q * 1.2566 + hash(id * 7 + q), R = q ? 0.42 + 0.2 * hash(id * 11 + q) : 0.68, c = q ? [0.66 * Math.cos(a), 0.3 * Math.sin(a * 2.3), 0.4 * Math.sin(a) + 0.08] : [0, 0, 0.12], o = v.length;
      for (let i = 0; i <= NB; i++) for (let k = 0; k < NA; k++) { const t = Math.PI * Math.min(NB - 0.02, Math.max(0.02, i)) / NB, b = 2 * Math.PI * k / NA; v.push([c[0] + R * Math.sin(t) * Math.cos(b), c[1] + R * Math.sin(t) * Math.sin(b), Math.max(-0.42, c[2] + R * Math.cos(t))]); }
      for (let i = 0; i < NB; i++) for (let k = 0; k < NA; k++) f.push([o + i * NA + k, o + (i + 1) * NA + k, o + (i + 1) * NA + (k + 1) % NA, o + i * NA + (k + 1) % NA]); }
    const ob = K.mesh('s02_puff' + id, v, f, dust), s = [], l = [], rot = []; K.ink(ob, w / r * 0.5); ob.visible_shadow = false;
    for (let k = 0; k <= 10; k++) { const u = k / 10, q = r * Math.max(0.02, u < 0.3 ? 1.12 * smooth(u / 0.3) : 1.12 * (1 - smooth((u - 0.3) / 0.7) ** 1.4)); s.push([f0 + life * u, [q, q, q * 0.9]]); l.push([f0 + life * u, lerp(from, to, 1 - (1 - u) ** 2.2)]); rot.push([f0 + life * u, [0, -0.5 * u, 0]]); }
    K.key(ob, 'scale', s, 'LINEAR'); K.key(ob, 'location', l, 'LINEAR'); K.key(ob, 'rotation_euler', rot, 'LINEAR'); K.key(ob, 'hide_render', [[f0 - 1, 1], [f0, 0], [f0 + life, 1]], 'CONSTANT');
  };
  for (let f = 104; f <= 131; f += 4) { const x = roadX(f) - 0.98, h = hash(n); puff(f, 17 + 5 * h, [x, -0.1, ROAD + 0.2], [x + 0.1 * h, -0.15 - 0.2 * h, ROAD + 0.42 + 0.25 * h], 0.13 + 0.06 * h, 0.022); }
  for (const [d, life, x, y, z, r] of [[0, 19, 1.95, 0.35, 0.3, 0.34], [1, 17, 1.62, -0.25, 0.16, 0.24], [2, 20, 2.1, -0.45, 0.2, 0.36], [3, 16, 1.3, 0.1, 0.13, 0.17], [4, 18, 1.8, 0.0, 0.55, 0.26], [6, 15, 1.05, -0.35, 0.1, 0.12]]) puff(BRAKE + d, life, [2.9, y, ROAD + 0.12], [x, y, ROAD + z], r);

  // ---- camera: tries to follow her, loses her, stays with the moon, then leans in on the stare
  const cam = (f, x, y, z, tx, tz, lens) => [f, [x, y, z], [tx, 9, tz], lens];
  K.cameraMove([
    cam(A, -1.9, -5.6, 1.9, -1.5, 1.67, 40), cam(106, -1.0, -5.6, 1.9, -0.75, 1.67, 40), cam(PASS, 0.15, -5.6, 1.9, 0.3, 1.67, 40), cam(129, 0.78, -5.6, 1.9, 0.86, 1.67, 40),
    cam(BRAKE, 0.86, -5.58, 1.9, 0.84, 1.67, 40), cam(152, 0.82, -5.5, 1.88, 0.8, 1.66, 40.3), cam(STOP, 0.78, -5.4, 1.87, 0.78, 1.65, 40.8),
    cam(163, 0.77, -5.34, 1.86, 0.78, 1.64, 41), cam(170, 0.72, -4.75, 1.8, 0.74, 1.58, 44), cam(Z, 0.71, -4.7, 1.8, 0.74, 1.57, 44.2), // the push that lands on her stare
  ]);
}
