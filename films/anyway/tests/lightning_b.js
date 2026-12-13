// Test scene for fx/lightning_b.js (take B: anime lightning): the stand-in ape on a plaza-coloured ground, a sea,
// a few blocks for the flash light to land on, the floating debris (bolts strike it), the film's cameras and finish.
export const modules = ['sky', 'lightning_b', 'cam', 'post', 'debris'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 3000), new T.MeshStandardMaterial({ color: 0x7a706a, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = 1500; ground.receiveShadow = true; film.scene.add(ground);
  const sea = new T.Mesh(new T.PlaneGeometry(30000, 15000), new T.MeshStandardMaterial({ color: 0x24324f, roughness: 0.25, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -7500); film.scene.add(sea);
  const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mat = new T.MeshStandardMaterial({ color: 0xd8cfc4, roughness: 0.8 });
  for (let i = 0; i < 90; i++) {
    const x = (h(i) - 0.5) * 900, z = 110 + h(i + 50) * 700;
    if (Math.hypot(x - 62, z - 70) < 50 || Math.abs(x + 10) < 12) continue;
    const w = 14 + h(i + 9) * 26, d = 14 + h(i + 19) * 26, ht = 8 + h(i + 29) * 40;
    const b = new T.Mesh(new T.BoxGeometry(w, ht, d), mat); b.position.set(x, ht / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}