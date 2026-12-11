// Where the two falling keys are at any moment: a steady descent, drifting and swaying, coming to rest.
import * as THREE from 'three';
import { inv, smooth } from './util.js';
import { TREE } from './city.js';
import { LAND } from './story.js';

export const KEY1 = { start: TREE.clone().add(new THREE.Vector3(2.4, 5.8, 1.6)), end: TREE.clone().add(new THREE.Vector3(0.02, 0.006, 0.0)), t0: 7.0, t1: LAND, spin: 1.45, seed: 3 };
const k2 = TREE.clone().add(new THREE.Vector3(13.5, 15.5, 8.0));
export const KEY2 = { start: k2, end: k2.clone().add(new THREE.Vector3(2.2, -7.5, 1.5)), t0: 76.8, t1: 84.0, spin: 1.4, seed: 3, ease: 0.07 };      // it lets go gently, then falls at its own pace

export function keyPos(K, t) {
  const tt = Math.min(Math.max(t, K.t0), K.t1), a = K.ease ?? 0, u0 = inv(K.t0, K.t1, tt);
  const u = a ? (u0 - a * (1 - Math.exp(-u0 / a))) / (1 - a * (1 - Math.exp(-1 / a))) : u0;
  const p = K.start.clone().lerp(K.end, u), sway = 1 - smooth(inv(0.75, 1.0, u));
  p.x += 0.35 * Math.sin(u * 7.0 + K.seed) * sway;
  p.z -= 0.28 * Math.sin(u * 5.3 + 1.7 * K.seed) * sway;
  return p;
}