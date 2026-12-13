// The road: photo asphalt lit by every light in the street (shadows included), with painted lines, a concrete gutter,
// wet darkening, and water standing in puddles and wheel ruts. The mirror image comes from three's Reflector, which
// renders the street from below into a texture; this material samples it, broken by raindrops and splashes.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { NOISE } from './glsl.js';
import { ROAD } from './world.js';

export class Road {
  constructor(scene, w, h, TEX) {
    const L = 130, W = ROAD * 2;
    const geo = new THREE.PlaneGeometry(W, L);
    this.refl = new Reflector(geo, { textureWidth: w, textureHeight: h, clipBias: 0.002, multisample: 4 });
    this.refl.rotation.x = -Math.PI / 2; this.refl.position.set(0, 0, L / 2 - 14);
    this.refl.material.colorWrite = false; this.refl.material.depthWrite = false; this.refl.renderOrder = -50;
    scene.add(this.refl);
    const rep = (t) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(W / 2.2, L / 2.2); c.needsUpdate = true; return c; };
    const a = TEX.asphalt_02;
    this.u = {
      tReflect: { value: this.refl.getRenderTarget().texture }, textureMatrix: this.refl.material.uniforms.textureMatrix,
      time: { value: 0 }, rain: { value: 0 }, size: { value: 1 }, wet: { value: 1 },
      splashes: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) },
    };
    const mat = new THREE.MeshStandardMaterial({ map: rep(a.diff), normalMap: rep(a.nor), roughnessMap: rep(a.rough), color: 0xa8a8ac, envMapIntensity: 0.25 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = 'uniform mat4 textureMatrix; varying vec4 vReflUv; varying vec3 vRW;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vReflUv = textureMatrix * vec4(position, 1.); vRW = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = /* glsl */`
        uniform sampler2D tReflect; uniform float time, rain, size, wet; uniform vec4 splashes[6];
        varying vec4 vReflUv; varying vec3 vRW;
        ${NOISE}
        float puddleField(vec2 p){
          vec2 d = (p - vec2(0.25, 3.6)) / vec2(2.1, 3.3);
          float f = size - length(d) + 0.32 * (fbm(p * 0.8 + 3.1) - 0.5) + 0.07 * (vnoise(p * 4.0) - 0.5);
          float ruts = exp(-pow(abs(p.x) - 1.35, 2.) / 0.07) * (fbm(p * vec2(0.6, 0.25) + 5.) - 0.42) * 2.2 * size - 0.25;
          float patches = (fbm(p * 0.45 + 11.) - 0.6) * 3.0 + (size - 1.) * 0.8;
          float edge = smoothstep(${(ROAD - 0.5).toFixed(2)}, ${(ROAD - 0.25).toFixed(2)}, abs(p.x)) * 0.35 - 0.2;
          return max(max(f, ruts), max(patches, edge));
        }
        vec2 ripples(vec2 p, float t, float dens){
          vec2 n = vec2(0.);
          for (int layer = 0; layer < 2; layer++){
            vec2 q = p * (6.0 + 3.0 * float(layer)) + float(layer) * 31.7; vec2 c = floor(q);
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++){
              vec2 cell = c + vec2(i, j); float tt = t * 1.3 + hash12(cell + 9.1); float cyc = floor(tt);
              vec3 h = hash32(cell + cyc * 7.31); if (h.z > dens) continue;
              float age = fract(tt); vec2 d = q - (cell + h.xy); float r = length(d); float rad = age * 1.1;
              n += sin((r - rad) * 31.) * smoothstep(.16, 0., abs(r - rad)) * (1. - age) * (1. - age) * d / max(r, 1e-3);
            }
          }
          return n * 0.2;
        }
        vec2 splash(vec2 p, vec4 s){
          float age = time - s.z; if (age < 0. || age > 2.2) return vec2(0.);
          vec2 d = p - s.xy; float r = length(d); float w = 0.;
          for (int k = 0; k < 3; k++){ float rad = (age - float(k) * .12) * .55; if (rad < 0.) continue; w += sin((r - rad) * 60.) * smoothstep(.05, 0., abs(r - rad)) * exp(-age * 1.6) * (1. - float(k) * .3); }
          return w * s.w * d / max(r, 1e-3);
        }
        float roadPaint(vec2 p){
          float wear = smoothstep(.25, .6, fbm(p * vec2(3., .8)));
          float edge = smoothstep(.07, .055, abs(abs(p.x) - ${(ROAD - 0.55).toFixed(2)}));
          float centre = smoothstep(.07, .055, abs(p.x)) * step(fract(p.y / 6.), .5);
          float zebra = step(26., p.y) * step(p.y, 29.) * step(fract((p.x + 4.) / .9), .5) * step(abs(p.x), ${(ROAD - 0.7).toFixed(2)});
          float stop = step(23.2, p.y) * step(p.y, 23.6) * step(p.x, 0.) * step(-${(ROAD - 0.6).toFixed(2)}, p.x);
          return clamp(edge + centre + zebra + stop, 0., 1.) * wear;
        }
      ` + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          vec2 P = vRW.xz; float field = puddleField(P);
          float water = smoothstep(0., .03, field) * step(.02, wet);
          float damp = clamp(wet + smoothstep(-.3, 0., field) * .8, 0., 1.);
          vec2 rip = ripples(P, time, rain * .85);
          for (int k = 0; k < 6; k++) rip += splash(P, splashes[k]);
          float gutter = smoothstep(${(ROAD - 0.32).toFixed(2)}, ${(ROAD - 0.30).toFixed(2)}, abs(P.x));`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .61, .58), gutter * .85);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .77, .72), roadPaint(P));
          diffuseColor.rgb *= mix(1., .5, damp);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, roughnessFactor * .4, damp); roughnessFactor = mix(roughnessFactor, .03, water);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 flatN = normalize((viewMatrix * vec4(rip.x, 1., rip.y, 0.)).xyz);
          normal = normalize(mix(normal, flatN, water));`)
        .replace('#include <opaque_fragment>', `
          vec3 Vw = normalize(cameraPosition - vRW);
          float F = .02 + .98 * pow(1. - clamp(Vw.y, 0., 1.), 5.);
          vec4 ruv = vReflUv; ruv.xy += rip * .07 * ruv.w;
          vec3 sharp = texture2DProj(tReflect, ruv).rgb;
          vec3 blur = vec3(0.); float jr = hash12(gl_FragCoord.xy) * 6.283;
          for (int k = 0; k < 12; k++){ float a = float(k) * 2.39996 + jr; float rr = sqrt((float(k) + .5) / 12.); vec4 u2 = ruv; u2.xy += vec2(cos(a) * .010, sin(a) * .06) * rr * ruv.w; blur += texture2DProj(tReflect, u2).rgb; }
          blur /= 12.;
          vec3 refl = mix(blur * (1. - .5 * roadPaint(P)), sharp, water);
          float kr = mix(F * .85 * damp, max(F, .5), water);
          outgoingLight = outgoingLight * (1. - kr * .9) + refl * kr;
          #include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.copy(this.refl.position); this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    const orig = this.refl.onBeforeRender.bind(this.refl);
    this.refl.onBeforeRender = (r, sc, cam) => { if (cam.isCubeCamera || cam.userData.noRefl) return; this.mesh.visible = false; orig(r, sc, cam); this.mesh.visible = true; };
  }
  update(s) {
    const u = this.u; u.time.value = s.t; u.rain.value = s.rain; u.size.value = s.puddle; u.wet.value = s.wet;
    for (let i = 0; i < 6; i++) u.splashes.value[i].copy(s.splashes[i] ?? new THREE.Vector4(0, 0, -99, 0));
  }
}