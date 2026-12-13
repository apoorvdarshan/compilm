// Test scene for chars/lizard_d.js in the film's own cameras (cam/shots.js), with the stand-in ape for the hit.
// Render: node render.mjs --test=lizard_d --t=1.0,11.0,12.1,12.45,12.6,17.2,19.0 --scale=0.4 --out=out/lizard_d --sheet
// (t < 9.4 has no lizard shot, so t=1.0 uses a full-body 3/4 view instead.)
export const modules = ['sky', 'post', 'cam', 'lizard_d'];
export const placeholders = ['ape'];

export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x8a7f74, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  const sea = new T.Mesh(new T.PlaneGeometry(8000, 4000), new T.MeshStandardMaterial({ color: 0x2c4a72, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, -2030); film.scene.add(sea);
  const cols = [0xd9cfc0, 0xc9b8a3, 0xe8e0d2, 0xb8a58e];
  for (let i = 0; i < 40; i++) {
    const a = (i * 2.399) % (Math.PI * 2), r = 130 + (i * 37) % 260;
    const x = Math.cos(a) * r, z = 90 + Math.abs(Math.sin(a)) * r;
    if (Math.hypot(x - 62, z - 70) < 60 || Math.hypot(x, z - 30) < 75) continue;
    const h = 7 + (i % 5) * 2;
    const b = new T.Mesh(new T.BoxGeometry(12, h, 12), new T.MeshStandardMaterial({ color: cols[i % 4], roughness: 0.85 }));
    b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}

export function camera(t, S, film) {
  if (t < 9.4) return { pos: [12, 36, 178], look: [58, 34, 60], fov: 50 };
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}