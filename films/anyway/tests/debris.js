// Debris test scene: a flat promenade + plaza, a strip of beach and the sea, stand-in ape and lizard.
// Cameras: by default the film's own framing; `look` times below use inspection cameras instead.
export const modules = ['sky', 'debris'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const ground = new T.Mesh(new T.PlaneGeometry(3000, 1400), new T.MeshStandardMaterial({ color: 0x5d5a5c, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = 700; ground.receiveShadow = true; film.scene.add(ground);
  const beach = new T.Mesh(new T.PlaneGeometry(3000, 32), new T.MeshStandardMaterial({ color: 0xc9b493, roughness: 1 }));
  beach.rotation.x = -Math.PI / 2 + 0.03; beach.position.set(0, -0.9, -15); beach.receiveShadow = true; film.scene.add(beach);
  const sea = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x2a4a6a, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -3030); film.scene.add(sea);
  const wall = new T.Mesh(new T.BoxGeometry(3000, 1.2, 0.6), new T.MeshStandardMaterial({ color: 0xb8b2a8, roughness: 0.9 }));
  wall.position.set(0, 0.0, 0.2); wall.castShadow = true; wall.receiveShadow = true; film.scene.add(wall);
}
const LOOK = {
  // t: camera
  4.2: { pos: [-62, 7, 128], look: [-25, 6, 50], fov: 50 },          // rest: parked cars, vending machines, house, lamps
  5.3: { pos: [-30, 34, 112], look: [0, 0, 40], fov: 48 },            // cracks opening, crater lip
  6.6: { pos: [-60, 16, 150], look: [0, 18, 40], fov: 55 },           // lift-off
  8.6: { pos: [-40, 6, 150], look: [0, 32, 30], fov: 55 },            // floating, gold kick (C1-like)
  11.0: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },        // C3-like wide
  13.9: { pos: [-70, 9, 130], look: [-30, 10, 70], fov: 50 },         // falling, house flipping
  14.5: { pos: [-62, 6, 112], look: [-34, 3, 78], fov: 45 },          // house lands upside down
  16.5: { pos: [-75, 14, 140], look: [-10, 2, 55], fov: 55 },         // aftermath
};
export function camera(t) {
  for (const k of Object.keys(LOOK)) if (Math.abs(t - Number(k)) < 0.02) return LOOK[k];
  return null;
}