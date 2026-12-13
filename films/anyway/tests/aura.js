// Test scene for fx/aura.js: the stand-in ape on a ground plane with a few blocks (to see the aura light land),
// a stand-in magic-hour sky dome when the sky module isn't there, and the film's own cameras (or cam/shots.js).
export const modules = ['sky', 'aura', 'cam', 'post'];
export const placeholders = ['ape', 'lizard'];
let dome = null;
export async function setup(film) {
  const T = film.ctx.THREE;
  const ground = new T.Mesh(new T.PlaneGeometry(6000, 3000), new T.MeshStandardMaterial({ color: 0x6f6862, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = 1470; ground.receiveShadow = true; film.scene.add(ground);
  const sea = new T.Mesh(new T.PlaneGeometry(30000, 15000), new T.MeshStandardMaterial({ color: 0x24324f, roughness: 0.25, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -7530); film.scene.add(sea);
  const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mat = new T.MeshStandardMaterial({ color: 0xd8cfc4, roughness: 0.8 });
  for (let i = 0; i < 90; i++) {
    const x = (h(i) - 0.5) * 900, z = 110 + h(i + 50) * 700;
    if (Math.hypot(x - 62, z - 70) < 50 || Math.abs(x + 10) < 12) continue;
    const w = 14 + h(i + 9) * 26, d = 14 + h(i + 19) * 26, ht = 8 + h(i + 29) * 40;
    const b = new T.Mesh(new T.BoxGeometry(w, ht, d), mat); b.position.set(x, ht / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
  if (!film.mods.sky) {
    dome = new T.Mesh(new T.SphereGeometry(14000, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float y = max(n.y, 0.0);
        vec3 sun = normalize(vec3(-0.22, 0.035, -1.0)); float s = max(dot(n, sun), 0.0);
        vec3 hor = vec3(1.25, 0.62, 0.52), mid = vec3(0.7, 0.45, 0.75), zen = vec3(0.16, 0.24, 0.62);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, y)); c = mix(c, zen, smoothstep(0.15, 0.7, y));
        c += vec3(2.2, 1.1, 0.5) * pow(s, 24.0) + vec3(0.6, 0.3, 0.15) * pow(s, 4.0);
        if (n.y < 0.0) c = vec3(0.3, 0.25, 0.32);
        gl_FragColor = vec4(c, 1.0); }` }));
    dome.renderOrder = -10; film.scene.add(dome);
  }
}
export function update(t, S, film) { if (dome) dome.position.copy(film.cam.position); }