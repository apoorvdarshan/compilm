// Close look-dev views of fx/debris_b.js set pieces (same scene as tests/debris_b.js). Film time picks the prop:
//   3.0 + 0.1 k  at rest · 10.0 + 0.1 k  floating · 15.0 + 0.1 k  landed     k: 0 bench 1 vending 2 scooter 3 pond 4 house 5 booth 6 car
// node render.mjs --test=debris_b-close --t=3.0,10.0,15.0 --scale=0.35 --out=out/debris_b-close --sheet
export { modules, placeholders, setup } from './debris_b.js';
const PROPS = ['bench', 'vend', 'scoot', 'blobF', 'house', 'booth', 'alarm'];
const DIST = { bench: 3.4, vend: 4.2, scoot: 3.6, blobF: 12, house: 24, booth: 5.5, alarm: 9 };
export function camera(t, S, film) {
  const D = film.mods.debris_b; if (!D) return null;
  const THREE = film.ctx.THREE;
  let k = -1;
  for (const b of [3, 10, 15]) if (t >= b - 1e-6 && t < b + 0.7) k = Math.floor((t - b) / 0.1 + 1e-4);
  if (k < 0) return null;
  const name = PROPS[k], F = D[name]; if (!F) return null;
  const P = new THREE.Vector3(), Q = new THREE.Quaternion();
  D.pose(F, t, P, Q);
  const dir = new THREE.Vector3(0.35, name === 'house' ? 0.45 : 0.3, 1).normalize();
  const pos = P.clone().addScaledVector(dir, DIST[name]);
  if (name === 'blobF' && t < 5) pos.y = Math.max(pos.y, 4);
  return { pos: pos.toArray(), look: P.toArray(), fov: 40, near: 0.05 };
}