// Test scene for look/post.js: sky (or an HDR stand-in sky when the sky module isn't there yet) + stand-in characters, and
// a look-dev kit: street lamps, warm windows, a golden aura, a cyan crystal, cel-shaded objects with outlines (must stay
// crisp under the bloom), a colour chart lit by the low sun and an emissive grey ramp (2^-7 … 2^6) to read the tone curve.
//   t < 1.5 : from the town toward the sea and the setting sun, the ape silhouetted, lamps and windows
//   t < 2.5 : close on the cel-shaded test objects, aura and crystal
//   else    : the colour chart + grey ramp, front-lit by the sun
import { toonMaterial, outline } from '../src/chars/toon.js';

export const modules = ['sky', 'post'];
export const placeholders = ['ape', 'lizard'];

let skyMesh = null;

function standInSky(T, sunDir) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sunDir.clone() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }
`,
    fragmentShader: `uniform vec3 sunDir; varying vec3 vDir;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float y = d.y; float mu = dot(d, normalize(sunDir));
  vec3 zen = vec3(0.025, 0.055, 0.24), mid = vec3(0.17, 0.13, 0.36), hor = vec3(1.05, 0.5, 0.3);
  float side = 0.5 + 0.5 * mu;
  vec3 col = mix(hor * mix(0.3, 1.0, side * side), mid, smoothstep(0.0, 0.16, y));
  col = mix(col, zen, smoothstep(0.12, 0.7, y));
  col += vec3(1.4, 0.62, 0.26) * pow(max(mu, 0.0), 40.0) * (1.0 - smoothstep(0.0, 0.3, y)) + vec3(6.0, 3.2, 1.4) * pow(max(mu, 0.0), 900.0);
  col += vec3(40.0, 30.0, 19.0) * smoothstep(0.99990, 0.99993, mu);
  if (y > 0.01) {
    vec2 p = d.xz / (y + 0.06) * 1.3;
    float c = smoothstep(0.52, 0.78, fbm(p + vec2(3.0, 1.0)));
    float lit = fbm(p * 1.0 + vec2(3.0, 1.0) - normalize(sunDir.xz) * 0.08) ;
    vec3 cl = mix(vec3(0.20, 0.15, 0.36), vec3(1.25, 0.55, 0.62) * (0.45 + 0.9 * side * side), smoothstep(0.45, 0.8, lit));
    col = mix(col, cl, c * smoothstep(0.01, 0.12, y));
  }
  if (y < 0.0) col = mix(hor * 0.5, vec3(0.05, 0.07, 0.16), smoothstep(0.0, 0.2, -y));
  gl_FragColor = vec4(col, 1.0);
}
`,
  });
  const s = new T.Mesh(new T.SphereGeometry(20000, 64, 32), m);
  s.frustumCulled = false; s.renderOrder = -10;
  return s;
}

export async function setup(film) {
  const T = film.ctx.THREE, scene = film.scene, ST = film.ctx.ST;
  const L = ST.light(0);
  if (!film.mods.sky) { skyMesh = standInSky(T, L.sunDir); scene.add(skyMesh); scene.background = null; }
  const std = (c, r = 0.8) => new T.MeshStandardMaterial({ color: c, roughness: r });
  const basic = (r, g, b) => { const m = new T.MeshBasicMaterial({ color: 0xffffff }); m.color.setRGB(r, g, b); return m; };
  // land and sea
  const land = new T.Mesh(new T.PlaneGeometry(6000, 6000), std(0x3b3a40, 0.45)); land.rotation.x = -Math.PI / 2; land.position.set(0, 0, 2970); land.receiveShadow = true; scene.add(land);
  const sea = new T.Mesh(new T.PlaneGeometry(40000, 20000), new T.MeshStandardMaterial({ color: 0x0d1a33, roughness: 0.12, metalness: 0.2 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -10030); scene.add(sea);
  // a row of buildings with warm windows behind the camera line, and lamps along the promenade
  const bmat = std(0xb8aaa0, 0.85), win = basic(2.4, 1.35, 0.6), lampM = basic(9.0, 6.0, 3.0), pole = std(0x555055, 0.6);
  for (let i = 0; i < 14; i++) {
    const x = -260 + i * 40 + (i % 3) * 6, z = 120 + (i % 2) * 30, h = 14 + (i * 7) % 22, w = 22 + (i % 4) * 4;
    if (Math.abs(x) < 60) continue;
    const b = new T.Mesh(new T.BoxGeometry(w, h, 18), bmat); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
    for (let fy = 3; fy < h - 2; fy += 4) for (let fx = -w / 2 + 3; fx < w / 2 - 2; fx += 4) {
      if (((fx * 7 + fy * 13 + i) | 0) % 3 === 0) continue;
      const wq = new T.Mesh(new T.PlaneGeometry(1.8, 1.6), win); wq.position.set(x + fx, fy, z - 9.05); wq.rotation.y = Math.PI; scene.add(wq);
    }
  }
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    const z = 150 + i * 14, h = 7 + ((i * 5 + (s > 0 ? 3 : 0)) % 6), w = 12, x = -10 + s * (2.75 + w / 2 + 1.5);
    const b = new T.Mesh(new T.BoxGeometry(w, h, 12.5), bmat); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
    for (let fy = 1.6; fy < h - 1.5; fy += 3.1) { const wq = new T.Mesh(new T.PlaneGeometry(0.05, 1.3, 1, 1), win); wq.scale.set(1, 1, 1); const wp = new T.Mesh(new T.PlaneGeometry(3.2, 1.4), win); wp.position.set(x - s * (w / 2 + 0.03), fy, z + ((i + fy) % 3) - 1); wp.rotation.y = -s * Math.PI / 2; scene.add(wp); }
    if (i % 3 === 1) { const p = new T.Mesh(new T.CylinderGeometry(0.13, 0.16, 7.5, 8), pole); p.position.set(-10 + s * 2.5, 3.75, z); scene.add(p); const l = new T.Mesh(new T.SphereGeometry(0.28, 16, 12), lampM); l.position.set(-10 + s * 2.1, 6.4, z); scene.add(l); }
  }
  for (let i = 0; i < 16; i++) {
    const x = -300 + i * 40; if (Math.abs(x) < 25) continue;
    const p = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 7, 8), pole); p.position.set(x, 3.5, 44); scene.add(p);
    const l = new T.Mesh(new T.SphereGeometry(0.45, 16, 12), lampM); l.position.set(x, 7.1, 44); scene.add(l);
  }
  // golden aura and cyan crystal on the ape
  const ape = film.ctx.get('ape');
  const auraM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); auraM.color.setRGB(2.2, 1.3, 0.3);
  const aura = new T.Mesh(new T.CylinderGeometry(16, 30, 75, 40, 1, true), auraM); aura.position.set(0, 34, 30); scene.add(aura);
  const core = new T.Mesh(new T.CylinderGeometry(4, 9, 60, 24, 1, true), auraM.clone()); core.material.color.setRGB(6, 4.2, 1.2); core.position.set(-24, 30, 34); scene.add(core);
  const cr = new T.Mesh(new T.OctahedronGeometry(3.2), basic(1.2, 6.5, 8.0)); cr.position.copy(ape.joint('crystal')); cr.position.z += 4; scene.add(cr);
  // cel-shaded test objects (must stay crisp)
  const tk = new T.Mesh(new T.TorusKnotGeometry(7, 2.4, 160, 24), toonMaterial({ color: 0xe8a070, rim: 0xffd6a0, rimStrength: 0.6 })); tk.position.set(38, 22, 52); tk.castShadow = true; outline(tk, { width: 0.004 }); scene.add(tk);
  const sp = new T.Mesh(new T.SphereGeometry(6, 48, 32), toonMaterial({ color: 0xf2f0ee })); sp.position.set(24, 9, 64); sp.castShadow = true; outline(sp, { width: 0.004 }); scene.add(sp);
  const sp2 = new T.Mesh(new T.SphereGeometry(5, 48, 32), toonMaterial({ color: 0x3060c0, rim: 0x90c0ff })); sp2.position.set(48, 6, 70); outline(sp2, { width: 0.004 }); scene.add(sp2);
  // colour chart (Macbeth sRGB) facing the sea, lit by the low sun, and an emissive grey ramp
  const mac = ['735244', 'c29682', '627a9d', '576c43', '8580b1', '67bdaa', 'd67e2c', '505ba6', 'c15a63', '5e3c6c', '9dbc40', 'e0a32e', '383d96', '469449', 'af363c', 'e7c71f', 'bb5695', '0885a1', 'f3f3f2', 'c8c8c8', 'a0a0a0', '7a7a79', '555555', '343434'];
  mac.forEach((hex, i) => {
    const q = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), std(new T.Color('#' + hex), 0.95));
    q.position.set(150 - 5 + (i % 6) * 2.05, 9 - Math.floor(i / 6) * 2.05, 10); q.rotation.y = Math.PI; scene.add(q);
  });
  for (let k = -7; k <= 6; k++) {
    const v = Math.pow(2, k);
    const q = new T.Mesh(new T.PlaneGeometry(0.95, 1.6), basic(v, v, v)); q.position.set(150 - 7 + (k + 7) * 1.0, 1.4, 10); q.rotation.y = Math.PI; scene.add(q);
    const qc = new T.Mesh(new T.PlaneGeometry(0.95, 1.0), basic(v, v * 0.45, v * 0.12)); qc.position.set(150 - 7 + (k + 7) * 1.0, 0.3, 10); qc.rotation.y = Math.PI; scene.add(qc);
  }
  const back = new T.Mesh(new T.PlaneGeometry(18, 13), std(0x2a2a2e, 0.95)); back.position.set(150, 5.5, 10.05); back.rotation.y = Math.PI; scene.add(back);
}

export function camera(t, S, film) {
  if (t < 1.5) return { pos: [-10, 1.7, 312], look: [-12, 9, 0], fov: 62 };
  if (t < 2.5) return { pos: [70, 30, 150], look: [20, 28, 40], fov: 46 };
  return { pos: [150, 5.2, -9], look: [150, 5.2, 10], fov: 55, shadow: { center: [150, 5, 10], radius: 30 } };
}

export function update(t, S, film) { if (skyMesh) skyMesh.position.copy(film.cam.position); }