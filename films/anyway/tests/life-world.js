// Stand-in world for the life tests only (ground, beach, sea, road strips, a few houses) — not part of the film.
export function standInWorld(film, full = true) {
  const T = film.ctx.THREE, scene = film.scene;
  const add = (w, d, x, z, color, y = 0, rough = 0.9) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ color, roughness: rough }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
  };
  add(3000, 1200, 0, 640, 0x76706a, 0);
  if (full) {
    add(3000, 40, 0, 20, 0x9c958c, 0.01);
    add(3000, 9.5, 0, 34.75, 0x38383c, 0.02, 0.6);
    add(3000, 30, 0, -15, 0xc9b28c, -0.05);
    const sea = add(6000, 6000, 0, -3030, 0x1a3552, -0.6, 0.12); sea.material.metalness = 0.1;
  }
  for (const z of [122, 332, 520, 760]) add(3000, 8, 0, z, 0x3c3c40, 0.02, 0.6);
  for (const x of [-560, -350, -170, 170, 350, 560]) add(8, 1000, x, 610, 0x3c3c40, 0.025, 0.6);
  // houses along the shot-A lane and a sprinkle of blocks
  const hm = new T.MeshStandardMaterial({ color: 0xd8cfc4, roughness: 0.85 });
  const rm = new T.MeshStandardMaterial({ color: 0x4a4f5c, roughness: 0.7 });
  let s = 1;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  if (full) for (const sd of [-1, 1]) for (let z = 145; z < 310; z += 11 + r() * 4) {
    const w = 8 + r() * 3, h = 5.5 + r() * 2.5, d = 9;
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), hm); b.position.set(-10 + sd * (2.75 + 1 + w / 2), h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
    const roof = new T.Mesh(new T.BoxGeometry(w + 0.8, 0.5, d + 0.8), rm); roof.position.set(b.position.x, h + 0.25, z); scene.add(roof);
  }
  for (let i = 0; i < 160; i++) {
    const x = (r() * 2 - 1) * 650, z = 130 + r() * 900;
    if (Math.hypot(x, z - 30) < 110 || Math.hypot(x - 62, z - 70) < 60) continue;
    if (Math.abs(x + 10) < 30 && z < 330) continue;
    if ([122, 332, 520, 760].some((rz) => Math.abs(z - rz) < 20) || [-560, -350, -170, 170, 350, 560].some((rx) => Math.abs(x - rx) < 20)) continue;
    if (Math.abs(z - 132) < 14) continue;
    const w = 12 + r() * 14, h = 8 + r() * 22, d = 12 + r() * 12;
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), hm); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
  }
}