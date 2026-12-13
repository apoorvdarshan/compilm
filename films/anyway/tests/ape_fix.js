// Close-ups for the ape fix pass (face ink, mouth corners, flame hair). Variant from the frame number: round(t*30) % 4 →
// 0 face front, 1 face 3/4 low (like shot B), 2 head side/back (hair sweep), 3 medium from the front.
export const modules = ['sky', 'ape'];
export const placeholders = [];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.MeshStandardMaterial({ color: 0x8a7a6c, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
}
export function camera(t, S, film) {
  const v = Math.round(t * 30) % 4;
  const ape = film.mods.ape;
  const h = ape.joint('head'), m = ape.joint('mouth');
  const c = { x: (h.x + m.x) / 2, y: (h.y + m.y) / 2, z: (h.z + m.z) / 2 };
  if (v === 0) return { pos: [c.x + 2, c.y + 1, c.z + 42], look: [c.x, c.y, c.z], fov: 30 };
  if (v === 1) return { pos: [c.x - 16, c.y - 12, c.z + 40], look: [c.x, c.y + 1, c.z], fov: 30 };
  if (v === 2) return { pos: [h.x + 52, h.y + 14, h.z - 22], look: [h.x, h.y + 6, h.z - 3], fov: 34 };
  return { pos: [8, 38, 120], look: [0, 40, 30], fov: 40 };
}
