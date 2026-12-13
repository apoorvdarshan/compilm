// lightning_b in context: the real ape, the aura and the floating debris, the film's cameras and finish.
export const modules = ['sky', 'ape', 'aura', 'debris', 'lightning_b', 'cam', 'post'];
export const placeholders = [];
export async function setup(film) {
  const T = film.ctx.THREE;
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 3000), new T.MeshStandardMaterial({ color: 0x7a706a, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = 1500; ground.receiveShadow = true; film.scene.add(ground);
  const sea = new T.Mesh(new T.PlaneGeometry(30000, 15000), new T.MeshStandardMaterial({ color: 0x24324f, roughness: 0.25, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -7500); film.scene.add(sea);
}