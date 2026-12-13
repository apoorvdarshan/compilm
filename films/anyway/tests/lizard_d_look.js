// Look-dev for chars/lizard_d.js: the view is picked from the frame number, round(t*30) % 4 →
// 0 full body 3/4 front-left, 1 face close-up (like shot F), 2 side profile with the whole tail, 3 overhead hit check.
// So --t=1.0,1.0333,1.0667,1.1 gives all four views at ~1 s.
export const modules = ['sky', 'post', 'lizard_d'];
export const placeholders = ['ape'];

export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x8a7f74, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  const cols = [0xd9cfc0, 0xc9b8a3, 0xe8e0d2, 0xb8a58e];
  for (let i = 0; i < 24; i++) {
    const x = 120 + (i % 6) * 22, z = 20 + Math.floor(i / 6) * 26, h = 7 + (i % 4) * 1.7;
    const b = new T.Mesh(new T.BoxGeometry(12, h, 12), new T.MeshStandardMaterial({ color: cols[i % 4], roughness: 0.85 }));
    b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}

export function camera(t, S, film) {
  const v = Math.round(t * 30) % 4;
  const L = film.mods.lizard_d ?? film.mods.lizard;
  const e = L ? L.joint('eyeL').add(L.joint('eyeR')).multiplyScalar(0.5) : { x: 62, y: 60, z: 82 };
  const m = L ? L.joint('mouth') : { x: 62, y: 54, z: 86 };
  const f = { x: e.x + (m.x - e.x) * 0.42, y: e.y + (m.y - e.y) * 0.42, z: e.z + (m.z - e.z) * 0.42 };
  if (v === 0) return { pos: [10, 34, 175], look: [58, 34, 60], fov: 50 };
  if (v === 1) return { pos: [f.x + 4, f.y - 3, f.z + 50], look: [f.x, f.y - 0.6, f.z], fov: 28.8 };
  if (v === 2) return { pos: [190, 30, 20], look: [62, 26, 30], fov: 50 };
  return { pos: [70, 190, 120], look: [34, 10, 40], fov: 55 };
}