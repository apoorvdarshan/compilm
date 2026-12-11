// The film's clock. For every moment of the film it gives the year (how far the maple has grown), the season, the
// weather and how far the city has gone back to green. Everything on screen is worked out from film time alone.
//
//   S1   0-7    the dead city at dawn, down the east street towards the junction
//   S2   7-13   a maple key spins down between the towers into a shaft of sun, onto the corner sidewalk
//   S3   13-22  rain; it splits; the first leaves open; its first autumn and winter
//   S4   22-30  three more years: leaves, gold, snow, leaves again; the sapling rises
//   S5   30-36  decades in seconds: a young tree; grass in every crack
//   S6   36-42  an autumn storm at dusk: the tree thrashes, gold leaves torn away
//   S7   42-48  across the junction a tower gives way and comes down in the dust
//   S8   48-64  centuries: rising over the junction as the forest spreads and the towers sink into it
//   S9   64-76  a thousand years: morning light through the forest; the lamp post in the giant's bark
//   S10  76-84  in its gold crown a new key lets go, and spins down through the light
//   S11  84-90  the title
import { inv, smooth, lerp } from './util.js';

export const FPS = 24;
export const DURATION = 90.0;
export const FRAMES = Math.round(DURATION * FPS);
export const SHOTS = [['S1_street', 0, 7], ['S2_fall', 7, 13], ['S3_sprout', 13, 22], ['S4_seasons', 22, 30], ['S5_growth', 30, 36],
  ['S6_storm', 36, 42], ['S7_tower', 42, 48], ['S8_ages', 48, 64], ['S9_forest', 64, 76], ['S10_key', 76, 84], ['S11_title', 84, 90]];
export const LAND = 12.2;            // the key touches down
export const STORM_YEAR = 60.0;
export const END_YEAR = 1000.0;
export const STRIKES = [37.3, 39.8, 41.2, 42.5];      // lightning
export const FALL_T = 43.0, FALL_DUR = 3.4;           // the tower goes over

export function shotAt(t) {
  for (const s of SHOTS) if (t >= s[1] && t < s[2]) return s;
  return SHOTS[SHOTS.length - 1];
}

export function year(t) {
  if (t < LAND) return -1.0;
  if (t < 13.0) return 0.0;
  if (t < 22.0) return Math.pow(inv(13.0, 22.0, t), 1.6);                    // the first year: slow while it wakes
  if (t < 30.0) return 1.0 + 3.0 * inv(22.0, 30.0, t);
  if (t < 36.0) return 4.0 + 36.0 * smooth(inv(30.0, 36.0, t));
  if (t < 48.0) return STORM_YEAR + 0.004 * (t - 36.0);
  if (t < 64.0) { const u = inv(48.0, 64.0, t); return STORM_YEAR + (700.0 - STORM_YEAR) * (u * u * (3 - 2 * u)); }
  if (t < 76.0) return END_YEAR;
  return END_YEAR + 0.25;
}

/** The season shown, as a fraction of a year: 0.25 spring, 0.55 summer, 0.74 autumn, 0.9 winter. Where the years fly
 *  past it is held or swept slowly, so the seasons never strobe. */
export function season(t) {
  const y = year(t);
  if (t < 30.0) return 0.3 + Math.max(0.0, y);
  if (t < 36.0) return 4.3 + 0.25 * inv(30.0, 36.0, t);
  if (t < 48.0) return 60.74;
  if (t < 64.0) return 61.33 + 0.45 * inv(48.0, 64.0, t);
  if (t < 76.0) return 1000.52;
  return 1000.745;
}

export function snow(t) {
  if (t >= 30.0 || t < 13.0) return 0.0;
  const s = season(t) % 1.0;
  if (s >= 0.5) return inv(0.84, 1.0, s);                // it settles through the late autumn, patch by patch
  return 1.0 - inv(0.08, 0.27, s);                       // and is gone in the first weeks of spring
}

export function green(t) {
  const y = Math.max(0.0, year(t));
  return Math.min(0.95, 0.06 * Math.log10(1 + y) * 3.0 + 0.55 * smooth(inv(60.0, 600.0, y)));
}

export function grass(t) {
  const y = Math.max(0.0, year(t));
  return 0.12 * smooth(inv(1.0, 6.0, y)) + 0.35 * smooth(inv(6.0, 60.0, y)) + 0.6 * smooth(inv(60.0, 500.0, y));
}

export function decay(t) {
  const y = Math.max(0.0, year(t));
  return 0.2 + 0.8 * smooth(inv(0.0, 400.0, y));
}

export function wet(t) {
  if (t >= 13.2 && t < 17.0) return smooth(inv(13.2, 14.4, t)) * (1 - smooth(inv(16.0, 17.0, t)));
  if (t >= 36.0 && t < 48.0) return 1.0;
  return 0.0;
}

/** Snow in the air (0 to 1): late in each of the first autumns, into the winter. */
export function snowfall(t) {
  if (t >= 30.0 || t < 13.0) return 0.0;
  const s = season(t) % 1.0;
  return smooth(inv(0.82, 0.87, s)) * (1 - smooth(inv(0.95, 1.0, s)));
}

/** Motes drifting in the sun (0 to 1): only where the light is warm and the air is still. */
export function motes(t) {
  if (t >= 7.0 && t < 13.0) return 0.9 * smooth(inv(9.0, 10.5, t));
  if (t >= 13.0 && t < 22.0) return 0.7 * smooth(inv(17.0, 18.2, t));
  if (t >= 22.0 && t < 36.0) return 0.6;
  if (t >= 64.0 && t < 84.0) return 1.0;
  return 0.0;
}

/** How hard it is raining (0 to 1). */
export function rain(t) {
  if (t >= 13.2 && t < 17.2) return 0.6 * smooth(inv(13.2, 13.9, t)) * (1 - smooth(inv(16.2, 17.2, t)));
  if (t >= 36.0 && t < 48.0) return 1.0;
  return 0.0;
}

export function wind(t) {
  if (t >= 36.0 && t < 42.0) return 0.55 + 0.25 * Math.sin(t * 1.7) + 0.15 * Math.sin(t * 4.3);
  if (t >= 42.0 && t < 48.0) return 0.35;
  return 0.05;
}

/** How far the towers have crumbled (0 to 1), all of it in the centuries. */
export function crumble(t) {
  const y = Math.max(0.0, year(t));
  return smooth(inv(80.0, 700.0, y));
}

/** The maple keeps growing after the others stop: 1.0 at 150 years, 1.45 at a thousand. */
export function giant(t) {
  const y = Math.max(0.0, year(t));
  return 1.0 + 0.45 * smooth(inv(150.0, 1000.0, y));
}

/** The lamp post, pushed by the trunk, leans away from it (radians). */
export function lampLean(t) {
  const y = Math.max(0.0, year(t));
  return (11.0 * Math.PI / 180) * smooth(inv(35.0, 220.0, y));
}

/** How fast the years are passing (years per second of film), so fast growth can be eased on screen. */
export function yearRate(t) {
  const d = 1 / 48;
  return Math.max(0, (year(t + d) - year(t - d)) / (2 * d));
}

/** Clouds: (clock, cover, how lit). They crawl in real time and race where the years fly past. */
export function clouds(t) {
  const rate = [[0, 0.02], [13, 0.02], [17, 0.9], [30, 1.6], [36, 0.25], [48, 0.25], [50, 3.0], [63, 3.0], [64, 0.02], [90, 0.02]];
  let clock = 0;
  for (let i = 0; i < rate.length - 1; i++) {
    const [t0, r0] = rate[i], [t1, r1] = rate[i + 1];
    if (t <= t0) break;
    const tt = Math.min(t, t1);
    clock += (tt - t0) * (r0 + (r1 - r0) * 0.5 * (tt - t0) / Math.max(1e-6, t1 - t0));
  }
  let cover, lit;
  if (t < 8.4) { cover = 0.7; lit = 0.55; }
  else if (t < 13.0) { const u = smooth(inv(8.4, 10.5, t)); cover = lerp(0.7, 0.5, u); lit = lerp(0.55, 1.0, u); }
  else if (t < 16.5) { cover = 0.9; lit = 0.45; }
  else if (t < 36.0) { cover = 0.45; lit = 1.0; }
  else if (t < 48.0) { cover = 0.95; lit = 0.35; }
  else if (t < 64.0) { cover = 0.5; lit = 1.0; }
  else if (t < 76.0) { cover = 0.3; lit = 1.0; }
  else { cover = 0.45; lit = 1.0; }
  return { clock, cover, lit };
}

/** Lightning: how bright the flash is at time t (a hard strike, a flicker, a tail). */
export function flash(t) {
  let f = 0;
  for (const s of STRIKES) {
    const d = t - s;
    if (d < 0 || d > 0.7) continue;
    const a = Math.exp(-d * 9.0) * (1.0 + 0.8 * Math.cos(d * 60.0)) * 0.55;
    f = Math.max(f, Math.max(0, a) + (d < 0.05 ? 1.0 : 0.0));
  }
  return f;
}