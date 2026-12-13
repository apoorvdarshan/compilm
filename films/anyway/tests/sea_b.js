// sea_b look-dev: the film's own cameras (cam module) over sky + shore + post, with stand-in characters.
// --t picks the shots: 3.0 B, 6.0 C1, 10.5 C3, 14.2 E (flying), 15.7 E (splash rings), 17.0 F, 20.0 G.
// Frames 317, 428, 473, 602, 603 keep the film camera's position but zoom into the water it sees (--frames=...).
export const modules = ['sky', 'sea_b', 'shore', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
const ZOOM = {
  317: { look: [40, -0.6, -260], k: 3.0 },
  428: { look: [-120, -0.6, -700], k: 3.0 },
  473: { look: [255, -0.6, -815], k: 5.0 },
  478: { look: [255, -0.6, -815], k: 5.0 },
  479: { pos: [262, 420, -600], look: [260, -0.6, -820], k: 1.0 },
  602: { look: [-140, -0.6, -520], k: 3.0 },
  603: { look: [-60, -0.6, -60], k: 2.2 },
};
export function camera(t, S, film) {
  const c = film.mods.cam?.camera(t, S);
  if (!c) return null;
  const key = Object.keys(ZOOM).find((k) => Math.abs((Number(k) - 1) / 30 - t) < 0.004);
  if (!key) return c;
  const z = ZOOM[key];
  const fov = (2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) / z.k) * 180) / Math.PI;
  return { ...c, pos: z.pos ?? c.pos, look: z.look, fov, roll: 0 };
}