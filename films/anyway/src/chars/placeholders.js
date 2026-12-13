// Stand-in characters with the same interface as the real ones (chars/ape.js, chars/lizard.js), so effects, cameras and
// tests can be built before the characters exist. Plain capsules, sized from story.js.
import * as THREE from 'three';
import { LAYOUT, APE, LIZARD, apeFlight, T, smooth } from '../story.js';

function capsule(r, len, color) { return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.8 })); }

export class PlaceholderApe {
  constructor(ctx) {
    this.ctx = ctx; this.root = new THREE.Group(); this.root.position.set(...LAYOUT.ape); ctx.scene.add(this.root);
    this.body = new THREE.Group(); this.root.add(this.body);
    const fur = 0x3a2c26;
    const torso = capsule(13, 18, fur); torso.position.y = 34; this.body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), torso.material); head.position.y = APE.height - 7; this.body.add(head);
    for (const s of [-1, 1]) { const arm = capsule(4.5, 26, fur); arm.position.set(s * 17, 30, 0); arm.rotation.z = s * 0.25; this.body.add(arm);
      const leg = capsule(5.5, 14, fur); leg.position.set(s * 7, 10, 0); this.body.add(leg); }
    this.J = { head: [0, APE.height - 7, 0], eyeL: [-3, APE.height - 6, 7], eyeR: [3, APE.height - 6, 7], mouth: [0, APE.height - 10, 7], chest: [0, 38, 6], back: [0, 38, -8],
      shoulderL: [-14, 46, 0], shoulderR: [14, 46, 0], crystal: [-11, 46, 3], handL: [-21, 16, 2], handR: [21, 16, 2], footL: [-7, 0, 2], footR: [7, 0, 2], hairTop: [0, APE.height + 1, 0] };
    for (const s of this.body.children) s.castShadow = true;
  }
  joint(name, target = new THREE.Vector3()) { const j = this.J[name] ?? this.J.chest; this.root.updateMatrixWorld(); return target.set(...j).applyMatrix4(this.body.matrixWorld); }
  bounds() { this.root.updateMatrixWorld(); return { center: new THREE.Vector3(0, 32, 0).applyMatrix4(this.body.matrixWorld), radius: 17, height: APE.height }; }
  update(t, S) {
    this.root.visible = this.root.visible && !(S.splash > 0.1);
    if (S.flying || S.splash > 0) {
      const f = apeFlight(Math.min(1, S.fly)); this.root.position.set(...f.pos);
      this.body.position.set(0, 32, 0); this.body.rotation.set(f.spin, 0, 0.3 * f.spin); this.body.position.y = 0; this.body.translateY(-32); this.body.position.y += 32;
    } else { this.root.position.set(...LAYOUT.ape); this.body.rotation.set(0, 0, 0); this.body.position.set(0, Math.sin(t * 1.3) * 0.3, 0); }
  }
}

export class PlaceholderLizard {
  constructor(ctx) {
    this.ctx = ctx; this.root = new THREE.Group(); this.root.position.set(...LAYOUT.lizard); ctx.scene.add(this.root);
    const skin = 0x2f4a3c;
    const body = capsule(12, 26, skin); body.position.y = 30; this.root.add(body);
    const head = capsule(6, 8, skin); head.position.set(0, LIZARD.height - 6, 4); head.rotation.x = Math.PI / 2; this.root.add(head);
    this.tail = new THREE.Group(); this.tail.position.set(0, 14, -8); this.root.add(this.tail);
    const tl = capsule(5, LIZARD.tail - 10, skin); tl.rotation.x = Math.PI / 2; tl.position.z = -LIZARD.tail / 2; this.tail.add(tl);
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  joint(name, target = new THREE.Vector3()) {
    this.root.updateMatrixWorld();
    if (name === 'tailTip') return target.set(0, 0, -LIZARD.tail).applyMatrix4(this.tail.matrixWorld);
    if (name === 'tailMid') return target.set(0, 0, -LIZARD.tail / 2).applyMatrix4(this.tail.matrixWorld);
    const J = { head: [0, LIZARD.height - 6, 6], mouth: [0, LIZARD.height - 9, 12], eyeL: [-3, LIZARD.height - 4, 9], eyeR: [3, LIZARD.height - 4, 9], chest: [0, 38, 8], footL: [-7, 0, 0], footR: [7, 0, 0] };
    return target.set(...(J[name] ?? J.chest)).applyMatrix4(this.root.matrixWorld);
  }
  bounds() { this.root.updateMatrixWorld(); return { center: new THREE.Vector3(0, 30, 0).applyMatrix4(this.root.matrixWorld), radius: 14, height: LIZARD.height }; }
  update(t, S) {
    // the swing: the tail sweeps round (seen from above) and passes the ape at T.hit
    const toApe = Math.atan2(LAYOUT.ape[0] - LAYOUT.lizard[0], LAYOUT.ape[2] - LAYOUT.lizard[2]);
    const sw = S.flick > 0 && S.flick < 1 ? Math.sin(Math.PI * S.flick) : 0;
    this.tail.rotation.y = toApe + Math.PI - 1.2 + 2.4 * smooth(0, 1, S.flick) * (S.flick < 1 ? 1 : 0) + (S.flick >= 1 ? 1.2 : 0) * 0;
    this.tail.rotation.y = S.flick > 0 ? toApe + Math.PI + (S.flick - 0.67) * 3.0 * (S.flick < 1 ? 1 : 0) : Math.PI * 0.85;
    this.root.rotation.y = -0.4 * sw + (S.turn ?? 0) * 1.8;
    if (S.turn > 0) this.root.position.set(LAYOUT.lizard[0] + 25 * S.turn, 0, LAYOUT.lizard[2] + 15 * S.turn);
  }
}