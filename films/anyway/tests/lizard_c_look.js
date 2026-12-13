// Look-dev views for chars/lizard_c.js. The view is picked from the frame number: round(t*30) % 5 →
// 0 face close-up (front), 1 full body 3/4 front, 2 side profile, 3 top-down over the flick, 4 face 3/4 from the left.
// So --t=12.6,12.6333,12.6667,12.7,12.7333 gives all five at ~12.6 s.
export const modules = ['sky', 'post', 'lizard_c'];
export const placeholders = ['ape'];
export { setup } from './lizard_c.js';

export function camera(t, S, film) {
  const v = Math.round(t * 30) % 5;
  const liz = film.mods.lizard ?? film.placeholder('lizard');
  const h = liz.joint('head'), m = liz.joint('mouth');
  const face = h.clone().lerp(m, 0.45);
  if (v === 0) return { pos: [face.x + 3, face.y - 2, face.z + 46], look: [face.x, face.y - 0.6, face.z], fov: 28.8 };
  if (v === 1) return { pos: [-10, 30, 190], look: [50, 30, 40], fov: 50 };
  if (v === 2) return { pos: [250, 34, 30], look: [40, 30, 20], fov: 42 };
  if (v === 3) return { pos: [-70, 70, 170], look: [18, 30, 45], fov: 40 };
  return { pos: [face.x - 30, face.y + 4, face.z + 30], look: [face.x, face.y - 1, face.z], fov: 30 };
}