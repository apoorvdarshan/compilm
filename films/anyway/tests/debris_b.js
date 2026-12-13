// Look-dev for fx/debris_b.js with the film's real cameras (cam module), the stand-in characters, a paved stand-in
// ground and a dark sea. Use: node render.mjs --test=debris_b --t=4,7,10,13.8,14.6 --scale=0.35 --out=out/debris_b --sheet
export const modules = ['sky', 'cam', 'post', 'debris_b'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const sea = new T.Mesh(new T.PlaneGeometry(60000, 30000), new T.MeshStandardMaterial({ color: 0x0c1830, roughness: 0.08, metalness: 0.0 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -6 - 15000); film.scene.add(sea);
  let tex = null;
  try { tex = await film.ctx.tex('square_concrete_pavers'); } catch (e) { tex = null; }
  const gm = new T.MeshStandardMaterial({ color: 0xc4bcb0, roughness: 0.92 });
  if (tex) { const d = tex.diff.clone(); d.repeat.set(900, 900); d.needsUpdate = true; gm.map = d; }
  const g = new T.Mesh(new T.PlaneGeometry(3000, 3000), gm);
  g.rotation.x = -Math.PI / 2; g.position.set(0, 0, 1500 - 6); g.receiveShadow = true; film.scene.add(g);
}