import * as T from 'three';

// We work in linear colour. Warm direct light peels away in two steps to a
// lavender penumbra and the blue of the open sky. A thin peach edge is reserved
// for backlit forms. Light is fixed to the camera throughout the cut.
const swatches = new Map();
export function paint(hex, opts={}) {
  const {unlit=false,ink=false,side=T.FrontSide,map=null,vertexColors=false,rim=.38,shade=1} = opts;
  const color = new T.Color(hex);
  const key = [color.getHex(),unlit,ink,side,map?.uuid,vertexColors,rim,shade].join('|');
  if (swatches.has(key)) return swatches.get(key);
  const m = new T.MeshBasicMaterial({color,side,map,vertexColors});
  if (map) m.alphaTest=.035;
  if (!unlit && !ink) {
    m.customProgramCacheKey = ()=>'free-fall-toon';
    m.onBeforeCompile = shader => {
      shader.uniforms.rimStrength={value:rim};
      shader.uniforms.shadeStrength={value:shade};
      shader.vertexShader = `
        varying vec3 vPaintN, vPaintP;
      ` + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec3 n0 = normal;
        #ifdef USE_INSTANCING
          mat3 im = mat3(instanceMatrix);
          n0 = im * (n0 / max(vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])),vec3(1.e-8)));
        #endif
        vPaintN = normalMatrix * n0;
        vPaintP = mvPosition.xyz;
      `);
      shader.fragmentShader = `
        uniform float rimStrength,shadeStrength;
        varying vec3 vPaintN, vPaintP;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 N = vPaintN*inversesqrt(max(dot(vPaintN,vPaintN),1.e-10)) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 V = normalize(-vPaintP);
        vec3 L = normalize(vec3(-.67,.82,.54));
        float light = dot(N,L);
        float form = clamp(light*.52+.48,0.,1.);
        float band = smoothstep(.045,.123, light);
        // MSAA may interpolate outside a triangle at a thin, high-contrast seam.
        vec3 C = clamp(outgoingLight,0.,1.);
        vec3 cool = C * mix(vec3(.48,.48,.71),vec3(.67,.71,.93),form) + vec3(.012,.009,.036);
        cool += max(-N.y,0.) * (.13*C*vec3(1.,.55,.23)+vec3(.026,.012,.004));
        vec3 warm = C * (vec3(.86,.85,.84)+vec3(.28,.22,.15)*form)
          + smoothstep(.65,.9,light)*(.052*sqrt(C)+vec3(.009,.006,.002));
        vec3 lit = mix(cool,warm,band) + vec3(.035,.008,.002)*(1.-smoothstep(.0,.14,abs(light-.09)));
        float edge = 1. - smoothstep(.045,.37, abs(dot(N,V)));
        float glow = edge * smoothstep(.03,.72, dot(N,normalize(vec3(-.63,.78,-.15))));
        outgoingLight = mix(C,lit,shadeStrength) + rimStrength*(glow*vec3(1.,.68,.31)
          + edge*.18*max(N.x,0.)*vec3(.5,.78,.92));
        #include <opaque_fragment>
      `);
    };
  }
  swatches.set(key,m);
  return m;
}
