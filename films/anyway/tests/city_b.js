// city_b look-dev: sky + sea + shore + post + the film's cameras, stand-in monsters for scale.
// t >= 20: fixed look-dev views (lane, wide C3, lizard D, aerial overview, street level in the core, from the sea);
// otherwise the film's own cameras (cam module).
export const modules = ['sky', 'sea', 'shore', 'city_b', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
const V = {
  lane: { pos: [-10, 1.7, 285], look: [-2, 30, 30], fov: 62 },
  wide: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
  liz: { pos: [96, 30, 145], look: [62, 44, 70], fov: 40 },
  over: { pos: [-520, 300, 980], look: [40, 0, 260], fov: 50 },
  core: { pos: [196, 2, 250], look: [230, 40, 420], fov: 60 },
  sea: { pos: [60, 60, -120], look: [40, 10, 300], fov: 55 },
};
const order = ['lane', 'wide', 'liz', 'over', 'core', 'sea'];
export function camera(t, S) {
  if (t >= 20) return V[order[Math.min(order.length - 1, Math.floor((t - 20) / 0.17))]];
  return null;
}
