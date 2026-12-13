// Test scene for env/street_c.js (DIRECTION C: the shot-A lane as a canal lane).
// The film's own shot-A camera (cam/shots.js) frames it; the city is off, so a plain ground plane fills the world
// beyond the strip and the stand-in ape stands on the promenade.
export const modules = ['sky', 'street_c', 'cam', 'post'];
export const placeholders = ['ape'];
export async function setup(film) {
  const THREE = film.ctx.THREE;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, -0.08, 600); g.receiveShadow = true; film.scene.add(g);
  // a few low blocks beyond the north end of the lane so the horizon is not empty (stand-ins for city.js)
  const m = new THREE.MeshStandardMaterial({ color: 0x8d8580, roughness: 0.9 });
  const R = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 60; i++) {
    const x = -160 + R(i) * 320, z = 112 + R(i + 99) * 24, w = 6 + R(i + 7) * 10, h = 4 + R(i + 3) * 7;
    if (Math.abs(x) < 75) continue;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}