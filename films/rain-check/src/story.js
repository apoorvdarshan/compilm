// The film's clock. Everything on screen is a function of film time: the sky, the rain, the lights, the puddle and
// every visitor to it. 75 seconds, one camera that never leaves the puddle.
//
//   0-8    dusk: the rain starts and the puddle fills; the neon sign comes on in it
//   8-18   rush hour: feet and umbrellas splash through; a gold ring falls in and is lost
//   18-30  night: a taxi's lights sweep the water; the neon flickers
//   30-42  late: a stray cat comes to drink
//   42-55  the storm: rain breaks the picture into streaks; thunder, and the power goes
//   55-66  dawn: the rain stops; the sky goes pink; the water shrinks
//   66-72  morning sun: the puddle is nearly gone, and the ring is there
//   72-75  a hand picks it up; the title
export const FPS = 24;
export const DURATION = 75;
export const FRAMES = DURATION * FPS;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function keys(pts, t) {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, v0] = pts[i], [t1, v1] = pts[i + 1];
    if (t <= t1) { const k = (t - t0) / (t1 - t0); const s = k * k * (3 - 2 * k); return Array.isArray(v0) ? v0.map((v, j) => v + (v1[j] - v) * s) : v0 + (v1 - v0) * s; }
  }
  return pts[pts.length - 1][1];
}

// the sky: zenith and horizon colours (linear), how bright the daylight is, and how many stars
export function sky(t) {
  return {
    zenith: keys([[0, [0.16, 0.12, 0.38]], [14, [0.06, 0.07, 0.22]], [22, [0.025, 0.035, 0.12]], [54, [0.025, 0.035, 0.12]], [60, [0.10, 0.10, 0.30]], [65, [0.22, 0.30, 0.65]], [72, [0.18, 0.42, 0.95]]], t),
    horizon: keys([[0, [1.2, 0.55, 0.30]], [10, [0.70, 0.30, 0.40]], [20, [0.10, 0.08, 0.20]], [54, [0.10, 0.08, 0.20]], [59, [0.55, 0.30, 0.50]], [64, [1.30, 0.62, 0.55]], [70, [1.1, 0.85, 0.65]], [75, [0.95, 0.92, 0.85]]], t),
    day: keys([[0, 0.35], [12, 0.06], [20, 0.0], [56, 0.0], [62, 0.25], [68, 0.8], [75, 1.0]], t),
    clouds: keys([[0, 0.55], [8, 0.9], [55, 0.95], [62, 0.5], [70, 0.25]], t),
  };
}

// rain: 0 none .. 1 a downpour
export const rain = (t) => keys([[0, 0], [2, 0.15], [6, 0.45], [18, 0.4], [30, 0.3], [40, 0.35], [44, 1.0], [53, 1.0], [56, 0.2], [58, 0.0]], t);

// the power cut: every light in the street goes out at 51.2 s and stays out; dawn takes over
export const POWER_OUT = 51.2;
export const power = (t) => (t < POWER_OUT ? 1 : 0);

// the neon sign: warms up at dusk, stutters at night
export function neon(t) {
  if (t < 3.0) return 0;
  if (t < 4.2) return [1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1][Math.floor((t - 3.0) * 10)] ?? 1;
  if (t > 24.0 && t < 25.4) return [1, 0.2, 1, 0, 0, 1, 1, 0.3, 1, 1, 0, 1, 1, 1][Math.floor((t - 24.0) * 10)] ?? 1;
  if (t > 46.5 && t < 47.1) return 0.2;
  return power(t);
}

// lit windows in the buildings across the street (share of them)
export const windows = (t) => keys([[0, 0.25], [10, 0.6], [22, 0.45], [40, 0.18], [50, 0.12]], t) * power(t);

// the puddle: how far it reaches (1 = full) and how wet the street around it is
export const puddle = (t) => keys([[0, 0.25], [6, 0.85], [12, 1.0], [56, 1.08], [62, 0.9], [68, 0.45], [72, 0.2], [75, 0.16]], t);
export const wet = (t) => keys([[0, 0.15], [5, 0.9], [57, 1.0], [65, 0.6], [72, 0.25]], t);

// lightning: flashes during the storm
export const FLASHES = [45.2, 48.6, 50.9];
export function lightning(t) {
  let f = 0;
  for (const a of FLASHES) if (t > a && t < a + 0.5) f = Math.max(f, Math.exp(-(t - a) * 9) * (0.6 + 0.4 * Math.sin((t - a) * 80)));
  return f;
}

// the taxi: its headlights sweep across the water at night
export const TAXI = [21.5, 26.5];

// the camera: it never leaves the puddle; it only breathes a little closer through the night
export function camera(t) {
  const k = smooth(0, 75, t);
  return { pos: [0.35 + 0.05 * Math.sin(t * 0.11), 0.55 - 0.05 * k, -0.6 + 0.3 * k], look: [0.1, 4.2, 30], fov: 50 };
}

// the sun: low at the far end of the street at dusk, gone at night, rising there again at dawn
export function sun(t) {
  const el = keys([[0, 0.06], [8, -0.05], [56, -0.08], [62, 0.0], [68, 0.08], [75, 0.16]], t);
  const col = keys([[0, [1.4, 0.65, 0.3]], [8, [0.6, 0.2, 0.15]], [60, [1.2, 0.45, 0.35]], [68, [1.4, 0.85, 0.55]], [75, [1.5, 1.2, 0.95]]], t);
  return { dir: [0.35, el, 1], col: col.map((c) => c * Math.max(0, Math.min(1, (el + 0.04) / 0.06))) };
}
