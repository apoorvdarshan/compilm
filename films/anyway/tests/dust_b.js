// Look-dev scene for fx/dust_b.js (painted dust & smoke, direction B): the sky, the stand-in ape (+ the stand-in lizard the
// camera module measures), a plain plaza / beach / sea, a few city blocks for scale, the film's own cameras and the finish.
export const modules = ['sky', 'dust_b', 'cam', 'post'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE, S = film.scene;
  const ground = new T.Mesh(new T.PlaneGeometry(4000, 3000), new T.MeshStandardMaterial({ color: 0x6d655f, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 1470); ground.receiveShadow = true; S.add(ground);
  const sand = new T.Mesh(new T.PlaneGeometry(4000, 32), new T.MeshStandardMaterial({ color: 0xb59a78, roughness: 0.95 }));
  sand.rotation.x = -Math.PI / 2; sand.position.set(0, -0.25, -14); sand.receiveShadow = true; S.add(sand);
  const sea = new T.Mesh(new T.PlaneGeometry(40000, 20000), new T.MeshStandardMaterial({ color: 0x1b2846, roughness: 0.12, metalness: 0.3 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -10030); S.add(sea);
  const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mats = [0xcfc4b8, 0xb9aea6, 0xa49a94, 0xd8cdbf].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  for (let i = 0; i < 140; i++) {
    const x = (h(i) - 0.5) * 900, z = 105 + h(i + 50) * 700;
    if (Math.hypot(x - 62, z - 70) < 52 || Math.hypot(x, z - 30) < 78 || Math.abs(x + 10) < 10) continue;
    const w = 12 + h(i + 9) * 20, d = 12 + h(i + 19) * 20, ht = 8 + h(i + 29) * 34;
    const b = new T.Mesh(new T.BoxGeometry(w, ht, d), mats[i % 4]); b.position.set(x, ht / 2, z); b.castShadow = b.receiveShadow = true; S.add(b);
  }
}