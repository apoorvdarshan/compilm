// tests/foliage_base.js — timing baseline for tests/foliage.js (same cameras and ground, no foliage)
import { camera as cam } from './foliage.js';
export const modules = ['sky'];
export async function setup(film) {
  const T = film.ctx.THREE;
  const g = new T.Mesh(new T.PlaneGeometry(8000, 8000), new T.MeshStandardMaterial({ color: 0x77706a, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
}
export const camera = cam;
