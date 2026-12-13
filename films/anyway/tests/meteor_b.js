// meteor_b look-dev: the shot-A lane (street + sky + the stand-in ape) seen through the film's own cameras, with the real grade.
export const modules = ['sky', 'street', 'cam', 'post', 'anime2d', 'meteor_b'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.y = -0.02; g.receiveShadow = true; film.scene.add(g);
}
