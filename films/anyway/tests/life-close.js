// life close-ups: debug cameras on each piece of life (pick the time to pick the view)
import { standInWorld } from './life-world.js';
export const modules = ['sky', 'shore', 'life', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) { standInWorld(film, false); }
export function camera(t, S, film) {
  const life = film.mods.life;
  const near = (a) => Math.abs(t - a) < 0.02;
  if (near(1.0)) return { pos: [-118, 2.2, 47], look: [-100, 1.0, 35], fov: 40 };                       // promenade traffic + strollers
  if (near(2.45)) return { pos: [-10, 1.7, 283], look: [-10, 14, 200], fov: 62 };                       // lane rooftop burst (shot-A camera, tilted up)
  if (near(5.2)) return { pos: [6, 2.2, 96], look: [-8, 1.6, 74], fov: 35 };                        // people fleeing toward us
  if (near(3.0)) return { pos: [10, 48, 70], look: [-10, 62, -60], fov: 40 };                          // gulls behind the ape
  if (near(10.7)) return { pos: [-40, 16, 300], look: [-95, 13, 238], fov: 40 };                       // train on the viaduct
  if (near(14.5)) { const b = life.boat.position; return { pos: [b.x + 30, 7, b.z + 26], look: [b.x, 0, b.z - 10], fov: 40 }; }   // boat + wake
  if (near(6.5)) return { pos: [0, 12, 210], look: [0, 25, 120], fov: 55 };                            // roar birds over the city
  return null;
}