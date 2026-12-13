// Debug framing for fx/lightning.js: the whole stand-in ape from the front-right at mid distance (no aura, with post).
export { placeholders, setup, update } from './lightning.js';
export const modules = ['sky', 'lightning', 'post'];
export function camera(t, S) {
  const a = 0.35 + 0.15 * Math.sin(t * 0.7);
  return { pos: [130 * Math.sin(a), 26, 30 + 130 * Math.cos(a)], look: [0, 34, 30], fov: 40 };
}
