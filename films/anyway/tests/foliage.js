// tests/foliage.js — the foliage showcase: a garden lane with every kind, a showcase row, and a big scatter for cost.
//   node render.mjs --test=foliage --t=0.5,1.5,2.5,3.5,4.5,5.5 --scale=0.5 --out=out/foliage --sheet
// views by film time: 0 lane looking into the sun (back-lit) · 1 across the lane (side-lit) · 2 wall base close-up
// 3 aerial over the scatter · 4 front-lit lane · 5 showcase row · 10.x the side view during the aura (S.power ~ 0.9)
import * as F from '../src/env/foliage.js';

export const modules = ['sky'];
export const placeholders = [];

export async function setup(film) {
  const T = film.ctx.THREE, scene = film.scene;
  const t0 = performance.now();
  const ground = new T.Mesh(new T.PlaneGeometry(8000, 8000), new T.MeshStandardMaterial({ color: 0x77706a, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const lane = new T.Mesh(new T.PlaneGeometry(5.5, 140), new T.MeshStandardMaterial({ color: 0x3e3c3e, roughness: 0.55 }));
  lane.rotation.x = -Math.PI / 2; lane.position.set(200, 0.01, 110); lane.receiveShadow = true; scene.add(lane);
  const wallM = new T.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.9 });
  const garden = new T.MeshStandardMaterial({ color: 0x4f5a3a, roughness: 1 });
  for (const sx of [-1, 1]) {
    const w = new T.Mesh(new T.BoxGeometry(0.22, 1.5, 140), wallM); w.position.set(200 + sx * 3.2, 0.75, 110); w.castShadow = w.receiveShadow = true; scene.add(w);
    const gd = new T.Mesh(new T.PlaneGeometry(14, 140), garden); gd.rotation.x = -Math.PI / 2; gd.position.set(200 + sx * 10.3, 0.02, 110); gd.receiveShadow = true; scene.add(gd);
  }
  const list = [];
  const H = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 9; i++) {
    const z = 50 + i * 14 + H(i) * 5;
    list.push({ kind: i % 3 === 2 ? 'pine' : 'broadleaf', x: 200 - 7 - H(i + 1) * 4, z, height: i % 3 === 2 ? 4.5 + H(i + 2) * 2 : 7 + H(i + 3) * 4, seed: i });
    list.push({ kind: i % 4 === 1 ? 'pine' : 'broadleaf', x: 200 + 7 + H(i + 5) * 4, z: z + 6, height: i % 4 === 1 ? 4 + H(i + 6) * 2 : 6.5 + H(i + 7) * 4, seed: i + 50 });
    list.push({ kind: 'street', x: 200 - 15 - H(i + 8) * 4, z: z + 3, height: 9 + H(i + 9) * 4, seed: i + 90 });
    list.push({ kind: 'street', x: 200 + 16 + H(i + 10) * 3, z: z + 9, height: 10 + H(i + 11) * 3, seed: i + 130 });
  }
  for (let z = 42; z < 178; z += 0.55 + H(z) * 0.6) for (const sx of [-1, 1]) {
    if (H(z * 3 + sx) < 0.75) list.push({ kind: 'weeds', x: 200 + sx * (3.05 - H(z + 1) * 0.12), z: z + H(z + 2) * 0.3, size: 0.18 + H(z + 4) * 0.3, seed: z * 7 + sx });
  }
  for (let z = 46; z < 176; z += 1.6 + H(z * 5) * 3) for (const sx of [-1, 1]) {
    const r = H(z * 11 + sx * 3);
    if (r < 0.45) list.push({ kind: 'potted', x: 200 + sx * (2.75 - H(z) * 0.1), z, size: 0.45 + H(z + 9) * 0.6, seed: z * 3 + sx });
    else if (r < 0.62) list.push({ kind: 'hydrangea', x: 200 + sx * 2.55, z: z + 0.4, size: 0.7 + H(z + 3) * 0.5, seed: z * 5 + sx });
    else if (r < 0.75) list.push({ kind: 'bush', x: 200 + sx * 5.2, z: z + 0.5, size: 1.0 + H(z + 5) * 0.8, seed: z * 13 + sx });
  }
  for (let i = 0; i < 40; i++) list.push({ kind: 'bush', x: 200 + (i % 2 ? 1 : -1) * (4.5 + H(i * 9) * 6), z: 45 + H(i * 4) * 130, size: 0.9 + H(i * 6) * 1.2, seed: 300 + i });
  scene.add(F.scatter(list));
  // showcase row (unique shapes via makeTree / makeBush)
  const row = [['broadleaf', 9], ['pine', 5.5], ['street', 11], ['broadleaf', 7], ['pine', 4.2]];
  row.forEach(([kind, h], i) => { const t = F.makeTree({ kind, height: h, seed: 500 + i }); t.position.set(150 + i * 14, 0, 230); scene.add(t); });
  const small = [['bush', 1.4], ['hydrangea', 1.1], ['potted', 0.8, 'shrub'], ['potted', 0.9, 'strap'], ['potted', 1.0, 'tree'], ['potted', 0.7, 'flowers'], ['weeds', 0.4], ['hydrangea', 1.0]];
  small.forEach(([kind, s, plant], i) => { const b = F.makeBush({ kind, size: s, seed: 700 + i, plant, color: i === 7 ? 'pink' : undefined }); b.position.set(176 + i * 2.2, 0, 236); scene.add(b); });
  // the big scatter (performance): trees, bushes, weeds over a city-sized field
  const big = [];
  for (let i = 0; i < 2600; i++) { const r = H(i * 1.7); big.push({ kind: r < 0.45 ? 'street' : r < 0.85 ? 'broadleaf' : 'pine', x: 300 + H(i * 3.1) * 700, z: 300 + H(i * 5.3) * 900, height: 6 + H(i * 7.7) * 7, seed: i, lod: 1 }); }
  for (let i = 0; i < 2500; i++) big.push({ kind: H(i * 2.9) < 0.7 ? 'bush' : 'hydrangea', x: 300 + H(i * 4.3) * 700, z: 300 + H(i * 6.1) * 900, size: 0.8 + H(i * 8.3), seed: i + 9000, lod: 1 });
  for (let i = 0; i < 5000; i++) big.push({ kind: 'weeds', x: 300 + H(i * 1.3) * 700, z: 300 + H(i * 9.1) * 900, size: 0.3, seed: i + 20000 });
  scene.add(F.scatter(big, { detail: 'low' }));
  // atlas debug board (view 6)
  const M = F.materials();
  const bd = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ map: M.leaf.map, transparent: true, alphaTest: 0.05 }));
  bd.position.set(-2000, 40, 2000); scene.add(bd);
  const bk = new T.Mesh(new T.PlaneGeometry(44, 44), new T.MeshBasicMaterial({ color: 0x8090a0 })); bk.position.set(-2000, 40, 1999.9); scene.add(bk);
  // a pot/hydrangea group at the wall base for the close-up (view 2)
  const pots = [];
  for (let i = 0; i < 9; i++) pots.push({ kind: i % 3 === 1 ? 'hydrangea' : 'potted', x: 197.25 + (i % 2) * 0.12, z: 106 + i * 0.75, size: i % 3 === 1 ? 0.9 : 0.5 + (i % 4) * 0.15, seed: 900 + i });
  for (let i = 0; i < 16; i++) pots.push({ kind: 'weeds', x: 196.95, z: 105.6 + i * 0.45, size: 0.25 + (i % 3) * 0.08, seed: 950 + i });
  scene.add(F.scatter(pots));
  console.log(`[test] foliage built in ${(performance.now() - t0).toFixed(0)} ms (${list.length} lane items, ${big.length} scatter items)`);
}

const VIEWS = [
  { pos: [200.4, 1.6, 172], look: [199.6, 4.5, 110], fov: 58, r: 70 },
  { pos: [234, 3.2, 128], look: [200, 4.5, 124], fov: 50, r: 60 },
  { pos: [199.6, 1.15, 113.2], look: [197.3, 0.45, 108.6], fov: 50, r: 20 },
  { pos: [420, 140, 1350], look: [640, 0, 700], fov: 45, r: 450 },
  { pos: [200.3, 1.7, 38], look: [199.8, 4.5, 110], fov: 58, r: 70 },
  { pos: [184, 4, 262], look: [184, 4, 232], fov: 55, r: 50 },
  { pos: [-2000, 40, 2072], look: [-2000, 40, 2000], fov: 60, r: 50 },
];
export function camera(t, S, film) {
  const v = t >= 10 ? VIEWS[1] : VIEWS[Math.min(VIEWS.length - 1, Math.floor(t))];
  return { pos: v.pos, look: v.look, fov: v.fov, shadow: { center: v.look, radius: v.r } };
}