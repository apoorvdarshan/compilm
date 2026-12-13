// Test scene for fx/lightning.js: the stand-in ape on a plain ground, the film's own framing (fallback cameras).
export const modules = ['sky', 'aura', 'lightning', 'cam', 'post'];
export const placeholders = ['ape'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(8000, 8000), new T.MeshStandardMaterial({ color: 0x7d7a78, roughness: 0.85 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  // a few blocks for scale and occlusion (where the city would be)
  const m = new T.MeshStandardMaterial({ color: 0x9a8f88, roughness: 0.8 });
  for (let i = 0; i < 40; i++) {
    const h = 8 + ((i * 37) % 23), x = -300 + ((i * 97) % 600), z = 120 + ((i * 53) % 400);
    if (Math.hypot(x, z - 30) < 90 || Math.abs(x + 10) < 12) continue;
    const b = new T.Mesh(new T.BoxGeometry(14, h, 14), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}
export function update(t, S, film) {
  const l = film.mods.lightning;
  if (l && film._lastLog !== Math.round(t * 30)) { film._lastLog = Math.round(t * 30); console.log(`[test] t=${t.toFixed(3)} ${JSON.stringify(l.stats)} L=${l.lights.map((x) => Math.round(x.intensity)).join(',')}`); }
}