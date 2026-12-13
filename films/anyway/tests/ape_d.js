// ape_d look-dev: medium 3/4 view from the city side (the film's backlit magic-hour angle), following the flight.
//   node render.mjs --test=ape_d --t=1.0,3.6,6.5,9.5,12.65,13.5 --scale=0.4 --out=out/ape_d --sheet
export const modules = ['sky', 'post', 'ape_d'];
export const placeholders = [];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x7d7670, roughness: 0.92 }));
  g.rotation.x = -Math.PI / 2; g.position.z = 3000 - 30; g.receiveShadow = true; film.scene.add(g);
  const sea = new T.Mesh(new T.PlaneGeometry(20000, 10000), new T.MeshStandardMaterial({ color: 0x1d3552, roughness: 0.25 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -5030); film.scene.add(sea);
  const m = new T.MeshStandardMaterial({ color: 0xb8aa98, roughness: 0.8 });
  for (let i = 0; i < 18; i++) { const h = 8 + (i * 37 % 17); const b = new T.Mesh(new T.BoxGeometry(14, h, 12), m); b.position.set(-200 + i * 26, h / 2, 170 + (i * 53 % 60)); b.castShadow = b.receiveShadow = true; film.scene.add(b); }
}
export function camera(t, S, film) {
  const ape = film.mods.ape;
  if (t >= 12.6) {
    const c = ape.joint('chest');
    return { pos: [c.x - 55, c.y + 18, c.z + 120], look: [c.x, c.y, c.z], fov: 42, shadow: { center: [c.x, c.y, c.z], radius: 120 } };
  }
  if (t < 2.6) return { pos: [46, 34, 138], look: [0, 32, 30], fov: 42, shadow: { center: [0, 30, 30], radius: 90 } };
  return { pos: [-44, 30, 140], look: [0, 34, 30], fov: 42, shadow: { center: [0, 30, 30], radius: 90 } };
}