// Vehicles (placeholder v1 — the vehicles agent replaces this file, keeping the API).
//   makeCar({ kind: 'kei'|'sedan'|'van'|'taxi'|'truck'|'bus', color, lights: 0..1, seed }) -> THREE.Object3D, origin at the
//   ground centre, facing +z, real size in metres.   makeBoat({ kind: 'fishing'|'ferry'|'yacht', seed }) -> Object3D at the waterline.
import * as THREE from 'three';
const SIZES = { kei: [1.48, 1.7, 3.4], sedan: [1.75, 1.45, 4.6], van: [1.7, 1.9, 4.7], taxi: [1.7, 1.5, 4.6], truck: [2.2, 3.0, 7.5], bus: [2.5, 3.2, 11] };
export function makeCar(o = {}) {
  const [w, h, l] = SIZES[o.kind ?? 'sedan'] ?? SIZES.sedan;
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.6, l), new THREE.MeshStandardMaterial({ color: o.color ?? 0xd8d8d8, roughness: 0.4, metalness: 0.3 })); b.position.y = h * 0.4; g.add(b);
  const c = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, h * 0.4, l * 0.55), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.2 })); c.position.y = h * 0.85; g.add(c);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
export function makeBoat(o = {}) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 12), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 })); b.position.y = 0.6; g.add(b);
  return g;
}