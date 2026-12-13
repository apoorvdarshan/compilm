// ape_d close-up: the face (like shot B), slightly to the right of centre.
export const modules = ['sky', 'post', 'ape_d'];
export const placeholders = [];
export { setup } from './ape_d.js';
export function camera(t, S, film) {
  const ape = film.mods.ape;
  const h = ape.joint('head');
  return { pos: [h.x + 9, h.y - 3, h.z + 34], look: [h.x - 1.5, h.y - 2.5, h.z], fov: 34, shadow: { center: [h.x, h.y, h.z], radius: 50 } };
}