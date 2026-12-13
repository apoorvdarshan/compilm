// Look-dev scene for fx/meteor.js: the shot-A lane (rough stand-in houses + poles), the ape stand-in, a magic-hour sky
// (the real sky module when it exists, else a gradient dome), and the film's own fallback cameras (B framed on the shoulder).
export const modules = ['sky', 'meteor'];
export const placeholders = ['ape'];

export async function setup(film) {
  const T = film.ctx.THREE, S = film.scene;
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x6c625e, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; S.add(ground);
  const sea = new T.Mesh(new T.PlaneGeometry(20000, 9000), new T.MeshStandardMaterial({ color: 0x2a3b66, roughness: 0.15, metalness: 0.6 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.5, -4530); S.add(sea);
  // lane houses: two rows of simple blocks either side of x = -10, z 140..310 (stand-ins for env/street.js)
  const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mats = [0x5d5450, 0x6a605a, 0x4f4a4c, 0x726458].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  for (const side of [-1, 1]) for (let z = 140, i = 0; z < 312; i++) {
    const len = 7 + 5 * h(i * 3 + side), ht = 5.5 + 3.5 * h(i * 7 + side * 3), dep = 9;
    const b = new T.Mesh(new T.BoxGeometry(dep, ht, len - 0.6), mats[i % 4]);
    b.position.set(-10 + side * (3.2 + dep / 2), ht / 2, z + len / 2); b.castShadow = b.receiveShadow = true; S.add(b);
    const roof = new T.Mesh(new T.BoxGeometry(dep + 1.2, 0.4, len), new T.MeshStandardMaterial({ color: 0x35303a, roughness: 0.6 }));
    roof.position.set(b.position.x, ht + 0.2, b.position.z); S.add(roof);
    z += len;
  }
  for (let z = 150; z < 312; z += 28) {
    const p = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 10, 8), mats[0]); p.position.set(-10 + 2.9, 5, z); S.add(p);
  }
  // a few far city blocks between the lane and the ape so the depth reads
  for (let i = 0; i < 40; i++) {
    const x = -160 + 320 * h(i * 1.3), z = 95 + 40 * h(i * 2.1), ht = 8 + 18 * h(i * 5.3);
    if (Math.abs(x + 10) < 30) continue;
    const b = new T.Mesh(new T.BoxGeometry(14, ht, 12), mats[i % 4]); b.position.set(x, ht / 2, z); S.add(b);
  }
  if (!film.mods.sky) {
    const L = film.ctx.ST.light(0);
    const sky = new T.Mesh(new T.SphereGeometry(16000, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: L.sunDir.clone() } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 sun; varying vec3 d;
        void main(){ float y = max(d.y, 0.); float s = max(dot(d, normalize(sun)), 0.);
          vec3 zen = vec3(0.07, 0.11, 0.38), mid = vec3(0.42, 0.33, 0.70), hor = vec3(1.25, 0.62, 0.42);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, y)); c = mix(c, zen, smoothstep(0.15, 0.65, y));
          c += vec3(1.6, 0.8, 0.35) * pow(s, 12.) + vec3(4., 2.6, 1.4) * pow(s, 400.);
          if (d.y < 0.) c = vec3(0.35, 0.28, 0.35);
          gl_FragColor = vec4(c, 1.); }` }));
    sky.renderOrder = -10; sky.frustumCulled = false; S.add(sky); film._testSky = sky;
  }
}

export function camera(t, S) {
  const u = S.shotU;
  if (S.shot === 'A') return { pos: [-10, 1.7, 290 - 10 * u], look: [-2, 12 + 34 * u, 30], fov: 62 };
  if (S.shot === 'B') return { pos: [4, 50, 78], look: [-9, 50, 30], fov: 36 };
  if (S.shot === 'C1') return { pos: [-40, 6, 150], look: [0, 32, 30], fov: 52 };
  return { pos: [-10, 1.7, 280], look: [-2, 46, 30], fov: 62 };
}

export function update(t, S, film) { if (film._testSky) film._testSky.position.copy(film.cam.position); }