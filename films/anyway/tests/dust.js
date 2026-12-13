// Dust test scene: a stand-in ground (promenade/city slab, sand beach, sea), a few blocks beyond the plaza to check how
// the puffs meet geometry, the stand-in ape and lizard, and cameras chosen to look at each dust event.
export const modules = ['sky', 'sea', 'aura', 'dust', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];

export async function setup(film) {
  const T = film.ctx.THREE;
  const land = new T.Mesh(new T.PlaneGeometry(3000, 1600), new T.MeshStandardMaterial({ color: 0x8c8378, roughness: 0.95 }));
  land.rotation.x = -Math.PI / 2; land.position.set(0, 0, 800); land.receiveShadow = true; film.scene.add(land);
  const sand = new T.Mesh(new T.PlaneGeometry(3000, 31), new T.MeshStandardMaterial({ color: 0xc9b08a, roughness: 1 }));
  sand.rotation.x = -Math.PI / 2 - Math.atan(0.6 / 30); sand.position.set(0, -0.3, -15); sand.receiveShadow = true; film.scene.add(sand);
  const sea = new T.Mesh(new T.PlaneGeometry(6000, 4000), new T.MeshStandardMaterial({ color: 0x2a3a5a, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -2030); film.scene.add(sea);
  // blocks around the plaza edge
  const mat = new T.MeshStandardMaterial({ color: 0xb7aca0, roughness: 0.85 });
  const box = new T.BoxGeometry(1, 1, 1);
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI + 0.05, r = 95 + rnd() * 160;
    const x = Math.cos(a) * r * 1.4, z = 30 + Math.sin(a) * r;
    if (z < 110 || Math.hypot(x - 62, z - 70) < 60 || Math.abs(x) < 70 || Math.hypot(x + 40, z - 165) < 40 || Math.hypot(x - 46, z - 135) < 40 || Math.hypot(x - 120, z - 175) < 40 || Math.hypot(x + 60, z - 210) < 40) continue;
    const m = new T.Mesh(box, mat); const w = 10 + rnd() * 14, h = 8 + rnd() * 26, d = 10 + rnd() * 14;
    m.scale.set(w, h, d); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; film.scene.add(m);
  }
}

export function update(t, S, film) { const d = film.mods.dust; if (d) console.log('[test] dust lobes ' + d.count + ' t=' + t.toFixed(2)); }

const OWN = typeof location !== 'undefined' && /dustcam=own/.test(location.search);
export function camera(t, S, film) {
  if (!OWN && film.mods.cam) return film.mods.cam.camera(t, S);
  if (t < 2.6) return { pos: [-48, 52, 92], look: [-11, 47, 30], fov: 40 };
  if (t < 4.4) return { pos: [-30, 50, 70], look: [-10, 49, 30], fov: 38 };
  if (t < 7.2) return { pos: [-40, 9, 165], look: [0, 18, 30], fov: 55 };
  if (t < 9.4) return { pos: [46, 26, 135], look: [0, 16, 30], fov: 55 };
  if (t < 12.0) return { pos: [-150, 24, 330], look: [35, 30, 30], fov: 52 };
  if (t < 13.2) return { pos: [120, 34, 175], look: [10, 34, 25], fov: 52 };
  return { pos: [-60, 26, 210], look: [-20, 4, 60], fov: 55 };
}
