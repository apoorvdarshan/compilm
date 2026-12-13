// Sky look-dev: a dark sea plane and a plain ground for the horizon, the stand-in ape for scale.
// t < 2.6: fixed test views (lane, looking up, inland, wide C3, shore E); later: the film's fallback cameras.
export const modules = ['sky'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const sea = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x0c1830, roughness: 0.08, metalness: 0.0 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -30 - 15000); film.scene.add(sea);
  const g = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x5d5450, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, 0, -30 + 15000); g.receiveShadow = true; film.scene.add(g);
  // a few blocks so the frame reads like a town edge
  const m = new T.MeshStandardMaterial({ color: 0x8a7c74, roughness: 0.85 });
  for (let i = 0; i < 60; i++) {
    const h = 6 + ((i * 37) % 23), x = -400 + ((i * 131) % 800), z = 120 + ((i * 71) % 500);
    if (Math.abs(x + 10) < 12) continue;
    const b = new T.Mesh(new T.BoxGeometry(14, h, 14), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}
const V = {
  lane: { pos: [-10, 1.7, 290], look: [0, 40, 30], fov: 62 },
  up: { pos: [-10, 1.7, 290], look: [-10, 200, 200], fov: 75 },
  inland: { pos: [0, 20, 100], look: [0, 60, 700], fov: 55 },
  wide: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
  shore: { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },
  sun: { pos: [7, 47, 64], look: [0, 51, 30], fov: 34 },
};
export function camera(t, S) {
  if (t < 0.4) return V.lane;
  if (t < 0.8) return V.up;
  if (t < 1.2) return V.inland;
  if (t < 1.6) return V.wide;
  if (t < 2.0) return V.shore;
  if (t < 2.6) return V.sun;
  return null;
}