// Test scene for fx/splash.js: the splash and the twinkle seen from the shore (shot E's camera position).
// Stand-in sky dome and sea plane are added only when the real sky / sea modules are not loaded.
import { apeFlight, T } from '../src/story.js';

export const modules = ['sky', 'sea', 'splash', 'post'];
export const placeholders = ['ape'];

export async function setup(film) {
  const THREE = film.ctx.THREE;
  if (!film.mods.sky) {
    const L = film.ctx.ST.light(0);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: L.sunDir } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 sun; varying vec3 d;
        void main(){ float y = max(d.y, 0.0); float sd = max(dot(normalize(d), sun), 0.0);
          vec3 hor = mix(vec3(0.95, 0.5, 0.6), vec3(1.5, 0.8, 0.5), pow(sd, 6.0));
          vec3 c = mix(hor, vec3(0.16, 0.22, 0.62), pow(y, 0.45));
          c += vec3(2.5, 1.4, 0.7) * pow(sd, 300.0) + vec3(0.6, 0.3, 0.15) * pow(sd, 20.0);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false;
    film.scene.add(sky);
    film._standinSky = sky;
  }
  if (!film.mods.sea) {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshStandardMaterial({ color: 0x1b2340, roughness: 0.25, metalness: 0.2 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = film.ctx.LAYOUT.seaLevel;
    film.scene.add(sea);
  }
}

export function update(t, S, film) { if (film._standinSky) film._standinSky.position.copy(film.cam.position); }

export function camera(t, S) {
  const pos = [-60, 14, 70];
  if (t < T.splash - 0.45) { const p = apeFlight(Math.min(1, S.fly)).pos; return { pos, look: [p[0] - 10, p[1] + 25, p[2]], fov: 40 }; }
  return { pos, look: [255, 52, -820], fov: 40 };
}