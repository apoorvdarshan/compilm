// Close on the crystal for the meteor-hit arcs (2.15–2.5).
export { placeholders, setup, update } from './lightning.js';
export const modules = ['sky', 'lightning', 'post'];
export function camera(t, S) { return { pos: [-48, 54, 84], look: [-11, 46, 30], fov: 32 }; }
