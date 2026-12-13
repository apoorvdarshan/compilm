export { modules, placeholders, setup } from './debris.js';
const LOOK = {
  5.4: { pos: [-14, 22, 76], look: [2, 0, 38], fov: 50 },
  8.6: { pos: [22, 28, 96], look: [0, 40, 30], fov: 42 },
  14.8: { pos: [-52, 4.5, 100], look: [-34, 2.5, 78], fov: 38 },
  17.0: { pos: [-60, 12, 135], look: [-20, 4, 60], fov: 50 },
};
export function camera(t) { for (const k of Object.keys(LOOK)) if (Math.abs(t - Number(k)) < 0.02) return LOOK[k]; return null; }
