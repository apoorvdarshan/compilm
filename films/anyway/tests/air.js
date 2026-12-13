// air look-dev: sky + sea + the film's cameras (cam) + the finish (post), the stand-ins for scale.
// Special frames give close-up "model sheet" views of each actor at its staged position:
//   t=1.1 (frame 34): jet 1 close    t=20.0 (frame 601): jet 2 close    t=20.1 (frame 604): blimp close
//   t=20.4 (frame 613): birds close
export const modules = ['sky', 'sea', 'street', 'meteor', 'cam', 'post', 'air'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, -0.02, 3000 + 40); film.scene.add(g);
}
const close = (target, off, fov = 30) => ({ pos: [target.x + off[0], target.y + off[1], target.z + off[2]], look: [target.x, target.y, target.z], fov, near: 0.5 });
export function camera(t, S, film) {
  const f = Math.round(t * 30) + 1;
  const air = film.mods.air;
  if (air) {
    const G = air.stage.G, A = air.stage.A;
    if (f === 34) return close(air.path(A.jet1, t), [70, -55, 90], 40);
    if (f === 601) return close(air.path(G.jet2, t), [30, -20, 110], 40);
    if (f === 604) return close(air.path(G.blimp, t), [40, -18, 70], 40);
    if (f === 613) return close(air.path(G.birds[0], t), [10, -3, 22], 45);
  }
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}