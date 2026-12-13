// The post test kit with the real sea module, looking out to sea at the setting sun.
export { placeholders, setup, update } from './post.js';
export const modules = ['sky', 'sea', 'post'];
export function camera(t) { return t < 1.5 ? { pos: [-20, 14, 70], look: [-90, 10, -600], fov: 55 } : { pos: [40, 30, 160], look: [0, 30, 30], fov: 50 }; }
