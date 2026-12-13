// Test scene for fx/hit.js: the tail hit and the flight with the film's own cameras (shots D and E).
//   node render.mjs --test=hit --t=12.6,12.7,12.9,13.4,14.2 --scale=0.5 --out=out/hit --sheet
// Stand-in ground and sea are added when the real environment modules are not loaded.
export const modules = ['sky', 'cam', 'hit', 'post'];
export const placeholders = ['ape', 'lizard'];

export async function setup(film) {
  const T = film.ctx.THREE, L = film.ctx.LAYOUT;
  if (!film.mods.sea) {
    const sea = new T.Mesh(new T.PlaneGeometry(30000, 30000), new T.MeshStandardMaterial({ color: 0x24305a, roughness: 0.2, metalness: 0.3 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = L.seaLevel; film.scene.add(sea);
  }
  if (!film.mods.city) {
    const land = new T.Mesh(new T.PlaneGeometry(2400, 1300), new T.MeshStandardMaterial({ color: 0x8a7a6c, roughness: 0.95 }));
    land.rotation.x = -Math.PI / 2; land.position.set(0, 0.05, 600); land.receiveShadow = true; film.scene.add(land);
    const cols = [0xd9cfc0, 0xc9b8a3, 0xe8e0d2, 0xb8a58e, 0xd0c4b5];
    for (let i = 0; i < 90; i++) {
      const a = (i * 2.399) % (Math.PI * 2), r = 90 + (i * 37) % 300;
      const x = Math.cos(a) * r, z = 80 + Math.abs(Math.sin(a)) * r;
      if (Math.hypot(x - 62, z - 70) < 50 || Math.hypot(x, z - 30) < 70) continue;
      const w = 7 + (i % 4) * 2, h = 6 + (i % 5) * 2.2, d = 8 + (i % 3) * 2;
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.85 }));
      b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
    }
  }
}