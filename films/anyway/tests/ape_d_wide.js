// ape_d wide: low from the town (like shot C1), and a front-lit check from the beach side.
export const modules = ['sky', 'post', 'ape_d'];
export const placeholders = [];
export { setup } from './ape_d.js';
export function camera(t, S, film) {
  const ape = film.mods.ape;
  if (t >= 12.6) { const c = ape.joint('chest'); return { pos: [-60, 14, 70], look: [c.x, c.y, c.z], fov: 52 }; }
  return { pos: [-40, 6, 150], look: [0, 32, 30], fov: 52, shadow: { center: [0, 30, 30], radius: 100 } };
}