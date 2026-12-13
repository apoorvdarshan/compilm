// street_b look-dev: the shot-A lane (take B) with the sky, the stand-in ape and the film's own camera.
// A little context beyond the lane (test only): ground, sea, a few low blocks along the sightline.
export const modules = ['sky', 'street_b', 'cam', 'post'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const sea = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x0c1830, roughness: 0.08 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -30 - 15000); film.scene.add(sea);
  const g = new T.Mesh(new T.PlaneGeometry(4000, 3000), new T.MeshStandardMaterial({ color: 0x4d4642, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, -0.03, 1500 - 30); g.receiveShadow = true; film.scene.add(g);
  const m = new T.MeshStandardMaterial({ color: 0x8a7c74, roughness: 0.85 });
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 160; i++) {
    const x = -300 + r() * 600, z = 40 + r() * 600, h = 4 + r() * 9, w = 6 + r() * 8;
    if (Math.hypot(x, z - 30) < 75) continue;
    if (x > -30 && x < 10 && z > 120 && z < 320) continue;      // the lane's footprint
    const lx = -10 + 10 * (283 - z) / 253;                       // keep the sightline to the ape open
    if (z < 140 && Math.abs(x - lx) < 18 && h > 6) continue;
    const b = new T.Mesh(new T.BoxGeometry(w, h, w), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}