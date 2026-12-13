// Camera test scene: every shot of the film framed by cam/shots.js, with whatever env/fx modules exist.
// Missing environment modules get cheap stand-ins here (ground, sea, block city, the shot-A lane, the house and
// splash markers, a stand-in meteor) so the framing can be judged before the real world exists.
//   node render.mjs --test=cam --t=0.3,1.3,2.1,2.5,... --scale=0.33 --out=out/cam --sheet
//   node render.mjs --test=cam --only=cam --t=...      (just the camera + stand-ins, fast)
// No camera() export here on purpose: the film asks the cam module.
export const modules = ['sky', 'far', 'haze', 'sea', 'shore', 'city', 'street', 'life', 'gags', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'hit', 'cam', 'rays', 'post', 'anime2d', 'hud'];
export const placeholders = ['ape', 'lizard'];

let M = null;
export async function setup(film) {
  const T = film.ctx.THREE, scene = film.scene, L = film.ctx.LAYOUT, st = film.status;
  const ok = (n) => st[n] === 'ok';
  const g = new T.Group(); g.name = 'cam-test-standins'; scene.add(g);
  const hash = film.ctx.ST.hash;
  const std = (color, rough = 0.85, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  M = {};
  if (!ok('sky')) {
    const sun = film.ctx.ST.light(0).sunDir.clone().normalize();
    const sky = new T.Mesh(new T.SphereGeometry(14000, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sun } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 sun; varying vec3 vD;
        void main(){ vec3 d = normalize(vD); float y = d.y;
          vec3 zen = vec3(0.10, 0.16, 0.45), mid = vec3(0.75, 0.45, 0.62), hor = vec3(1.6, 0.85, 0.45);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, y)); c = mix(c, zen, smoothstep(0.15, 0.7, y));
          float s = max(dot(d, sun), 0.0); c += vec3(2.0, 1.0, 0.45) * pow(s, 18.0) * 0.8 + vec3(30.0, 16.0, 8.0) * smoothstep(0.99965, 0.99985, s);
          if (y < 0.0) c = mix(hor * 0.6, vec3(0.12, 0.16, 0.30), smoothstep(0.0, 0.25, -y));
          gl_FragColor = vec4(c, 1.); }` }));
    sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky); M.sky = sky;
  }
  if (!ok('sea')) {
    const sea = new T.Mesh(new T.PlaneGeometry(40000, 20000), std(0x24425e, 0.12, 0.0));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, L.seaLevel, -30 - 10000); g.add(sea);
  }
  if (!ok('shore')) {
    const beach = new T.Mesh(new T.PlaneGeometry(1400, 40), std(0xc9ad84, 0.95)); beach.rotation.x = -Math.PI / 2; beach.position.set(0, -0.35, -15); beach.receiveShadow = true; g.add(beach);
    const prom = new T.Mesh(new T.PlaneGeometry(1400, 40), std(0x8d8a86, 0.9)); prom.rotation.x = -Math.PI / 2; prom.position.set(0, 0.0, 20); prom.receiveShadow = true; g.add(prom);
    const wall = new T.Mesh(new T.BoxGeometry(1400, 1.6, 1.2), std(0xa9a49c, 0.9)); wall.position.set(0, 0.8, 0.5); wall.castShadow = wall.receiveShadow = true; g.add(wall);
  }
  if (!ok('city')) {
    const ground = new T.Mesh(new T.PlaneGeometry(1400, 1100), std(0x6e6a66, 0.95)); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, 40 + 550); ground.receiveShadow = true; g.add(ground);
    for (const [c, r, col] of [[L.plazaApe.c, L.plazaApe.r, 0x9a948c], [L.plazaLizard.c, L.plazaLizard.r, 0x958f88]]) {
      const p = new T.Mesh(new T.CircleGeometry(r, 64), std(col, 0.9)); p.rotation.x = -Math.PI / 2; p.position.set(c[0], 0.01, c[1]); p.receiveShadow = true; g.add(p);
    }
    const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const list = [];
    const free = (x, z, m) => {
      const d1 = Math.hypot(x - L.plazaApe.c[0], z - L.plazaApe.c[1]), d2 = Math.hypot(x - L.plazaLizard.c[0], z - L.plazaLizard.c[1]);
      if (d1 < L.plazaApe.r + m || d2 < L.plazaLizard.r + m) return false;
      if (Math.abs(x - L.street.x) < 14 + m && z > 96 && z < 330) return false;   // the lane and its houses (street module / stand-in)
      return true;
    };
    for (let x = -690; x <= 690; x += 21) for (let z = 52; z <= 1090; z += 21) {
      const h0 = hash(x * 0.37 + z * 1.91);
      if (!free(x, z, 9)) continue;
      const fx = 11 + 6 * hash(x + z * 3.1), fz = 11 + 6 * hash(x * 2.3 - z);
      let h = 6 + 7 * h0; if (hash(x * 7.7 + z) > 0.93) h = 18 + 26 * hash(x - z * 5.3);
      const near = Math.hypot(x, z - 30) < 260; if (near && h > 22) h *= 0.6;
      list.push([x + (hash(x * z) - 0.5) * 3, z + (hash(x + z) - 0.5) * 3, fx, fz, h]);
    }
    const im = new T.InstancedMesh(geo, std(0xffffff, 0.8), list.length);
    const m4 = new T.Matrix4(), col = new T.Color();
    list.forEach(([x, z, fx, fz, h], i) => {
      m4.makeScale(fx, h, fz); m4.setPosition(x, 0, z); im.setMatrixAt(i, m4);
      const k = hash(i * 1.7); col.setHSL(0.06 + 0.08 * k, 0.12 + 0.2 * hash(i), 0.42 + 0.3 * hash(i * 3.3)); im.setColorAt(i, col);
    });
    im.castShadow = im.receiveShadow = true; g.add(im);
  }
  if (!ok('street')) {
    const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const list = [];
    for (const side of [-1, 1]) for (let z = 100; z < 326; z += 9.5) {
      if (z < 140 && hash(z + side) > 0.0) continue;                          // the north end opens toward the ape
      const w = 6 + 2 * hash(z * 1.3 + side), d = 8 + 1.5 * hash(z * 0.7 - side), h = 5.5 + 3.5 * hash(z * 2.1 + side * 5);
      list.push([L.street.x + side * (L.street.width / 2 + 0.6 + w / 2), z, w, d, h]);
    }
    const im = new T.InstancedMesh(geo, std(0xffffff, 0.85), list.length + 40);
    const m4 = new T.Matrix4(), col = new T.Color();
    list.forEach(([x, z, w, d, h], i) => { m4.makeScale(w, h, d - 0.8); m4.setPosition(x, 0, z); im.setMatrixAt(i, m4); col.setHSL(0.08, 0.15, 0.5 + 0.25 * hash(i)); im.setColorAt(i, col); });
    // power poles along the lane
    let n = list.length;
    for (let z = 150; z < 320 && n < list.length + 40; z += 24) { m4.makeScale(0.35, 9, 0.35); m4.setPosition(L.street.x + 2.5, 0, z); im.setMatrixAt(n, m4); col.setRGB(0.5, 0.48, 0.45); im.setColorAt(n, col); n++; }
    im.count = n; im.castShadow = im.receiveShadow = true; g.add(im);
    const road = new T.Mesh(new T.PlaneGeometry(L.street.width, 230), std(0x3b3a3e, 0.35)); road.rotation.x = -Math.PI / 2; road.position.set(L.street.x, 0.02, 215); road.receiveShadow = true; g.add(road);
  }
  // markers: the house that lands upside down, the splash, the meteor
  if (!ok('debris')) {
    const house = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(7, 4.5, 6), std(0xd8cbb4, 0.8)); body.position.y = 2.25; house.add(body);
    const roof = new T.Mesh(new T.CylinderGeometry(0.01, 5.6, 2.6, 4, 1), std(0x445566, 0.6)); roof.rotation.y = Math.PI / 4; roof.scale.set(1.2, 1, 1); roof.position.y = 4.5 + 1.3; house.add(roof);
    house.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    g.add(house); M.house = house;
  }
  if (!ok('splash')) {
    const sp = new T.Mesh(new T.CylinderGeometry(6, 14, 50, 16, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    sp.position.set(L.splash[0], 25, L.splash[2]); g.add(sp); M.splash = sp;
  }
  if (!ok('meteor')) {
    const m = new T.Mesh(new T.SphereGeometry(2.2, 16, 8), new T.MeshBasicMaterial({ color: new T.Color(0.6, 3, 4), fog: false }));
    const tr = new T.Mesh(new T.CylinderGeometry(0.2, 2.2, 60, 8, 1, true), new T.MeshBasicMaterial({ color: new T.Color(0.3, 1.6, 2.2), fog: false, transparent: true, opacity: 0.7 }));
    tr.position.y = 30; const tg = new T.Group(); tg.add(tr); m.add(tg); M.trail = tg;
    g.add(m); M.meteor = m;
  }
  // joint markers: where the camera aims (eyes, mouth, crystal, chest)
  M.joints = [];
  for (const [who, n, c] of [['ape', 'eyeL', 0xffffff], ['ape', 'eyeR', 0xffffff], ['ape', 'mouth', 0xff4040], ['ape', 'crystal', 0x40ffff], ['lizard', 'eyeL', 0xffff60], ['lizard', 'eyeR', 0xffff60], ['lizard', 'mouth', 0xff4040]]) {
    const m = new T.Mesh(new T.SphereGeometry(0.9, 10, 8), new T.MeshBasicMaterial({ color: c, fog: false })); g.add(m); M.joints.push([who, n, m]);
  }
  // twinkle marker (a bright dot) for E
  M.tw = new T.Mesh(new T.SphereGeometry(4, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(8, 8, 6), fog: false })); g.add(M.tw);
}

export function update(t, S, film) {
  if (!M) return;
  const T = film.ctx.THREE, L = film.ctx.LAYOUT, ST = film.ctx.ST;
  if (M.sky) M.sky.position.copy(film.cam.position);
  for (const [who, n, m] of M.joints ?? []) { const c = film.ctx.get(who); if (c?.joint && !film.mods[who]) { c.joint(n, m.position); m.visible = c.root?.visible !== false; } else m.visible = false; }
  if (M.house) {
    // falls in from above during E, lands upside down at T.landed
    const k = ST.inv(ST.T.fall, ST.T.landed, t);
    M.house.visible = t > ST.T.fall && S.shot !== 'G' ? true : S.shot === 'G';
    const y = 70 * (1 - k * k);
    M.house.position.set(L.house[0], y + (k >= 1 ? 6.5 : 0), L.house[2]);
    M.house.rotation.set(Math.PI * (k >= 1 ? 1 : k * 1.2), 0.4, 0.2 * (1 - k));
  }
  if (M.splash) { const s = S.splash; M.splash.visible = s > 0 && s < 0.9; M.splash.scale.set(1, Math.min(1, s * 4) * (1 - ST.smooth(0.4, 0.9, s)) + 0.01, 1); }
  if (M.meteor) {
    // stand-in path: from high over the town behind the lane, down onto the crystal
    const P0 = new T.Vector3(-70, 560, 760), P1 = new T.Vector3(...L.crystal); P1.z += 3;
    const k = S.meteor;
    M.meteor.visible = S.meteorOn && (S.shot === 'A');
    M.meteor.position.lerpVectors(P0, P1, k);
    const d = P0.clone().sub(P1).normalize();
    M.trail.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
  }
  if (M.tw) { const s = S.twinkle; M.tw.visible = s > 0 && s < 0.35; const f = ST.apeFlight(Math.min(1, S.fly)); M.tw.position.set(f.pos[0], f.pos[1] + 20, f.pos[2]); M.tw.scale.setScalar(1 + 3 * Math.sin(Math.min(1, s / 0.35) * Math.PI)); }
}