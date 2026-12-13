// haze look-dev: the film's own cameras (cam module) over the sky, sea, shore and lane, with stand-in city blocks
// where the city module is missing. Debug views inside shot G: t 20.4-20.7 the harbour plumes, 20.7-21 a wide bay.
export const modules = ['sky', 'sea', 'shore', 'street', 'haze', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  if (!film.mods.city) {
    const g = new T.Mesh(new T.PlaneGeometry(2400, 1200), new T.MeshStandardMaterial({ color: 0x4f4a48, roughness: 0.95 }));
    g.rotation.x = -Math.PI / 2; g.position.set(0, -0.03, 40 + 600); g.receiveShadow = true; film.scene.add(g);
    let s = 12345; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const mats = [0x8a7c74, 0x9c8f86, 0x7d7470, 0xa49a90].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.85 }));
    for (let i = 0; i < 900; i++) {
      const x = -700 + 1400 * R(), z = 45 + 1000 * R();
      if (Math.hypot(x, z - 30) < 75 || Math.hypot(x - 62, z - 70) < 50) continue;
      if (Math.abs(x + 10) < 26 && z > 130 && z < 320) continue;
      const w = 8 + 10 * R(), d = 8 + 10 * R(), h = 5 + 9 * R() + (R() < 0.08 ? 20 * R() : 0);
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), mats[i % 4]); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
    }
  }
}
const DBG = [
  { t0: 20.4, t1: 20.7, pos: [-120, 22, 120], look: [-200, 52, -70], fov: 55 },
  { t0: 20.7, t1: 21.1, pos: [-74, 30, 166], look: [-140, 50, -600], fov: 60 },
];
export function camera(t, S, film) {
  const d = DBG.find((v) => t >= v.t0 && t < v.t1);
  if (d) return { roll: 0, shadow: { center: d.look, radius: 160 }, ...d };
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}

