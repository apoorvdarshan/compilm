// Lizard test scene: ground, the stand-in ape for the tail hit, and cameras per time range.
//   t < 9.4  hero 3/4 view of the whole lizard     9.4–12  the city-wide angle (C3-like)
//   12–13    wide high view of the flick (does the tip really reach the ape?)   13–16 top-down   16+ close-up (F)
export const modules = ['sky', 'lizard'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x7d7670, roughness: 0.92 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  const sea = new T.Mesh(new T.PlaneGeometry(6000, 3000), new T.MeshStandardMaterial({ color: 0x2a4a6a, roughness: 0.3 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, -1530); film.scene.add(sea);
  // a few boxes for scale
  const m = new T.MeshStandardMaterial({ color: 0xb8aa98, roughness: 0.8 });
  for (let i = 0; i < 14; i++) { const h = 8 + (i * 37 % 17); const b = new T.Mesh(new T.BoxGeometry(14, h, 12), m); b.position.set(-120 + i * 26, h / 2, 150 + (i * 53 % 40)); b.castShadow = b.receiveShadow = true; film.scene.add(b); }
}
export function camera(t, S, film) {
  if (t < 9.4) return { pos: [150, 38, 205], look: [52, 33, 62], fov: 40 };
  if (t < 12) return { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 };
  if (t < 13) return { pos: [10, 150, 260], look: [30, 22, 40], fov: 55 };
  if (t < 16) return { pos: [30, 330, 41], look: [30, 0, 40], fov: 50 };
  return { pos: [78, 54, 112], look: [62, 57, 70], fov: 30 };
}
export function update(t, S, film) {
  if (Math.abs(t - 12.6) < 0.02) { const L = film.mods.lizard; const p = L.joint('tailTip'); console.log('[test] t=' + t.toFixed(3) + ' tailTip ' + p.toArray().map((v) => v.toFixed(1)).join(',') + ' target ' + L.hitTarget.toArray().join(',') + ' ' + L.hitInfo + ' build ' + L.buildSeconds.toFixed(1) + 's verts ' + L.vertexCount); }
}
