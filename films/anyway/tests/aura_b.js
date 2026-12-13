// aura_b look-dev: the classic cel aura on the stand-in ape, with the film's cameras (cam) and grade (post).
// A plain promenade-coloured ground and a few blocks for scale; the sky for context.
export const modules = ['sky', 'aura_b', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const sea = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x0c1830, roughness: 0.08, metalness: 0.0 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -30 - 15000); film.scene.add(sea);
  const g = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x6d6460, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, 0, -30 + 15000); g.receiveShadow = true; film.scene.add(g);
  const m = new T.MeshStandardMaterial({ color: 0x8a7c74, roughness: 0.85 });
  for (let i = 0; i < 90; i++) {
    const h = 6 + ((i * 37) % 23), x = -500 + ((i * 131) % 1000), z = 110 + ((i * 71) % 600);
    if (Math.abs(x + 10) < 12 || Math.hypot(x - 62, z - 70) < 50) continue;
    const b = new T.Mesh(new T.BoxGeometry(14, h, 14), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}
// 12.85-12.95: a side view of the flight to check the comet trail (everything else: the film's cameras)
export function camera(t, S, film) {
  if (t > 12.85 && t < 12.95) { const a = film.ctx.get('ape').bounds().center; return { pos: [a.x + 260, a.y + 20, a.z + 120], look: [a.x, a.y, a.z], fov: 40 }; }
  return null;
}
