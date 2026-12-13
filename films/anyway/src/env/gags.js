// Background gags (meme fuel). Stylised toon characters (chars/toon.js), every pose a closed-form function of film time t.
//   A      a tabby cat on a lane block wall watches the sunset; its head snaps round to follow the meteor, at the impact its
//          ears flatten, its fur puffs and its tail bottle-brushes; then a double take at the lens
//   C1–C3  a news helicopter circling the ape (~100 m) with a searchlight beam, rotor blur, beacon / strobe / nav lights;
//          its orbit phase is solved per shot against the live camera module so it sits in the sky, clear of both heads
//   E      a man in a vest on a top-floor apartment balcony (left edge) slurping cup noodles; he freezes mid-slurp when
//          the upside-down house lands (14.4)
//   E      a seagull on the rooftop rail in the foreground (bottom right) follows the flying ape with its head, then
//          turns to us and shrugs after the splash
//   F      a tourist standing on the lizard's head takes a selfie with him (selfie stick, peace sign, phone flash)
// Layout (wall top, rail, balcony, orbit phases, head top) is resolved once, lazily, at the first update: raycasts on the
// street / lizard and projections through ctx.get('cam'), all deterministic.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, LAYOUT, apeFlight, clamp, smooth, lerp, hash, state as storyState } from '../story.js';
import { toonMaterial, outline, glowMaterial } from '../chars/toon.js';
import { meshSDF, ellipsoid, capsule, roundCone, roundBox, sphere, smin } from '../lib/sdf.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const INK = 0x26161e;
const lin = (hex) => new THREE.Color(hex);
const mixc = (a, b, k) => a.clone().lerp(b, clamp(k));
const U = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k); return d; };
const Hd = (...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = Math.min(d, fs[i](x, y, z)); return d; };
const flatZ = (f, s) => (x, y, z) => f(x, y, z / s) * Math.min(1, s);
// the meteor's path (same constants as fx/meteor.js) — used when the meteor module isn't loaded
const MDIR = V3(-0.207, 0.773, -0.599).normalize();
const mDist = (t) => { const tau = Math.max(T.impact - t, 0); return 190 * tau + 40 * tau * tau; };

function geoSDF(f, min, max, res, paint) {
  const g = meshSDF(f, { min, max, res });
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const col = paint(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function colorGeo(g, hex) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), col = lin(hex);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function glowTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.16, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.42, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'lighter';
  const sp = g.createLinearGradient(0, 0, 64, 0); sp.addColorStop(0, 'rgba(255,255,255,0)'); sp.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sp; g.fillRect(0, 31, 64, 2);
  const sv = g.createLinearGradient(0, 0, 0, 64); sv.addColorStop(0, 'rgba(255,255,255,0)'); sv.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sv.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sv; g.fillRect(31, 0, 2, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default class Gags {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'gags'; ctx.scene.add(this.root);
    this.M = {
      toon: toonMaterial({ vertexColors: true, steps: 3, ambient: 2.7, shadeSat: 0.45, rimStrength: 1.15, rimWidth: 0.5, term: 0.32, fillRimStrength: 0.4 }),
      eye: new THREE.MeshBasicMaterial({ color: 0x140c12 }),
      shine: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.4, 1.35) }),
    };
    this.glowT = glowTex();
    this.ready = false;
    this.buildCat(); this.buildHeli(); this.buildBalcony(); this.buildGull(); this.buildTourist();
  }

  async init() {
    try {
      const tx = await this.ctx.tex('painted_plaster_wall');
      const m = this.M.plaster; m.map = tx.diff.clone(); m.normalMap = tx.nor.clone(); m.roughnessMap = tx.rough.clone();
      for (const k of ['map', 'normalMap', 'roughnessMap']) { m[k].wrapS = m[k].wrapT = THREE.RepeatWrapping; m[k].repeat.set(3, 5); m[k].needsUpdate = true; }
      m.normalScale.set(0.6, 0.6); m.needsUpdate = true;
    } catch (e) { /* plain plaster colour */ }
  }

  mesh(parent, geo, mat = this.M.toon, ol = 1.7, shadow = true) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; parent.add(m);
    if (ol) outline(m, { px: ol, color: INK });
    return m;
  }
  sprite(parent, color, size) {
    const m = new THREE.SpriteMaterial({ map: this.glowT, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, sizeAttenuation: false, fog: false });
    const s = new THREE.Sprite(m); s.scale.setScalar(size); s.userData.base = color.clone(); s.renderOrder = 20; parent.add(s); return s;
  }

  // ------------------------------------------------------------------------------------------------ A: the cat
  buildCat() {
    const g = this.cat = new THREE.Group(); g.name = 'cat'; this.root.add(g);
    g.scale.setScalar(1.3);
    const orange = lin(0xf2a253), stripe = lin(0xc4642a), white = lin(0xfff6ea), pink = lin(0xf0a09a);
    const fur = (x, y, z) => {
      let c = orange.clone();
      const st = Math.sin(y * 85 + Math.sin(z * 30 + x * 20) * 1.6 + Math.abs(x) * 25);
      if (z < 0.05) c = mixc(c, stripe, clamp((st - 0.35) * 3) * 0.85);
      const chest = clamp((z - 0.03) * 30) * clamp((0.27 - y) * 20) * clamp((0.065 - Math.abs(x)) * 40);
      return mixc(c, white, Math.max(chest, clamp((0.035 - y) * 60)));
    };
    const torso = U(0.05, ellipsoid(0, 0.095, -0.035, 0.11, 0.095, 0.125), ellipsoid(0, 0.2, 0.025, 0.08, 0.125, 0.08), capsule(0, 0.24, 0.03, 0, 0.29, 0.04, 0.05));
    const legs = Hd(capsule(0.036, 0.17, 0.07, 0.034, 0.025, 0.088, 0.022), capsule(-0.036, 0.17, 0.07, -0.034, 0.025, 0.088, 0.022),
      ellipsoid(0.037, 0.016, 0.1, 0.026, 0.016, 0.032), ellipsoid(-0.037, 0.016, 0.1, 0.026, 0.016, 0.032),
      ellipsoid(0.08, 0.02, 0.05, 0.032, 0.02, 0.048), ellipsoid(-0.08, 0.02, 0.05, 0.032, 0.02, 0.048));
    const body = U(0.014, torso, legs);
    this.catBody = this.mesh(g, geoSDF(body, [-0.16, -0.01, -0.19], [0.16, 0.36, 0.16], 72, fur), this.M.toon, 1.6);
    const spiky = (x, y, z) => body(x, y, z) - 0.011 * clamp((y - 0.03) * 14) - 0.004 * Math.sin(x * 70 + y * 40) * Math.sin(z * 66 - y * 30) * clamp((y - 0.05) * 10);
    this.catPuff = this.mesh(g, geoSDF(spiky, [-0.19, -0.01, -0.22], [0.19, 0.39, 0.19], 80, fur), this.M.toon, 1.6);
    this.catPuff.visible = false;
    const chain = (pts, r0, r1) => { const fs = []; for (let i = 0; i < pts.length - 1; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); fs.push(roundCone(...pts[i], ...pts[i + 1], lerp(r0, r1, k0), lerp(r0, r1, k1))); } return U(0.01, ...fs); };
    const tailFur = (x, y, z) => mixc(orange, stripe, clamp((Math.sin((x + z + y) * 70) - 0.2) * 3) * 0.8);
    const curl = chain([[0, 0.04, -0.15], [0.08, 0.025, -0.15], [0.145, 0.022, -0.06], [0.14, 0.022, 0.04], [0.09, 0.03, 0.115], [0.035, 0.04, 0.135]], 0.026, 0.017);
    this.catTail = this.mesh(g, geoSDF(curl, [-0.04, -0.03, -0.2], [0.2, 0.09, 0.19], 64, tailFur), this.M.toon, 1.6);
    const upT = chain([[0, 0.06, -0.14], [0, 0.15, -0.18], [0.004, 0.26, -0.19], [0.016, 0.34, -0.17], [0.036, 0.37, -0.14]], 0.03, 0.022);
    const upSpiky = (x, y, z) => upT(x, y, z) - 0.004 - 0.003 * Math.sin(y * 90 + x * 40) * Math.sin(z * 80 + x * 50);
    this.catTailUp = this.mesh(g, geoSDF(upSpiky, [-0.08, 0.0, -0.27], [0.12, 0.5, -0.06], 64, tailFur), this.M.toon, 1.6);
    this.catTailUp.visible = false;
    const hp = this.catHead = new THREE.Group(); hp.position.set(0, 0.285, 0.045); g.add(hp);
    const headF = U(0.03, ellipsoid(0, 0.065, 0.012, 0.088, 0.07, 0.074), ellipsoid(0.044, 0.038, 0.038, 0.05, 0.04, 0.045), ellipsoid(-0.044, 0.038, 0.038, 0.05, 0.04, 0.045), ellipsoid(0, 0.033, 0.078, 0.034, 0.024, 0.026));
    const headPaint = (x, y, z) => {
      let c = orange.clone();
      if (y > 0.085 && z > -0.02) c = mixc(c, stripe, clamp((Math.sin(x * 140) - 0.45) * 4) * clamp((y - 0.085) * 40) * 0.9);
      if (z < -0.02) c = mixc(c, stripe, clamp((Math.sin(y * 110 + x * 10) - 0.4) * 3) * 0.7);
      c = mixc(c, white, clamp((z - 0.06) * 60) * clamp((0.055 - y) * 50));
      const nose = clamp(1 - Math.hypot(x / 0.012, (y - 0.047) / 0.009, (z - 0.103) / 0.02));
      return mixc(c, pink, nose * 3);
    };
    this.mesh(hp, geoSDF(headF, [-0.11, -0.03, -0.08], [0.11, 0.15, 0.12], 64, headPaint), this.M.toon, 1.6);
    const sph = new THREE.SphereGeometry(1, 16, 12);
    this.catEyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sph, this.M.eye); e.position.set(s * 0.034, 0.066, 0.082); e.scale.set(0.017, 0.022, 0.01); e.rotation.y = s * 0.35; hp.add(e);
      const sh = new THREE.Mesh(sph, this.M.shine); sh.position.set(s * 0.03, 0.074, 0.09); sh.scale.setScalar(0.0055); hp.add(sh);
      this.catEyes.push(e);
    }
    const earF = flatZ(roundCone(0, 0, 0, 0, 0.072, 0, 0.032, 0.006), 0.42);
    const earPaint = (x, y, z) => (z > 0.003 && y > 0.008 && y < 0.06 && Math.abs(x) < 0.02 - y * 0.2 ? pink : orange);
    const earGeo = geoSDF(earF, [-0.045, -0.02, -0.025], [0.045, 0.09, 0.025], 40, earPaint);
    this.catEars = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.05, 0.105, 0.0); p.userData.s = s; hp.add(p); this.mesh(p, earGeo, this.M.toon, 1.4); return p; });
  }

  // ------------------------------------------------------------------------------------------------ C: the helicopter
  buildHeli() {
    const g = this.heli = new THREE.Group(); g.name = 'heli'; this.root.add(g);
    const body = new THREE.Group(); body.scale.setScalar(1.55); g.add(body); this.heliBody = body;
    const white = lin(0xf3f2ee), red = lin(0xd8262f), blue = lin(0x1d4fa6), glass = lin(0x1c2a44), grey = lin(0x6c7078);
    const hull = U(0.35, ellipsoid(0, 1.65, 0.9, 1.1, 1.12, 2.5), roundCone(0, 1.85, -1.0, 0, 2.15, -6.6, 0.42, 0.18), roundBox(0, 2.62, -0.35, 0.6, 0.32, 1.15, 0.28));
    const fin = Hd(roundBox(0, 2.85, -6.75, 0.06, 0.8, 0.38, 0.05), roundBox(0, 2.12, -5.7, 0.95, 0.04, 0.22, 0.03), capsule(0, 2.9, -0.1, 0, 3.25, -0.1, 0.13));
    const paint = (x, y, z) => {
      let c = white.clone();
      if (y > 1.05 && y < 1.32 && z > -5.5) c = red.clone();
      else if (y > 0.92 && y <= 1.05 && z > -2) c = blue.clone();
      if (z > 1.55 && y > 1.45 && y < 2.45) c = glass.clone();
      if (z > 1.2 && z < 1.55 && y > 1.3) c = mixc(c, glass, 0.3);
      if (z < -6.2 && y > 2.2) c = red.clone();
      if (y > 2.9) c = grey.clone();
      return c;
    };
    this.mesh(body, geoSDF(Hd(hull, fin), [-1.4, 0.3, -7.3], [1.4, 3.7, 3.6], 96, paint), this.M.toon, 1.5);
    const skid = Hd(capsule(0.95, 0.12, -1.4, 0.95, 0.12, 2.1, 0.07), capsule(-0.95, 0.12, -1.4, -0.95, 0.12, 2.1, 0.07),
      capsule(0.95, 0.12, 2.1, 0.95, 0.3, 2.45, 0.07), capsule(-0.95, 0.12, 2.1, -0.95, 0.3, 2.45, 0.07),
      capsule(0.95, 0.12, 1.25, 0.62, 0.78, 1.25, 0.06), capsule(-0.95, 0.12, 1.25, -0.62, 0.78, 1.25, 0.06),
      capsule(0.95, 0.12, -0.7, 0.62, 0.78, -0.7, 0.06), capsule(-0.95, 0.12, -0.7, -0.62, 0.78, -0.7, 0.06), sphere(0, 0.55, 2.55, 0.26));
    this.mesh(body, geoSDF(skid, [-1.1, -0.05, -1.6], [1.1, 0.9, 2.9], 64, (x, y, z) => (z > 2.3 && y > 0.3 ? lin(0x2a2a30) : lin(0x8a8d94))), this.M.toon, 1.2);
    const rotorMat = (col, op, nb) => new THREE.ShaderMaterial({
      uniforms: { uAng: { value: 0 }, uCol: { value: lin(col) }, uOp: { value: op } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uAng; uniform vec3 uCol; uniform float uOp; varying vec2 vUv;\n' +
        'void main(){ vec2 p = vUv * 2. - 1.; float r = length(p); if (r > 1.) discard; float a = atan(p.y, p.x);\n' +
        '  float b = 0.; for (int i = 0; i < ' + nb + '; i++) { float d = mod(a - uAng + float(i) * ' + (Math.PI * 2 / nb).toFixed(5) + ' + 3.14159, 6.28318) - 3.14159; d = max(d, -d * 0.25); b += exp(-d * d * 18.); }\n' +
        '  float disc = 0.16 * smoothstep(1., 0.93, r) + 0.12 * smoothstep(0.95, 1., r);\n' +
        '  float hub = smoothstep(0.12, 0.08, r);\n' +
        '  float al = clamp(disc + b * 0.42 * smoothstep(0.08, 0.2, r) + hub, 0., 0.9) * uOp;\n' +
        '  gl_FragColor = vec4(uCol * (0.6 + 0.4 * smoothstep(0.7, 1., r)), al); }\n',
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const disc = new THREE.CircleGeometry(1, 48);
    this.rotor = new THREE.Mesh(disc, rotorMat(0x2b2c33, 0.95, 4)); this.rotor.rotation.x = -Math.PI / 2; this.rotor.position.set(0, 3.3, -0.1); this.rotor.scale.setScalar(5.4); this.rotor.renderOrder = 8; body.add(this.rotor);
    this.trotor = new THREE.Mesh(disc, rotorMat(0x2b2c33, 0.9, 2)); this.trotor.rotation.y = Math.PI / 2; this.trotor.position.set(0.18, 2.75, -6.85); this.trotor.scale.setScalar(0.85); this.trotor.renderOrder = 8; body.add(this.trotor);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glowMaterial(0xfff4e0, 9, { core: 0.8 })); this.lamp.position.set(0.0, 0.42, 2.85); body.add(this.lamp);
    const cg = new THREE.CylinderGeometry(1, 0.03, 1, 32, 1, true); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, 0.5);
    this.beam = new THREE.Mesh(cg, new THREE.ShaderMaterial({
      uniforms: { uI: { value: 1 }, uCol: { value: new THREE.Color(1.0, 0.95, 0.85) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vZ; void main(){ vZ = position.z; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uI; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying float vZ;\n' +
        'void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float a = pow(e, 2.2) * (1. - vZ * 0.75) * smoothstep(0., 0.04, vZ) * uI; gl_FragColor = vec4(uCol * a, 1.); }\n',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    this.beam.renderOrder = 9; this.beam.frustumCulled = false; this.root.add(this.beam);
    this.hl = {
      beaconT: this.sprite(body, new THREE.Color(3.0, 0.25, 0.2), 0.022), beaconB: this.sprite(body, new THREE.Color(3.0, 0.25, 0.2), 0.018),
      strobe: this.sprite(body, new THREE.Color(4, 4, 4.2), 0.026), navL: this.sprite(body, new THREE.Color(2.2, 0.2, 0.15), 0.011), navR: this.sprite(body, new THREE.Color(0.2, 2.2, 0.6), 0.011),
    };
    this.hl.beaconT.position.set(0, 3.0, -0.9); this.hl.beaconB.position.set(0, 0.5, 0.2); this.hl.strobe.position.set(0, 3.65, -6.8);
    this.hl.navL.position.set(-1.0, 2.13, -5.7); this.hl.navR.position.set(1.0, 2.13, -5.7);
  }

  // ------------------------------------------------------------------------------------------------ E: balcony + noodle man
  buildBalcony() {
    const g = this.bldg = new THREE.Group(); g.name = 'balcony'; this.root.add(g);
    // facade space: the facade plane is x = 0 (the building is x < 0), the balconies stick out toward +x, z runs along it
    this.FLOOR = 2.85; this.NF = 4; const W = 9.0, D = 9.0, Htop = this.FLOOR * this.NF;
    this.M.plaster = new THREE.MeshStandardMaterial({ color: 0xe9dcc6, roughness: 0.92 });
    const conc = new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.9 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.45, metalness: 0.5 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.6 });
    const glassLit = new THREE.MeshStandardMaterial({ color: 0x302820, emissive: new THREE.Color(1.0, 0.6, 0.3), emissiveIntensity: 0.55, roughness: 0.3 });
    const glassDark = new THREE.MeshStandardMaterial({ color: 0x1d2633, roughness: 0.15, metalness: 0.6, envMapIntensity: 1.5 });
    const panel = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.7 });
    const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
    const parts = { plaster: [], conc: [], metal: [], dark: [], lit: [], gdark: [], panel: [] };
    const put = (k, geo, x, y, z, ry = 0) => { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); parts[k].push(geo.clone().applyMatrix4(m)); };
    const wallG = box(D, Htop + 0.9, W, 0.08); wallG.translate(-D / 2, (Htop + 0.9) / 2, 0); parts.plaster.push(wallG);
    const units = this.units = [-W / 4, W / 4];
    const bar = box(0.022, 0.86, 0.022, 0.008), rail = box(0.06, 0.06, 4.1, 0.02), rail2 = box(0.04, 0.04, 4.1, 0.015), srail = box(1.25, 0.06, 0.06, 0.02);
    for (let f = 0; f < this.NF; f++) {
      const y0 = f * this.FLOOR;
      put('conc', box(0.35, 0.22, W + 0.2, 0.03), 0.1, y0 + this.FLOOR - 0.1, 0);
      for (const zc of units) {
        const lit = hash(f * 7.1 + zc) > 0.35 || (f === this.NF - 1 && zc > 0);
        if (f > 0) {
          put('conc', box(1.3, 0.16, 4.1, 0.03), 0.65, y0 + 0.08, zc);
          put('metal', rail, 1.27, y0 + 1.12, zc); put('metal', rail2, 1.27, y0 + 0.24, zc);
          for (let k = 0; k <= 34; k++) put('metal', bar, 1.27, y0 + 0.68, zc - 2.0 + k * (4.0 / 34));
          for (const s of [-1, 1]) { put('metal', srail, 0.65, y0 + 1.12, zc + s * 2.02); for (let k = 0; k <= 10; k++) put('metal', bar, 0.05 + k * 0.12, y0 + 0.68, zc + s * 2.02); }
          put('panel', box(1.2, 1.9, 0.04, 0.01), 0.62, y0 + 1.1, zc + (zc < 0 ? 2.05 : -2.05));
          put('metal', box(0.03, 0.03, 3.4, 0.01), 0.95, y0 + 2.15, zc);
          put('panel', box(0.32, 0.6, 0.8, 0.04), 0.25, y0 + 0.46, zc - 1.5);
          put('dark', new THREE.CylinderGeometry(0.21, 0.21, 0.02, 20).rotateZ(Math.PI / 2), 0.42, y0 + 0.46, zc - 1.5);
        }
        put(lit ? 'lit' : 'gdark', box(0.06, 2.0, 2.6, 0.01), 0.0, y0 + 1.16, zc);
        put('metal', box(0.09, 2.08, 0.06, 0.01), 0.02, y0 + 1.2, zc);
        put('metal', box(0.09, 0.06, 2.7, 0.01), 0.02, y0 + 2.22, zc);
      }
    }
    put('conc', box(D + 0.3, 0.2, W + 0.3, 0.05), -D / 2 + 0.15, Htop + 0.9, 0);
    for (let f = 0; f < this.NF; f++) for (const xx of [-2.2, -6.0]) put(hash(f * 3 + xx) > 0.4 ? 'lit' : 'gdark', box(1.5, 1.1, 0.06, 0.01), xx, f * this.FLOOR + 1.5, W / 2 + 0.01);
    const mats = { plaster: this.M.plaster, conc, metal, dark: darkM, lit: glassLit, gdark: glassDark, panel };
    for (const [k, list] of Object.entries(parts)) if (list.length) {
      const geos = list.map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const a of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(a)) y.deleteAttribute(a); return y; });
      const m = new THREE.Mesh(mergeGeometries(geos), mats[k]);
      m.castShadow = k !== 'lit' && k !== 'gdark'; m.receiveShadow = true; g.add(m);
    }
    this.laundry = [];
    const cloth = (w, h, col) => { const geo = new THREE.PlaneGeometry(w, h, 4, 4); geo.translate(0, -h / 2, 0); return new THREE.Mesh(geo, toonMaterial({ color: col, side: THREE.DoubleSide, ambient: 2.6, rimStrength: 0.7 })); };
    const yTop = (this.NF - 1) * this.FLOOR;
    for (const [zz, w, h, col] of [[-1.3, 0.55, 0.8, 0x9ac9e8], [-0.5, 0.6, 0.65, 0xffffff], [0.2, 0.35, 0.5, 0xf4b8c8]]) {
      const c = cloth(w, h, col); c.position.set(0.95, yTop + 2.13, units[1] + zz); c.rotation.y = Math.PI / 2; c.castShadow = true; g.add(c); this.laundry.push(c);
    }
    const pot = this.mesh(g, colorGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 14), 0xb5603c), this.M.toon, 1.2); pot.position.set(1.0, yTop + 0.31, units[1] + 1.65);
    const leaf = this.mesh(g, geoSDF(U(0.05, sphere(0, 0.18, 0, 0.17), sphere(0.08, 0.3, 0.04, 0.12), sphere(-0.07, 0.28, -0.05, 0.12)), [-0.25, -0.02, -0.25], [0.25, 0.48, 0.25], 32, () => lin(0x4d8a3a)), this.M.toon, 1.2);
    leaf.position.set(1.0, yTop + 0.4, units[1] + 1.65);
    this.manAt = V3(0.7, yTop + 0.16, units[1] + 0.95);
    this.buildMan();
  }

  buildMan() {
    const m = this.man = new THREE.Group(); m.name = 'noodleman'; m.scale.setScalar(1.2); this.bldg.add(m);
    const skin = lin(0xf2c39e), vest = lin(0xf7f5ef), shorts = lin(0x2f3d66), hair = lin(0x1d1718);
    const bodyF = U(0.06,
      capsule(0, 0.5, -0.02, 0, 0.92, 0.02, 0.16), sphere(0, 0.64, 0.07, 0.17),
      capsule(-0.1, 0.48, 0.0, -0.11, 0.48, 0.4, 0.085), capsule(0.1, 0.48, 0.0, 0.11, 0.48, 0.4, 0.085),
      capsule(-0.11, 0.46, 0.42, -0.12, 0.08, 0.46, 0.06), capsule(0.11, 0.46, 0.42, 0.12, 0.08, 0.46, 0.06),
      ellipsoid(-0.12, 0.04, 0.5, 0.055, 0.035, 0.11), ellipsoid(0.12, 0.04, 0.5, 0.055, 0.035, 0.11),
      capsule(-0.19, 0.9, 0.0, -0.2, 0.68, 0.08, 0.055), capsule(-0.2, 0.68, 0.08, -0.07, 0.72, 0.26, 0.045));
    const paint = (x, y, z) => {
      if (y < 0.12) return lin(0x7a4a2a);
      if (y < 0.5 && z > 0.3) return skin;
      if (y < 0.56) return shorts;
      if (Math.abs(x) > 0.15 && y < 0.88) return skin;
      if (y > 0.86 && Math.abs(x) > 0.1) return skin;
      return vest;
    };
    this.mesh(m, geoSDF(bodyF, [-0.32, -0.02, -0.25], [0.32, 1.02, 0.65], 72, paint), this.M.toon, 1.6);
    const st = this.mesh(m, colorGeo(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 16), 0x3d82c4), this.M.toon, 1.3); st.position.set(0, 0.21, -0.02);
    const hp = this.manHead = new THREE.Group(); hp.position.set(0, 0.98, 0.04); m.add(hp);
    const headF = U(0.03, ellipsoid(0, 0.11, 0.0, 0.1, 0.115, 0.105), ellipsoid(0, 0.08, 0.1, 0.022, 0.03, 0.03), capsule(0, -0.04, -0.01, 0, 0.04, 0.0, 0.06),
      ellipsoid(-0.1, 0.1, 0.0, 0.02, 0.03, 0.02), ellipsoid(0.1, 0.1, 0.0, 0.02, 0.03, 0.02));
    const isHair = (x, y, z) => y > 0.12 + 0.05 * clamp(z * 8) + 0.012 * Math.sin(x * 60) * Math.sin(z * 50) || (z < -0.03 && y > 0.04);
    this.mesh(hp, geoSDF(headF, [-0.15, -0.1, -0.15], [0.15, 0.26, 0.17], 56, (x, y, z) => (isHair(x, y, z) ? hair : skin)), this.M.toon, 1.6);
    const tufts = U(0.02, ellipsoid(0, 0.2, -0.01, 0.105, 0.05, 0.1), ...[0, 1, 2, 3, 4].map((i) => roundCone(-0.06 + i * 0.03, 0.2, -0.02, -0.07 + i * 0.035, 0.27 + 0.02 * Math.sin(i * 2.1), -0.05 + 0.02 * Math.cos(i * 1.7), 0.03, 0.008)));
    this.mesh(hp, geoSDF(tufts, [-0.15, 0.12, -0.15], [0.15, 0.32, 0.12], 40, () => hair), this.M.toon, 1.6);
    const sph = new THREE.SphereGeometry(1, 12, 10);
    this.manEyes = [-1, 1].map((s) => { const e = new THREE.Mesh(sph, this.M.eye); e.position.set(s * 0.04, 0.13, 0.095); e.scale.set(0.012, 0.016, 0.008); hp.add(e); return e; });
    this.manEyeW = [-1, 1].map((s) => { const e = new THREE.Mesh(sph, this.M.shine); e.position.set(s * 0.042, 0.13, 0.093); e.scale.set(0.024, 0.028, 0.012); e.visible = false; hp.add(e);
      const p = new THREE.Mesh(sph, this.M.eye); p.position.set(0, 0, 0.7); p.scale.set(0.22, 0.2, 0.4); e.add(p); return e; });
    this.manMouth = new THREE.Mesh(sph, this.M.eye); this.manMouth.position.set(0, 0.04, 0.088); this.manMouth.scale.set(0.022, 0.018, 0.012); hp.add(this.manMouth);
    const cupGeo = new THREE.CylinderGeometry(0.06, 0.045, 0.11, 18, 3); { const p = cupGeo.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); const col = y > 0.0 && y < 0.035 ? lin(0xd8262f) : y > 0.05 ? lin(0xf6d27a) : lin(0xfdfbf6); c.set([col.r, col.g, col.b], i * 3); }
      cupGeo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    this.cup = this.mesh(m, cupGeo, this.M.toon, 1.3); this.cup.position.set(-0.05, 0.76, 0.3); this.cup.scale.setScalar(1.35);
    const ra = this.manArm = new THREE.Group(); ra.position.set(0.19, 0.9, 0.0); m.add(ra);
    const armF = Hd(capsule(0, 0, 0, 0.01, -0.2, 0.1, 0.055), capsule(0.01, -0.2, 0.1, -0.06, -0.02, 0.26, 0.045), sphere(-0.07, 0.0, 0.27, 0.045));
    this.mesh(ra, geoSDF(armF, [-0.13, -0.28, -0.08], [0.09, 0.07, 0.34], 48, () => skin), this.M.toon, 1.5);
    const chop = colorGeo(new THREE.CylinderGeometry(0.006, 0.004, 0.26, 6), 0xd9b27c); chop.rotateX(Math.PI / 2.6);
    for (const dx of [-0.012, 0.012]) { const c = new THREE.Mesh(chop, this.M.toon); c.position.set(-0.07 + dx, 0.03, 0.37); ra.add(c); }
    this.NS = 7; this.NP = 18; this.NR = 5;
    const nv = this.NS * this.NP * this.NR;
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); ng.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    const cc = new Float32Array(nv * 3); const ny = lin(0xf7da86); for (let i = 0; i < nv; i++) cc.set([ny.r, ny.g, ny.b], i * 3); ng.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const idx = []; for (let s = 0; s < this.NS; s++) for (let p = 0; p < this.NP - 1; p++) for (let r = 0; r < this.NR; r++) { const a = (s * this.NP + p) * this.NR, b = a + this.NR, r1 = (r + 1) % this.NR; idx.push(a + r, b + r1, b + r, a + r, a + r1, b + r1); }
    ng.setIndex(idx);
    this.noodles = new THREE.Mesh(ng, this.M.toon); this.noodles.frustumCulled = false; this.noodles.castShadow = false; m.add(this.noodles);
    outline(this.noodles, { px: 1.1, color: 0x6a4a1c });
  }

  // ------------------------------------------------------------------------------------------------ E: the seagull + rail
  buildGull() {
    const g = this.gullRig = new THREE.Group(); g.name = 'gull'; this.root.add(g);
    const railM = new THREE.MeshStandardMaterial({ color: 0x8f9aa6, roughness: 0.5, metalness: 0.6 });
    const railG = []; const L = 9;
    const tube = (a, b, r) => { const d = new THREE.Vector3().subVectors(b, a); const geo = new THREE.CylinderGeometry(r, r, d.length(), 14); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())); geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return geo; };
    railG.push(tube(V3(-L / 2, 0, 0), V3(L / 2, 0, 0), 0.03), tube(V3(-L / 2, -0.5, 0), V3(L / 2, -0.5, 0), 0.022));
    for (let x = -L / 2; x <= L / 2 + 0.01; x += 1.5) railG.push(tube(V3(x, -1.15, 0), V3(x, 0.02, 0), 0.026));
    const rm = new THREE.Mesh(mergeGeometries(railG), railM); rm.castShadow = true; rm.receiveShadow = true; g.add(rm);
    const b = this.gull = new THREE.Group(); b.position.y = 0.03; g.add(b);
    const white = lin(0xfbfbf8), grey = lin(0xa6b2c2), black = lin(0x1d1d22), yellow = lin(0xf3c23c), legC = lin(0xf0b24a);
    const bodyF = U(0.04, ellipsoid(0, 0.2, -0.02, 0.085, 0.085, 0.17), sphere(0, 0.205, 0.075, 0.08), capsule(0, 0.24, 0.1, 0, 0.3, 0.12, 0.048), roundCone(0, 0.205, -0.15, 0, 0.17, -0.3, 0.05, 0.02));
    const legs = Hd(capsule(-0.03, 0.14, 0.0, -0.032, 0.0, 0.015, 0.009), capsule(0.03, 0.14, 0.0, 0.032, 0.0, 0.015, 0.009),
      ellipsoid(-0.032, 0.004, 0.04, 0.026, 0.006, 0.04), ellipsoid(0.032, 0.004, 0.04, 0.026, 0.006, 0.04));
    const bpaint = (x, y, z) => (y < 0.135 ? legC : z < -0.22 && y > 0.17 ? black : y > 0.235 && z < 0.05 && Math.abs(x) < 0.07 ? grey : white);
    this.mesh(b, geoSDF(U(0.012, bodyF, legs), [-0.12, -0.02, -0.33], [0.12, 0.36, 0.2], 72, bpaint), this.M.toon, 2.0);
    const wingE = ellipsoid(0, 0, -0.16, 0.022, 0.06, 0.19);
    const wingP = (x, y, z) => (z < -0.24 ? (Math.sin(z * 120) > 0.7 && z > -0.3 ? white : black) : y < -0.035 ? mixc(grey, white, 0.5) : grey);
    const wg = geoSDF(wingE, [-0.05, -0.08, -0.37], [0.05, 0.08, 0.05], 48, wingP);
    this.wings = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.068, 0.235, 0.07); p.userData.s = s; b.add(p); this.mesh(p, wg, this.M.toon, 1.8); return p; });
    const hp = this.gullHead = new THREE.Group(); hp.position.set(0, 0.31, 0.125); b.add(hp);
    const headF = U(0.025, ellipsoid(0, 0.035, 0.015, 0.05, 0.048, 0.065), ellipsoid(0, 0.055, 0.035, 0.043, 0.03, 0.045));
    this.mesh(hp, geoSDF(headF, [-0.07, -0.03, -0.07], [0.07, 0.1, 0.1], 40, () => white), this.M.toon, 2.0);
    const beakF = Hd(roundCone(0, 0.028, 0.065, 0, 0.022, 0.15, 0.019, 0.009), sphere(0, 0.013, 0.146, 0.011), roundCone(0, 0.012, 0.07, 0, 0.012, 0.13, 0.013, 0.008));
    this.mesh(hp, geoSDF(beakF, [-0.03, -0.01, 0.05], [0.03, 0.06, 0.17], 40, (x, y, z) => (z > 0.115 && y < 0.018 ? lin(0xd8322a) : yellow)), this.M.toon, 1.8);
    const sph = new THREE.SphereGeometry(1, 14, 10);
    this.gullEyes = [];
    const irisM = new THREE.MeshBasicMaterial({ color: 0xf7e7a0 });
    for (const s of [-1, 1]) {
      const iris = new THREE.Mesh(sph, irisM); iris.position.set(s * 0.043, 0.05, 0.045); iris.scale.set(0.006, 0.0125, 0.0125); hp.add(iris);
      const pup = new THREE.Mesh(sph, this.M.eye); pup.position.set(s * 0.0478, 0.05, 0.047); pup.scale.set(0.003, 0.0055, 0.0055); hp.add(pup);
      const brow = new THREE.Mesh(sph, this.M.eye); brow.position.set(s * 0.045, 0.064, 0.046); brow.scale.set(0.005, 0.0035, 0.017); brow.rotation.x = 0.25; hp.add(brow);
      this.gullEyes.push({ iris, pup, brow, s });
    }
  }

  // ------------------------------------------------------------------------------------------------ F: the selfie tourist
  buildTourist() {
    const g = this.tourist = new THREE.Group(); g.name = 'tourist'; this.root.add(g);
    const skin = lin(0xf3c7a5), coat = lin(0xffc21a), jeans = lin(0x2f4f86), hat = lin(0xe9573f), pack = lin(0x3aa66b), shoe = lin(0xf7f7f7);
    const bodyF = U(0.04,
      capsule(-0.09, 0.08, 0.0, -0.1, 0.82, 0.0, 0.075), capsule(0.09, 0.08, 0.0, 0.1, 0.82, 0.0, 0.075),
      capsule(0, 0.88, 0.0, 0, 1.3, 0.0, 0.17), roundBox(0, 1.08, -0.2, 0.14, 0.2, 0.09, 0.05),
      ellipsoid(-0.1, 0.04, 0.05, 0.06, 0.04, 0.12), ellipsoid(0.1, 0.04, 0.05, 0.06, 0.04, 0.12),
      capsule(-0.21, 1.32, 0.0, -0.24, 1.15, 0.15, 0.05), capsule(-0.24, 1.15, 0.15, -0.12, 1.55, 0.14, 0.042));
    const paint = (x, y, z) => (y < 0.08 ? shoe : y < 0.86 ? jeans : z < -0.11 && y < 1.32 ? pack : Math.abs(x) > 0.2 && y > 1.35 ? skin : coat);
    this.mesh(g, geoSDF(bodyF, [-0.34, -0.02, -0.34], [0.32, 1.66, 0.3], 72, paint), this.M.toon, 1.7);
    const fingers = Hd(capsule(-0.12, 1.57, 0.14, -0.15, 1.68, 0.15, 0.014), capsule(-0.11, 1.57, 0.14, -0.08, 1.68, 0.15, 0.014));
    this.mesh(g, geoSDF(fingers, [-0.2, 1.52, 0.09], [-0.03, 1.72, 0.2], 32, () => skin), this.M.toon, 1.2);
    const headF = U(0.03, sphere(0, 1.5, 0.0, 0.13), ellipsoid(0, 1.43, 0.06, 0.09, 0.08, 0.08));
    this.mesh(g, geoSDF(headF, [-0.17, 1.33, -0.16], [0.17, 1.67, 0.17], 48, () => skin), this.M.toon, 1.7);
    const hatF = U(0.02, ellipsoid(0, 1.6, -0.005, 0.135, 0.08, 0.135), ellipsoid(0, 1.56, 0, 0.21, 0.018, 0.21));
    this.mesh(g, geoSDF(hatF, [-0.24, 1.5, -0.24], [0.24, 1.72, 0.24], 48, () => hat), this.M.toon, 1.7);
    const sph = new THREE.SphereGeometry(1, 12, 10);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(sph, this.M.eye); e.position.set(s * 0.045, 1.5, 0.127); e.scale.set(0.014, 0.02, 0.008); g.add(e); }
    const smile = new THREE.Mesh(sph, this.M.eye); smile.position.set(0, 1.43, 0.142); smile.scale.set(0.035, 0.014, 0.01); g.add(smile);
    const ra = this.tArm = new THREE.Group(); ra.position.set(0.2, 1.3, 0.0); g.add(ra);
    const armF = Hd(capsule(0, 0, 0, 0.1, 0.12, 0.18, 0.05), capsule(0.1, 0.12, 0.18, 0.14, 0.3, 0.32, 0.043));
    this.mesh(ra, geoSDF(armF, [-0.07, -0.07, -0.07], [0.21, 0.37, 0.39], 40, (x, y) => (y > 0.22 ? skin : coat)), this.M.toon, 1.5);
    const stick = colorGeo(new THREE.CylinderGeometry(0.014, 0.014, 1.05, 8), 0x2b2b30); stick.translate(0, 0.525, 0);
    const st = this.mesh(ra, stick, this.M.toon, 1.0); st.position.set(0.14, 0.3, 0.32); st.rotation.set(0.85, 0, -0.25);
    const phone = this.mesh(st, colorGeo(new RoundedBoxGeometry(0.1, 0.18, 0.016, 2, 0.01), 0x1c1f26), this.M.toon, 1.1); phone.position.set(0, 1.08, 0); phone.rotation.x = -0.85;
    this.flash = this.sprite(phone, new THREE.Color(6, 6, 6), 0.01); this.flash.position.set(0, 0.04, -0.012);
  }

  // ------------------------------------------------------------------------------------------------ layout (once)
  camAt(t) {
    const cam = this.ctx.get('cam');
    if (!cam?.camera) return null;
    const c = cam.camera(t, storyState(t));
    const pc = this._pc ?? (this._pc = new THREE.PerspectiveCamera(50, this.ctx.W / this.ctx.H, 0.1, 30000));
    pc.position.set(...c.pos); pc.up.set(0, 1, 0); pc.lookAt(...c.look); if (c.roll) pc.rotateZ(c.roll);
    pc.fov = c.fov; pc.aspect = this.ctx.W / this.ctx.H; pc.updateProjectionMatrix(); pc.updateMatrixWorld();
    return { pos: V3(...c.pos), cam: pc.clone(), fov: c.fov };
  }
  /** world point at NDC (x, y) and distance d (along the view axis) from the camera at time t */
  ndcPoint(t, x, y, d) {
    const c = this.camAt(t); if (!c) return null;
    const p = V3(x, y, 0.5).unproject(c.cam).sub(c.pos).normalize();
    const fwd = V3(0, 0, -1).applyQuaternion(c.cam.quaternion);
    return c.pos.clone().addScaledVector(p, d / Math.max(0.2, p.dot(fwd)));
  }

  layout() {
    this.ready = true;
    const t0 = performance.now();
    const met = this.ctx.get('meteor');
    this.Ci = met?.Ci?.clone() ?? V3(LAYOUT.crystal[0], LAYOUT.crystal[1], LAYOUT.crystal[2] + 3);
    // ---- A: the cat on a lane wall top ~10-16 m ahead of where the lane camera ends (in frame all shot long)
    let catPos = null;
    const street = this.ctx.get('street');
    const wallMeshes = street?.meshes ? ['concrete', 'block', 'wood'].map((k) => street.meshes[k]).filter(Boolean) : [];
    if (wallMeshes.length) {
      street.root.updateMatrixWorld(true);
      const L = LAYOUT.street, rc = new THREE.Raycaster(); rc.far = 6;
      const sides = [L.x - L.width / 2 - 0.575, L.x + L.width / 2 + 0.575];
      const hits = [];
      for (const [si, x] of sides.entries()) for (let z = 267; z >= 251; z -= 0.8) {
        rc.set(V3(x, 4.0, z), V3(0, -1, 0));
        const h = rc.intersectObjects(wallMeshes, false).find((q) => q.point.y > 1.05 && q.point.y < 2.0);
        if (h) hits.push({ si, x, z, y: h.point.y });
      }
      // a wall top = several neighbouring samples at the same height; prefer the west side and z ~ 262
      let best = null;
      const camsA = [0.3, 1.2, 2.0, 2.55].map((t) => this.camAt(t));
      for (const h of hits) {
        const run = hits.filter((q) => q.si === h.si && Math.abs(q.y - h.y) < 0.03 && Math.abs(q.z - h.z) < 1.7).length;
        if (run < 3) continue;
        let score = -run * 0.3;
        if (camsA[0]) for (const c of camsA) {
          const p = V3(h.x, h.y + 0.3, h.z), v = p.clone().applyMatrix4(c.cam.matrixWorldInverse);
          if (v.z > -2) { score += 50; continue; }
          const q = p.clone().project(c.cam);
          score += Math.max(0, Math.abs(q.x) - 0.72) * 60 + Math.max(0, Math.abs(q.y) - 0.8) * 60 + Math.abs(Math.abs(q.x) - 0.45) + 0.02 * -v.z;
        } else score += Math.abs(h.z - 262) + h.si * 3;
        if (!best || score < best.score) best = { ...h, score };
      }
      if (best) catPos = V3(best.x, best.y, best.z);
    }
    this.catOwnWall = !catPos;
    if (!catPos) { catPos = V3(LAYOUT.street.x - LAYOUT.street.width / 2 - 0.575, 1.6, 262); this.buildOwnPillar(catPos); }
    this.cat.position.copy(catPos); this.catBaseY = catPos.y;
    this.cat.rotation.y = Math.PI - 0.35 * (catPos.x < LAYOUT.street.x ? 1 : -1);
    // ---- C1–C3: helicopter orbit phase per shot
    this.orbit = {};
    const cfg = { C1: { R: 80, h: 80, w: 0.2 }, C2: { R: 86, h: 86, w: 0.18 }, C3: { R: 92, h: 90, w: 0.15 } };
    const span = { C1: [4.4, 7.2], C2: [7.2, 9.4], C3: [9.4, 12.0] };
    const apeHead = V3(0, 56, 30), lizHead = V3(62, 58, 78);
    const ndc = (c, p) => { const v = p.clone().applyMatrix4(c.cam.matrixWorldInverse); if (v.z > -1) return null; return p.clone().project(c.cam); };
    const asp = this.ctx.W / this.ctx.H;
    for (const id of Object.keys(cfg)) {
      const o = cfg[id]; let bestS = Infinity, bestA = 0;
      const ts = [0.08, 0.35, 0.65, 0.92].map((k) => lerp(span[id][0], span[id][1], k));
      const cams = ts.map((t) => this.camAt(t));
      if (!cams[0]) { this.orbit[id] = { ...o, a0: { C1: 2.4, C2: 3.6, C3: 2.2 }[id] }; continue; }
      for (let a0 = 0; a0 < Math.PI * 2; a0 += Math.PI / 60) {
        let s = 0;
        ts.forEach((t, i) => {
          const p = this.heliPos({ ...o, a0 }, t, span[id][0]).pos; const c = cams[i];
          const q = ndc(c, p); if (!q) { s += 20; return; }
          s += (Math.max(0, Math.abs(q.x) - 0.78) + Math.max(0, q.y - 0.86) + Math.max(0, 0.05 - q.y)) * 30;
          const ah = ndc(c, apeHead); if (ah) s += Math.max(0, 0.34 - Math.hypot((q.x - ah.x) * asp, q.y - ah.y)) * 25;
          const lh = ndc(c, lizHead); if (lh) s += Math.max(0, 0.28 - Math.hypot((q.x - lh.x) * asp, q.y - lh.y)) * 25;
          s += Math.max(0, 0.42 - q.y) * 2;
          s += Math.abs(q.x - (id === 'C1' ? 0.45 : -0.4)) * 0.6;
          const dd = p.distanceTo(c.pos); s += Math.max(0, 55 - dd) * 0.3 + Math.abs(dd - 95) * 0.03;
        });
        if (s < bestS) { bestS = s; bestA = a0; }
      }
      const cm = cams[1] ?? cams[0]; const vf = V3(0, 0, -1).applyQuaternion(cm.cam.quaternion); vf.y = 0; vf.normalize();
      this.orbit[id] = { ...o, a0: bestA, score: bestS, side: V3(-vf.z, 0, vf.x) };
    }
    // ---- E: the seagull on a rooftop rail (bottom right); the balcony building at the left edge
    const pEnd = this.ndcPoint(15.9, 0.42, -0.62, 3.4);
    const cE = this.camAt(15.9);
    if (pEnd && cE) {
      const fwd = V3(0, 0, -1).applyQuaternion(cE.cam.quaternion); fwd.y = 0; fwd.normalize();
      this.gullRig.position.copy(pEnd).add(V3(0, -0.36, 0));
      this.gullRig.rotation.y = Math.atan2(fwd.x, fwd.z) + Math.PI / 2;   // the rail recedes into depth on the right (local +z = screen-left)
      const pm = this.ndcPoint(15.6, -0.5, -0.42, 13.0);
      const right = V3(1, 0, 0).applyQuaternion(cE.cam.quaternion); right.y = 0; right.normalize();
      const n = right.clone().multiplyScalar(Math.cos(0.12)).addScaledVector(fwd, -Math.sin(0.12)).normalize();
      const rotY = Math.atan2(-n.z, n.x);
      this.bldg.rotation.y = rotY;
      const off = this.manAt.clone().add(V3(0, 1.3, 0)).applyAxisAngle(V3(0, 1, 0), rotY);
      this.bldg.position.set(pm.x - off.x, 0, pm.z - off.z);
    } else {
      this.gullRig.position.set(-34.6, 13.6, 108.2); this.gullRig.rotation.y = 0.1 + Math.PI / 2;
      this.bldg.position.set(-41, 0, 92); this.bldg.rotation.y = -0.3;
    }
    this.man.position.copy(this.manAt);
    this.man.rotation.y = Math.PI / 2 - 0.15;
    // ---- F: the tourist's spot on top of the lizard's head (found once by raycast at a reference pose)
    this.tSpot = null;
    try {
      const liz = this.ctx.get('lizard');
      if (liz?.joint) {
        const tr = 16.6; liz.update?.(tr, storyState(tr)); liz.root?.updateMatrixWorld(true);
        const F = this.headFrame(liz);
        const meshes = []; liz.root.traverse((o) => { if (o.isMesh && !o.userData.isOutline && !o.material?.userData?.isOutline && !o.material?.userData?.isGlow && !o.userData.isFur) meshes.push(o); });
        const rc = new THREE.Raycaster(); rc.far = 40; let top = null;
        for (const back of [0.45, 0.6, 0.3, 0.75]) {
          const q = F.eyes.clone().lerp(F.head, back);
          rc.set(q.clone().addScaledVector(F.up, 25), F.up.clone().negate());
          const hit = rc.intersectObjects(meshes, false)[0];
          if (hit) { top = hit.point; break; }
        }
        if (!top) top = F.eyes.clone().lerp(F.head, 0.45).addScaledVector(F.up, 4.5);
        const d = top.clone().sub(F.o);
        this.tSpot = { r: d.dot(F.r) + 0.9, u: d.dot(F.up) - 0.05, f: d.dot(F.f) };
      }
    } catch (e) { console.log('[gags] tourist spot: ' + e.message); }
    console.warn('[gags] layout ' + ((performance.now() - t0) / 1000).toFixed(2) + 's cat ' + catPos.toArray().map((v) => v.toFixed(2)).join(',') + (this.catOwnWall ? ' (own post)' : '') +
      ' heli ' + Object.entries(this.orbit).map(([k, o]) => k + ':' + o.a0.toFixed(2)).join(' ') + ' gull ' + this.gullRig.position.toArray().map((v) => v.toFixed(1)).join(',') +
      ' bldg ' + this.bldg.position.toArray().map((v) => v.toFixed(1)).join(',') + ' tourist ' + JSON.stringify(this.tSpot && Object.fromEntries(Object.entries(this.tSpot).map(([k, v]) => [k, +v.toFixed(2)]))));
  }

  headFrame(liz) {
    const j = (n) => liz.joint(n, new THREE.Vector3());
    const head = j('head'), eL = j('eyeL'), eR = j('eyeR'), mouth = j('mouth');
    const eyes = eL.clone().add(eR).multiplyScalar(0.5);
    const r = eR.clone().sub(eL); if (r.lengthSq() < 1e-6) r.set(1, 0, 0); r.normalize();
    const f = mouth.clone().sub(head); f.addScaledVector(r, -f.dot(r)); if (f.lengthSq() < 1e-6) f.set(0, 0, 1); f.normalize();
    const up = new THREE.Vector3().crossVectors(r, f).normalize(); if (up.y < 0) up.negate();
    return { o: eyes, head, eyes, r, f, up };
  }

  buildOwnPillar(p) {
    const geo = new RoundedBoxGeometry(0.42, p.y, 0.42, 2, 0.02); geo.translate(0, p.y / 2, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xbdb7ad, roughness: 0.95 })); m.position.set(p.x, 0, p.z); m.castShadow = m.receiveShadow = true;
    this.root.add(m); this.pillar = m;
  }

  heliPos(o, t, t0) {
    const a = o.a0 + o.w * (t - t0);
    const bob = 0.8 * Math.sin(t * 1.3 + o.a0) + 0.4 * Math.sin(t * 2.9);
    return { pos: V3(Math.sin(a) * o.R, o.h + bob, 30 + Math.cos(a) * o.R), vel: V3(Math.cos(a), 0, -Math.sin(a)), a };
  }

  // ------------------------------------------------------------------------------------------------ update
  update(t, S) {
    if (!this.ready) this.layout();
    const id = S.shot;
    this.cat.visible = id === 'A'; if (this.pillar) this.pillar.visible = id === 'A';
    this.heli.visible = this.beam.visible = id === 'C1' || id === 'C2' || id === 'C3';
    this.bldg.visible = id === 'E'; this.gullRig.visible = id === 'E';
    this.tourist.visible = id === 'F' && !!this.tSpot;
    if (!this.root.visible) return;
    if (this.cat.visible) this.updCat(t, S);
    if (this.heli.visible) this.updHeli(t, S);
    if (this.bldg.visible) this.updMan(t, S);
    if (this.gullRig.visible) this.updGull(t, S);
    if (this.tourist.visible) this.updTourist(t, S);
  }

  meteorAt(t) {
    const met = this.ctx.get('meteor');
    if (met?.headPos) return met.headPos(t, new THREE.Vector3());
    return this.Ci.clone().addScaledVector(MDIR, mDist(t));
  }
  // yaw / pitch, in the parent's frame, for a pivot group to look at world point p
  aim(group, p) {
    group.parent.updateWorldMatrix(true, false);
    const o = group.position.clone().applyMatrix4(group.parent.matrixWorld);
    const q = new THREE.Quaternion(); group.parent.getWorldQuaternion(q);
    const d = p.clone().sub(o).applyQuaternion(q.invert());
    return { yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
  }

  updCat(t, S) {
    const hit = t - T.impact - 0.02, startled = hit > 0;
    const hop = hit > 0 && hit < 0.3 ? Math.sin(Math.PI * hit / 0.3) * 0.05 : 0;
    this.cat.position.y = this.catBaseY + hop;
    let yaw = 0.05 * Math.sin(t * 1.1), pitch = 0.08, roll = 0.12 * Math.sin(t * 0.9 + 0.5);
    const m = this.aim(this.catHead, this.meteorAt(Math.min(t - 0.07, T.impact)));
    const k = smooth(0.62, 0.82, t);
    yaw = lerp(yaw, clamp(m.yaw, -1.7, 1.7), k); pitch = lerp(pitch, clamp(m.pitch, -0.4, 1.0), k); roll = lerp(roll, -0.12, k);
    const dt = smooth(2.38, 2.48, t);
    if (dt > 0) { const c = this.aim(this.catHead, this.ctx.camera.position); yaw = lerp(yaw, clamp(c.yaw, -2.2, 2.2), dt); pitch = lerp(pitch, clamp(c.pitch, -0.3, 0.5), dt); roll = lerp(roll, 0.15, dt); }
    this.catBody.visible = !startled; this.catPuff.visible = startled;
    this.catTail.visible = !startled; this.catTailUp.visible = startled;
    const pop = startled ? 1 + 0.12 * Math.exp(-hit * 7) * Math.cos(hit * 22) : 1;
    this.catPuff.scale.setScalar(pop); this.catTailUp.scale.setScalar(pop);
    this.catHead.position.y = 0.285 + (startled ? 0.012 : 0);
    this.catHead.rotation.set(-pitch, yaw, roll, 'YXZ');
    const flat = smooth(T.impact, T.impact + 0.07, t) * (1 - 0.35 * smooth(2.45, 2.6, t));
    const twitch = Math.exp(-Math.pow((t - 0.3) / 0.05, 2)) * 0.5;
    for (const e of this.catEars) { const s = e.userData.s; e.rotation.set(-0.15 - 1.0 * flat, 0, -s * (0.22 + 1.05 * flat) - (s > 0 ? twitch : 0), 'XYZ'); }
    const wide = 1 + 0.35 * smooth(T.impact, T.impact + 0.08, t);
    for (const e of this.catEyes) e.scale.set(0.017 * wide, 0.022 * wide, 0.01);
  }

  updHeli(t, S) {
    const o = this.orbit[S.shot]; if (!o) return;
    const t0 = { C1: 4.4, C2: 7.2, C3: 9.4 }[S.shot];
    const { pos, vel } = this.heliPos(o, t, t0);
    this.heli.position.copy(pos);
    // nose along the orbit, turned toward side-on for this shot's camera (a news heli crabbing round its subject)
    let hd = vel.clone(); if (o.side) { const sd = o.side.clone().multiplyScalar(Math.sign(o.side.dot(vel)) || 1); hd = vel.clone().lerp(sd, 0.75).normalize(); }
    this.heli.rotation.set(0.07, Math.atan2(hd.x, hd.z), 0.2, 'YXZ');      // banked into the turn, nose a bit down
    this.rotor.material.uniforms.uAng.value = t * Math.PI * 2 * 4.6;
    this.trotor.material.uniforms.uAng.value = t * Math.PI * 2 * 21.0;
    this.heli.updateMatrixWorld(true);
    const lp = new THREE.Vector3().setFromMatrixPosition(this.lamp.matrixWorld);
    const tgt = V3(3 * Math.sin(t * 0.9), 44 + 6 * Math.sin(t * 0.6), 30 + 3 * Math.cos(t * 0.7));
    this.beam.position.copy(lp); this.beam.lookAt(tgt); this.beam.scale.set(7, 7, tgt.distanceTo(lp));
    this.beam.material.uniforms.uI.value = 0.35 * (1 - 0.6 * (S.goldFlash ?? 0));
    const ph = (f, o2) => (t * f + o2) % 1;
    const flashK = (x, w) => Math.exp(-Math.pow(x / w, 2)) + Math.exp(-Math.pow((x - 1) / w, 2));
    const setI = (s, k) => { s.material.color.copy(s.userData.base).multiplyScalar(k); s.visible = k > 0.02; };
    setI(this.hl.beaconT, 0.15 + flashK(ph(1.1, 0.0), 0.06) * 1.3); setI(this.hl.beaconB, 0.15 + flashK(ph(1.1, 0.5), 0.06) * 1.3);
    const sx = ph(0.9, 0.2); setI(this.hl.strobe, flashK(sx, 0.025) + flashK(Math.abs(sx - 0.16), 0.025));
    setI(this.hl.navL, 1); setI(this.hl.navR, 1);
  }

  updMan(t, S) {
    this.laundry.forEach((c, i) => { c.rotation.z = 0.06 * Math.sin(t * 2.1 + i * 1.7) + 0.04 * Math.sin(t * 3.7 + i); c.rotation.x = 0.05 * Math.sin(t * 1.6 + i * 2.2); });
    const tf = T.landed + 0.04, frozen = t >= tf;
    const te = frozen ? tf : t;                                    // his own clock stops
    const startle = frozen ? Math.min(1, (t - tf) / 0.06) : 0;
    const cyc = (te * 1.9) % 1, s = Math.sin(cyc * Math.PI * 2);
    this.manHead.rotation.set(0.32 + 0.1 * s - 0.25 * startle, 0.05, 0.03 * s, 'YXZ');
    this.manHead.position.y = 0.98 + 0.03 * startle;
    this.manArm.rotation.set(-0.2 - 0.18 * Math.max(0, s) - 0.15 * startle, 0, 0.05);
    this.man.position.y = this.manAt.y + 0.02 * startle;
    for (const e of this.manEyes) e.visible = !frozen;
    for (const e of this.manEyeW) e.visible = frozen;
    this.manMouth.scale.set(frozen ? 0.016 : 0.022, frozen ? 0.022 : 0.012 + 0.006 * Math.abs(s), 0.012);
    this.man.updateMatrixWorld(true);
    const im = new THREE.Matrix4().copy(this.man.matrixWorld).invert();
    const mouthL = new THREE.Vector3().setFromMatrixPosition(this.manMouth.matrixWorld).applyMatrix4(im);
    const chopL = V3(-0.07, 0.03, 0.47).applyMatrix4(this.manArm.matrix);
    const cupL = this.cup.position.clone().add(V3(0, 0.05, 0));
    const P = this.noodles.geometry.attributes.position, N = this.noodles.geometry.attributes.normal;
    const pts = [], tmp = new THREE.Vector3();
    for (let st = 0; st < this.NS; st++) {
      const off = V3((hash(st * 3.1) - 0.5) * 0.035, 0, (hash(st * 5.3) - 0.5) * 0.03);
      for (let p = 0; p < this.NP; p++) {
        const u = p / (this.NP - 1);
        let c;
        if (u < 0.55) { const k = u / 0.55; c = cupL.clone().lerp(chopL, k); c.y += Math.sin(k * Math.PI) * 0.05; c.add(off.clone().multiplyScalar(1 - k * 0.6)); }
        else { const k = (u - 0.55) / 0.45; c = chopL.clone().lerp(mouthL, k); c.add(off.clone().multiplyScalar(0.4 * (1 - k))); }
        c.x += Math.sin(u * 22 - te * 26 + st * 1.9) * 0.012 * Math.sin(u * Math.PI);
        c.z += Math.cos(u * 17 - te * 21 + st) * 0.008 * Math.sin(u * Math.PI);
        pts.push(c);
      }
    }
    let vi = 0;
    for (let st = 0; st < this.NS; st++) for (let p = 0; p < this.NP; p++) {
      const c = pts[st * this.NP + p], nb = pts[st * this.NP + Math.min(this.NP - 1, p + 1)], pb = pts[st * this.NP + Math.max(0, p - 1)];
      const tg = nb.clone().sub(pb).normalize(); const a = Math.abs(tg.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
      const b1 = new THREE.Vector3().crossVectors(tg, a).normalize(), b2 = new THREE.Vector3().crossVectors(tg, b1);
      for (let r = 0; r < this.NR; r++) {
        const an = (r / this.NR) * Math.PI * 2; tmp.copy(b1).multiplyScalar(Math.cos(an)).addScaledVector(b2, Math.sin(an));
        P.setXYZ(vi, c.x + tmp.x * 0.008, c.y + tmp.y * 0.008, c.z + tmp.z * 0.008); N.setXYZ(vi, tmp.x, tmp.y, tmp.z); vi++;
      }
    }
    P.needsUpdate = true; N.needsUpdate = true; this.noodles.geometry.computeBoundingSphere();
  }

  updGull(t, S) {
    const b = this.gull;
    b.rotation.y = 0.35;                                            // profile, facing screen-left, a touch toward us
    const f = apeFlight(clamp(S.fly));
    const apeP = V3(f.pos[0], f.pos[1] + 20, f.pos[2]);
    const aim = this.aim(this.gullHead, apeP), camA = this.aim(this.gullHead, this.ctx.camera.position);
    let yaw = 0.15 * Math.sin(t * 1.7), pitch = -0.1, roll = 0;
    const follow = smooth(13.05, 13.3, t) * (1 - smooth(15.45, 15.6, t));
    yaw = lerp(yaw, clamp(aim.yaw, -2.9, 2.9), follow); pitch = lerp(pitch, clamp(aim.pitch, -0.3, 0.9), follow);
    const look = smooth(15.42, 15.56, t);
    yaw = lerp(yaw, clamp(camA.yaw, -2.9, 2.9), look); pitch = lerp(pitch, clamp(camA.pitch, -0.4, 0.4), look);
    const shrug = t > 15.58 ? Math.sin(Math.PI * clamp((t - 15.58) / 0.36)) : 0;
    roll = lerp(roll, 0.28, look) * (0.6 + 0.4 * shrug);
    this.gullHead.rotation.set(-pitch, yaw, roll, 'YXZ');
    this.gullHead.position.y = 0.31 - 0.025 * shrug;
    for (const w of this.wings) { const s = w.userData.s; w.rotation.set(-0.05 + 0.1 * shrug, s * 0.25 * shrug, s * 0.75 * shrug, 'XYZ'); w.position.y = 0.235 + 0.035 * shrug; }
    for (const e of this.gullEyes) { e.brow.rotation.x = 0.25 + 0.35 * look; e.brow.position.y = 0.064 - 0.006 * look; }
    b.position.y = 0.03 + 0.012 * shrug;
  }

  updTourist(t, S) {
    const liz = this.ctx.get('lizard'); if (!liz?.joint || !this.tSpot) { this.tourist.visible = false; return; }
    liz.update?.(t, S); liz.root?.updateMatrixWorld(true);        // pose the lizard now (pure in t) so we ride his head exactly
    const F = this.headFrame(liz);
    this.tourist.position.copy(F.o).addScaledVector(F.r, this.tSpot.r).addScaledVector(F.up, this.tSpot.u).addScaledVector(F.f, this.tSpot.f);
    const fwd = F.f.clone(); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1); fwd.normalize();
    this.tourist.rotation.set(0, Math.atan2(fwd.x, fwd.z) + 0.25, -0.12 + 0.04 * Math.sin(t * 3.0), 'YXZ');
    this.tourist.scale.setScalar(1.15);
    this.tArm.rotation.set(-0.1 + 0.05 * Math.sin(t * 2.3), 0, 0.1);
    const fl = [16.55, 17.25, 18.05].reduce((m, t0) => Math.max(m, t >= t0 ? Math.exp(-(t - t0) * 18) : 0), 0);
    this.flash.material.color.copy(this.flash.userData.base).multiplyScalar(fl); this.flash.visible = fl > 0.02;
    this.flash.scale.setScalar(0.004 + 0.012 * fl);
  }
}
