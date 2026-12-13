// The street: a narrow city street running away from the camera, buildings down both sides with shops at street
// level, signs, balconies, air-conditioners, poles and wires, lamps and a vending machine; a painted sky over it.
// Everything is built here from code, and every texture is drawn on a canvas by code.
import * as THREE from 'three';
import { NOISE } from './glsl.js';

export const ROAD = 3.4;            // half width of the road
export const WALK = 5.4;            // where the buildings start (half width of the street)
export const LAMPS = [new THREE.Vector3(-4.6, 5.2, 13), new THREE.Vector3(4.6, 5.2, 19), new THREE.Vector3(-4.6, 5.2, 31), new THREE.Vector3(4.6, 5.2, 43)];
export const NEON_AT = new THREE.Vector3(-WALK + 0.9, 4.2, 9.5);
export const VENDING = new THREE.Vector3(WALK - 0.45, 0.95, 5.2);

let TEX = null;
const rnd = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() },
      clouds: { value: 0.5 }, time: { value: 0 }, flash: { value: 0 }, day: { value: 0 }, stars: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: NOISE + `
      uniform vec3 zenith, horizon, sunDir, sunCol; uniform float clouds, time, flash, day, stars; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0., 1.);
        vec3 c = mix(horizon, zenith, pow(h, .5));
        float sd = max(dot(d, normalize(sunDir)), 0.);
        c += sunCol * (pow(sd, 8.) * .6 + pow(sd, 400.) * 6.);
        // big painted clouds: soft billows with a lit edge toward the sun and a cool shadow side
        vec2 p = d.xz / (d.y + .25) * 1.6 + vec2(0., time * .02);
        float n = fbm(p * .9) * .7 + fbm(p * 2.7 + 9.) * .3;
        float cv = clouds * .55;
        float cl = smoothstep(.62 - cv * .32, .70 - cv * .28, n);
        float edge = smoothstep(.62 - cv * .32, .64 - cv * .30, n) - smoothstep(.66 - cv * .3, .74 - cv * .25, n);
        vec3 shade = mix(zenith * 1.3, horizon * .8, .45);
        vec3 lit = mix(horizon * 1.25, sunCol * 1.4 + horizon * .3, .55);
        float toward = .5 + .5 * dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(sunDir.x, 0., sunDir.z) + 1e-4));
        vec3 cc = mix(shade, lit, smoothstep(.3, .95, toward) * (.35 + .65 * fbm(p * 1.3 + 3.)));
        cc += sunCol * edge * pow(toward, 3.) * 1.5;
        cc += vec3(.16, .09, .07) * (1. - day) * .8;                 // the city lights the clouds from below at night
        c = mix(c, cc, cl * smoothstep(0., .12, h));
        float st = step(.9985, hash12(floor(d.xz / (d.y + .3) * 260.))) * stars * (1. - cl) * smoothstep(.15, .4, h);
        c += st * .9;
        c += vec3(.8, .85, 1.) * flash * (.5 + cl);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}

// a building front drawn on a canvas: wall, floors, windows with frames and blinds; and its lit windows
function facade(w, h, seed) {
  const P = 64, W = Math.round(w * P), H = Math.round(h * P);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const em = document.createElement('canvas'); em.width = W; em.height = H;
  const g = cv.getContext('2d'), e = em.getContext('2d');
  const hue = [[214, 205, 190], [190, 196, 200], [178, 150, 130], [205, 190, 170], [150, 160, 168], [226, 220, 205]][Math.floor(rnd(seed, 1) * 6)];
  const wallId = ['beige_wall_001', 'concrete_wall_008', 'brick_wall_001', 'beige_wall_001', 'concrete_wall_008'][Math.floor(rnd(seed, 2) * 5)];
  const img = TEX[wallId].diff.image, tile = (wallId === 'brick_wall_001' ? 2.0 : 3.0) * P;
  const wg = g.createLinearGradient(0, 0, 0, H); wg.addColorStop(0, `rgb(${hue.map((v) => Math.min(255, v + 25))})`); wg.addColorStop(1, `rgb(${hue.map((v) => v * 0.8)})`);
  g.fillStyle = wg; g.fillRect(0, 0, W, H);
  // rain streaks down the wall
  for (let i = 0; i < 0; i++) { const x = rnd(seed, i + 77) * W; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(40,40,45,0.0)'); gr.addColorStop(1, 'rgba(40,40,45,0.18)'); g.fillStyle = gr; g.fillRect(x, rnd(i, 9) * H * 0.5, 3 + rnd(i) * 8, H); }
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const floorH = 3.0 * P, shopH = 3.4 * P;
  const cols = Math.max(2, Math.round(w / 1.7)), cw = W / cols;
  for (let fy = shopH; fy < H - P * 0.6; fy += floorH) {
    g.fillStyle = 'rgba(60,55,50,0.35)'; g.fillRect(0, H - fy - 6, W, 10);
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.18, ww = cw * 0.64, y = H - fy - floorH * 0.82, wh = floorH * 0.55;
      const r = rnd(seed * 31 + c, fy);
      g.fillStyle = '#3a3f46'; g.fillRect(x - 4, y - 4, ww + 8, wh + 8);
      const gl = g.createLinearGradient(0, y, 0, y + wh); gl.addColorStop(0, '#7fa6c4'); gl.addColorStop(1, '#2c3a4a'); g.fillStyle = gl; g.fillRect(x, y, ww, wh);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(x, y + wh); g.lineTo(x + ww * 0.4, y); g.lineTo(x + ww * 0.55, y); g.lineTo(x + ww * 0.15, y + wh); g.fill();
      g.fillStyle = '#3a3f46'; g.fillRect(x + ww / 2 - 2, y, 4, wh);
      if (r < 0.55) {
        const col = r < 0.2 ? '255,170,90' : r < 0.4 ? '255,214,150' : r < 0.5 ? '170,210,255' : '255,140,120';
        e.fillStyle = `rgba(${col},1)`; e.fillRect(x, y, ww, wh);
        if (rnd(seed, c + fy) < 0.5) { e.fillStyle = 'rgba(0,0,0,0.55)'; for (let k = 0; k < wh; k += 7) e.fillRect(x, y + k, ww, 3); }
        if (rnd(seed, c * 3 + fy) < 0.35) { e.fillStyle = 'rgba(0,0,0,0.8)'; e.fillRect(x + ww * (0.15 + 0.4 * rnd(c, fy)), y + wh * 0.3, ww * 0.18, wh * 0.7); }
      }
      // a balcony rail
      if (rnd(seed, c + 13) < 0.5) { g.fillStyle = 'rgba(40,42,46,0.9)'; g.fillRect(x - 10, y + wh + 6, ww + 20, 5); for (let k = 0; k < ww + 20; k += 9) g.fillRect(x - 10 + k, y + wh + 6, 2, floorH * 0.18); }
    }
  }
  // the shop at street level: a lit front
  const sw = W * 0.9, sx = W * 0.05, sy = H - shopH * 0.85, sh = shopH * 0.72;
  g.fillStyle = '#20242a'; g.fillRect(sx, sy, sw, sh);
  const sc = ['255,200,140', '255,235,200', '200,230,255'][Math.floor(rnd(seed, 5) * 3)];
  const ig = e.createLinearGradient(0, sy, 0, sy + sh); ig.addColorStop(0, `rgba(${sc},0.75)`); ig.addColorStop(1, `rgba(${sc},0.25)`);
  e.fillStyle = ig; e.fillRect(sx + 8, sy + sh * 0.25, sw - 16, sh * 0.72);
  for (let r = 0; r < 4; r++) for (let k = 0; k < sw / 18; k++) { e.fillStyle = `hsla(${Math.floor(rnd(seed + r, k) * 360)},45%,40%,0.35)`; e.fillRect(sx + 14 + k * 9, sy + sh * (0.34 + r * 0.12), 7, sh * 0.06); }
  e.fillStyle = 'rgba(0,0,0,0.75)'; e.fillRect(sx + 8, sy + sh * 0.82, sw - 16, sh * 0.15);
  e.fillStyle = 'rgba(0,0,0,0.7)'; for (let k = 0; k < 5; k++) e.fillRect(sx + 8 + k * sw / 5, sy + sh * 0.25, 6, sh * 0.72);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const emap = new THREE.CanvasTexture(em); emap.colorSpace = THREE.SRGBColorSpace; emap.anisotropy = 8;
  return { map, emap, wallId };
}

function signTexture(words, colour, glow, vertical = true) {
  const cv = document.createElement('canvas'); cv.width = vertical ? 256 : 1024; cv.height = vertical ? 1024 : 300;
  const g = cv.getContext('2d'); g.fillStyle = '#0b0a10'; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = colour; g.lineWidth = 8; g.shadowColor = glow; g.shadowBlur = 20; g.strokeRect(16, 16, cv.width - 32, cv.height - 32);
  g.font = `700 ${vertical ? 150 : 170}px "JetBrains Mono"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [blur, a] of [[40, 0.6], [14, 0.9], [3, 1]]) {
    g.shadowBlur = blur; g.globalAlpha = a; g.fillStyle = colour;
    if (vertical) { const step = cv.height / (words.length + 0.6); [...words].forEach((w, i) => g.fillText(w, cv.width / 2, step * (i + 0.8))); }
    else g.fillText(words, cv.width / 2, cv.height / 2 + 6);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function vendingTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#e8eef4'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#1a6fd1'; g.fillRect(0, 0, 256, 70);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { g.fillStyle = ['#e33', '#fc3', '#3b6', '#39f', '#f84', '#a5f'][(r * 2 + c) % 6]; g.fillRect(16 + c * 38, 90 + r * 70, 26, 48); g.fillStyle = '#111'; g.fillRect(18 + c * 38, 142 + r * 70, 22, 6); }
  g.fillStyle = '#20252b'; g.fillRect(30, 400, 196, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class World {
  constructor(scene, tex) {
    this.scene = scene; TEX = tex;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), skyMaterial()); this.sky.frustumCulled = false; scene.add(this.sky);
    this.emissive = [];               // [material, base intensity, kind]
    const std = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
    const dark = std(0x2a2d33, 0.7), metal = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.45, metalness: 0.6 });
    // sidewalks and curbs
    for (const s of [-1, 1]) {
      const pv = TEX.concrete_pavement_02, rep = (t) => { const c = t.clone(); c.repeat.set((WALK - ROAD) / 1.5, 90 / 1.5); c.needsUpdate = true; return c; };
      const walk = new THREE.Mesh(new THREE.BoxGeometry(WALK - ROAD, 0.14, 90), new THREE.MeshStandardMaterial({ color: 0xa9a6b4 }));
      walk.position.set(s * (ROAD + WALK) / 2, 0.07, 40); walk.receiveShadow = true; scene.add(walk);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 90), std(0xb4b1ab, 0.8)); curb.position.set(s * ROAD, 0.08, 40); scene.add(curb);
    }
    // buildings down both sides
    let n = 0;
    for (const s of [-1, 1]) {
      let z = -6;
      while (z < 80) {
        const w = 4.5 + rnd(n, 2) * 5, h = (z < 30 ? 7.5 + rnd(n, 3) * 7 : 10 + rnd(n, 3) * 14) + (z > 50 ? 8 : 0), d = 10;
        const { map, emap, wallId } = facade(w, h, n);
        const tl = wallId === 'brick_wall_001' ? 2.0 : 3.0, wt = (t) => { const c = t.clone(); c.repeat.set((s > 0 ? -1 : 1) * w / tl, h / tl); c.needsUpdate = true; return c; };
        const front = new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.82 });
        const side = std(new THREE.Color().setHSL(0.08, 0.06, 0.45 + 0.2 * rnd(n, 7)));
        const mats = s < 0 ? [front, side, side, side, side, side] : [side, front, side, side, side, side];
        const b = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), mats);
        b.position.set(s * (WALK + d / 2), h / 2, z + w / 2); b.castShadow = true; b.receiveShadow = true;
        // the canvas is drawn for a front of width w: turn the box so its +x/-x face shows it the right way round
        map.wrapS = THREE.RepeatWrapping; emap.wrapS = THREE.RepeatWrapping;
        if (s > 0) { map.repeat.x = -1; emap.repeat.x = -1; }
        scene.add(b); this.emissive.push([front, 1.0, 'win']);
        // awning over the shop, and a few air-conditioners on the wall
        const aw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, w * 0.88), std(new THREE.Color().setHSL(rnd(n, 8), 0.55, 0.42), 0.7));
        aw.position.set(s * (WALK - 0.5), 3.0, z + w / 2); aw.rotation.z = s * 0.22; aw.castShadow = true; scene.add(aw);
        for (let k = 0; k < 3; k++) if (rnd(n, 20 + k) < 0.6) {
          const ac = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.55, 0.8), std(0xd8d8d2, 0.6));
          ac.position.set(s * (WALK - 0.2), 4.3 + Math.floor(rnd(n, 30 + k) * ((h - 5) / 3)) * 3, z + 0.8 + rnd(n, 40 + k) * (w - 1.6)); ac.castShadow = true; scene.add(ac);
        }
        z += w + 0.08; n++;
      }
    }
    // the building closing the far end of the street, and a skyline behind
    for (let i = 0; i < 9; i++) {
      const h = 18 + rnd(i, 50) * 30, w = 6 + rnd(i, 51) * 8;
      const { map, emap } = facade(w, h, 100 + i);
      const front = new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), [std(0x777777), std(0x777777), std(0x666666), std(0x666666), front, std(0x777777)]);
      b.position.set(-30 + i * 7.5 + rnd(i) * 3, h / 2, 95 + rnd(i, 52) * 25); scene.add(b); this.emissive.push([front, 1.2, 'win']);
    }
    // poles and wires along the street
    const poleMat = std(0x5d5a56, 0.8);
    const tops = [];
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, z = 3 + i * 9;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 10, 12), poleMat); p.position.set(s * (ROAD + 0.55), 5, z); p.castShadow = true; scene.add(p);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), poleMat); arm.position.set(s * (ROAD + 0.55), 9.2, z); scene.add(arm);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 12), std(0x6c6f72, 0.5)); tr.position.set(s * (ROAD + 0.9), 7.6, z); scene.add(tr);
      tops.push([s * (ROAD + 0.55), z]);
    }
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x15161a });
    const wire = (a, b, sag, r) => { const pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new THREE.Vector3().lerpVectors(a, b, u).add(new THREE.Vector3(0, -sag * 4 * u * (1 - u), 0))); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 5), wireMat); scene.add(m); };
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const ps = tops.filter((t) => Math.sign(t[0]) === s);
      for (let i = 0; i < ps.length - 1; i++) wire(new THREE.Vector3(ps[i][0] + s * k * 0.3, 9.2 - k * 0.25, ps[i][1]), new THREE.Vector3(ps[i + 1][0] + s * k * 0.3, 9.2 - k * 0.25, ps[i + 1][1]), 0.5 + 0.15 * k, 0.018); }
    for (let i = 0; i < tops.length - 1; i++) wire(new THREE.Vector3(tops[i][0], 8.9, tops[i][1]), new THREE.Vector3(tops[i + 1][0], 8.9, tops[i + 1][1]), 0.7, 0.014);
    // street lamps
    this.lampMats = [];
    for (const L of LAMPS) {
      const s = Math.sign(L.x);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, L.y, 10), metal); pole.position.set(L.x + s * 0.3, L.y / 2, L.z); scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), metal); arm.position.set(L.x, L.y + 0.08, L.z); scene.add(arm);
      const m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe2b0, emissiveIntensity: 0 });
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.25), m); head.position.copy(L); scene.add(head); this.lampMats.push(m);
    }
    // neon signs sticking out from the walls
    const signs = [[-1, 9.5, 4.2, 'NOODLES', '#ff6ec7', '#ff1f9a', 1.0], [1, 14.0, 5.5, 'HOTEL', '#ffcf7a', '#ff8a1a', 0.9], [-1, 22.0, 6.0, 'BAR', '#7ff6ff', '#14d8ff', 1.0],
      [1, 28.0, 4.8, 'CAFE', '#ff9ad5', '#ff2aa0', 0.9], [-1, 36.0, 5.5, '24H', '#a6ff9e', '#2cff5a', 0.9], [1, 6.5, 3.6, 'KARAOKE', '#b7a2ff', '#7a4bff', 0.8]];
    this.signs = [];
    for (const [s, z, y, word, col, glow, k] of signs) {
      const m = new THREE.MeshStandardMaterial({ map: signTexture(word, col, glow), emissiveMap: signTexture(word, col, glow), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
      const len = Math.max(2.0, word.length * 0.55);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, len, 0.14), [dark, dark, dark, dark, m, m]);
      box.position.set(s * (WALK - 0.55), y, z); box.rotation.y = Math.PI / 2; scene.add(box);
      this.signs.push([m, k, word]);
    }
    // the vending machine on the right, glowing
    const vm = new THREE.MeshStandardMaterial({ map: vendingTexture(), emissiveMap: vendingTexture(), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.4 });
    const vbox = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.9, 0.9), [vm, vm, dark, dark, dark, dark]);
    vbox.position.copy(VENDING); vbox.castShadow = true; scene.add(vbox); this.emissive.push([vm, 0.16, 'vm']);
    // a guard rail along the left sidewalk, and a manhole
    for (let z = 0; z < 40; z += 2.5) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), std(0xe8e8e8, 0.5)); post.position.set(-ROAD - 0.3, 0.5, z); scene.add(post); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 40), std(0xe8e8e8, 0.5)); rail.position.set(-ROAD - 0.3, 0.85, 20); scene.add(rail);
  }

  // the life of the street: shop signboards, paper lanterns, plants, bicycles, a corner mirror, rooftop tanks, halos
  clutter() {
    const scene = this.scene;
    const std = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); return m; };
    const names = ['RAMEN', 'BOOKS', 'LAUNDRY', 'FLOWERS', 'PHARMACY', 'SUSHI', 'RECORDS', 'BAKERY', 'TEA', 'IZAKAYA', 'GAMES', 'CURRY'];
    const cols = [['#fff3d6', '#ffb347'], ['#d6f6ff', '#3fc8ff'], ['#ffe0f0', '#ff5fa8'], ['#e8ffd6', '#6dff6d'], ['#fff', '#ffd24a']];
    // horizontal lit signboards over the shops
    let n = 0;
    for (const s of [-1, 1]) for (let z = 1.5; z < 48; z += 5.2 + rnd(n, 90) * 3) {
      const word = names[n % names.length], [c, gl] = cols[n % cols.length];
      const tex = signTexture(word, c, gl, false);
      const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
      const w = 2.4 + word.length * 0.12;
      const b = add(new THREE.BoxGeometry(0.12, 0.6, w), [m, m, std(0x222228), std(0x222228), std(0x222228), std(0x222228)], s * (WALK - 0.08), 3.45, z + w / 2);
      this.emissive.push([m, 0.9, 'vm']); n++;
    }
    // red paper lanterns hanging along the left awnings, and a string of small bulbs across the street
    const lanternTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d');
      g.fillStyle = '#ff3b2f'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(120,0,0,0.5)'; for (let y = 8; y < 128; y += 14) g.fillRect(0, y, 128, 3);
      g.fillStyle = '#1a0a0a'; g.fillRect(0, 0, 128, 10); g.fillRect(0, 118, 128, 10); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (let i = 0; i < 9; i++) {
      const s = i % 3 === 2 ? -1 : 1, z = 3 + i * 4.6;
      const m = new THREE.MeshStandardMaterial({ map: lanternTex, emissiveMap: lanternTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.7 });
      const l = add(new THREE.SphereGeometry(0.22, 20, 14), m, s * (WALK - 0.9), 2.55, z); l.scale.y = 1.35;
      add(new THREE.CylinderGeometry(0.005, 0.005, 0.5, 4), std(0x111111), s * (WALK - 0.9), 3.1, z);
      this.emissive.push([m, 1.4, 'vm']);
    }
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffd28a, emissiveIntensity: 0 }); this.emissive.push([bulbMat, 6, 'vm']);
    for (const z of [8, 21, 34]) for (let k = 0; k <= 16; k++) { const u = k / 16; const x = -WALK + 0.2 + u * (2 * WALK - 0.4); add(new THREE.SphereGeometry(0.04, 8, 6), bulbMat, x, 6.2 - 0.9 * 4 * u * (1 - u), z); }
    // potted plants and small trees along the walls
    const leaf = [std(0x3f8f4a), std(0x5fae4f), std(0x2f7a55)], pot = std(0xb86b45, 0.9);
    for (let i = 0; i < 22; i++) {
      const s = rnd(i, 120) < 0.5 ? -1 : 1, z = 1 + rnd(i, 121) * 45, x = s * (WALK - 0.35);
      add(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 14), pot, x, 0.32, z);
      const big = rnd(i, 122) < 0.3;
      for (let k = 0; k < (big ? 5 : 3); k++) add(new THREE.SphereGeometry((big ? 0.32 : 0.2) + 0.06 * rnd(i, k), 14, 10), leaf[k % 3], x + (rnd(i, k + 3) - 0.5) * 0.3, 0.6 + (big ? 0.5 + k * 0.18 : k * 0.08), z + (rnd(i, k + 6) - 0.5) * 0.3);
    }
    // bicycles parked on the right
    const frame = [std(0x2c6bd6, 0.4), std(0xe0483a, 0.4), std(0xf2f2ee, 0.4)], tyre = std(0x111111, 0.9);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), f = frame[i % 3];
      for (const dz of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 28), tyre); w.position.set(0, 0.33, dz); w.rotation.y = Math.PI / 2; g.add(w); }
      const tube = (a, b) => { const v = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, v.length(), 6), f); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); };
      const P = (y, z) => new THREE.Vector3(0, y, z);
      tube(P(0.33, -0.45), P(0.62, -0.1)); tube(P(0.62, -0.1), P(0.33, 0.05)); tube(P(0.33, 0.05), P(0.33, -0.45)); tube(P(0.62, -0.1), P(0.66, 0.35)); tube(P(0.33, 0.05), P(0.66, 0.35)); tube(P(0.66, 0.35), P(0.33, 0.45)); tube(P(0.66, 0.35), P(0.85, 0.38));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), f); bar.position.set(0, 0.86, 0.38); bar.rotation.z = Math.PI / 2; g.add(bar);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.2), tyre); seat.position.set(0, 0.68, -0.12); g.add(seat);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.25), std(0x9a9a9a, 0.5)); basket.position.set(0, 0.85, 0.55); g.add(basket);
      g.position.set(-(WALK - 0.75), 0.14, 3.2 + i * 0.6); g.rotation.y = Math.PI / 2 - 0.25 + 0.08 * i; g.traverse((o) => { o.castShadow = true; }); scene.add(g);
    }
    // the orange corner mirror on its pole
    add(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 10), std(0xff7a1a, 0.5), ROAD + 0.35, 1.6, 9);
    const mir = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 28), std(0xff7a1a, 0.5), ROAD + 0.35, 3.1, 9); mir.rotation.x = Math.PI / 2; mir.rotation.z = 0.6;
    const glass = add(new THREE.CircleGeometry(0.36, 28), new THREE.MeshStandardMaterial({ color: 0xbfd6ff, roughness: 0.05, metalness: 1 }), ROAD + 0.35, 3.1, 8.95, Math.PI + 0.6);
    // traffic cones and a sign on the sidewalk
    for (const [x, z] of [[-ROAD - 0.3, 14], [-ROAD - 0.3, 14.7], [ROAD + 0.4, 25]]) { add(new THREE.ConeGeometry(0.16, 0.55, 16), std(0xff6a1f, 0.6), x, 0.42, z); add(new THREE.BoxGeometry(0.36, 0.05, 0.36), std(0x222222), x, 0.16, z); }
    // rooftops: water tanks, railings, antennas
    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1, z = 2 + i * 3.6, y = 14.5;
      if (rnd(i, 140) < 0.6) { add(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 18), std(0x8fb3c9, 0.5), s * (WALK + 2 + rnd(i) * 3), y + 0.6 + rnd(i, 141) * 0, z); }
      if (rnd(i, 142) < 0.5) add(new THREE.CylinderGeometry(0.02, 0.02, 2.5, 5), std(0x333333), s * (WALK + 1.5), y + 1.25, z + 1);
    }
    // soft glows around the lamps and the lanterns, painted halos
    const halo = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
    this.halos = [];
    for (const L of LAMPS) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: 0xffd9a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.position.copy(L).add(new THREE.Vector3(0, -0.15, 0)); sp.scale.setScalar(2.4); scene.add(sp); this.halos.push(sp); }
  }
  toon() {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 1; const g = cv.getContext('2d');
    [60, 140, 210, 255].forEach((v, i) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, 0, 1, 1); });
    const grad = new THREE.CanvasTexture(cv); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false;
    const done = new Map();
    const swap = (m) => { if (!m || !m.isMeshStandardMaterial) return m; if (done.has(m)) return done.get(m);
      const t = new THREE.MeshToonMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, gradientMap: grad, transparent: m.transparent, side: m.side });
      done.set(m, t); for (const e of this.emissive) if (e[0] === m) e[0] = t; for (const e of this.signs) if (e[0] === m) e[0] = t; this.lampMats = this.lampMats.map((x) => (x === m ? t : x)); return t; };
    this.scene.traverse((o) => { if (o.isMesh && o.material) o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); });
  }

  update(s) {
    const u = this.sky.material.uniforms;
    u.zenith.value.setRGB(...s.sky.zenith); u.horizon.value.setRGB(...s.sky.horizon); u.sunDir.value.copy(s.sunDir); u.sunCol.value.copy(s.sunCol);
    u.clouds.value = s.sky.clouds; u.time.value = s.t; u.flash.value = s.flash; u.day.value = s.sky.day; u.stars.value = (1 - s.sky.day) * (1 - s.sky.clouds) * 1.5;
    for (const [m, k, kind] of this.emissive) m.emissiveIntensity = kind === 'win' ? k * s.windows : k * s.power;
    for (const h of this.halos ?? []) h.material.opacity = 0.55 * s.power;
    for (const m of this.lampMats) m.emissiveIntensity = 3.5 * s.power;
    for (const [m, k, word] of this.signs) m.emissiveIntensity = 3.2 * k * (word === 'NOODLES' ? s.neon : s.power * (s.t > 3.5 ? 1 : 0));
  }
}
