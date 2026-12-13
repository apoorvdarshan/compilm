// Look-dev scene for src/chars/toon.js: SDF test shapes (an ape-ish bust with fur tufts, a scaly lizard head,
// a skinned furry tail, a glowing crystal, eyes in every state, and a row of ramp spheres) under the film's lights.
//   node render.mjs --test=toon --t=2,5.5,8.6,10.5 --scale=0.5 --out=out/toon --sheet
//   t < 4: backlit from the city side (the film's usual view, sun behind the subjects)
//   4..7: front-lit (sun behind the camera)   7..10: side-lit   >= 10: eye close-ups
import * as THREE from 'three';
import { meshSDF, union, sphere, ellipsoid, capsule, roundCone, subtract, mirrorX } from '../src/lib/sdf.js';
import { toonMaterial, outline, eyeMaterial, glowMaterial, furShells } from '../src/chars/toon.js';

export const modules = ['sky', 'post'];
export const placeholders = [];

const live = {};

export async function setup(film) {
  const scene = film.scene;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x8c817a, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---- ape-ish bust (fur body + skin face + eyes + crystal)
  const ape = new THREE.Group(); ape.position.set(-17, 0, 0); scene.add(ape);
  const furF = union(3.0,
    ellipsoid(0, 11, 0, 9.5, 9, 6.5),
    mirrorX(sphere(8.5, 15.5, 0, 5.2)),
    mirrorX(capsule(9.5, 14, 0.5, 13, 3, 3, 3.3)),
    sphere(0, 22.5, -0.5, 5.6),
    capsule(-3.6, 24.6, 3.2, 3.6, 24.6, 3.2, 1.5),
  );
  const furGeo = meshSDF(furF, { min: [-17, -1, -9], max: [17, 30, 9], res: 110 });
  const furMat = toonMaterial({ color: 0x5b4740, rimStrength: 1.0 });
  const fur = new THREE.Mesh(furGeo, furMat); fur.castShadow = fur.receiveShadow = true; ape.add(fur);
  outline(fur, { px: 2.6, depthBias: 0.4, color: 0x1e1018 });
  furShells(fur, { spacing: 1.7, length: 3.4, width: 1.9, lift: 0.22, flow: [0, -1, 0.15], seed: 3,
    mask: (x, y, z, nx, ny, nz) => (z > 2.0 && y > 17 && y < 27 && Math.abs(x) < 4.5 ? 0 : 1), outline: { color: 0x1e1018 } });
  const faceF = union(1.2, ellipsoid(0, 20.6, 4.3, 3.9, 3.0, 2.6), ellipsoid(0, 23.0, 3.6, 3.6, 2.4, 2.2));
  const faceGeo = meshSDF(faceF, { min: [-6, 16, 0], max: [6, 27, 8], res: 70 });
  const face = new THREE.Mesh(faceGeo, toonMaterial({ color: 0xb48e7a, spec: 0.0 })); face.castShadow = face.receiveShadow = true; ape.add(face);
  outline(face, { px: 2.4, depthBias: 0.15, color: 0x2a141a });
  const eyeGeo = new THREE.SphereGeometry(0.85, 32, 24);
  live.apeEyes = [];
  for (const s of [-1, 1]) {
    const em = eyeMaterial({ iris: 0x6a3d1e, lidColor: 0xb48e7a, glow: 0xc8fbff, lid: 0.12, lidTilt: -0.15 * s });
    const e = new THREE.Mesh(eyeGeo, em); e.position.set(s * 1.75, 23.0, 5.25); e.rotation.y = s * 0.12; ape.add(e); live.apeEyes.push(em);
    outline(e, { px: 1.8, color: 0x1a0c10 });
  }
  // crystal in the left shoulder
  const cr = new THREE.Group(); cr.position.set(-8.6, 18.8, 2.2); ape.add(cr);
  const cmat = glowMaterial(0x6ff2ff, 3.2, { facets: 1, core: 0.7 });
  for (let i = 0; i < 5; i++) {
    const g = new THREE.OctahedronGeometry(1, 0); g.scale(0.55, 1.9, 0.55);
    const c = new THREE.Mesh(g, cmat); c.position.set((i - 2) * 0.55, 0.6 + (i % 2) * 0.3, (i % 3) * 0.3); c.rotation.set(0.35 * (i - 2), 0.4 * i, -0.4 * (i - 2)); cr.add(c);
  }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(3.4, 32, 16), glowMaterial(0x58e8ff, 1.4, { mode: 'halo', power: 2.5, opacity: 0.8 })); cr.add(halo);
  live.halo = halo.material;

  // ---- lizard head + neck with scales, slit eyes, half-lidded
  const liz = new THREE.Group(); liz.position.set(17, 0, 0); liz.rotation.y = -0.35; scene.add(liz);
  const lizF = union(2.2,
    roundCone(0, 0, -2, 0, 15, 1, 7.5, 4.3),
    ellipsoid(0, 18.2, 4.5, 4.4, 3.6, 7.2),
    ellipsoid(0, 15.8, 6.0, 3.6, 2.2, 6.2),
    mirrorX(capsule(2.6, 20.4, 2.5, 3.4, 20.6, 7.6, 1.15)),
  );
  const lizGeo = meshSDF(lizF, { min: [-9, -3, -10], max: [9, 24, 13], res: 110 });
  const lizMat = toonMaterial({ color: 0x46695a, scales: 1.1, spec: 0.5, specSize: 0.05 });
  const head = new THREE.Mesh(lizGeo, lizMat); head.castShadow = head.receiveShadow = true; liz.add(head);
  outline(head, { px: 2.6, depthBias: 0.3, color: 0x0e1a16 });
  live.lizEyes = [];
  for (const s of [-1, 1]) {
    const em = eyeMaterial({ iris: 0xf2b636, pupil: 0x0a0a08, slit: 1, irisSize: 0.95, pupilSize: 0.42, lid: 0.47, lidBottom: 0.12, lidColor: 0x3f6150, ring: 0.5 });
    const e = new THREE.Mesh(eyeGeo, em); e.scale.setScalar(1.05); e.position.set(s * 3.15, 19.6, 8.4); e.rotation.y = s * 0.55; liz.add(e); live.lizEyes.push(em);
    outline(e, { px: 1.8, color: 0x0e1a16 });
  }

  // ---- skinned furry tail (tests SkinnedMesh outline + fur skinning)
  const tg = new THREE.CylinderGeometry(1.0, 2.6, 22, 24, 22, false); tg.translate(0, 11, 0);
  const P = tg.attributes.position, si = [], sw = [];
  for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 22 * 3; const b0 = Math.min(2, Math.floor(y)); const f = Math.min(1, Math.max(0, y - b0)); si.push(b0, Math.min(3, b0 + 1), 0, 0); sw.push(1 - f, f, 0, 0); }
  tg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); tg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const bones = []; let prev = null;
  for (let i = 0; i < 4; i++) { const b = new THREE.Bone(); b.position.y = i === 0 ? 0 : 22 / 3; if (prev) prev.add(b); bones.push(b); prev = b; }
  const tail = new THREE.SkinnedMesh(tg, toonMaterial({ color: 0xc9a27c })); tail.add(bones[0]); tail.bind(new THREE.Skeleton(bones));
  tail.position.set(0, 0, -8); tail.castShadow = tail.receiveShadow = true; scene.add(tail);
  outline(tail, { px: 2.4, depthBias: 0.2 });
  furShells(tail, { spacing: 1.5, length: 2.4, width: 1.5, lift: 0.25, flow: [0, 1, 0], seed: 7 });
  live.bones = bones;

  // ---- ramp spheres
  const sg = new THREE.SphereGeometry(2.4, 64, 32);
  const specs = [
    { color: 0xf4f0ea }, { color: 0xe8b496, steps: 2 }, { color: 0xc23a34, steps: 4 },
    { color: 0x2e2a3a, spec: 0.9, specType: 'band', specSize: 0.12, specColor: 0xe9dcff },
    { color: 0x3d7a4e, spec: 0.8, specSize: 0.1 }, { color: 0xf0c64a, emissive: 0xffa020, emissiveIntensity: 0.0 },
  ];
  specs.forEach((o, i) => { const m = new THREE.Mesh(sg, toonMaterial(o)); m.position.set(-15 + i * 6, 2.4, 13); m.castShadow = m.receiveShadow = true; scene.add(m); outline(m, { px: 2.4 }); });
  // a post casting a shadow across the spheres
  const post = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 1.2), new THREE.MeshStandardMaterial({ color: 0x555055 })); post.position.set(-2, 15, 6); post.castShadow = true; scene.add(post);
}

export function camera(t, S) {
  if (t < 1.5) return { pos: [-12, 17, 44], look: [-17, 15, 0], fov: 40 };          // backlit ape bust
  if (t < 2.5) return { pos: [27, 19, 40], look: [17, 15, 3], fov: 40 };           // backlit lizard head
  if (t < 3.5) return { pos: [-1, 7, 36], look: [-1, 4, 6], fov: 46 };             // backlit spheres + tail
  if (t < 7) return { pos: [-6, 16, -58], look: [0, 12, 0], fov: 46 };             // front-lit (sun behind the camera)
  if (t < 10) return { pos: [62, 17, 18], look: [0, 13, 2], fov: 42 };             // side
  if (t < 12) return { pos: [-15, 23, 22], look: [-17, 22.2, 4], fov: 32 };        // ape face, blank glowing eye
  return { pos: [27, 21, 24], look: [17, 19, 6], fov: 30 };                         // lizard eyes
}

export function update(t, S) {
  const blank = t > 10 && t < 12 ? 1 : 0;
  live.apeEyes?.forEach((m, i) => { m.userData.uniforms.blank.value = i === 0 ? blank : 0; m.userData.uniforms.glowAmount.value = i === 0 ? blank : 0; });
  if (live.bones) { live.bones[1].rotation.z = 0.35; live.bones[2].rotation.z = 0.45; live.bones[3].rotation.x = 0.3; }
}