// Close-up look-dev view of fx/splash.js (same shore position as shot E, long lens on the splash point).
import { T, apeFlight } from '../src/story.js';
export { modules, placeholders, setup, update } from './splash.js';
export function camera(t, S) {
  const pos = [-60, 14, 70];
  if (t < T.splash - 0.45) { const p = apeFlight(Math.min(1, S.fly)).pos; return { pos, look: [p[0], p[1] + 30, p[2]], fov: 12 }; }
  return { pos, look: [258, 58, -820], fov: 15 };
}