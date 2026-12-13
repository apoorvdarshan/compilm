// Shot-A lane test: the street + sky + the stand-in ape, seen from the shot-A camera path (x = -10, eye level, z 290 -> 276).
export const modules = ['sky', 'street'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  // a plain ground so the open north end of the lane does not look into a void (the city module fills it in the film)
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.y = -0.02; g.receiveShadow = true; film.scene.add(g);
}
export function camera(t, S) {
  const v = typeof window !== 'undefined' ? new URLSearchParams(location.search).get('view') : null;
  const u = Math.min(1, Math.max(0, t / 2.6)), e = u * u * (3 - 2 * u);
  return { pos: [-10, 1.6, 290 - 14 * e], look: [-2, 12 + 34 * e, 30], fov: 62, shadow: { center: [-10, 6, 225], radius: 48 } };
}
