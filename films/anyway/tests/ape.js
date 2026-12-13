// Test scene for chars/ape.js. The camera variant is picked from the frame number: round(t*30) % 3 →
// 0 face close-up, 1 medium (full body), 2 wide with scale props. So --t=3.5,3.5333,3.5667 gives all three at ~3.5 s.
export const modules = ['sky', 'ape'];
export const placeholders = [];

export async function setup(film) {
  const T = film.ctx.THREE;
  const sand = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x9a8a78, roughness: 0.95 }));
  sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; film.scene.add(sand);
  // a promenade strip and a few houses for scale (8–12 m tall), kept out of the ape's plaza
  const prom = new T.Mesh(new T.BoxGeometry(1400, 0.6, 40), new T.MeshStandardMaterial({ color: 0x8c8784, roughness: 0.8 }));
  prom.position.set(0, 0.3, 20); prom.receiveShadow = true; film.scene.add(prom);
  const sea = new T.Mesh(new T.PlaneGeometry(8000, 4000), new T.MeshStandardMaterial({ color: 0x31507a, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.2, -2030); film.scene.add(sea);
  const cols = [0xd9cfc0, 0xc9b8a3, 0xe8e0d2, 0xb8a58e, 0xd0c4b5];
  for (let i = 0; i < 60; i++) {
    const a = (i * 2.399) % (Math.PI * 2), r = 90 + (i * 37) % 260;
    const x = Math.cos(a) * r, z = 60 + Math.abs(Math.sin(a)) * r;
    const w = 7 + (i % 4) * 2, h = 6 + (i % 5) * 2.2, d = 8 + (i % 3) * 2;
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.85 }));
    b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
    const roof = new T.Mesh(new T.ConeGeometry(Math.max(w, d) * 0.75, 3, 4), new T.MeshStandardMaterial({ color: 0x4a4f63, roughness: 0.7 }));
    roof.position.set(x, h + 1.5, z); roof.rotation.y = Math.PI / 4; roof.castShadow = true; film.scene.add(roof);
  }
}

export function camera(t, S, film) {
  const v = Math.round(t * 30) % 3;
  const ape = film.mods.ape ?? film.placeholder('ape');
  if (S.flying || t >= 12.6) {
    const c = ape.bounds().center;
    if (v === 0) return { pos: [c.x - 30, c.y + 6, c.z + 70], look: [c.x, c.y, c.z], fov: 40 };
    if (v === 1) return { pos: [c.x - 80, c.y + 10, c.z + 150], look: [c.x, c.y, c.z], fov: 40 };
    return { pos: [-60, 14, 70], look: [c.x, c.y, c.z], fov: 52 };
  }
  const h = ape.joint('head');
  if (v === 0) return { pos: [h.x + 9, h.y - 3, h.z + 50], look: [h.x - 0.8, h.y - 2.5, h.z], fov: 34 };
  if (v === 1) return { pos: [-34, 26, 128], look: [-2, 33, 30], fov: 50 };
  return { pos: [-120, 12, 300], look: [0, 34, 30], fov: 46 };
}