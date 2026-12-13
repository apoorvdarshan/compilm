// Falling rain: thin streaks in the air between the camera and the street, each falling on its own fixed path, so
// any frame can be drawn alone. One-pixel lines, lit by a single colour from the street's light.
import * as THREE from 'three';

const N = 3000;
const R = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

export class Rain {
  constructor(scene) {
    this.seed = Array.from({ length: N }, (_, i) => [R(i, 1), R(i, 2), R(i, 3), R(i, 4)]);
    this.pos = new Float32Array(N * 6); this.col = new Float32Array(N * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    this.mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.mesh = new THREE.LineSegments(geo, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  update(s, light) {
    const P = this.pos, C = this.col, t = s.t;
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = this.seed[i];
      const on = d < s.rain ? 1 : 0;
      const fall = 6.5 + c * 2.0, H = 2.6;
      const y = H - ((t * fall / H + c * 7.0) % 1) * H;
      const x = -2.2 + a * 4.4 + 0.06 * t, z = -0.1 + b * 3.5;
      const len = 0.07 + fall * 0.012;
      P.set([x, y, z, x + 0.01, y - len, z], i * 6);
      const k = on * (0.2 + 0.8 * c) * Math.min(1, y / 0.3);
      C.set([light.r * k * 0.2, light.g * k * 0.2, light.b * k * 0.2, light.r * k, light.g * k, light.b * k], i * 6);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}
