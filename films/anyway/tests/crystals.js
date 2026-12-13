// Test scene for fx/crystals.js: a plain promenade/plaza, a strip of beach, the sea, stand-in ape + lizard.
// The film's own cameras (cam module) except at a few inspection times below.
export const modules = ['sky', 'cam', 'post', 'crystals'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const ground = new T.Mesh(new T.PlaneGeometry(3000, 1400), new T.MeshStandardMaterial({ color: 0x5d5a5c, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = 700; ground.receiveShadow = true; film.scene.add(ground);
  const beach = new T.Mesh(new T.PlaneGeometry(3000, 32), new T.MeshStandardMaterial({ color: 0xc9b493, roughness: 1 }));
  beach.rotation.x = -Math.PI / 2 + 0.03; beach.position.set(0, -0.9, -15); beach.receiveShadow = true; film.scene.add(beach);
  const sea = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x2a4a6a, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -3030); film.scene.add(sea);
}
const LOOK = {
  3.5: { pos: [-30, 10, 74], look: [0, 3, 33], fov: 48 },          // the first clusters at his feet
  7.0: { pos: [-22, 6, 70], look: [-6, 3, 50], fov: 45 },           // close look-dev view of a ray of clusters
  8.55: { pos: [-44, 9, 112], look: [0, 7, 42], fov: 50 },         // the gold wave flaring through the field
  12.8: { pos: [-55, 14, 120], look: [0, 6, 50], fov: 55 },         // the shatter
  13.6: { pos: [-55, 14, 120], look: [0, 4, 50], fov: 55 },         // shards drifting down
};
export function update(t, S, film) {
  const c = film.mods.crystals;
  if (c && !film._crLog) { film._crLog = 1; console.log(`[test] crystals: ${c.sites.length} clusters, ${c.crystals.length} crystals, ${c.shards.length} shards, ${c.glints.count} glints`); }
}
export function camera(t, S, film) {
  for (const k of Object.keys(LOOK)) if (Math.abs(t - Number(k)) < 0.02) return LOOK[k];
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}