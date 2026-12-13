export { modules, placeholders, setup } from './debris.js';
const LOOK = {
  6.9: { pos: [-55, 10, 150], look: [-5, 16, 40], fov: 52 },
  10.5: { pos: [-40, 8, 150], look: [0, 30, 30], fov: 55 },
  14.8: { pos: [-52, 4.5, 100], look: [-34, 2.5, 78], fov: 38 },
};
export function camera(t) { for (const k of Object.keys(LOOK)) if (Math.abs(t - Number(k)) < 0.02) return LOOK[k]; return null; }
