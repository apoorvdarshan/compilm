// The shore's own test scene: the seaside from several angles (t picks the view), with stand-in water and sky
// when the sea / sky modules are not there yet.
export const modules = ['sky', 'sea', 'shore', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  if (!film.mods.sea) {
    const w = new T.Mesh(new T.PlaneGeometry(20000, 20000), new T.MeshStandardMaterial({ color: 0x1a3550, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.88 }));
    w.rotation.x = -Math.PI / 2; w.position.y = film.ctx.LAYOUT.seaLevel; film.scene.add(w);
  }
  if (!film.mods.city) {
    const g = new T.Mesh(new T.PlaneGeometry(1400, 1100), new T.MeshStandardMaterial({ color: 0x55504c, roughness: 0.95 }));
    g.rotation.x = -Math.PI / 2; g.position.set(0, -0.02, 40 + 550); g.receiveShadow = true; film.scene.add(g);
  }
  if (!film.mods.sky) {
    const sky = new T.Mesh(new T.SphereGeometry(15000, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; void main(){ float y = d.y; vec3 sun = normalize(vec3(-0.22, 0.035, -1.));
        vec3 hor = vec3(1.4, 0.62, 0.42), mid = vec3(0.85, 0.45, 0.62), zen = vec3(0.16, 0.22, 0.55);
        vec3 c = y < 0. ? hor * 0.5 : mix(mix(hor, mid, smoothstep(0., .12, y)), zen, smoothstep(.1, .6, y));
        float s = max(dot(d, sun), 0.); c += vec3(2.5, 1.2, 0.5) * pow(s, 64.) + vec3(0.6, 0.3, 0.15) * pow(s, 6.);
        gl_FragColor = vec4(c, 1.); }` }));
    sky.frustumCulled = false; sky.renderOrder = -1; film.scene.add(sky); film._testSky = sky;
  }
}
const V = [
  { pos: [-60, 14, 70], look: [60, 20, -200], fov: 52 },            // over the promenade, out to sea (like shot E)
  { pos: [150, 1.7, 14], look: [60, 2.5, 8], fov: 55 },             // eye level along the promenade
  { pos: [-150, 38, 110], look: [-380, 0, -120], fov: 50 },         // the harbour
  { pos: [70, 1.6, -24], look: [40, 2.5, 12], fov: 55 },            // from the beach, the seawall
  { pos: [320, 160, 320], look: [-60, 0, -60], fov: 50 },           // overview
  { pos: [-120, 6, -60], look: [-171, 12, -238], fov: 40 },         // lighthouse
];
export function camera(t, S, film) { const v = V[Math.min(V.length - 1, Math.floor(t))]; if (film._testSky) film._testSky.position.copy(film.cam.position); return v; }