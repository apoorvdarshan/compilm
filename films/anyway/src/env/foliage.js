// Trees and plants (placeholder v1 — the foliage agent replaces this file, keeping the API).
//   makeTree({ kind: 'broadleaf'|'pine'|'street', height, seed })  -> THREE.Object3D (origin at the trunk base)
//   makeBush({ kind: 'bush'|'hydrangea'|'potted'|'weeds', size, seed }) -> THREE.Object3D
//   scatter(list) where list = [{ kind, x, y, z, height|size, seed, rotY }] -> one Object3D (instanced where possible)
import * as THREE from 'three';
const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
const leafM = new THREE.MeshStandardMaterial({ color: 0x3f6b33, roughness: 0.85 });
export function makeTree(o = {}) {
  const h = o.height ?? 8, g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.03, h * 0.045, h * 0.6, 8), trunkM); tr.position.y = h * 0.3; g.add(tr);
  const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(h * 0.35, 2), leafM); cr.position.y = h * 0.7; g.add(cr);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
export function makeBush(o = {}) {
  const s = o.size ?? 1, g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.5, 1), leafM); b.position.y = s * 0.45; g.add(b);
  return g;
}
export function scatter(list) {
  const g = new THREE.Group();
  for (const it of list) { const o = it.height ? makeTree(it) : makeBush(it); o.position.set(it.x, it.y ?? 0, it.z); o.rotation.y = it.rotY ?? 0; g.add(o); }
  return g;
}