// City test scene: the city alone (plus the sky and stand-ins for scale) from the film's key viewpoints.
// t=1 shot A street level, 2 shot C3 wide, 3 from the sea side looking inland, 4 shot C1, 5 shot D, 6 aerial overview.
export const modules = ['sky', 'shore', 'city'];
export const placeholders = ['ape', 'lizard'];
const V = {
  1: { pos: [-10, 1.7, 290], look: [-2, 14, 30], fov: 62 },
  2: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
  3: { pos: [40, 42, -20], look: [30, 20, 420], fov: 55 },
  4: { pos: [-40, 6, 150], look: [0, 32, 30], fov: 52 },
  5: { pos: [96, 30, 145], look: [62, 44, 70], fov: 40 },
  6: { pos: [-420, 260, -260], look: [40, 0, 420], fov: 50 },
  7: { pos: [-60, 26, 150], look: [140, 18, 420], fov: 50 },
  8: { pos: [62, 9, 160], look: [62, 40, 820], fov: 45 },
  9: { pos: [-150, 160, 250], look: [-150, 0, 330], fov: 50 },
  10: { pos: [200, 140, 200], look: [250, 0, 330], fov: 50 },
};
export function camera(t) {
  const k = Math.max(1, Math.min(10, Math.round(t)));
  const c = V[k];
  return { ...c, shadow: { center: c.look, radius: 200 } };
}
