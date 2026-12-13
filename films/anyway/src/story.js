// …anyway — the film's clock. Every module draws itself from film time t (seconds) and the state S = state(t).
// Nothing may carry state from one frame to the next: frames render out of order and sub-frames step backwards.
//
//  A  0.0–2.6   street level, magic hour. A meteor streaks over the rooftops and strikes the giant ape's shoulder.
//  B  2.6–4.4   close on the ape: a crystal glows in his shoulder, cyan veins crawl up, his eyes go white.
//  C1 4.4–7.2   he starts to SCREAM: golden aura erupts, the ground cracks, cars and rocks start to float.
//  C2 7.2–9.4   closer, the camera circling: lightning, buildings lifting; at 8.4 his hair spikes up and turns gold.
//  C3 9.4–12.0  the whole city: the power-up at full blast… and, at the edge of frame, the giant lizard, bored.
//  D  12.0–13.0 the lizard glances at us, then flicks its tail. 12.6: impact frames.
//  E  13.0–16.0 the ape flies out to sea, tumbling, tiny, a twinkle — and a far-off splash. Debris falls back down.
//  F  16.0–19.4 close on the lizard, deadpan: "…anyway." He turns and wanders off.
//  G  19.4–21.0 end card.
import * as THREE from 'three';

export const FPS = 30;
export const DURATION = 21;
export const FRAMES = DURATION * FPS;

export const T = {
  meteorStart: 0.5, impact: 2.15,
  veins: 2.75, eyes: 3.25, zoom1: 3.3, zoom2: 3.85,
  roar: 4.6, auraIgnite: 5.0, lift: 5.6,
  gold: 8.4,
  glance: 12.05, swing: 12.3, hit: 12.6, impactFramesEnd: 12.73,
  fall: 13.2, landed: 14.4, twinkle: 14.6, splash: 15.3,
  anyway: 16.9, anywayEnd: 17.8, turn: 18.4,
  title: 19.5, end: 21.0,
};

// show / hide lists name modules (see film.js MODULES); everything not hidden is drawn
export const SHOTS = [
  { id: 'A', t0: 0.0, t1: 2.6, name: 'street', hide: [] },
  { id: 'B', t0: 2.6, t1: 4.4, name: 'infected', hide: ['street'] },
  { id: 'C1', t0: 4.4, t1: 7.2, name: 'roar-wide', hide: ['street'] },
  { id: 'C2', t0: 7.2, t1: 9.4, name: 'roar-close', hide: ['street'] },
  { id: 'C3', t0: 9.4, t1: 12.0, name: 'city-wide', hide: ['street'] },
  { id: 'D', t0: 12.0, t1: 13.0, name: 'flick', hide: ['street'] },
  { id: 'E', t0: 13.0, t1: 16.0, name: 'bye', hide: ['street'] },
  { id: 'F', t0: 16.0, t1: 19.4, name: 'anyway', hide: ['street'] },
  { id: 'G', t0: 19.4, t1: 21.0, name: 'title', hide: ['street'] },
];

// The world, in metres. x east (screen-right when looking out to sea from the city), y up, z south (inland).
// The sea is z < -30 and runs to the horizon; the sun sets over it (toward -z). The city spreads over z > 40.
export const LAYOUT = {
  seaLevel: -0.6,
  beach: { z0: -30, z1: 0 },                    // sand slopes from the waterline up to the promenade
  promenade: { z0: 0, z1: 40 },                 // seawall + promenade road along the shore (x from -700 to 700)
  ape: [0, 0, 30],                              // the ape's feet (root), standing on the promenade, facing +z (inland)
  lizard: [62, 0, 70],                          // the lizard's feet, inland to the right of the ape, facing +z
  apeChest: [0, 34, 30],                        // roughly where the tail hits
  crystal: [-11, 46, 30],                       // roughly the ape's left shoulder (the meteor's target; use ape.joint('crystal'))
  splash: [260, 0, -820],                       // where the ape lands in the sea
  house: [-34, 0, 78],                          // the little house that lands upside down after the debris falls
  plazaApe: { c: [0, 30], r: 70 },              // keep clear of city buildings: the debris and cracks live here
  plazaLizard: { c: [62, 70], r: 45 },
  street: { x: -10, z0: 140, z1: 310, width: 5.5 }, // the shot-A lane: runs north-south, its north end opens toward the ape
  city: { x0: -700, x1: 700, z0: 40, z1: 1100 },
  harbor: { x0: -700, x1: -200, z0: -220, z1: 40 },
};
export const APE = { height: 60, shoulder: 30, hairGold: 10 };     // upright height to the top of the head; gold hair adds ~10 m
export const LIZARD = { height: 64, tail: 78 };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeIn = (t) => t * t;
export const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export function keys(pts, t) {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, v0] = pts[i], [t1, v1] = pts[i + 1];
    if (t <= t1) { const k = (t - t0) / (t1 - t0); const s = k * k * (3 - 2 * k); return Array.isArray(v0) ? v0.map((v, j) => v + (v1[j] - v) * s) : v0 + (v1 - v0) * s; }
  }
  return pts[pts.length - 1][1];
}
// deterministic hash in [0,1) for integers / floats — use it instead of Math.random()
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
export const hash2 = (a, b) => hash(a * 157.31 + b * 113.97);

export function shotAt(t) { for (const s of SHOTS) if (t < s.t1) return s; return SHOTS[SHOTS.length - 1]; }

// The ape's flight after the hit: where his feet (root) are and how he tumbles. u = 0..1 from T.hit to T.splash.
// Classic cartoon arc: off the tail fast and high, hangs far out over the sea (the twinkle), then drops in at u = 1.
export function apeFlight(u) {
  const a = LAYOUT.ape, b = LAYOUT.splash;
  const k = 1 - Math.pow(1 - u, 2.2);                 // fast off the tail, slowing with distance
  const apex = 190, up = 0.4;
  const x = lerp(a[0], b[0], k), z = lerp(a[2], b[2], k);
  const v = u < up ? (up - u) / up : (u - up) / (1 - up);
  const y = apex * (1 - v * v);                       // up fast, then down into the sea exactly at u = 1 (never below it before)
  const spin = 2 * Math.PI * 2.4 * k;                 // tumbling head over heels
  return { pos: [x, y, z], spin, axis: [0.95, 0, 0.3], scale: 1 };
}
// Light: one magic-hour sky for the whole film. The sun sits just above the sea horizon, behind the ape from the city.
export function light(t) {
  const sunDir = new THREE.Vector3(-0.22, 0.035, -1).normalize();
  return {
    sunDir, sunColor: new THREE.Color(1.0, 0.58, 0.34), sunIntensity: 2.6,
    skyColor: new THREE.Color(0.40, 0.46, 0.80), groundColor: new THREE.Color(0.42, 0.28, 0.25), hemiIntensity: 0.85,
    fogColor: new THREE.Color(0.88, 0.58, 0.55), fogDensity: 0.00085,
    exposure: 1.0,
  };
}

export function state(t) {
  const shot = shotAt(t);
  const S = { t, shot: shot.id, shotT: t - shot.t0, shotU: inv(shot.t0, shot.t1, t) };
  S.meteor = inv(T.meteorStart, T.impact, t);                         // meteor flight progress
  S.meteorOn = t >= T.meteorStart && t < T.impact + 0.05;
  S.impact = t - T.impact;                                            // seconds since the meteor hit (negative before)
  S.crystal = smooth(T.impact, T.impact + 0.25, t) * (1 - smooth(T.splash, T.splash + 0.3, t));
  S.veins = smooth(T.veins, 3.6, t);
  S.eyes = smooth(T.eyes - 0.05, T.eyes + 0.15, t);                    // eyes turning white
  S.roar = smooth(T.roar, T.roar + 0.5, t) * (1 - smooth(T.hit, T.hit + 0.08, t));
  S.power = keys([[T.roar, 0], [T.auraIgnite, 0.15], [7.2, 0.5], [T.gold, 0.78], [11.5, 1.0], [T.hit, 1.0], [T.hit + 1.0, 0.0]], t) * (t < T.roar ? 0 : 1);
  S.gold = smooth(T.gold - 0.1, T.gold + 0.15, t) * (1 - smooth(14.0, 14.8, t));
  S.goldFlash = t >= T.gold ? Math.exp(-(t - T.gold) * 5) : 0;
  S.float = smooth(T.lift, 9.2, t) * (1 - smooth(T.fall, T.landed, t));
  S.fall = smooth(T.fall, T.landed, t);
  S.glance = smooth(T.glance, T.glance + 0.15, t) * (1 - smooth(T.swing - 0.02, T.swing + 0.1, t));
  S.flick = inv(T.swing, T.hit + 0.15, t);                             // tail swing progress (the tip reaches the ape at ~0.67)
  S.hit = t >= T.hit ? t - T.hit : -1;
  S.impactFrame = t >= T.hit && t < T.impactFramesEnd;
  S.fly = inv(T.hit, T.splash, t);
  S.flying = t >= T.hit && t < T.splash;
  S.twinkle = t - T.twinkle;
  S.splash = t - T.splash;
  S.anyway = inv(T.anyway, T.anywayEnd, t);
  S.talking = t >= T.anyway && t < T.anywayEnd;
  S.turn = smooth(T.turn, T.turn + 1.4, t);
  S.title = smooth(T.title, T.title + 0.5, t);
  // flashes: meteor impact (cyan), the gold transformation (gold), the hit (white)
  const fl = (t0, k) => (t >= t0 ? Math.exp(-(t - t0) * k) : 0);
  const f1 = fl(T.impact, 7), f2 = fl(T.gold, 5) * 0.9, f3 = fl(T.hit, 9);
  S.flash = Math.max(f1, f2, f3);
  S.flashColor = f3 >= f1 && f3 >= f2 ? [1, 1, 1] : f2 >= f1 ? [1, 0.82, 0.35] : [0.5, 0.95, 1];
  // camera shake suggestion (metres of jitter at 100 m), the camera module adds its own handheld motion
  S.shake = Math.max(0.15 * S.power + 0.08 * S.roar, 1.2 * fl(T.impact, 6), 1.0 * fl(T.gold, 4), 1.5 * fl(T.hit, 6), S.splash > 0 ? 0.3 * fl(T.splash, 3) : 0);
  // the power meter on screen (percent)
  S.meter = t < 4.8 ? 0 : keys([[4.8, 0], [7.2, 38], [T.gold - 0.05, 52], [T.gold + 0.1, 72], [11.6, 99], [T.hit, 99]], t);
  S.light = light(t);
  return S;
}