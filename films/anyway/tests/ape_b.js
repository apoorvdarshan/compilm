// Look-dev scene for src/chars/ape_b.js (take B of the star ape) in the film's magic-hour light.
//   node render.mjs --test=ape_b --t=1.0,3.6,6.5,9.5,12.65,13.5 --scale=0.5 --out=out/ape_b --sheet
// t < 2.15 idle (medium), 2.15-4.4 flinch / infected (close on face + crystal), 4.4-8.4 roar (medium),
// 8.4-12.6 gold (medium-close), 12.6+ hit / flight (follow cams). Add 100 to a time for a wide establishing view.
export const modules = ['sky', 'post', 'ape_b'];
export const placeholders = [];
export async function setup(film) {
  const T = film.ctx.THREE;
  if (film.mods.ape) console.log(`[test] ape_b built in ${(film.mods.ape.buildMs / 1000).toFixed(1)}s, ${film.mods.ape.vertexCount} body verts`);
  const sea = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x14243c, roughness: 0.12, metalness: 0.0 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -30 - 15000); film.scene.add(sea);
  const g = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x6a5e58, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, 0, -30 + 15000); g.receiveShadow = true; film.scene.add(g);
  const m = new T.MeshStandardMaterial({ color: 0x8a7c74, roughness: 0.85 });
  for (let i = 0; i < 70; i++) {
    const h = 6 + ((i * 37) % 23), x = -400 + ((i * 131) % 800), z = 130 + ((i * 71) % 500);
    if (Math.abs(x) < 70 && z < 160) continue;
    const b = new T.Mesh(new T.BoxGeometry(14, h, 14), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}
const add = (a, b) => [a.x + b[0], a.y + b[1], a.z + b[2]];
export function camera(t, S, film) {
  const ape = film.mods.ape;
  if (ape) ape.update(t, S);
  if (t >= 100) return { pos: [-60, 22, 230], look: [0, 34, 30], fov: 40 };
  if (t < 2.15) return { pos: [-42, 24, 130], look: [0, 33, 30], fov: 42 };
  if (t < 4.4) return { pos: [-30, 44, 118], look: [-6, 46, 30], fov: 36 };
  if (t < 8.4) return { pos: [-34, 16, 140], look: [0, 38, 30], fov: 46 };
  if (t < 12.6) return { pos: [34, 28, 135], look: [0, 55, 30], fov: 46 };
  const h = ape.joint('head'), c = ape.joint('chest');
  if (t < 12.8) return { pos: add(h, [16, -46, 62]), look: [h.x, h.y - 2, h.z], fov: 36, shadow: { center: [h.x, h.y, h.z], radius: 120 } };
  return { pos: add(c, [70, 10, 90]), look: [c.x, c.y, c.z], fov: 40, shadow: { center: [c.x, c.y, c.z], radius: 120 } };
}