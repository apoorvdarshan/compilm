// cam_b's contact sheet: every shot of direction B with whatever world exists (characters real or stand-ins).
export const modules = ['sky', 'far', 'haze', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'debris', 'splash', 'post', 'cam_b'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  if (!film.mods.city) {
    const g = new T.Mesh(new T.PlaneGeometry(1600, 1200), new T.MeshStandardMaterial({ color: 0x5a5450, roughness: 0.95 }));
    g.rotation.x = -Math.PI / 2; g.position.set(0, -0.03, 640); g.receiveShadow = true; film.scene.add(g);
  }
  if (!film.mods.sea) {
    const w = new T.Mesh(new T.PlaneGeometry(20000, 20000), new T.MeshStandardMaterial({ color: 0x1a3550, roughness: 0.1 }));
    w.rotation.x = -Math.PI / 2; w.position.set(0, film.ctx.LAYOUT.seaLevel, -9000); film.scene.add(w);
  }
}