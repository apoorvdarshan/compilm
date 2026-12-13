// Character shading shared by the ape and the lizard (v1 — the toon agent upgrades this file, keeping the API).
//   toonMaterial({ color, shade, rim, rimStrength, steps, map, emissive, emissiveIntensity, skinning })
//   outline(mesh, { width, color })   -> an inverted-hull outline mesh added as a child (works for SkinnedMesh too)
//   rampTexture(steps)                -> the gradient map used by MeshToonMaterial
import * as THREE from 'three';

const ramps = new Map();
export function rampTexture(steps = 3) {
  if (ramps.has(steps)) return ramps.get(steps);
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) { const v = Math.round(255 * (0.35 + 0.65 * (i / Math.max(1, steps - 1)))); data.set([v, v, v, 255], i * 4); }
  const t = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  ramps.set(steps, t); return t;
}

export function toonMaterial(o = {}) {
  const m = new THREE.MeshToonMaterial({ color: o.color ?? 0xffffff, map: o.map ?? null, gradientMap: rampTexture(o.steps ?? 3), emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1, transparent: !!o.transparent, side: o.side ?? THREE.FrontSide });
  const rim = { rimColor: { value: new THREE.Color(o.rim ?? 0xffc890) }, rimStrength: { value: o.rimStrength ?? 0.55 }, rimPower: { value: o.rimPower ?? 3.0 }, shadeColor: { value: new THREE.Color(o.shade ?? 0x5a4a7a) } };
  m.userData.uniforms = rim;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, rim);
    sh.fragmentShader = 'uniform vec3 rimColor; uniform float rimStrength; uniform float rimPower; uniform vec3 shadeColor;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
      float rimK = smoothstep(.55, .75, pow(1. - ndv, rimPower) * 2.);
      outgoingLight += rimColor * rimK * rimStrength;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toonv1';
  return m;
}

// Inverted hull, pushed out along the normal by a width that grows with distance (so the line stays ~constant on screen).
export function outline(mesh, o = {}) {
  const mat = new THREE.MeshBasicMaterial({ color: o.color ?? 0x1c1424, side: THREE.BackSide });
  const width = { value: o.width ?? 0.0022 };   // fraction of the distance to the camera
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.olWidth = width;
    sh.vertexShader = 'uniform float olWidth;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_SKINNING
        vec3 olN = objectNormal;
      #else
        vec3 olN = normal;
      #endif
      float olD = length((modelViewMatrix * vec4(position, 1.)).xyz);
      transformed += normalize(olN) * olWidth * olD;`);
  };
  mat.customProgramCacheKey = () => 'outlinev1';
  const ol = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, mat) : new THREE.Mesh(mesh.geometry, mat);
  if (mesh.isSkinnedMesh) { ol.bind(mesh.skeleton, mesh.bindMatrix); ol.bindMode = mesh.bindMode; }
  ol.frustumCulled = false; ol.castShadow = false; ol.userData.isOutline = true;
  mesh.add(ol);
  if (mesh.isSkinnedMesh) { ol.position.set(0, 0, 0); ol.matrixAutoUpdate = false; ol.matrix.identity(); }
  return ol;
}