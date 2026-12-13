// gags: the film's cameras (cam module) over the context modules; stand-in characters where the real ones are missing
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'meteor', 'cam', 'gags'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  if (!film.mods.city) { const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.95 })); g.rotation.x = -Math.PI / 2; g.position.y = -0.02; g.receiveShadow = true; film.scene.add(g); }
}
