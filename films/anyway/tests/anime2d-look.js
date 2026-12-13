// anime2d look-dev: the effects over a quick stand-in world (used while the real environment modules don't exist yet).
//   node render.mjs --test=anime2d-look --t=3.33,3.9,8.43,12.6,12.633,12.667,12.7,12.8 --scale=0.5 --out=out/anime2d-look --sheet
export const modules = ['sky', 'sea', 'shore', 'city', 'ape', 'lizard', 'aura', 'cam', 'post', 'anime2d'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  film.renderer.autoClear = false;   // see tests/anime2d.js (sub-frame accumulation)
  const T = film.ctx.THREE, s = film.scene;
  const H = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  if (!film.mods.sky) {
    // magic-hour gradient dome
    const dome = new T.Mesh(new T.SphereGeometry(9000, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; void main(){ float y = d.y; float sun = pow(max(0., dot(d, normalize(vec3(-0.22, 0.035, -1.)))), 8.);
        vec3 c = mix(vec3(2.2, 1.0, 0.55), vec3(1.2, 0.55, 0.75), smoothstep(0., .12, y)); c = mix(c, vec3(0.18, 0.25, 0.75), smoothstep(.1, .6, y));
        c += vec3(3., 1.4, .6) * sun; if (y < 0.) c = vec3(0.25, 0.22, 0.3); gl_FragColor = vec4(c, 1.); }` }));
    dome.onBeforeRender = (r, sc, cam) => dome.position.copy(cam.position);
    s.add(dome); s.background = null;
  }
  if (!film.mods.shore && !film.mods.city) {
    const g = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x6d6560, roughness: 0.85 }));
    g.rotation.x = -Math.PI / 2; g.position.y = -0.05; g.receiveShadow = true; s.add(g);
    const sea = new T.Mesh(new T.PlaneGeometry(20000, 9000), new T.MeshStandardMaterial({ color: 0x24324a, roughness: 0.15, metalness: 0.2 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.5, -4530); s.add(sea);
    const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const N = 900, im = new T.InstancedMesh(geo, mat, N); const m = new T.Matrix4(), c = new T.Color(); let k = 0;
    for (let i = 0; i < N * 3 && k < N; i++) {
      const x = (H(i) - 0.5) * 1300, z = 50 + H(i + 0.5) * 900;
      if (Math.hypot(x, z - 30) < 75 || Math.hypot(x - 62, z - 70) < 50) continue;
      const w = 10 + H(i + 0.2) * 18, d = 10 + H(i + 0.3) * 18, h = 6 + Math.pow(H(i + 0.7), 3) * 60;
      m.makeScale(w, h, d).setPosition(x, 0, z); im.setMatrixAt(k, m);
      c.setHSL(0.05 + H(i + 0.9) * 0.1, 0.25, 0.45 + H(i + 0.4) * 0.35); im.setColorAt(k, c); k++;
    }
    im.count = k; im.castShadow = im.receiveShadow = true; s.add(im);
  }
  if (!film.mods.aura) {
    // a bright golden glow round the ape so the impact frames have highlights to bite on
    const glow = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(3.0, 2.0, 0.6), transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending }));
    glow.scale.set(26, 40, 22); glow.position.set(0, 33, 30); s.add(glow);
    film._lookGlow = glow;
  }
}
export function update(t, S, film) { if (film._lookGlow) film._lookGlow.visible = S.power > 0.05 && !S.flying && S.splash < 0; }