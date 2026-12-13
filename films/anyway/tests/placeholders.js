// Smoke test: the empty world with the stand-in characters.
export const modules = [];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
}
