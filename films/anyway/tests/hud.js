// The HUD over the film's own framing: sky (if it exists), the camera module (if it exists) and the stand-in characters.
export const modules = ['sky', 'cam', 'hud'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x7d7470, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  // a little city-ish clutter so readability is judged over detail, not a flat colour
  const box = new T.BoxGeometry(1, 1, 1), mat = new T.MeshStandardMaterial({ color: 0xb8a89a, roughness: 0.8 });
  const n = 260, im = new T.InstancedMesh(box, mat, n), m = new T.Matrix4();
  for (let i = 0; i < n; i++) {
    const h = (k) => { const x = Math.sin((i * 13.7 + k) * 127.1) * 43758.5; return x - Math.floor(x); };
    const x = -500 + 1000 * h(1), z = 60 + 900 * h(2);
    if (Math.hypot(x, z - 30) < 80 || Math.hypot(x - 62, z - 70) < 50) continue;
    const s = 8 + 20 * h(3), y = 6 + 40 * h(4);
    m.compose(new T.Vector3(x, y / 2, z), new T.Quaternion(), new T.Vector3(s, y, s)); im.setMatrixAt(i, m);
  }
  film.scene.add(im);
}