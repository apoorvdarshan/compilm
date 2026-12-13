// Lizard face close-ups (look-dev): t<12 idle, 12–13 glance/flick, 16+ "...anyway."
export const modules = ['sky', 'lizard'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x7d7670, roughness: 0.92 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
}
export function camera(t, S, film) {
  if (t < 12) return { pos: [92, 62, 128], look: [62, 56, 74], fov: 34 };
  if (t < 16) return { pos: [100, 46, 140], look: [62, 52, 72], fov: 40 };
  return { pos: [80, 58, 128], look: [62, 56, 74], fov: 32 };
}
