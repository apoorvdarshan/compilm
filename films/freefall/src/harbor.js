import * as T from 'three';
import harbor from '../art/harbor.jpg';
import alley from '../art/alley.jpg';
import sky from '../art/sky.jpg';
import market from '../art/market.jpg';

const {abs,cos,sin,min,max}=Math;
const vs=`
  varying vec2 p;
  void main(){p=uv;gl_Position=vec4(position.xy,.999999,1.);}
`;
const fs=`
  varying vec2 p;
  uniform sampler2D image;
  uniform vec2 center, size;
  uniform float t, spin, softness, sun, sea, wind, rush, drift;
  float rnd(vec2 u) {
    vec3 v=fract(u.xyx*vec3(.1031,.1066,.1082));
    v+=dot(v,v.zyx+32.34);
    return fract((v.x+v.y)*v.z);
  }
  // Distinct bands of the painting drift at different rates. The horizon stays
  // straight; only the high clouds and the individual reflections are displaced.
  void main(){
    vec2 a=(p-.5)*vec2(.5625,1.);
    vec2 q=center+size*mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*a;
    float water=sea*smoothstep(.20,.29,q.y)*(1.-smoothstep(.34,.356,q.y));
    float cloud=smoothstep(.36,.78,q.y);
    q.x+=drift*.009*cloud*sin(.53*t+7.*q.y);
    q.y+=drift*.002*cloud*sin(.61*t+4.*q.x);
    q.x+=water*.0018*sin(q.y*490.+t*2.);
    vec3 c=texture2D(image,q).rgb*2.;
    vec2 blur=vec2(1.5,1.)*softness;
    for(int i=1;i<=12;i++){
      float j=float(i),angle=j*2.4;
      vec2 offset=vec2(cos(angle),sin(angle))*sqrt(j/12.)*blur;
      c+=texture2D(image,q+offset-(q-center)*rush*.006*(j-5.)).rgb;
    }
    c/=14.;
    if(water>.01 && c.b>c.r){
      vec2 sq=q*vec2(84.,390.);
      float seed=rnd(floor(sq));
      float glint=smoothstep(.79,1.,sin(t*3.9+6.283*seed))*step(.77,seed);
      c+=water*glint*max(0.,1.-2.*length(fract(sq)-.5))*vec3(1.,.92,.74);
    }
    vec2 ray=p-vec2(-.21,1.18);
    float theta=atan(ray.y,ray.x);
    float beam=.4+.39*sin(theta*25.+.2*t)+.21*sin(theta*71.-.28*t);
    c+=vec3(1.,.69,.29)*sun*(.098+.13*beam*beam)*exp(-2.5*dot(ray,ray));
    // Lift the distant blues where Pip's indigo silhouette crosses the sky.
    c=mix(c,vec3(.88,.96,.98),.085*sun*exp(-8.*dot(a,a)));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }
`;

// These strokes stay in the optical foreground and have no depth response.
// Offset the repeating lanes against one another to avoid a rolling-shutter look.
const speed=`
  varying vec2 p;
  uniform float t, wind, rush, angle;
  float hash(float x){return fract(sin(x*27.1729)*735.3724);}
  float lines(vec2 v, float n,float thin){
    float strip=floor(v.x*n);
    float seed=hash(strip);
    float y=fract(v.y+seed*13.-t*(1.9+seed*.62));
    float s=fract(v.x*n)-.5-(seed-.5)*.63;
    float w=thin*(.13+.84*seed)*(.37+.6*(1.-y));
    return (1.-smoothstep(w*.4,w+.015,abs(s)))*smoothstep(.0,.11,y)*
      (1.-smoothstep(.11,.31*seed+.14,y))*smoothstep(.14,.85,seed);
  }
  void main(){
    vec2 a=(p-.5)*vec2(.5625,1.);
    vec2 v=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*a;
    float mask=smoothstep(.072,.30,abs(v.x)+.09*abs(v.y));
    float air=lines(v,42.,.048)+.82*lines(v*vec2(.84,1.7)+.91,59.,.058);
    vec2 rays=vec2(atan(a.y,a.x)/6.283,length(a)*1.14);
    float r=lines(rays+1.01,108.,.125)*smoothstep(.19,.44,rays.y);
    gl_FragColor=vec4(1.,.978,.77,min(.78,.77*wind*air*mask+.97*rush*r));
    #include <colorspace_fragment>
  }
`;

function panel(scene,fragmentShader,values,alpha=false) {
  const uniforms=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
  const object=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,fragmentShader,vertexShader:vs,depthWrite:false,depthTest:false,transparent:alpha
  }));
  object.renderOrder=alpha?115:-500;
  object.frustumCulled=false;
  scene.add(object);
  return object;
}

export async function harborLight(scene){
  const maps={};
  const loader=new T.TextureLoader();
  await Promise.all(Object.entries({harbor,sky,alley,market}).map(async([name,url])=>{
    const tex=maps[name]=await loader.loadAsync(url);
    tex.colorSpace=T.SRGBColorSpace;
    // Edge padding for the soft lens kernel during the fast whip downwards.
    tex.wrapT=tex.wrapS=T.MirroredRepeatWrapping;
  }));
  scene.background=null;
  const backdrop=panel(scene,fs,{image:maps.sky,center:new T.Vector2(),size:new T.Vector2(),
    t:0,spin:0,softness:0,sun:1,sea:0,drift:0,rush:0});
  const streak=panel(scene,speed,{t:0,wind:0,rush:0,angle:0},true);
  const u=backdrop.material.uniforms, s=streak.material.uniforms;
  return shot=>{
    const {sky,t,zoom,pan,tilt,spin,roll,blur,draft,radial,light}=shot;
    const rot=spin+roll*.86;
    const cw=abs(cos(rot)),sw=abs(sin(rot));
    const ratio=9/16;
    const w=(cw*ratio+sw)*1.5,h=cw+sw*ratio;
    const mag=max(zoom,w*1.005,h*1.005);
    const off=(k,m)=>.5+min(m,max(-m,k));
    u.image.value=maps[sky];
    u.size.value.set(1.5/mag,1/mag);
    u.center.value.set(off(pan,.5-w/(2*mag)),off(tilt,.5-h/(2*mag)));
    u.spin.value=rot;
    u.t.value=t;
    u.sea.value=+(sky==='harbor');
    u.drift.value=+(sky==='harbor'||sky==='sky');
    u.sun.value=light;
    u.softness.value=blur;
    u.rush.value=radial;
    streak.visible=draft>0||radial>0;
    s.wind.value=draft;
    s.rush.value=radial;
    s.angle.value=roll;
    s.t.value=t;
  };
}
