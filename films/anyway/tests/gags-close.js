// gags close-ups: debug cameras on each gag (the time picks the gag), same modules as tests/gags.js
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'cam', 'gags'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  if (!film.mods.city) { const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.95 })); g.rotation.x = -Math.PI / 2; g.position.y = -0.02; g.receiveShadow = true; film.scene.add(g); }
}
export function camera(t, S, film) {
  const g = film.mods.gags; if (!g) return null;
  if (!g.ready) g.layout();
  const THREE = film.ctx.THREE;
  const P = (o) => { o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); };
  if (S.shot === 'A') { const c = g.cat.position; return { pos: [c.x + 0.9, c.y + 0.5, c.z + 1.25], look: [c.x, c.y + 0.32, c.z], fov: 32, shadow: { center: [c.x, c.y, c.z], radius: 6 } }; }
  if (g.orbit && g.orbit[S.shot]) { const c = g.heliPos(g.orbit[S.shot], t, { C1: 4.4, C2: 7.2, C3: 9.4 }[S.shot]).pos; return { pos: [c.x + 16, c.y + 5, c.z + 18], look: [c.x, c.y + 1.5, c.z], fov: 40 }; }
  if (S.shot === 'E' && t < 15.0) { const c = P(g.man); return { pos: [c.x + 2.4, c.y + 1.3, c.z + 3.4], look: [c.x, c.y + 0.8, c.z], fov: 38, shadow: { center: [c.x, c.y, c.z], radius: 8 } }; }
  if (S.shot === 'E') { const c = P(g.gullRig); return { pos: [c.x + 0.4, c.y + 0.4, c.z + 1.5], look: [c.x, c.y + 0.22, c.z], fov: 34, shadow: { center: [c.x, c.y, c.z], radius: 4 } }; }
  if (S.shot === 'F') { const liz = film.ctx.get('lizard'); liz.update?.(t, S); const F = g.headFrame(liz); const c = F.o.clone().addScaledVector(F.up, g.tSpot ? g.tSpot.u : 4); return { pos: [c.x + 4, c.y + 3, c.z + 10], look: [c.x, c.y + 1.0, c.z], fov: 30 }; }
  return null;
}
