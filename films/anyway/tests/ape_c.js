// Look-dev for chars/ape_c.js (take C of the star ape): a plain promenade + sea, magic-hour sky, cameras that frame
// the face. node render.mjs --test=ape_c --t=1.0,3.6,6.5,9.5,12.65,13.5 --scale=0.5 --out=out/ape_c --sheet
import * as THREE from 'three';

export const modules = ['sky', 'post', 'ape_c'];
export const placeholders = [];

export async function setup(film) {
  const scene = film.scene;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 3000), new THREE.MeshStandardMaterial({ color: 0x8a7f78, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 1500 - 30); ground.receiveShadow = true; scene.add(ground);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(60000, 30000), new THREE.MeshStandardMaterial({ color: 0x1a2a48, roughness: 0.12, metalness: 0.0 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -30 - 15000); scene.add(sea);
  const m = new THREE.MeshStandardMaterial({ color: 0x9c8e86, roughness: 0.85 });
  for (let i = 0; i < 70; i++) {
    const h = 6 + ((i * 37) % 23), x = -400 + ((i * 131) % 800), z = 120 + ((i * 71) % 500);
    if (Math.hypot(x, z - 30) < 90) continue;
    const b = new THREE.Mesh(new THREE.BoxGeometry(14, h, 14), m); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
  }
}

function faceCam(film, t, S, dist, fov, up = 0, side = 0) {
  const ape = film.ctx.get('ape'); ape.update(t, S);
  const head = ape.joint('head'); const hb = ape.bones.head;
  const fwd = new THREE.Vector3(0, 0, 1).transformDirection(hb.matrixWorld);
  const upv = new THREE.Vector3(0, 1, 0).transformDirection(hb.matrixWorld);
  const rgt = new THREE.Vector3(1, 0, 0).transformDirection(hb.matrixWorld);
  const pos = head.clone().addScaledVector(fwd, dist).addScaledVector(upv, up).addScaledVector(rgt, side);
  return { pos: pos.toArray(), look: head.toArray(), fov };
}

export function camera(t, S, film) {
  if (t < 2.15) return { pos: [26, 30, 128], look: [0, 36, 30], fov: 46 };                 // medium, backlit from the city
  if (t < 4.4) return { pos: [-20, 40, 88], look: [-4.5, 48.5, 32], fov: 40 };             // close: face + crystal
  if (t < 7.2) return { pos: [-38, 7, 140], look: [0, 33, 30], fov: 50 };                  // roar, low and wide
  if (t < 12.6) return faceCam(film, t, S, 62, 34, -12, 10);                               // gold close-up
  if (t < 13.0) return faceCam(film, t, S, 46, 36, 0, 4);                                  // the hit: shock face
  const ape = film.ctx.get('ape'); ape.update(t, S);
  const c = ape.joint('chest');
  return { pos: [-60, 14, 70], look: c.toArray(), fov: 40 };                                // flight, from the shore
}