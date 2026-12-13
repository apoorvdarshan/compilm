// Look-dev scene for the sea: the real sky if it exists (else a stand-in gradient sky with clouds and a sun disc), a sand
// beach + promenade slab, stand-in buildings with lit windows and lamps along the shore (to see reflections and light
// pillars), and the placeholder characters. Cameras mimic the shots that see the sea.
export const modules = ['sky', 'sea', 'post'];
export const placeholders = ['ape', 'lizard'];

export async function setup(film) {
  const THREE = film.ctx.THREE;
  const { hash } = film.ctx.ST;
  const SEA = film.ctx.LAYOUT.seaLevel;
  const scene = film.scene;
  // beach (z -30..0 rising) + promenade (z 0..40) + ground inland
  const g = new THREE.PlaneGeometry(1600, 1300, 160, 130); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) + 620, x = p.getX(i);         // z from -30 to 1270
    let y = z < 0 ? SEA + (z + 30) / 30 * (1.6 - SEA) : 1.6;
    if (z < -29.5) y = SEA - 0.4;
    p.setXYZ(i, x, y, Math.max(z, -40));
  }
  g.computeVertexNormals();
  const cols = []; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); const wet = z < -24 ? 0.55 : 1; const c = z < 0 ? [0.62 * wet, 0.52 * wet, 0.40 * wet] : [0.35, 0.33, 0.33]; cols.push(...c); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  ground.receiveShadow = true; scene.add(ground);

  // stand-in buildings with lit windows (canvas texture)
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const cx = cv.getContext('2d');
  cx.fillStyle = '#000'; cx.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (hash(x * 13 + y * 7) > 0.55) { cx.fillStyle = hash(x + y * 3) > 0.5 ? '#ffb060' : '#ffd8a0'; cx.fillRect(x * 8 + 2, y * 8 + 2, 4, 5); }
  const win = new THREE.CanvasTexture(cv); win.colorSpace = THREE.SRGBColorSpace; win.wrapS = win.wrapT = THREE.RepeatWrapping;
  const bmat = new THREE.MeshStandardMaterial({ color: 0x9a8f99, roughness: 0.8, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 1.6 });
  for (let i = 0; i < 60; i++) {
    const x = -650 + 1300 * hash(i * 3.1), z = 60 + 500 * hash(i * 5.7), h = 8 + 45 * hash(i * 9.3) ** 2, w = 10 + 18 * hash(i * 2.2);
    if (Math.hypot(x, z - 30) < 75 || Math.hypot(x - 62, z - 70) < 50) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), bmat); m.position.set(x, h / 2 + 1.6, z); m.castShadow = true; scene.add(m);
  }
  // lamps along the promenade
  const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.6) });
  const pole = new THREE.MeshStandardMaterial({ color: 0x333333 });
  for (let x = -600; x <= 600; x += 40) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), lm); s.position.set(x, 7.6, 4); scene.add(s);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 6, 6), pole); c.position.set(x, 4.6, 4); scene.add(c);
  }
  // a few boats on the water
  const hull = new THREE.MeshStandardMaterial({ color: 0xe8e2da, roughness: 0.6 });
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 9), hull); b.position.set(-200 + 160 * i, SEA + 0.5, -180 - 140 * hash(i * 4.4)); b.rotation.y = hash(i) * 2; scene.add(b); }

  if (!film.mods.sky) {
    const L = film.ctx.ST.light(0);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 64, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: L.sunDir } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 sunDir; varying vec3 vDir;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }
        void main(){ vec3 d = normalize(vDir); float y = d.y; float s = max(dot(d, normalize(sunDir)), 0.);
          vec3 zen = vec3(.035,.06,.24), mid = vec3(.30,.22,.52), hor = vec3(.95,.45,.36);
          vec3 c = mix(hor, mid, smoothstep(0., .2, y)); c = mix(c, zen, smoothstep(.15, .75, y));
          c += vec3(1.2,.55,.22) * pow(s, 8.) * 0.7 + vec3(2.,1.1,.6) * pow(s, 90.) * 1.2;
          if (y > 0.) { vec2 uv = d.xz / (y + .06) * 1.2; float f = fbm(uv * .7 + vec2(3., 1.)); float cl = smoothstep(.5, .72, f) * smoothstep(0., .06, y) * (1. - smoothstep(.45, .9, y));
            vec3 cc = mix(vec3(.85,.40,.58), vec3(1.9,.95,.45), pow(s, 2.5)); cc = mix(cc, vec3(.35,.25,.45), smoothstep(.6, .9, f) * .6); c = mix(c, cc, cl * .9); }
          if (y < 0.) c = mix(hor * .95, vec3(.35,.22,.30), smoothstep(0., -.15, y));
          c += vec3(40., 24., 12.) * smoothstep(.99965, .9998, s);
          gl_FragColor = vec4(c, 1.); }`,
    }));
    sky.onBeforeRender = (r, s, cam) => { sky.position.copy(cam.position); sky.updateMatrixWorld(); };
    sky.frustumCulled = false; sky.renderOrder = -10;
    scene.add(sky);
    scene.background = null;
  }
}

// cameras that see the sea (the film's own cam module will differ; these mimic its shots)
export function camera(t, S) {
  if (t < 2.6) return { pos: [30, 3.2, -12], look: [-30, -1, -400], fov: 55 };                  // A-ish: low at the shore, foam + shallows
  if (t < 12) return { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 };                     // C3 (fallback)
  if (t < 15.3) return { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 };                  // E (fallback)
  if (t < 16.0) return { pos: [-40, 16, 40], look: [260, 0, -820], fov: 28 };                   // the splash rings from the shore, zoomed
  if (t < 19.4) return { pos: [150, 70, -480], look: [260, -2, -820], fov: 45 };                 // the splash rings from above (check)
  return { pos: [-200, 30, 260], look: [60, 34, -300], fov: 50 };                                // G (fallback)
}