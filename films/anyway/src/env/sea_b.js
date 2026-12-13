// sea_b — the ocean, take B: stylised anime water.
//  - a painted body: turquoise over the sand -> deep blue-violet -> warm violet toward the horizon, hazing into the sky's
//    own horizon colour (read back from the reflection itself, so it melts into whichever sky is loaded)
//  - a planar reflection at half resolution (sky, sun, clouds, monsters, harbour lights), rendered once per (sub)frame from
//    the water's onBeforeRender with a mirrored camera and an oblique near plane written for the reversed depth buffer
//  - the reflection is cut into clean horizontal bands (each wave row shifts it sideways a little) and bright things
//    (sun, lamps, lit windows, the aura) stretch into long vertical streaks broken into dashes
//  - cel-shaded wave crests: rows of tapered dashes parallel to the shore, world-anchored, compressing toward the horizon,
//    each a dark wave face topped by a crisp highlight line; two octaves that fade out as they go sub-pixel
//  - the sun's glitter path: a statistically correct column (half-vector against an anisotropic slope spread), stylised
//    into gold dashes on the crests, plus 4-point sparkle glints that re-randomise on twos
//  - shallows and foam from the analytic beach profile: turquoise shallows, a swash that runs up and down the sand,
//    lacy foam lines rolling in, a bright wet edge
//  - a crisp horizon with a thin hot glow band under the sun; expanding ring ripples around the splash (S.splash > 0)
import * as THREE from 'three';

const FAR = 28000;                      // the water runs this far out (the camera's far plane is 30 km)

const VERT = /* glsl */`
uniform float uTime;
uniform float uSea;
varying vec3 vW;
varying float vSwash;
float swashAt(float x, float t) {
  return 0.055 * sin(6.2831853 * t / 6.3 + x * 0.0047)
       + 0.024 * sin(6.2831853 * t / 2.9 + x * 0.0131 + 1.7)
       + 0.012 * sin(6.2831853 * t / 1.7 - x * 0.031 + 4.1);
}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float nearShore = smoothstep(-75.0, -42.0, w.z);
  float sw = swashAt(w.x, uTime) * nearShore;
  w.y = uSea + sw;
  vSwash = sw;
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */`
uniform sampler2D uRefl;
uniform mat4 uTexM;
uniform vec2 uRT;
uniform float uReflOn;
uniform float uTime, uTwos, uPixAng, uSea;
uniform vec3 uSun, uSunCol, uFogCol;
uniform float uFogDen;
uniform vec4 uSplash;
uniform vec3 uFlashCol;
uniform float uFlash, uPower, uGold;
varying vec3 vW;
varying float vSwash;

float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y);
}
// box-filtered band: coverage of [lo, hi] by a pixel of width w centred at x
float band(float x, float lo, float hi, float w) { return clamp((x - lo) / w + 0.5, 0.0, 1.0) - clamp((x - hi) / w + 0.5, 0.0, 1.0); }

// water depth over the beach (the shore module's sand profile), metres; deep elsewhere (harbour basin, open sea)
float sandY(vec2 xz) {
  float x = xz.x, z = xz.y;
  float y = z >= -30.0 ? uSea + ((z + 30.0) / 24.5) * 0.32 : uSea - (-30.0 - z) * 0.075;
  y += 0.1 * sin(x * 0.031 + z * 0.05) * sin(x * 0.013 + 1.3) * (z > -30.0 ? 1.0 : 0.4);
  return min(y, -0.22);
}
float waterDepth(vec2 xz) {
  float d = uSea - sandY(xz);
  float inBeach = smoothstep(-260.0, -205.0, xz.x) * (1.0 - smoothstep(2605.0, 2700.0, xz.x));
  return mix(9.0 + 0.002 * max(-30.0 - xz.y, 0.0), d, inBeach);
}

// one octave of cel waves. Rows run parallel to the shore, world-anchored, spaced ~ distance^1.5 (they compress toward the
// horizon but stay readable); each row carries a long dark wave face that swells, thins and breaks along the row, and a
// crisp highlight lip on its far (upper) edge in shorter dashes. Returns (lip, face, row id, row frac).
vec4 waves(vec2 xz, float K, float lenK, float faceT, float lipT, float drift, float seed, out float fwOut) {
  float wOut = max(-30.0 - xz.y, 0.0);
  float dd = wOut + 150.0 + drift;
  float R = K / sqrt(dd);                                        // row coordinate: grows toward the shore
  float S0 = xz.x / (lenK * dd);
  R += 0.30 * (vn(vec2(S0 * 0.45 + seed, R * 0.31)) - 0.5);       // rows meander
  float fw = max(fwidth(R), 1e-5);
  fwOut = fw;
  float i = floor(R), f = fract(R);
  float S = S0 + h11(i * 1.37 + seed) * 19.0;
  // face thickness along the row: long swells with tapering breaks
  float n1 = vn(vec2(S * 0.9, i * 7.31 + seed));
  float n2 = vn(vec2(S * 2.7 + 3.3, i * 3.17 - seed));
  float th = faceT * smoothstep(0.30, 0.75, n1 * 0.75 + n2 * 0.25);
  float fc = 0.30 + 0.16 * (vn(vec2(S * 0.6 - 5.0, i * 1.9 + seed)) - 0.5);
  float face = band(f, fc, fc + th, fw);
  // the lip: dashes along the face's upper edge where the face is well formed
  float j = floor(S * 1.6), g = fract(S * 1.6);
  float on = step(0.38, h12(vec2(i + seed * 2.3, j)));
  float c = 0.5 + (h12(vec2(j + 0.7, i - seed)) - 0.5) * 0.3;
  float hl = 0.18 + 0.27 * h12(vec2(i + 7.3, j + seed));
  float a = (g - c) / hl;
  float prof = sqrt(max(1.0 - a * a, 0.0)) * smoothstep(0.15, 0.6, th / faceT);
  float lip = band(f, fc - lipT * prof, fc + lipT * prof * 0.6, fw) * on;
  return vec4(lip, face, i, f);
}

vec3 sunC0(vec3 c) { return c * vec3(1.0, 0.82, 0.62); }

float star(vec2 p) {
  p = abs(p);
  float a = 1.0 - (p.x + p.y * 6.0);            // long horizontal arm
  float b = 1.0 - (p.y * 1.7 + p.x * 6.0);      // shorter vertical arm
  float core = 1.0 - length(p) * 3.2;
  return max(max(a, b), core);
}

void main() {
  vec3 P = vW;
  vec3 toC = cameraPosition - P;
  float dist = length(toC);
  vec3 V = toC / dist;                            // toward the eye
  vec3 rd = -V;
  float dep = max(V.y, 1e-5);                     // sine of the depression angle below the horizon
  float azm = atan(rd.x, -rd.z);
  float sunAz = atan(uSun.x, -uSun.z);
  float dAz = azm - sunAz;
  dAz = abs(mod(dAz + 3.14159265, 6.2831853) - 3.14159265);

  // ---------------------------------------------------------------- waves
  float drift = uTime * 1.7;
  float fw1, fw2;
  vec4 o1 = waves(P.xz, 230.0, 0.085, 0.42, 0.075, drift, 0.0, fw1);
  vec4 o2 = waves(P.xz + vec2(37.0, 0.0), 540.0, 0.05, 0.36, 0.07, drift * 1.25, 5.0, fw2);
  float k1 = 1.0 - smoothstep(0.14, 0.40, fw1);   // octaves fade before they alias
  float k2 = 1.0 - smoothstep(0.14, 0.40, fw2);
  float near = smoothstep(0.004, 0.10, dep);       // 0 at the horizon, 1 looking down near the shore
  float crest = max(o1.x * k1, o2.x * k2 * 0.85);
  float face = max(o1.y * k1, o2.y * k2 * 0.75) * mix(0.55, 1.0, near);

  // ---------------------------------------------------------------- reflection (cut into clean bands)
  vec4 pc = uTexM * vec4(P.x, uSea, P.z, 1.0);
  vec2 uv = pc.xy / pc.w;
  float wob = sin(P.x / (0.11 * (max(-30.0 - P.z, 0.0) + 150.0)) + o1.z * 1.7);
  float rowShift = ((h11(o1.z * 3.17 + 0.5) - 0.5) * 2.0 + 0.35 * wob) * k1 + (h11(o2.z * 1.91 + 2.5) - 0.5) * 1.2 * k2;
  uv.x += (rowShift * 5.0 + face * 3.0) / uRT.x;
  uv.y += (-face * 2.0 + crest * 1.0) / uRT.y;
  uv = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 refl = texture2D(uRefl, uv).rgb;
  // bright reflections stretch toward the viewer as long streaks broken by the wave rows
  vec3 streak = vec3(0.0);
  for (int k = 1; k <= 6; k++) {
    float fk = float(k);
    vec3 s = texture2D(uRefl, clamp(uv + vec2(0.0, fk * 3.5 / uRT.y), vec2(0.001), vec2(0.999))).rgb;
    streak = max(streak, (s - 1.8) * (1.0 - fk / 7.0));
  }
  refl += max(streak, 0.0) * 0.8 * (1.0 - face);
  if (uReflOn < 0.5) refl = mix(vec3(0.35, 0.22, 0.38), vec3(0.9, 0.5, 0.4), smoothstep(0.2, 0.0, dep));

  // the sky right on the horizon in this direction (from the reflection itself)
  vec3 hzSky;
  {
    vec3 pH = cameraPosition + normalize(vec3(rd.x, 0.0, rd.z) + vec3(1e-6, 0.0, 0.0)) * 20000.0;
    vec4 ph = uTexM * vec4(pH.x, uSea, pH.z, 1.0);
    vec2 uvH = clamp(ph.xy / ph.w - vec2(0.0, 1.5 / uRT.y), vec2(0.001), vec2(0.999));
    hzSky = uReflOn > 0.5 ? texture2D(uRefl, uvH).rgb : vec3(0.9, 0.5, 0.4);
  }

  // ---------------------------------------------------------------- the body: a painted gradient
  float depth = waterDepth(P.xz) + vSwash;
  float deepK = smoothstep(0.15, 7.0, depth);
  float sunW = exp(-dAz * 2.2);
  vec3 deep = mix(vec3(0.016, 0.022, 0.080), vec3(0.050, 0.026, 0.085), sunW * 0.6);
  vec3 midC = mix(vec3(0.085, 0.060, 0.190), vec3(0.230, 0.090, 0.150), sunW);
  vec3 body = mix(midC, deep, smoothstep(0.0, 1.0, near));
  body = mix(vec3(0.050, 0.200, 0.215), body, sqrt(deepK));

  // reflectance: the gaps between faces mirror the sky, the faces (tilted toward us) mostly show the body
  float F = 0.02 + 0.98 * pow(1.0 - dep, 5.0);
  float reflK = mix(1.0, 0.45, near);                            // a rougher sea toward us mirrors less of the low sky
  float Fgap = mix(F, 1.0, 0.3) * reflK;
  float Fface = F * 0.22;
  // the sun's own mirror image: cut crisp (cel) and sliced by the faces into gold dashes
  float lumR = dot(refl, vec3(0.3, 0.55, 0.15));
  float hot = smoothstep(3.0, 4.5, lumR);
  refl = mix(refl, refl * 0.6 + vec3(3.4, 2.4, 1.4), hot);
  vec3 gapC = mix(body, refl, Fgap);
  vec3 faceC = mix(body * 0.85, refl * vec3(0.55, 0.55, 0.75), Fface) + sunC0(uSunCol) * 0.05 * sunW * (1.0 - near);
  vec3 col = mix(gapC, faceC, face);

  // ---------------------------------------------------------------- the sun's glitter path
  vec3 Hh = normalize(V + uSun);
  vec2 sl = Hh.xz / max(Hh.y, 1e-3);
  float g = exp(-(sl.x * sl.x / 0.075 + sl.y * sl.y / 0.05));
  vec3 sunC = sunC0(uSunCol);
  col += sunC * g * ((1.0 - face) * 0.9 + face * 0.08) * 0.9;

  // crest lips: crisp, backlit; white-gold inside the glitter path
  vec3 lip = hzSky * 1.2 + vec3(0.30, 0.24, 0.30) * (0.5 + 0.5 * near);
  lip = mix(lip, sunC * 5.0 + vec3(2.0), g);
  col = mix(col, lip, crest * mix(0.75, 1.0, g));

  // sparkle glints on twos: 4-point stars on a grid in view angles (constant size on screen)
  float spark = 0.0;
  if (g > 0.01 || crest > 0.0) {
    vec2 gp = vec2(azm, dep) / (uPixAng * 15.0);
    vec2 gi = floor(gp);
    float prob = g * 0.24 + 0.006 * crest;
    for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++) {
      vec2 cc = gi + vec2(float(ox), float(oy));
      float pr = h12(cc * 1.37 + uTwos * 7.13);
      if (pr > prob) continue;
      vec2 hh = h22(cc + uTwos * 13.17);
      vec2 o = cc + 0.2 + 0.6 * hh - gp;
      float hs = h12(cc + 4.2 + uTwos * 3.3);
      float sz = 0.35 + 1.15 * hs * hs;                       // mostly small glints, a few big stars
      float st = star(o / sz);
      spark = max(spark, smoothstep(0.0, 0.18, st) * (0.5 + 0.5 * h12(cc - 2.0 + uTwos)));
    }
  }

  // ---------------------------------------------------------------- shallows and foam
  float sh = 1.0 - smoothstep(0.0, 1.6, depth);
  float fwd = max(fwidth(depth), 1e-4);
  vec3 foamC = vec3(1.05, 0.90, 0.86);
  float foam = 0.0;
  {
    foam = max(foam, band(depth, -0.02, 0.022, fwd));                       // the wet edge where the swash reaches
    for (int k = 0; k < 3; k++) {                                           // lacy lines rolling in toward the sand
      float fk = float(k);
      float ph = fract(uTime / 5.2 + fk / 3.0 + 0.13 * sin(P.x * 0.011 + fk));
      float lvl = 0.55 * (1.0 - ph);
      float th = 0.018 + 0.03 * ph;
      float lace = smoothstep(0.38, 0.62, vn(vec2(P.x * 0.22 + fk * 13.0, depth * 18.0 + uTime * 0.6)));
      float fade = smoothstep(0.0, 0.15, ph) * (1.0 - smoothstep(0.75, 1.0, ph));
      foam = max(foam, band(depth, lvl - th, lvl + th, fwd) * lace * fade);
    }
    float froth = smoothstep(0.55, 0.75, vn(P.xz * vec2(0.35, 1.1) + vec2(uTime * 0.3, -uTime * 0.5))) * (1.0 - smoothstep(0.0, 0.12, depth));
    foam = max(foam, froth * 0.8 * step(0.0, depth));
  }
  col = mix(col, col * 0.55 + vec3(0.05, 0.30, 0.30) * 0.9, sh * 0.65 * (1.0 - F * 0.5));

  // ---------------------------------------------------------------- the splash rings
  if (uSplash.w > 0.0) {
    float age = uSplash.z;
    vec2 dS = P.xz - uSplash.xy;
    vec2 fwdH = normalize(uSplash.xy - cameraPosition.xz + vec2(1e-3, 0.0));
    float along = dot(dS, fwdH), side = dot(dS, vec2(-fwdH.y, fwdH.x));
    float r = length(vec2(side, along * 0.2));                  // ellipses stretched along the view: rounder on screen
    float fwr = max(fwidth(r), 1e-3);
    float ring = 0.0;
    for (int k = 0; k < 4; k++) {
      float a = age - float(k) * 0.3;
      if (a <= 0.0) continue;
      float Rr = 30.0 * sqrt(a) + 5.0 * a;
      float wd = 1.0 + 0.05 * Rr + fwr * 0.9;
      ring = max(ring, band(r, Rr - wd, Rr + wd, fwr) * exp(-a * 0.5) * (1.0 - float(k) * 0.17));
    }
    float disc = (1.0 - smoothstep(0.0, 12.0 + 9.0 * age, r)) * exp(-age * 0.7);
    foam = max(foam, max(ring, disc * 0.85));
  }

  // the aura's golden light catches the crests near the ape
  float rA = length(P.xz - vec2(0.0, -30.0));
  col += vec3(1.0, 0.62, 0.22) * uPower * (0.35 + uGold) * exp(-rA / 170.0) * (0.06 + 1.2 * crest) * 0.6;

  // ---------------------------------------------------------------- haze, horizon, light
  float fogF = 1.0 - exp(-uFogDen * uFogDen * dist * dist);
  vec3 hazeC = mix(uFogCol, hzSky, 0.7) * vec3(0.86, 0.76, 0.84);  // a touch deeper and pinker than the sky: a crisp horizon
  col = mix(col, hazeC, fogF * 0.88);
  col += sunC * g * crest * 2.0 * fogF;                         // the path keeps glittering through the haze
  col += sunC * spark * (2.0 + 10.0 * g) * (1.0 - 0.5 * fogF);
  col = mix(col, foamC, clamp(foam, 0.0, 1.0) * (1.0 - fogF * 0.7));
  // hot glow band hugging the horizon under the sun
  float hb = exp(-dep / (uPixAng * 4.0));
  col += vec3(2.4, 1.15, 0.45) * hb * (exp(-dAz * 6.0) * 1.1 + 0.16 * exp(-dAz * 1.2));
  col += uFlashCol * uFlash * 0.25 * (0.3 + F);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

function buildGeometry() {
  const xs = [], zs = [];
  for (let x = -900; x <= 2900; x += 6) xs.push(x);
  let step = 8, x = -900;
  while (x > -FAR) { step *= 1.2; x = Math.max(x - step, -FAR); xs.unshift(x); }
  step = 8; x = 2900;
  while (x < FAR) { step *= 1.2; x = Math.min(x + step, FAR); xs.push(x); }
  for (let z = -6; z >= -78; z -= 1.5) zs.push(z);
  let z = zs[zs.length - 1]; step = 2;
  while (z > -FAR) { step *= 1.17; z = Math.max(z - step, -FAR); zs.push(z); }
  const nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pos[k] = xs[i]; pos[k + 1] = 0; pos[k + 2] = zs[j]; }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let n = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[n++] = a; idx[n++] = b; idx[n++] = c; idx[n++] = b; idx[n++] = d; idx[n++] = c;     // faces +y
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -FAR / 2), FAR * 1.5);
  return g;
}

export default class SeaB {
  constructor(ctx) {
    this.ctx = ctx;
    this.seaY = ctx.LAYOUT.seaLevel;
    const r = ctx.renderer;
    this.reversed = !!r.state?.buffers?.depth?.getReversed?.();
    this.rw = Math.max(16, Math.round(ctx.W / 2));
    this.rh = Math.max(16, Math.round(ctx.H / 2));
    this.rt = new THREE.WebGLRenderTarget(this.rw, this.rh, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rcam = new THREE.PerspectiveCamera();
    this.rcam._reversedDepth = this.reversed;              // the renderer must not rebuild our oblique projection
    this.texM = new THREE.Matrix4();
    this.t = 0;
    this.lastKey = '';
    const L = ctx.ST.light(0);
    this.uniforms = {
      uRefl: { value: this.rt.texture }, uTexM: { value: this.texM }, uRT: { value: new THREE.Vector2(this.rw, this.rh) }, uReflOn: { value: 0 },
      uTime: { value: 0 }, uTwos: { value: 0 }, uPixAng: { value: 0.001 }, uSea: { value: this.seaY },
      uSun: { value: L.sunDir.clone() }, uSunCol: { value: new THREE.Color() }, uFogCol: { value: L.fogColor.clone() }, uFogDen: { value: L.fogDensity },
      uSplash: { value: new THREE.Vector4(ctx.LAYOUT.splash[0], ctx.LAYOUT.splash[2], -1, 0) },
      uFlashCol: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: 0 }, uPower: { value: 0 }, uGold: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: false, lights: false, toneMapped: false });
    this.mesh = new THREE.Mesh(buildGeometry(), this.material);
    this.mesh.name = 'sea_b';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    this.mesh.onBeforeRender = (renderer, scene, camera) => this.reflect(renderer, scene, camera);
    this.root = new THREE.Group();
    this.root.name = 'sea_b';
    this.root.add(this.mesh);
    ctx.scene.add(this.root);
    this._v = new THREE.Vector3(); this._c = new THREE.Vector3(); this._f = new THREE.Vector3(); this._u = new THREE.Vector3();
    this._m = new THREE.Matrix4(); this._pl = new THREE.Plane(); this._q = new THREE.Vector4(); this._cp = new THREE.Vector4();
    this.reflectMs = 0;
  }

  update(t, S) {
    this.t = t;
    const u = this.uniforms, L = S.light;
    u.uTime.value = t;
    u.uTwos.value = Math.floor((t + 1 / 60) * 15);           // glints change every second frame, never inside a frame
    u.uSun.value.copy(L.sunDir).normalize();
    u.uSunCol.value.copy(L.sunColor).multiplyScalar(L.sunIntensity);
    const fog = this.ctx.scene.fog;
    if (fog && fog.isFogExp2) { u.uFogCol.value.copy(fog.color); u.uFogDen.value = fog.density; }
    else { u.uFogCol.value.copy(L.fogColor); u.uFogDen.value = L.fogDensity; }
    u.uSplash.value.z = S.splash;
    u.uSplash.value.w = S.splash > 0 && S.splash < 8 ? 1 : 0;
    u.uPower.value = S.power ?? 0;
    u.uGold.value = S.gold ?? 0;
    u.uFlash.value = S.flash ?? 0;
    const fc = S.flashColor ?? [1, 1, 1];
    u.uFlashCol.value.setRGB(fc[0], fc[1], fc[2]);
    const cam = this.ctx.camera;
    u.uPixAng.value = (cam.fov * Math.PI / 180) / this.ctx.H;
  }

  // the part of the screen (NDC box) where water can be seen, or null
  waterBox(camera) {
    const NX = 16, NY = 24, sea = this.seaY;
    const cp = this._c.setFromMatrixPosition(camera.matrixWorld);
    if (cp.y <= sea + 0.05) return null;
    let x0 = 2, x1 = -2, y0 = 2, y1 = -2;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const nx = -1 + (2 * i) / NX, ny = -1 + (2 * j) / NY;
      const p = this._v.set(nx, ny, 0.5).unproject(camera).sub(cp);
      if (p.y >= -1e-6) continue;
      const k = (sea - cp.y) / p.y;
      const hx = cp.x + p.x * k, hz = cp.z + p.z * k;
      if (hz > -6 || Math.hypot(hx - cp.x, hz - cp.z) > FAR) continue;
      x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
    }
    if (x0 > x1) return null;
    const gx = 2 / NX, gy = 2 / NY;
    return { x0: Math.max(-1, x0 - gx - 0.03), x1: Math.min(1, x1 + gx + 0.03), y0: Math.max(-1, y0 - gy - 0.03), y1: Math.min(1, y1 + gy + 0.08) };
  }

  reflect(renderer, scene, camera) {
    if (camera !== this.ctx.camera || scene.overrideMaterial) return;
    const key = `${this.t}|${camera.matrixWorld.elements.join(',')}|${camera.projectionMatrix.elements[5]}`;
    if (key === this.lastKey) return;                         // once per (sub)frame, whatever else renders the scene
    this.lastKey = key;
    const box = this.waterBox(camera);
    if (!box) { this.uniforms.uReflOn.value = 0; return; }
    const t0 = performance.now();
    const sea = this.seaY, rc = this.rcam;
    const cp = this._c.setFromMatrixPosition(camera.matrixWorld);
    const rot = this._m.extractRotation(camera.matrixWorld);
    const f = this._f.set(0, 0, -1).applyMatrix4(rot);
    const up = this._u.set(0, 1, 0).applyMatrix4(rot);
    // mirrored camera (like three's Reflector): mirrored position, target and up; the image comes out flipped left-right
    rc.position.set(cp.x, 2 * sea - cp.y, cp.z);
    rc.up.set(up.x, -up.y, up.z);
    rc.lookAt(cp.x + f.x, 2 * sea - (cp.y + f.y), cp.z + f.z);
    rc.fov = camera.fov; rc.aspect = camera.aspect; rc.near = camera.near; rc.far = camera.far; rc.zoom = camera.zoom;
    this.reversed = !!renderer.state?.buffers?.depth?.getReversed?.();
    rc._reversedDepth = this.reversed;
    rc.updateProjectionMatrix();
    rc.updateMatrixWorld();
    // texture matrix: world -> reflection texture uv (the oblique clip below only touches the z row)
    this.texM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    // oblique near plane = the water surface (Lengyel), written for both depth conventions
    const pl = this._pl.setFromNormalAndCoplanarPoint(this._v.set(0, 1, 0), this._u.set(0, sea, 0)).applyMatrix4(rc.matrixWorldInverse);
    const C = this._cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const e = rc.projectionMatrix.elements, q = this._q;
    q.x = (Math.sign(C.x) + e[8]) / e[0];
    q.y = (Math.sign(C.y) + e[9]) / e[5];
    q.z = -1;
    if (this.reversed) {
      // reversed z (clip control 0..1, near -> 1): near is w - z >= 0, so row3 = row4 - C', with the far plane through Q
      q.w = e[10] / e[14];
      C.multiplyScalar(1 / C.dot(q));
      e[2] = -C.x; e[6] = -C.y; e[10] = -1 - C.z; e[14] = -C.w;
    } else {
      q.w = (1 + e[10]) / e[14];
      C.multiplyScalar(2 / C.dot(q));
      e[2] = C.x; e[6] = C.y; e[10] = C.z + 1; e[14] = C.w;
    }
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    // render only the part of the target the visible water will read (mirrored left-right)
    const rw = this.rw, rh = this.rh;
    const u0 = (1 - box.x1) / 2, u1 = (1 - box.x0) / 2, v0 = (box.y0 + 1) / 2, v1 = (box.y1 + 1) / 2;
    const sx = Math.max(0, Math.floor(u0 * rw)), sy = Math.max(0, Math.floor(v0 * rh));
    const sw = Math.min(rw, Math.ceil(u1 * rw)) - sx, sh = Math.min(rh, Math.ceil(v1 * rh)) - sy;
    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled, prevShadow = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    this.mesh.visible = false;
    this.rt.scissor.set(sx, sy, Math.max(1, sw), Math.max(1, sh));
    this.rt.scissorTest = true;
    renderer.setRenderTarget(this.rt);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear(true, true, true);
    renderer.render(scene, rc);
    this.rt.scissorTest = false;
    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.setRenderTarget(prevRT);
    if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
    this.mesh.visible = true;
    this.uniforms.uReflOn.value = 1;
    this.reflectMs = performance.now() - t0;
  }
}