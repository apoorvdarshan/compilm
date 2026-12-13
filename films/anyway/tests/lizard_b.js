// Test scene for chars/lizard_b.js (the goofy-theropod take on the lizard).
//   node render.mjs --test=lizard_b --t=1,11,12.1,12.45,12.6,17.2,19 --scale=0.5 --out=out/lizard_b --sheet
// Cameras: the film's own shots (cam module) for 11–19 s; a full-body three-quarter view at 1.0; extra views
// on neighbouring frames: 1.0333 face close-up, 1.0667 side profile, 12.6333 wide overhead of the contact.
import * as THREE from 'three';

export const modules = ['sky', 'cam', 'post', 'lizard_b'];
export const placeholders = ['ape'];

export async function setup(film) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x8f8178, roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 4000), new THREE.MeshStandardMaterial({ color: 0x3a5585, roughness: 0.2, metalness: 0.1 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, -2030); film.scene.add(sea);
  // a few houses for scale (7-12 m), outside both plazas
  const cols = [0xd9cfc0, 0xc9b8a3, 0xe8e0d2, 0xb8a58e, 0xd0c4b5];
  for (let i = 0; i < 70; i++) {
    const a = (i * 2.399) % (Math.PI * 2), r = 120 + (i * 37) % 300;
    const x = Math.cos(a) * r, z = 60 + Math.abs(Math.sin(a)) * r;
    if (Math.hypot(x - 62, z - 70) < 50 || Math.hypot(x, z - 30) < 75) continue;
    const w = 7 + (i % 4) * 2, h = 6 + (i % 5) * 2.2, d = 8 + (i % 3) * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.85 }));
    b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}

const f = (t) => Math.round(t * 30);
export function camera(t, S, film) {
  const liz = film.mods.lizard_b;
  const fr = f(t);
  if (fr === f(1.0)) return { pos: [140, 40, 190], look: [62, 32, 60], fov: 50, shadow: { center: [62, 30, 40], radius: 110 } };
  if (fr === f(1.0333)) { const h = liz.joint('head'); return { pos: [h.x + 9, h.y - 3, h.z + 44], look: [h.x, h.y - 0.8, h.z + 3], fov: 30, shadow: { center: [h.x, h.y, h.z], radius: 40 } }; }
  if (fr === f(1.0667)) return { pos: [215, 38, 55], look: [62, 30, 48], fov: 52, shadow: { center: [62, 30, 40], radius: 110 } };
  if (fr === f(12.6333) || fr === f(12.5333)) return { pos: [60, 230, 210], look: [30, 20, 40], fov: 52, shadow: { center: [30, 20, 40], radius: 130 } };
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}

let logged = false;
export function update(t, S, film) {
  const liz = film.mods.lizard_b; if (!liz) return;
  if (!logged) { logged = true; console.log(`[test] lizard_b contact error ${liz.contactError?.toFixed(3)} m, corr ${JSON.stringify(liz.corr)}, hit ${liz.hitPoint?.toArray().map((v) => v.toFixed(1))}`); }
  const tip = liz.joint('tailTip'), ape = film.ctx.get('ape');
  const ch = ape?.joint ? ape.joint('chest') : new THREE.Vector3(0, 34, 30);
  console.log(`[test] t=${t.toFixed(3)} tip ${tip.toArray().map((v) => v.toFixed(1))} d(apeChest)=${tip.distanceTo(ch).toFixed(1)} eyes ${liz.joint('eyeL').toArray().map((v) => v.toFixed(1))}`);
}