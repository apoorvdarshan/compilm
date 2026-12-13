// life in the film's real framings: the neighbours that exist (sky, sea, shore, street), the cam module, post
import { standInWorld } from './life-world.js';
export const modules = ['sky', 'sea', 'shore', 'street', 'life', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  standInWorld(film, false);
  const L = film.mods.life;
  if (L) console.log(`[test] life: ${L.people.length} people, ${L.birds.length} birds, ${L.gulls.length} gulls, ${L.cars.length} cars`);
}
