// sky_b test: the sky (plus the sea for reflections and a stand-in ape for scale) from five views.
// Render at t = 0.5 wide, 1.5 lane, 2.5 inland, 3.5 shore, 6.5 looking up (power rising), 10.5 looking up (gold, full power).
export const modules = ['sky_b', 'sea', 'post'];
export const placeholders = ['ape'];
const V = {
  lane: { pos: [-10, 1.7, 290], look: [0, 40, 30], fov: 62 },
  up: { pos: [-40, 6, 150], look: [5, 560, 10], fov: 75 },
  inland: { pos: [0, 30, 40], look: [0, 40, 600], fov: 55 },
  wide: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
  shore: { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },
};
export function camera(t) {
  const k = t < 1 ? 'wide' : t < 2 ? 'lane' : t < 3 ? 'inland' : t < 4 ? 'shore' : 'up';
  return { ...V[k] };
}