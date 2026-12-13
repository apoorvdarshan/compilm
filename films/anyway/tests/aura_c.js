// aura_c test scene: the sky, the real camera moves, a stand-in ape on a plain ground with a few blocks for scale.
export const modules = ['sky', 'cam', 'post', 'aura_c'];
export const placeholders = ['ape'];
export async function setup(film) {
  const THREE = film.ctx.THREE;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x55525c, roughness: 0.92 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  const m = new THREE.MeshStandardMaterial({ color: 0x8a8790, roughness: 0.8 });
  for (let i = 0; i < 70; i++) {
    const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const a = h(i * 3.1) * Math.PI * 2, r = 85 + h(i * 5.7) * 260;
    const x = Math.cos(a) * r, z = 30 + Math.abs(Math.sin(a)) * r;
    const w = 10 + h(i * 2.3) * 18, hh = 8 + h(i * 9.1) * 40;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), m); b.position.set(x, hh / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}