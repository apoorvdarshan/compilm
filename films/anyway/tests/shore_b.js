// shore_b look-dev: the seaside park promenade from its own views (t < 2) and through the film's cameras (t >= 2).
export const modules = ['sky', 'sea', 'shore_b', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(4000, 3000), new T.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, -0.02, 40.6 + 1500); g.receiveShadow = true; film.scene.add(g);
}
const V = {
  west: { pos: [-64, 4.5, 34], look: [-150, 1.5, -4], fov: 50 },
  harbor: { pos: [-130, 34, 96], look: [-300, 6, -120], fov: 58 },
  beach: { pos: [-95, 1.7, -18], look: [-160, 2.5, -6], fov: 52 },
  bridge: { pos: [-82, 2.2, 18], look: [-110, 1.5, 6], fov: 48 },
};
export function camera(t, S, film) {
  if (t < 0.5) return V.west;
  if (t < 1.0) return V.harbor;
  if (t < 1.5) return V.beach;
  if (t < 2.0) return V.bridge;
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}