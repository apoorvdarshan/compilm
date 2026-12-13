// sky_b debug: the raw photo (fract(t) < .55) or its cloud signals (r = brighter, g = blueness, b = darker)
export const modules = ['sky_b', 'post'];
const V = {
  wide: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
  shore: { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },
  lane: { pos: [-10, 1.7, 290], look: [0, 40, 30], fov: 62 },
};
export function camera(t) { return { ...V[t < 1 ? 'wide' : t < 2 ? 'lane' : 'shore'] }; }
export function update(t, S, film) { const u = film.mods.sky?.uniforms; if (u) u.dbg.value = (t % 1) < 0.55 ? 1 : 2; }
