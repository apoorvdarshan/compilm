// The street surface and the puddle on it: one plane that renders the street's reflection (three's Reflector, with
// the virtual camera under the ground) and shades itself: asphalt where it is dry, a soft blurred sheen where it is
// wet, and a sharp mirror broken by raindrop ripples where the water stands. The puddle's outline, its size and the
// ripples are all worked out in the shader from the film's clock.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { NOISE } from './glsl.js';

const N_LIGHTS = 7;

const shader = {
  name: 'StreetAndPuddle',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    time: { value: 0 }, rain: { value: 0 }, size: { value: 1 }, wet: { value: 1 }, ambient: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogDen: { value: 0.02 },
    lightPos: { value: Array.from({ length: N_LIGHTS }, () => new THREE.Vector3()) },
    lightCol: { value: Array.from({ length: N_LIGHTS }, () => new THREE.Color()) },
    spotPos: { value: new THREE.Vector3() }, spotDir: { value: new THREE.Vector3(0, -1, 0) }, spotCol: { value: new THREE.Color() },
    tAsDiff: { value: null }, tAsNor: { value: null }, tAsRough: { value: null },
    splashes: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader: NOISE + /* glsl */`
    uniform sampler2D tDiffuse, tAsDiff, tAsNor, tAsRough; uniform float time, rain, size, wet, fogDen; uniform vec3 ambient, fogCol;
    uniform vec3 lightPos[${N_LIGHTS}]; uniform vec3 lightCol[${N_LIGHTS}];
    uniform vec3 spotPos, spotDir, spotCol;
    uniform vec4 splashes[6];               // x, z, start time, strength: footsteps and the ring
    varying vec4 vUv; varying vec3 vW;

    // the puddle: > 0 inside; its outline wanders, and it shrinks from the edges as it dries
    float puddleField(vec2 p){
      vec2 d = (p - vec2(0.1, 3.4)) / vec2(2.3, 3.4);
      float f = size - length(d) + 0.30 * (fbm(p * 0.8 + 3.1) - 0.5) + 0.08 * (vnoise(p * 4.0) - 0.5);
      vec2 d2 = (p - vec2(-1.6, 11.)) / vec2(1.2, 2.2);
      float f2 = size * 0.8 - length(d2) + 0.25 * (fbm(p * 1.1) - 0.5);
      return max(f, f2);
    }

    // raindrops: rings that open and fade, a new random drop in each cell every cycle
    vec2 ripples(vec2 p, float t, float dens){
      vec2 n = vec2(0.);
      for (int layer = 0; layer < 2; layer++){
        vec2 q = p * (7.0 + 3.0 * float(layer)) + float(layer) * 31.7;
        vec2 c = floor(q);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++){
          vec2 cell = c + vec2(i, j);
          float ph = hash12(cell + 9.1);
          float tt = t * 1.25 + ph;
          float cyc = floor(tt);
          vec3 h = hash32(cell + cyc * 7.31);
          if (h.z > dens) continue;
          float age = fract(tt);
          vec2 d = q - (cell + h.xy);
          float r = length(d);
          float rad = age * 1.1;
          float w = sin((r - rad) * 31.0) * smoothstep(0.16, 0.0, abs(r - rad)) * (1.0 - age) * (1.0 - age);
          n += w * d / max(r, 1e-3);
        }
      }
      return n * 0.22;
    }

    // a big splash: a few strong rings from one point
    vec2 splash(vec2 p, vec4 s){
      float age = time - s.z; if (age < 0. || age > 2.2) return vec2(0.);
      vec2 d = p - s.xy; float r = length(d);
      float w = 0.;
      for (int k = 0; k < 3; k++){ float rad = (age - float(k) * 0.12) * 0.55; if (rad < 0.) continue;
        w += sin((r - rad) * 60.) * smoothstep(0.05, 0., abs(r - rad)) * exp(-age * 1.6) * (1. - float(k) * 0.3); }
      return w * s.w * d / max(r, 1e-3);
    }

    float ggx(vec3 N, vec3 V, vec3 L, float rough){
      vec3 H = normalize(V + L); float a = rough * rough; float nh = max(dot(N, H), 0.);
      float d = a * a / (3.14159 * pow(nh * nh * (a * a - 1.) + 1., 2.));
      return d * 0.25;
    }

    void main(){
      vec2 p = vW.xz;
      float field = puddleField(p);
      float water = smoothstep(0.0, 0.035, field);
      float damp = clamp(wet + smoothstep(-0.25, 0.0, field) * 0.8, 0., 1.);   // the asphalt stays dark around the edge

      // asphalt: dark binder with stones in it; a faded white line runs through
      vec2 tuv = p / 2.6;
      vec3 alb = mix(vec3(0.20, 0.20, 0.25), texture2D(tAsDiff, tuv).rgb, 0.25) * (0.9 + 0.2 * fbm(p * 0.3));
      vec3 tn = texture2D(tAsNor, tuv).xyz * 2. - 1.;
      float trough = texture2D(tAsRough, tuv).g;
      float line = smoothstep(0.08, 0.07, abs(p.x)) * step(fract(p.y / 5.), 0.55) * (0.55 + 0.45 * smoothstep(0.3, 0.7, fbm(p * 9.)));
      line += smoothstep(0.07, 0.06, abs(abs(p.x) - 3.05)) * 0.8;
      alb = mix(alb, vec3(0.55, 0.55, 0.52), line * 0.75);
      alb *= mix(1.0, 0.45, damp);                       // wet things are darker

      // normal: grit everywhere; on the water, the rain and the splashes
      vec2 grit = vec2(tn.x, -tn.y) * 0.12;
      vec2 rip = ripples(p, time, rain * 0.85) * (0.35 + 0.65 * water);
      for (int k = 0; k < 6; k++) rip += splash(p, splashes[k]) * water;
      vec3 N = normalize(vec3(mix(grit, rip, water) + rip * (1. - water) * damp * 0.3, 1.).xzy);

      vec3 V = normalize(cameraPosition - vW);
      float cosT = clamp(dot(N, V), 0., 1.);
      float F = 0.02 + 0.98 * pow(1. - cosT, 5.);

      // the reflection: sharp in the water, blurred on wet asphalt
      vec4 uv = vUv; uv.xy += N.xz * 0.06 * uv.w;
      vec3 sharp = texture2DProj(tDiffuse, uv).rgb;
      vec3 blur = vec3(0.);
      float jr = hash12(gl_FragCoord.xy) * 6.283;
      for (int k = 0; k < 12; k++){ float a = float(k) * 2.39996 + jr; float rr = sqrt((float(k) + 0.5) / 12.); vec4 u2 = uv; u2.xy += vec2(cos(a) * 0.012, sin(a) * 0.05) * rr * uv.w; blur += texture2DProj(tDiffuse, u2).rgb; }
      blur /= 12.;
      vec3 refl = mix(blur, sharp, water);
      float kr = mix((F * 0.9 + 0.16) * damp, max(F, 0.45), water);

      // light from the lamp, the shop and the sign; and a taxi's headlights when it passes
      vec3 diff = ambient;
      vec3 spec = vec3(0.);
      float rough = mix(trough, trough * 0.45, damp); rough = mix(rough, 0.06, water);
      for (int i = 0; i < ${N_LIGHTS}; i++){
        vec3 Ld = lightPos[i] - vW; float dist = length(Ld); vec3 L = Ld / dist;
        vec3 c = lightCol[i] / (1. + dist * dist);
        diff += c * max(dot(N, L), 0.);
        spec += c * ggx(N, V, L, rough);
      }
      vec3 Ls = spotPos - vW; float ds = length(Ls); Ls /= ds;
      float cone = smoothstep(0.80, 0.97, dot(-Ls, normalize(spotDir)));
      vec3 sc = spotCol * cone / (1. + ds * ds * 0.15);
      diff += sc * max(dot(N, Ls), 0.); spec += sc * ggx(N, V, Ls, rough);

      vec3 under = alb * diff * mix(1.0, 0.7, water);
      vec3 col = under * (1. - kr) + refl * kr + spec * mix(0.08, 0.3, damp) * (1. - water);
      float fd = length(vW - cameraPosition); col = mix(col, fogCol, 1. - exp(-fogDen * fogDen * fd * fd));
      gl_FragColor = vec4(col, 1.);
    }`,
};

export class Ground {
  constructor(scene, w, h, TEX) {
    this.mesh = new Reflector(new THREE.PlaneGeometry(6.8, 110, 1, 1), { shader, textureWidth: w, textureHeight: h, clipBias: 0.0, multisample: 4 });
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(0, 0, 50);
    scene.add(this.mesh);
    this.u = this.mesh.material.uniforms;
    const a = TEX.asphalt_02; this.u.tAsDiff.value = a.diff; this.u.tAsNor.value = a.nor; this.u.tAsRough.value = a.rough;
  }
  update(s) {
    const u = this.u;
    u.time.value = s.t; u.rain.value = s.rain; u.size.value = s.puddle; u.wet.value = s.wet;
    u.ambient.value.copy(s.ambient); u.fogCol.value.copy(s.fogCol); u.fogDen.value = s.fogDen;
    s.lights.forEach((l, i) => { u.lightPos.value[i].copy(l.pos); u.lightCol.value[i].copy(l.col); });
    u.spotPos.value.copy(s.spot.pos); u.spotDir.value.copy(s.spot.dir); u.spotCol.value.copy(s.spot.col);
    for (let i = 0; i < 6; i++) u.splashes.value[i].copy(s.splashes[i] ?? new THREE.Vector4(0, 0, -99, 0));
  }
}
