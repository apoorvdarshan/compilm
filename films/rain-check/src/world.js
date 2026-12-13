// The street above the puddle. It is only ever seen in the water, so it is built for its reflection: the buildings
// across the street with their windows, the neon sign and the shop under it, a street lamp, and the sky.
import * as THREE from 'three';
import { NOISE } from './glsl.js';

export const STREET_Z = 11.0;          // the face of the buildings across the street
export const SIGN = new THREE.Vector3(0.4, 11.2, STREET_Z - 0.4);
export const LAMP = new THREE.Vector3(-4.8, 6.2, 5.5);

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, clouds: { value: 0.5 }, time: { value: 0 }, flash: { value: 0 }, day: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + `
      uniform vec3 zenith, horizon; uniform float clouds, time, flash, day; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, 0., 1.);
        vec3 c = mix(horizon, zenith, pow(h, .45));
        vec2 p = vDir.xz / max(vDir.y, .06) * 1.4 + vec2(time * .04, 0.);
        float cl = smoothstep(.45 - clouds * .35, .9, fbm(p * .8));
        vec3 glow = vec3(.11, .06, .045) * (1. - day);
        vec3 cc = mix(horizon * .55, horizon * 1.1 + zenith, .35) * (.5 + day) + glow * (.6 + .8 * fbm(p * 2.3));
        c += glow * .35 * (1. - h);
        c = mix(c, cc, cl * smoothstep(0., .25, h));
        c += vec3(.75, .8, 1.) * flash * (.6 + cl);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}

function facadeMaterial(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { lit: { value: 0.4 }, ambient: { value: new THREE.Color() }, seed: { value: seed }, flash: { value: 0 } },
    vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: NOISE + `
      uniform float lit, seed, flash; uniform vec3 ambient; varying vec3 vP; varying vec3 vN;
      void main(){
        vec2 q = abs(vN.z) > .5 ? vP.xy : vP.zy;
        vec2 S = vec2(1.05, 2.6);
        vec2 cell = floor(q / S); vec2 f = fract(q / S);
        float win = step(.16, f.x) * step(f.x, .84) * step(.30, f.y) * step(f.y, .86) * step(1., cell.y);
        float frame = win * (1. - step(.20, f.x) * step(f.x, .80) * step(.34, f.y) * step(f.y, .82));
        float r = hash12(cell + seed * 13.1);
        float on = step(r, lit) * win * (1. - frame);
        float kind = hash12(cell + 7.7);
        vec3 warm = kind < .45 ? vec3(1., .36, .07) : kind < .75 ? vec3(1., .62, .26) : kind < .9 ? vec3(.45, .7, 1.) : vec3(.55, 1., .7);
        float blinds = kind > .65 ? .55 + .45 * step(.5, fract(f.y * 14.)) : 1.;
        float curtain = kind < .3 ? smoothstep(.45, .35, abs(f.x - .5)) * .6 + .4 : 1.;
        float ledge = smoothstep(.06, .0, abs(f.y - .12)) * .8;
        vec3 wall = mix(vec3(.05, .05, .055), vec3(.07, .06, .055), step(.5, hash12(vec2(seed, 1.)))) * (.6 + .4 * vnoise(q * .7)) * (1. + ledge);
        vec3 glass = vec3(.02, .025, .035) + ambient * .08;
        vec3 c = wall * (ambient + flash) + win * glass + on * warm * blinds * curtain * (1.1 + 1.3 * hash12(cell + 3.)) * (.8 + .2 * f.y);
        c += frame * ambient * .1;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}

function signTexture(words, colour, glow) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1024;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 1024);
  g.font = '700 150px "JetBrains Mono"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const step = 1024 / (words.length + 0.6);
  for (const [blur, a] of [[36, 0.5], [12, 0.9], [3, 1]]) { g.shadowColor = glow; g.shadowBlur = blur; g.fillStyle = colour; g.globalAlpha = a; words.forEach((w, i) => g.fillText(w, 128, step * (i + 0.8))); }
  g.globalAlpha = 1; g.shadowBlur = 0; g.strokeStyle = colour; g.lineWidth = 6; g.strokeRect(14, 14, 228, 996);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function neonTexture() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 360;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.font = '700 190px "JetBrains Mono"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [blur, a] of [[40, 0.5], [18, 0.8], [5, 1]]) { g.shadowColor = '#ff2a8a'; g.shadowBlur = blur; g.fillStyle = `rgba(255,${90 + 100 * (1 - a)},190,${a})`; g.fillText('NOODLES', 512, 160); }
  g.font = '700 70px "JetBrains Mono"';
  for (const [blur, a] of [[24, 0.6], [4, 1]]) { g.shadowColor = '#22d4ff'; g.shadowBlur = blur; g.fillStyle = `rgba(150,240,255,${a})`; g.fillText('OPEN LATE', 512, 300); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMaterial());
    scene.add(this.sky);
    // buildings across the street, and down both sides out of frame
    this.facades = [];
    const R = (i) => { const x = Math.sin(i * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
    let x = -26;
    for (let i = 0; x < 26; i++) {
      const w = 5 + R(i) * 7, cx = x + w / 2, h = Math.abs(cx) < 6.5 ? 13.5 + R(i + 9) * 1.0 : 16 + R(i + 9) * 24, d = 12;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMaterial(i));
      m.position.set(x + w / 2, h / 2, STREET_Z + d / 2 + R(i + 4) * 0.6);
      scene.add(m); this.facades.push(m); x += w + 0.1;
    }
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const h = 9 + R(i * 3 + side) * 20;
      const m = new THREE.Mesh(new THREE.BoxGeometry(10, h, 9), facadeMaterial(40 + i + side * 7));
      m.position.set(side * 9.5, h / 2, -6 + i * 9.2); scene.add(m); this.facades.push(m);
    }
    // the shop under the sign: a lit window and its awning
    this.shopMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.72, 0.42) });
    this.shop = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.2), this.shopMat);
    this.shop.position.set(0.9, 1.35, STREET_Z - 0.05); this.shop.rotation.y = Math.PI; scene.add(this.shop);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 1.2), new THREE.MeshBasicMaterial({ color: 0x0d0a0c }));
    awning.position.set(0.9, 2.6, STREET_Z - 0.6); awning.rotation.x = -0.25; scene.add(awning);
    // the neon sign
    this.neonMat = new THREE.MeshBasicMaterial({ map: neonTexture(), color: new THREE.Color(1, 1, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.neon = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.05), this.neonMat);
    this.neon.position.copy(SIGN); this.neon.rotation.y = Math.PI; scene.add(this.neon);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 0.12), new THREE.MeshBasicMaterial({ color: 0x050405 }));
    board.position.copy(SIGN).add(new THREE.Vector3(0, 0, 0.1)); scene.add(board);
    // power and phone wires across the street: the shapes that cross the sky in the water
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x020203 });
    for (let i = 0; i < 6; i++) {
      const y0 = 7.2 + i * 0.35 + R(i + 50) * 0.3, sag = 0.5 + R(i + 60) * 0.5, xo = -3 + R(i + 70) * 6;
      const pts = []; for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push(new THREE.Vector3(xo + (u - 0.5) * 3, y0 - sag * 4 * u * (1 - u), -1 + u * (STREET_Z + 1))); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012 + 0.008 * R(i), 5), wireMat);
      scene.add(tube);
    }
    // vertical signs sticking out from the buildings down both sides of the street
    this.signMats = [];
    const signs = [[-4.4, 6.0, 4.0, ['B', 'A', 'R'], '#7ff6ff', '#14d8ff', 1.0], [4.4, 7.5, 6.5, ['H', 'O', 'T', 'E', 'L'], '#ffcf7a', '#ff8a1a', 0.9],
      [-4.4, 9.5, 8.5, ['2', '4', 'H'], '#a6ff9e', '#2cff5a', 0.8], [4.4, 5.0, 2.5, ['C', 'A', 'F', 'E'], '#ff9ad5', '#ff2aa0', 0.85]];
    for (const [sx, sy, sz, words, col, glow, k] of signs) {
      const mat = new THREE.MeshBasicMaterial({ map: signTexture(words, col, glow), color: new THREE.Color(1, 1, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 3.0), mat);
      m.position.set(sx - Math.sign(sx) * 0.6, sy, sz); scene.add(m); this.signMats.push([mat, k]);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.1, 0.82), new THREE.MeshBasicMaterial({ color: 0x050405 }));
      box.position.set(sx - Math.sign(sx) * 0.6, sy, sz); box.rotation.y = Math.PI / 2; scene.add(box);
      m.position.z -= 0.0; m.rotation.y = 0; m.position.x = sx - Math.sign(sx) * 0.6; m.position.z = sz - 0.42;
    }
    // the street lamp
    this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.62) });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.35), this.lampMat); head.position.copy(LAMP); scene.add(head);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, LAMP.y, 10), new THREE.MeshBasicMaterial({ color: 0x0a0a0c }));
    pole.position.set(LAMP.x - 0.5, LAMP.y / 2, LAMP.z); scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0x0a0a0c }));
    arm.position.set(LAMP.x - 0.25, LAMP.y + 0.05, LAMP.z); scene.add(arm);
  }

  update(s) {
    const su = this.sky.material.uniforms;
    su.zenith.value.setRGB(...s.sky.zenith); su.horizon.value.setRGB(...s.sky.horizon);
    su.clouds.value = s.sky.clouds; su.time.value = s.t; su.flash.value = s.flash; su.day.value = s.sky.day;
    const amb = new THREE.Color().setRGB(...s.sky.horizon).multiplyScalar(0.35).add(new THREE.Color().setRGB(...s.sky.zenith));
    for (const f of this.facades) { const u = f.material.uniforms; u.lit.value = s.windows; u.ambient.value.copy(amb).multiplyScalar(0.6 + 2.5 * s.sky.day); u.flash.value = s.flash * 2; }
    this.neonMat.color.setScalar(2.4 * s.neon);
    for (const [m, k] of this.signMats) m.color.setScalar(5.5 * k * s.power * (s.t > 3.5 ? 1 : 0));
    this.shopMat.color.setRGB(1.0, 0.72, 0.42).multiplyScalar(1.8 * s.power);
    this.lampMat.color.setRGB(1, 0.85, 0.62).multiplyScalar(1.6 * s.power);
  }
}
