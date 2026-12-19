import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rig,pal} from '../kit/toon.js';
import {eye,crowd} from '../kit/eye.js';
import {girl} from '../kit/girl.js';
import {rng,place,onRect} from '../kit/scatter.js';
import {lib} from '../kit/glsl.js';

// door, 19.0–20.8: three pictures, two hard cuts. The corridor outside her flat: x −1…1, floor y 0,
// ceiling y 3, running along z from −15 to 12.5. Her door is in the left wall at z 0, hinged on its far
// side so it swings into the picture; a stair door stands open at the far end, beside the window.
// 1 (19.0) Looking down −z at her door, already going: caught at 30°, at 80°, flat on the wall, and it
//   bounces. The room's light runs down the floor at us with her shadow in it, running, before she
//   is through the door; then she comes down it, a shape with her head down and an arm up, and by.
// 2 (19.9) Five frames: the peephole opposite opens, pins, and looks the way she went.
// 3 (20.07) Looking down +z from the floor at her heels. The peepholes open ahead of her on the
//   sound's beats, each throwing its colour on the wall opposite, and turn after her as she passes.
//   20.3 the window at the far end opens, the whole wall of it. She cuts across for the stairs.
// Flicker: the two tubes by her door go down once with the slam and come back; one more dips for two
// frames at 20.3. Never the whole picture.
//   node render.mjs --shot=door --scale=.4 --samples=2 --sheet --cols=9 --tw=215 --out=out/door/a      (all 54 frames, 570–623)
export const cuts=[19.9,602/30];
const H=3, ZA=-15, ZB=12.5, TUBES=[-9.1,-3.9,1.3,6.5,11.0], deg=Math.PI/180, PI=Math.PI;

// ---- small tools -----------------------------------------------------------
const V=(x,y,z)=>new T.Vector3(x,y,z), Yax=V(0,1,0), Zax=V(0,0,1);
const C=(hex,k=1)=>{const c=new T.Color(hex).convertSRGBToLinear();return [c.r*k,c.g*k,c.b*k];};
const xf=(p,r=[0,0,0])=>new T.Matrix4().compose(V(...p),new T.Quaternion().setFromEuler(new T.Euler(...r)),V(1,1,1));
const aim=(from,to)=>new T.Quaternion().setFromUnitVectors(from,to.clone().normalize());
const cl=x=>Math.min(1,Math.max(0,x)), lerp=(a,b,k)=>a+(b-a)*k;
const ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);};
const bump=(x,a,b,c)=>ss(a,b,x)*(1-ss(b,c,x));
const outBack=(x,c=1.7)=>{x=cl(x)-1;return 1+(c+1)*x*x*x+c*x*x;};

// Everything in the set is merged into a few meshes. A bag collects pieces; each
// piece carries its colour and what kind of surface it is. `within` nests frames.
const stack=[new T.Matrix4()], top=()=>stack[stack.length-1];
const within=(m,fn)=>{stack.push(top().clone().multiply(m));const out=fn();stack.pop();return out;};
function bag(pre) {
  const list=[];
  return {list,
    add(geo,col,{p=[0,0,0],r=[0,0,0],s=1,q,kind=0,param=0}={}) {
      const g=geo.index?geo.toNonIndexed():geo.clone(); g.deleteAttribute('uv');
      const pos=g.attributes.position, n=pos.count, c=new Float32Array(n*3), k=new Float32Array(n*2), v=new T.Vector3();
      const fixed=typeof col==='function'?null:Array.isArray(col)?col:C(col);
      for(let i=0;i<n;i++){ c.set(fixed||col(v.fromBufferAttribute(pos,i)),i*3); k[i*2]=kind; k[i*2+1]=param; }
      g.setAttribute('aC',new T.BufferAttribute(c,3)); g.setAttribute('aK',new T.BufferAttribute(k,2));
      g.applyMatrix4(top().clone().multiply(new T.Matrix4().compose(V(...p),q||new T.Quaternion().setFromEuler(new T.Euler(...r)),typeof s==='number'?V(s,s,s):V(...s))));
      if(pre) g.applyMatrix4(pre);
      list.push(g);
    },
    rod(a,b,rad,col,o={}) { const d=V(...b).sub(V(...a)); this.add(new T.CylinderGeometry(rad,rad,d.length(),8),col,{...o,p:V(...a).addScaledVector(d,.5).toArray(),q:aim(Yax,d)}); },
    geo() { return mergeGeometries(list); }};
}
const box=(x,y,z)=>new T.BoxGeometry(x,y,z), cyl=(a,b,h,n=14)=>new T.CylinderGeometry(a,b,h,n), sph=(r,a=14,b=10)=>new T.SphereGeometry(r,a,b),
  tor=(R,r,arc=PI*2,n=28)=>new T.TorusGeometry(R,r,8,n,arc), lathe=(pts,n=20)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n),
  cap=(r,l)=>new T.CapsuleGeometry(r,l,4,10), disc=(r,n=28)=>new T.CircleGeometry(r,n),
  pipe=(pts,r,n=24)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,7);

// ---- the paint: one material for the whole set ------------------------------
// Kinds: 0 object, 1 wall, 2 floor, 3 ceiling, 4 glowing, 5 fluorescent tube, 6 metal and glass, 7 painted wood.
// Light is painted, not measured: every lamp makes stepped pools, the floor and
// the gloss paint mirror the tubes, the end windows and her doorway.
const paintV=`
attribute vec3 aC; attribute vec2 aK;
varying vec3 vN,vW,vC; varying vec2 vK;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=aC; vK=aK; gl_Position=projectionMatrix*viewMatrix*w; }`;
const paintF=`
uniform float uTube[5]; uniform float uTubeZ[5];
uniform vec2 uMag; uniform float uDoor,uOpacity,uT,uRush,uExit;
uniform vec4 uHer; uniform vec3 uHerD;      // her: x, z, stride, there · facing x, z, shadow
// The eyes in the peepholes: where (and how wide a glint the floor shows), colour, how bright in the floor, (the pool it throws on the wall opposite, which way that is)
uniform vec4 uGl[10]; uniform vec3 uGc[10]; uniform float uGk[10]; uniform vec2 uGp[10];
varying vec3 vN,vW,vC; varying vec2 vK;
${lib}
const float H=3.,ZA=-15.,ZB=12.5;
const vec3 TEAL=vec3(.09,.92,.5), MAG=vec3(1.9,.03,.62), VIO=vec3(.75,.13,1.5), AMB=vec3(.03,.034,.15);
const vec3 SRC=vec3(-1.76,1.9,-1.29);   // where the room's light comes from: out of the door and down the floor at picture 1's camera
const vec3 EXIT=vec3(.4,.95,1.5); const float EX=11.7;
float band(float v){ return smoothstep(.1,.12,v)*.22+smoothstep(.2,.225,v)*.3+smoothstep(.34,.37,v)*.48; }
// Her outline, for her shadow and her reflection. p = (forward, up) in her own size; ph her stride;
// w how much of the stride shows (1 from the side, 0 from behind), the limbs spreading sideways for the rest.
float limb(vec2 p,vec2 a,vec2 b,float ra,float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float fig(vec2 p,float ph,float w){
  float A=ph*6.2832, s=sin(A), c=cos(A), o=sqrt(max(1.-w*w,0.));
  vec2 hip=vec2(0.,.87+.03*cos(2.*A)), sh=hip+vec2(.17*w,.43), hd=sh+vec2(.09*w,.26);
  float d=limb(p,hip,sh,.15,.165);                                   // hoodie
  d=min(d,length(p-(sh+vec2(-.1*w,.04)))-.12);                      // its hood, bunched behind her neck
  d=min(d,length(p-hd)-.19);                                         // head
  for(int i=0;i<3;i++){ float fi=float(i);                           // hair, swinging
    vec2 e=hd+vec2(-(.26+.13*fi)*w+.3*o*sin(A+fi*.5)*(.5+.25*fi),.1-.15*fi+.09*sin(2.*A+fi*1.4));
    d=min(d,limb(p,hd+vec2(-.04*w,.03-.03*fi),e,.11,.025)); }
  for(int i=0;i<2;i++){ float sd=i==0?1.:-1., q=sd*s, r=sd*c;
    vec2 hp=hip+vec2(sd*.07*o,-.02), kn=hp+.43*vec2(w*sin(1.1*q),-cos(1.1*q)); float b=1.1*q-.45-1.2*max(r,0.);
    vec2 an=kn+.42*vec2(w*sin(b),-cos(b));
    d=min(d,min(limb(p,hp,kn,.085,.06),limb(p,kn,an,.058,.04)));
    d=min(d,limb(p,an,an+.14*vec2(w*cos(b*.6)+.3*o*sd,.4*sin(b*.6)-.02),.045,.035));       // trainer
    float ta=-1.15*q, tf=ta+1.6;                                                             // arms pump against the legs, elbows bent
    vec2 sa=sh+vec2(-sd*.19*o,-.03), el=sa+.25*vec2(w*sin(ta)-sd*.2*o,-cos(ta)), ha=el+.23*vec2(w*sin(tf),-cos(tf));
    d=min(d,min(limb(p,sa,el,.06,.05),limb(p,el,ha,.05,.04))); d=min(d,length(p-ha)-.055);
  }
  return d;
}
// How much of the room's light she lets past: 0 in her shadow. It is laid down the floor the way the light
// leaves the room, over half as long again as she is tall and widening, so it reaches us before she does.
float past(vec3 W){
  if(uHer.w<.5||uHerD.z<.01) return 1.;
  vec2 D=vec2(.508,.861), r=W.xz-uHer.xy; float al=dot(r,D), la=dot(r,vec2(-D.y,D.x));   // D: the way the light runs
  if(al<.02) return 1.;
  float k=1.+.2*al, soft=.008+.01*al;
  return mix(1.,smoothstep(-soft*.3,soft,fig(vec2(la/k,al/1.6),uHer.z,.8)*k),uHerD.z);
}
// Light from her room: only what gets through the doorway, coloured by the eyes inside.
vec3 doorLight(vec3 W){
  float s=(-1.-SRC.x)/max(W.x-SRC.x,1e-3); vec3 p=SRC+(W-SRC)*s;
  float e=.015+.05*max(W.x+1.,0.);
  float a=smoothstep(.45+e,.45-e,abs(p.z))*smoothstep(2.05+e,2.05-e,p.y)*step(-1.03,W.x);
  float n=vn(p.zy*vec2(5.,3.2)+3.+uT*.6);
  vec3 tint=mix(VIO,1.5*lin(hue(.76+.34*floor(n*5.)/5.)),.5);
  return tint*a*uDoor;
}
// Each eye that opens throws a pool of its own colour on the wall opposite, in rings.
vec3 pools(vec3 W,vec3 N){
  vec3 P=vec3(0.);
  for(int i=0;i<10;i++){ if(uGp[i].x>.01){ vec3 d=W-uGl[i].xyz;
    P+=uGc[i]*2.4*band(uGp[i].x*exp(-(d.y*d.y+d.z*d.z)/.8)*smoothstep(.25,1.7,d.x*uGp[i].y)*(.4+.6*abs(N.x))); } }
  return P;
}
vec3 lights(vec3 W,vec3 N){
  vec3 L=AMB;
  for(int i=0;i<5;i++){
    vec3 d=vec3(0.,H-.1,clamp(W.z,uTubeZ[i]-.7,uTubeZ[i]+.7))-W; float r=length(d);
    L+=TEAL*uTube[i]*band((max(dot(N,d/r),0.)*.85+.15)*2.2/(1.+r*r*.9));
  }
  for(int i=0;i<2;i++){
    vec3 d=vec3(0.,2.5,i==0?ZA+.6:ZB-.6)-W; float r=length(d);
    L+=MAG*uMag[i]*band((max(dot(N,d/r),0.)*.7+.3)*2.6/(1.+r*r*.22));
  }
  // her shadow is painted as a shadow: it takes the room's light and most of the tubes' with it
  float sh=past(W); vec3 dl=doorLight(W);
  L=L*mix(1.,mix(.07,1.,sh),min(uDoor,1.)*step(.001,dl.r+dl.b))+dl*sh*(.5+.5*max(dot(N,normalize(SRC-W)),0.));
  // the stair door at the far end stands open: cold light off the street
  { vec3 d=vec3(1.2,1.2,EX)-W; float r=length(d); L+=EXIT*uExit*band((max(dot(N,d/r),0.)*.75+.25)*1.7/(1.+r*r*.55)); }
  return L;
}
// What a shiny surface sees along a ray.
vec3 env(vec3 o,vec3 R,float blur){
  vec3 c=vec3(0.);
  if(R.y>.02){ float t=(H-.1-o.y)/R.y; vec3 p=o+R*t; float w=.1+blur*(1.+.12*t);
    for(int i=0;i<5;i++) c+=TEAL*1.7*uTube[i]*smoothstep(w+.07,w-.03,abs(p.x))*smoothstep(.74+w,.68,abs(p.z-uTubeZ[i]));
    c+=vec3(.004,.04,.035)*step(abs(p.x),1.);
  }
  if(abs(R.z)>.02){ float sg=sign(R.z), m=sg<0.?uMag.x:uMag.y; float t=((sg<0.?ZA:ZB)-o.z)/R.z; vec3 p=o+R*t;
    float inw=step(abs(p.x),1.)*step(0.,p.y)*step(p.y,H);
    float win=smoothstep(.62+blur,.56,abs(p.x))*smoothstep(.98,1.04,p.y)*smoothstep(2.52,2.46,p.y);
    c+=inw*(win*vec3(.08,.42,1.2)+MAG*m*(1.2*smoothstep(.34,.1,length(p.xy-vec2(0.,2.74)))+.05));
  }
  if(R.x<-.02){ float t=(-1.-o.x)/R.x; vec3 p=o+R*t; c+=VIO*1.5*uDoor*smoothstep(.47,.4,abs(p.z))*smoothstep(2.08,2.,p.y)*step(0.,p.y); }
  for(int i=0;i<10;i++){ vec3 d=uGl[i].xyz-o; float al=dot(d,R); vec3 pp=d-R*al; pp.y*=.16;
    c+=uGc[i]*uGk[i]*exp(-dot(pp,pp)/(uGl[i].w*uGl[i].w*(1.+blur*30.)))*step(0.,al); }
  return c;
}
vec3 wallCol(vec3 W,vec3 N){
  float u=abs(N.z)>.5?W.x+31.:W.z; vec2 p=vec2(u,W.y);
  vec3 lo=lin(vec3(.02,.42,.47)), hi=lin(vec3(.47,.84,.66));
  vec3 c=W.y<1.22?lo:hi;
  float damp=fbm(vec2(u*2.6,W.y*.4+7.))+(W.y-2.2)*.22;                  // damp coming down from the pipes
  c=mix(c,c*vec3(.5,.62,.52)+lin(vec3(.2,.16,.0))*.2,smoothstep(.56,.6,damp)*step(1.3,W.y));
  float peel=fbm(p*2.1+11.);                                             // paint flaked off in islands
  c=mix(c,c*.34,smoothstep(.635,.65,peel)); c=mix(c,lin(vec3(.9,.84,.6)),smoothstep(.655,.665,peel));
  float scr=smoothstep(.6,.72,vn(vec2(u*1.3+2.,W.y*46.)))*smoothstep(.3,.02,abs(W.y-.84));   // handlebars, bags, years
  c*=1.-.5*scr*smoothstep(.35,.6,fbm(p*vec2(.8,3.)));
  c*=1.-.6*smoothstep(.48,.6,fbm(vec2(u*4.,W.y*8.)+3.))*smoothstep(.5,.12,W.y);               // kicked and mopped
  c*=.8+.4*fbm(p*vec2(.7,1.1)+5.);
  return c;
}
vec3 floorCol(vec3 W,out float gloss){
  vec2 p=vec2(W.x+W.z,W.x-W.z)*2.4, id=floor(p), f=fract(p);
  float chk=mod(id.x+id.y,2.), r=h21(id);
  vec3 c=mix(lin(vec3(.9,.86,.66)),lin(vec3(.05,.38,.45)),chk)*(.8+.4*r);
  c=mix(c,lin(vec3(.86,.34,.45)),(1.-chk)*step(.8,vn(W.xz*70.))*.55);    // terrazzo chips
  c=mix(c,lin(vec3(.25,.8,.7)),chk*step(.8,vn(W.xz*64.+9.))*.5);
  float g=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); c*=mix(.28,1.,smoothstep(.02,.05,g));
  float e=1.-abs(W.x);                                                   // a dark border along each wall, with a pale line
  c=mix(c,lin(vec3(.03,.2,.28)),step(e,.17)); c=mix(c,lin(vec3(.9,.84,.6)),step(abs(e-.2),.016));
  float wear=fbm(W.xz*vec2(1.7,.5)+4.);
  c*=.78+.44*wear;
  gloss=mix(.45,1.,smoothstep(.35,.6,wear))*(.7+.3*r);
  return c;
}
void main(){
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.), V=normalize(cameraPosition-vW);
  float kind=vK.x, nv=max(dot(N,V),0.); vec3 c;
  vec3 P=pools(vW,N), L=lights(vW,N), Lo=mix(L,vec3(dot(L,vec3(.3,.5,.2)))*vec3(.9,1.,1.),.6)+P*.9;   // things keep their own colour, but take an eye's
  L+=P;
  if(kind<.5){
    c=vC*Lo+vC*TEAL*.22*smoothstep(.62,.72,1.-nv);
  } else if(kind<1.5){
    vec3 b=wallCol(vW,N)*vC; float low=step(vW.y,1.22);
    c=b*L+env(vW,reflect(-V,N),.08)*(.02+.55*pow(1.-nv,4.))*mix(.25,1.,low);
    if(uRush>0.) c+=vec3(.3,1.1,.8)*uRush*.5*smoothstep(.74,.8,vn(vec2(vW.y*17.+floor(uT*30.+.01)*5.1,vW.z*.45-uT*13.)))*exp(-.3*abs(vW.z-cameraPosition.z));   // drawn speed
  } else if(kind<2.5){
    float gloss; vec3 b=floorCol(vW,gloss);
    if(uRush>0.){ float g2; b=mix(b,.5*(floorCol(vW+vec3(0.,0.,.2),g2)+floorCol(vW-vec3(0.,0.,.2),g2)),.3*uRush); }   // the tiles smear the way she runs
    vec3 Nf=normalize(vec3((vn(vW.xz*vec2(31.,5.))-.5)*.05,1.,(vn(vW.xz*vec2(7.,29.)+3.)-.5)*.03));
    float F=(.07+.93*pow(1.-max(V.y,0.),3.5))*gloss;
    vec3 R=reflect(-V,Nf);
    c=b*L*(1.-.45*F)+env(vW,R,.035)*F;
    c+=doorLight(vW)*past(vW)*.42;   // the room's light glares off the polish, dark tiles and pale alike, so her shadow is one shape
    if(uRush>0.) c=mix(c,vec3(.7,1.25,1.05),smoothstep(.7,.78,vn(vec2(vW.x*23.+floor(uT*30.+.01)*3.7,vW.z*.5-uT*15.)))*uRush*.5*exp(-.28*abs(vW.z-cameraPosition.z)));   // and pale lines tear past
    if(uHer.w>.5){   // her, running upside down in the floor
      vec2 n=normalize(V.xz+1e-4), sd=vec2(-n.y,n.x); float t=dot(uHer.xy-vW.xz,n)/min(dot(R.xz,n),-1e-3);
      if(t>0.){ vec3 h=vW+R*t; float lat=dot(h.xz-uHer.xy,sd), side=dot(uHerD.xy,sd);
        lat+=.022*sin(h.y*21.+uT*11.)+.05*(vn(vW.xz*vec2(11.,3.))-.5)*h.y;
        float d=fig(vec2(lat*(side<0.?-1.:1.),h.y),uHer.z,max(abs(side),.3));
        vec3 hc=h.y>.86&&h.y<1.36?lin(vec3(.95,.71,.2))*.4:h.y>1.36?vec3(.003,.02,.04):h.y>.7?vec3(.01,.008,.03):lin(vec3(1.,.82,.74))*.2;
        c=mix(c,hc,smoothstep(.035,-.03,d)*min(.1+1.05*F,.85)*smoothstep(3.2,.6,h.y)); }
    }
  } else if(kind<3.5){
    vec3 b=lin(vec3(.56,.74,.66))*(.72+.5*fbm(vW.xz*vec2(1.6,.8)));
    b=mix(b,b*vec3(.55,.5,.36),smoothstep(.6,.66,fbm(vW.xz*vec2(.9,.5)+17.)));   // old leaks
    c=b*L;
  } else if(kind<4.5){
    c=vC*vK.y;
  } else if(kind<5.5){
    c=vC*(vec3(.02,.1,.08)+vec3(.55,2.6,1.7)*uTube[int(vK.y+.5)]);
  } else if(kind>6.5){   // painted wood: brushed grain, chips at the edges
    vec2 q=abs(N.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y);
    vec3 b=vC*(.86+.26*vn(q*vec2(70.,2.6)))*(1.-.34*smoothstep(.64,.67,fbm(q*vec2(17.,11.)+2.)));
    c=b*Lo+env(vW,reflect(-V,N),.1)*(.02+.4*pow(1.-nv,4.))+vC*TEAL*.2*smoothstep(.62,.72,1.-nv);
  } else {
    vec3 R=reflect(-V,N); c=vC*Lo*mix(.3,.9,smoothstep(.34,.38,nv))+(vC*.8+.2)*env(vW,R,.05)*vK.y;
    c+=vC*TEAL*(.9*smoothstep(.2,.24,R.y)*smoothstep(.62,.58,R.y)+.35*smoothstep(.62,.72,1.-nv));
  }
  float d=length(vW-cameraPosition);
  vec3 hz=mix(vec3(.003,.045,.05),vec3(.1,.006,.07),smoothstep(5.,14.,vW.z>0.?vW.z+2.5:-vW.z));
  c=mix(hz,c,exp(-.045*d));
  gl_FragColor=vec4(c,uOpacity);
}`;
const glowV=`attribute vec3 aC; varying vec3 vC; void main(){ vC=aC; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const glowMat=()=>new T.ShaderMaterial({vertexShader:glowV,fragmentShader:`uniform float uGain; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uGain,1.); }`,
  uniforms:{uGain:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
const blobMat=()=>new T.ShaderMaterial({vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`uniform float uK; varying vec2 vUv; void main(){ float d=length(vUv*2.-1.); gl_FragColor=vec4(.004,.004,.03,smoothstep(1.,.3,d)*uK); }`,
  uniforms:{uK:{value:.8}},transparent:true,depthWrite:false});

// ---- things in the corridor. Each is drawn against a wall: x out of the wall, y up, z along it.
const BRASS=0xe6ac3c, CREAM=0xdcd6b4, RED=0xd61f3c, STEEL=0xb4c4c0, GL={kind:6,param:1};

// A panelled door with a transom light, a brass handle, a letter slot, a number
// plate with no number and a fat brass peephole turned to look down the corridor.
function door(S,G,Lf,{col,inner=col,glass=0x2a1650,gk=.4,tz=1,leak,mat,ps=1,hz=1}) {
  const W={kind:7};
  for(const s of [-1,1]) S.add(box(.09,2.66,.11),CREAM,{p:[.045,1.33,s*.505],...W});
  S.add(box(.09,.09,1.12),CREAM,{p:[.045,2.105,0],...W}); S.add(box(.1,.1,1.16),CREAM,{p:[.05,2.61,0],...W});
  const ped=new T.Shape(); ped.moveTo(-.64,0); ped.lineTo(.64,0); ped.lineTo(.68,.05); ped.lineTo(.52,.05);
  ped.quadraticCurveTo(0,.24,-.52,.05); ped.lineTo(-.68,.05); ped.closePath();
  S.add(new T.ExtrudeGeometry(ped,{depth:.1,bevelEnabled:false}),CREAM,{p:[0,2.66,0],r:[0,PI/2,0]});
  S.add(box(.02,.4,.9),C(glass,gk),{p:[.03,2.355,0],kind:4,param:1});
  for(const z of [-.15,.15]) S.add(box(.035,.4,.025),CREAM,{p:[.045,2.355,z]});
  S.add(box(.16,.02,.92),0x7d8c8a,{p:[.06,.01,0],...GL});
  if(mat){ S.add(box(.44,.016,.68),mat,{p:[.42,.008,0]}); S.add(box(.34,.018,.58),C(mat,.4),{p:[.42,.009,0]}); S.add(box(.2,.02,.44),mat,{p:[.42,.01,0]}); }
  if(leak) G.add(new T.PlaneGeometry(.8,.84,8,1),v=>{const k=(.4-v.x)/.8;return C(leak,.7*k*k*k);},{p:[.5,.024,0],r:[-PI/2,0,0]});
  // The leaf: a slab, with stiles and rails standing proud on both faces.
  Lf.add(box(.022,2.04,.89),C(col,.6),{p:[.046,1.03,0],...W}); Lf.add(box(.022,2.04,.89),C(inner,.6),{p:[.024,1.03,0],...W});
  for(const [side,c] of [[1,col],[-1,inner]]) {
    const x=.035+side*.028;
    for(const z of [-.39,0,.39]) Lf.add(box(.014,2.04,z?.11:.1),c,{p:[x,1.03,z],...W});
    for(const [y,h] of [[1.975,.15],[.95,.17],[.12,.22]]) Lf.add(box(.014,h,.89),c,{p:[x,y,0],...W});
    Lf.add(box(.01,.22,.055),BRASS,{p:[x+side*.01,1.02,-.37*hz],...GL});
    Lf.add(cyl(.012,.012,.05,10),BRASS,{p:[x+side*.035,1.05,-.37*hz],r:[0,0,PI/2],...GL});
    Lf.add(cap(.012,.11),BRASS,{p:[x+side*.06,1.05,-.31*hz],r:[PI/2,0,0],...GL});
    Lf.add(cyl(.01,.01,.012,10),0x1a1020,{p:[x+side*.016,.96,-.37*hz],r:[0,0,PI/2]});
  }
  Lf.add(box(.008,.19,.82),0x8c9a96,{p:[.074,.115,0],...GL});
  Lf.add(box(.01,.06,.28),BRASS,{p:[.075,.95,0],...GL}); Lf.add(box(.012,.016,.22),0x140a1a,{p:[.076,.95,0]});
  Lf.add(box(.01,.1,.17),BRASS,{p:[.075,1.79,0],...GL});
  for(const z of [-.04,.04]) Lf.add(cyl(.02,.02,.012,10),0x231330,{p:[.077,1.79,z],r:[0,0,PI/2]});
  if(inner!==col) {   // her side of her own door: a poster, stickers, a jacket hook
    Lf.add(box(.006,.5,.36),pal.cyan,{p:[-.004,1.5,.02],r:[.06,0,0]}); Lf.add(cyl(.11,.11,.008,20),pal.pink,{p:[-.008,1.56,.02],r:[0,0,PI/2]});
    Lf.add(box(.008,.1,.3),pal.hoodie,{p:[-.008,1.34,.02],r:[.06,0,0]});
    for(const [y,z,c,rr] of [[1.1,.2,pal.hoodie,.05],[.86,-.12,pal.pink,.06],[.62,.22,pal.cyan,.045],[1.86,-.3,pal.paper,.04],[.4,-.2,pal.amber,.055]]) Lf.add(cyl(rr,rr,.006,5+((rr*100)|0)%3),c,{p:[-.004,y,z],r:[y*3,0,PI/2]});
  }
  const a=50*deg, n=V(Math.cos(a),0,tz*Math.sin(a)), base=V(.066,1.5,0), L=.11*ps, at=k=>base.clone().addScaledVector(n,k);
  const pr=Math.min(.165*ps,.4);
  Lf.add(cyl(pr,pr,.014,28),C(BRASS,.7),{p:[.073,1.5,0],r:[0,0,PI/2],...GL});       // its plate, four screws
  for(let i=0;i<4;i++) Lf.add(cyl(.013*ps,.013*ps,.022,8),0x5a3a12,{p:[.073,1.5+.89*pr*Math.sin(i*PI/2+.6),.89*pr*Math.cos(i*PI/2+.6)],r:[0,0,PI/2]});
  Lf.add(new T.CylinderGeometry(.1,.135,L,24,1,true),BRASS,{p:at(L/2).toArray(),q:aim(Yax,n),s:[ps,1,ps],...GL});
  Lf.add(tor(.083,.007),0x1a0c14,{p:at(L+.006).toArray(),q:aim(Zax,n),s:ps});
  Lf.add(tor(.1,.02),BRASS,{p:at(L).toArray(),q:aim(Zax,n),s:ps,...GL});
  Lf.add(disc(.1,24),0x0b0a24,{p:at(L-.012).toArray(),q:aim(Zax,n),s:ps,kind:6,param:1.6});
  if(Lf===S){ // a soft window reflection on the lens
    const side=V().crossVectors(Yax,n);
    G.add(disc(.03*ps,14),[.1,.2,.18],{p:at(L+.022*ps).addScaledVector(side,-.034*ps).add(V(0,.04*ps,0)).toArray(),q:aim(Zax,n),s:[1,.5,1]});
  }
  return {pos:at(L-.006).applyMatrix4(top()), n:n.clone().transformDirection(top())};
}
function bike(S,shadow,col) {
  const tyre=0x1a1430, bb=[0,.3,-.1], seat=[0,.78,-.24], hT=[0,.86,.34], hB=[0,.7,.38];
  for(const z of [-.52,.52]) {
    S.add(tor(.33,.026),tyre,{p:[0,.356,z],r:[0,PI/2,0]}); S.add(tor(.3,.012),STEEL,{p:[0,.356,z],r:[0,PI/2,0],...GL});
    for(let i=0;i<9;i++){ const a=i/9*PI*2+z; S.rod([0,.356,z],[0,.356+.3*Math.sin(a),z+.3*Math.cos(a)],.004,STEEL); }
    S.add(tor(.375,.014,PI*.8),col,{p:[0,.356,z],r:[0,PI/2,z<0?.5:.1]});
    S.add(cyl(.03,.03,.07,10),STEEL,{p:[0,.356,z],r:[0,0,PI/2],...GL});
  }
  S.rod(bb,seat,.017,col); S.rod(seat,hT,.016,col); S.rod(bb,hB,.019,col); S.rod(bb,[0,.356,-.52],.012,col); S.rod(seat,[0,.356,-.52],.01,col);
  S.rod(hB,[0,.356,.52],.014,col); S.rod(hT,hB,.022,col); S.rod(seat,[0,.92,-.28],.012,STEEL); S.rod(hT,[0,1.0,.31],.013,STEEL);
  S.add(pipe([[-.27,.95,.22],[-.23,1.0,.3],[0,1.0,.31],[.23,1.0,.3],[.27,.95,.22]],.012),STEEL,GL);
  for(const s of [-1,1]) S.add(cap(.018,.07),tyre,{p:[s*.26,.96,.235],r:[.9,0,-s*.5]});
  S.add(sph(.1),0x3a1a4a,{p:[0,.93,-.29],s:[.62,.3,1.3]});
  S.add(tor(.075,.01),STEEL,{p:[.03,.3,-.1],r:[0,PI/2,0],...GL});
  S.rod([.04,.3,-.1],[.04,.2,-.02],.009,STEEL); S.rod([-.04,.3,-.1],[-.04,.4,-.18],.009,STEEL);
  S.add(box(.09,.02,.05),tyre,{p:[.09,.2,-.02]}); S.add(box(.09,.02,.05),tyre,{p:[-.09,.4,-.18]});
  S.add(lathe([[.1,0],[.15,.2]],14),0xe9dcb0,{p:[0,.82,.6]}); S.add(tor(.15,.01),0xe9dcb0,{p:[0,1.02,.6],r:[PI/2,0,0]});
  S.add(disc(.1,14),0xcdb98a,{p:[0,.822,.6],r:[-PI/2,0,0]});
  S.add(box(.12,.012,.34),STEEL,{p:[0,.74,-.6]}); S.rod([0,.74,-.74],[0,.356,-.52],.006,STEEL);
  shadow(0,0,.55,1.7,.7);
}
function umbrella(S,col) {
  S.add(lathe([[0,0],[.012,.02],[.03,.12],[.046,.46],[.03,.72],[.012,.78]],10),col);
  for(let i=0;i<5;i++){ const a=i/5*PI*2; S.rod([.03*Math.cos(a),.12,.03*Math.sin(a)],[.046*Math.cos(a),.46,.046*Math.sin(a)],.004,C(col,.5)); }
  S.rod([0,.78,0],[0,.9,0],.008,STEEL); S.add(tor(.03,.008),C(col,.5),{p:[0,.6,0],r:[PI/2,0,0]});
  S.add(pipe([[0,.9,0],[0,.96,0],[.03,1.0,0],[.07,.975,0],[.075,.92,0]],.013,12),0xf2b632);
}
function shoe(S,col,p,ry,boot) { within(xf(p,[0,ry,0]),()=>{
  S.add(sph(.05),col,{p:[0,.046,.02],s:[.85,.8,2.2]}); S.add(box(.086,.022,.25),0xf3ead8,{p:[0,.011,.02]});
  if(boot){ S.add(cyl(.05,.044,.26,12),col,{p:[0,.17,-.05]}); S.add(tor(.05,.009),C(col,.55),{p:[0,.3,-.05],r:[PI/2,0,0]}); }
  else S.add(tor(.034,.012),0xf3ead8,{p:[0,.085,-.04],r:[PI/2,0,0]});
});}
function plant(S,shadow,rnd) {
  S.add(lathe([[0,0],[.14,0],[.2,.3],[.22,.32],[.18,.35],[0,.35]]),pal.magenta);
  for(let i=0;i<9;i++) within(xf([0,.34,0],[0,i*2.4,0]),()=>within(xf([0,0,0],[.25+.75*rnd(),0,0]),()=>{
    const l=.35+.5*rnd(), c=i%2?0x1fb07e:0x0c8a70;
    S.rod([0,0,0],[0,l,0],.008,c); S.add(sph(.13,10,8),c,{p:[0,l+.1,0],s:[1,1.5,.14]});
  }));
  shadow(0,0,.7,.7,.6);
}
function cabinet(S) {
  S.add(box(.2,.92,.72),RED,{p:[.1,1.15,0]}); S.add(box(.02,.82,.62),C(RED,.62),{p:[.205,1.15,0]});
  S.add(disc(.2),0x101a36,{p:[.217,1.22,0],r:[0,PI/2,0],kind:6,param:1.3});
  S.add(tor(.2,.022),0xf3ead8,{p:[.219,1.22,0],r:[0,PI/2,0]});
  for(const R of [.14,.09,.04]) S.add(tor(R,.022),0xe8c890,{p:[.222,1.22,0],r:[0,PI/2,0]});   // the hose, coiled
  S.add(box(.012,.1,.5),0xf3ead8,{p:[.217,.84,0]}); S.add(box(.03,.12,.03),BRASS,{p:[.225,1.22,-.28],...GL});
  S.add(lathe([[0,0],[.1,0],[.115,.02],[.08,.07],[0,.095]]),RED,{p:[.01,1.92,0],r:[0,0,-PI/2]});      // alarm bell
  S.add(sph(.022),BRASS,{p:[.12,1.92,0],...GL}); S.add(box(.02,.03,.03),0x231330,{p:[.05,1.8,0]});
  S.add(lathe([[0,0],[.075,0],[.075,.42],[.05,.5],[.026,.52],[.026,.57],[0,.57]]),RED,{p:[.11,.42,.54]}); // extinguisher
  S.add(box(.02,.12,.152),0xf3ead8,{p:[.18,.66,.54]}); S.add(tor(.078,.01),0x231330,{p:[.11,.78,.54],r:[PI/2,0,0]});
  S.add(pipe([[.11,.98,.54],[.16,1.02,.56],[.2,.9,.6],[.19,.7,.62]],.012,12),0x231330);
  S.add(box(.05,.03,.1),BRASS,{p:[.11,1.0,.54],...GL});
}
function board(S,rnd) {
  S.add(box(.03,.74,1.02),0x7a4a2a,{p:[.015,1.6,0]}); S.add(box(.012,.64,.92),0xc08a50,{p:[.03,1.6,0]});
  const cols=[0xff7ab0,0xf2e85a,0x6fe0ff,0xf3ead8,0xff9a4a,0x9dff9a];
  for(let i=0;i<9;i++) S.add(box(.004,.13+.13*rnd(),.1+.11*rnd()),cols[i%6],{p:[.038+.002*i,1.38+.44*rnd(),-.34+.68*rnd()],r:[(rnd()-.5)*.5,0,0]});
}
function valve(S) {
  S.rod([.1,0,0],[.1,2.7,0],.03,RED); S.add(cyl(.047,.047,.14,12),C(RED,.7),{p:[.1,1.1,0]});
  for(const y of [.5,1.9]) S.add(cyl(.04,.04,.05,12),STEEL,{p:[.1,y,0],...GL});
  S.rod([.1,1.1,0],[.2,1.1,0],.012,STEEL); S.add(tor(.09,.013),pal.hoodie,{p:[.2,1.1,0],r:[0,PI/2,0]});
  for(let i=0;i<3;i++){ const a=i/3*PI*2+.4; S.rod([.2,1.1,0],[.2,1.1+.09*Math.sin(a),.09*Math.cos(a)],.008,pal.hoodie); }
}
// The end of the corridor: x across, y up, z back into the corridor.
function endWall(S,G,rnd) {
  S.add(new T.PlaneGeometry(2,H),0xffffff,{p:[0,H/2,0],kind:1});
  S.add(box(1.36,1.66,.05),CREAM,{p:[0,1.75,.025]});
  S.add(box(1.2,1.5,.02),v=>{const k=1-(v.y+.75)/1.5; return [.04+.5*k*k*k,.1+.5*k,.55+.75*k];},{p:[0,1.75,.05],kind:4,param:1});
  for(let i=0;i<7;i++){ const w=.14+.14*rnd(), h=.15+.45*rnd(), x=-.52+i*.17;   // the block across the street
    S.add(box(w,h,.012),[.012,.02,.14],{p:[x,1.0+h/2,.058],kind:4,param:1});
    for(let j=0;j<3;j++) if(rnd()<.6) S.add(box(.03,.045,.01),C([pal.amber,pal.pink,pal.cyan][(rnd()*3)|0],1.6),{p:[x+(rnd()-.5)*w*.6,1.05+rnd()*h*.8,.064],kind:4,param:1});
  }
  S.add(box(.05,1.5,.04),CREAM,{p:[0,1.75,.07]}); for(const y of [1.45,2.1]) S.add(box(1.2,.04,.04),CREAM,{p:[0,y,.07]});
  S.add(box(1.5,.05,.17),CREAM,{p:[0,.93,.085]});
  for(let i=0;i<10;i++) S.add(cap(.036,.42),0xcfe0d0,{p:[-.45+i*.1,.5,.1]});
  S.rod([-.6,.24,.1],[.6,.24,.1],.016,STEEL); S.rod([-.5,.76,.1],[.5,.76,.1],.014,STEEL); S.rod([.6,.24,.1],[.6,0,.1],.016,STEEL);
  S.add(lathe([[0,0],[.19,0],[.18,.06],[.11,.12],[0,.145]]),C(0xff2a8a,2.2),{p:[0,2.74,.01],r:[PI/2,0,0],kind:4,param:1});
  S.add(tor(.19,.018),0x231330,{p:[0,2.74,.02]}); S.rod([-.19,2.74,.1],[.19,2.74,.1],.008,0x231330);
  G.add(disc(1.8,40),v=>{const k=(1-v.length()/1.8)**3;return [1.0*k,.02*k,.36*k];},{p:[0,2.74,.03]});
  G.add(disc(1.5,40),v=>{const k=(1-v.length()/1.5)**3;return [.02*k,.14*k,.42*k];},{p:[0,1.75,.09],s:[1,1.25,1]});
}

// ---- timing ----------------------------------------------------------------
// Two hard cuts make three pictures: the slam, the peephole, the chase.
const T2=19.9-1e-6, T3=602/30-1e-6, EX=11.7;
// Her door, by the frame, from the first one: caught at 30°, at 80°, flat against the wall, each held
// through the shutter. Then it bounces off the wall on its handle, twice, and shudders.
const POSE=[0,30*deg,80*deg,160*deg];
function swing(u) {
  const f=u*30;
  if(f<2){ const i=Math.max(0,Math.floor(f)); return lerp(POSE[i+1],POSE[i+2],ss(.42,1,f-i)); }
  const w=u-2/30; return POSE[3]-.5*Math.abs(Math.sin(PI*w/.2))*Math.exp(-w*6)-.022*Math.sin(w*95)*Math.exp(-w*9)-.1*ss(.4,.75,w);
}
// Where she is on the floor (x,z): down the light from the back of her room, through the door, straight at us and by on our right.
const KT=[.03,.37,.49,.62,.77], KX=[-1.97,-1.0,-.41,.17,.7], KZ=[-1.64,0,1.0,2.0,3.2], KE=.77, VR=8.5;
function path(u) {
  if(u>=KE) return [KX[4],KZ[4]+VR*(u-KE)];
  if(u<=KT[0]) return [KX[0],KZ[0]];
  let i=0; while(u>KT[i+1]) i++;
  const k=(u-KT[i])/(KT[i+1]-KT[i]), cr=(K)=>{ const a=K[Math.max(i-1,0)], b=K[i], c=K[i+1], d=K[Math.min(i+2,K.length-1)];
    return .5*((2*b)+(-a+c)*k+(2*a-5*b+4*c-d)*k*k+(-a+3*b-3*c+d)*k*k*k); };
  return [cr(KX),cr(KZ)];
}
// The chase, in seconds from its cut: she goes for the window at the far end; it opens; she checks, and cuts across for the stairs.
// We start at her heels as fast as she is and are left behind.
const herZ=q=>.9+9*q-.55*ss(.2,.38,q), herX=q=>.02+.2*ss(.05,.35,q)+.38*Math.pow(ss(.4,.76,q),1.3);
const camZ=q=>-.25+9*(1-Math.exp(-2.2*q))/2.2;

export async function build(ctx) {
  const root=new T.Group(), r=rig(), rnd=rng(19);
  const ten=fn=>Array.from({length:10},fn), rn2=rng(77);
  const U={uTube:{value:[1,1,1,1,1]},uTubeZ:{value:TUBES},uMag:{value:new T.Vector2(1,1)},uDoor:{value:0},uT:{value:0},uRush:{value:0},uExit:{value:1},
    uHer:{value:new T.Vector4()},uHerD:{value:V(0,1,1)},
    uGl:{value:ten(()=>new T.Vector4(0,-9,0,.1))},uGc:{value:ten(()=>V(0,0,0))},uGk:{value:ten(()=>0)},uGp:{value:ten(()=>new T.Vector2(0,1))}};
  const paint=(opacity=1)=>new T.ShaderMaterial({vertexShader:paintV,fragmentShader:paintF,side:T.DoubleSide,
    uniforms:{...U,uOpacity:{value:opacity}},transparent:opacity<1,depthWrite:opacity>=1});
  const hinge=V(-.965,0,-.45);   // on the far side, so the leaf swings into the picture
  const S=bag(), G=bag(), Lf=bag(new T.Matrix4().makeTranslation(-hinge.x,0,-hinge.z)), blobs=[];
  const shadow=(x,z,sx,sz,k)=>{ const g=new T.PlaneGeometry(1,1); g.rotateX(-PI/2); g.scale(sx,1,sz); g.translate(x,.006+.001*blobs.length,z); g.applyMatrix4(top()); blobs.push(g); };
  const Lw=z=>xf([-1,0,z]), Rw=z=>xf([1,0,z],[0,PI,0]);

  // The shell. The left wall has a hole where her door is.
  const ZM=(ZA+ZB)/2, ZL=ZB-ZA;
  S.add(new T.PlaneGeometry(2,ZL),0xffffff,{p:[0,0,ZM],r:[-PI/2,0,0],kind:2});
  S.add(new T.PlaneGeometry(2,ZL),0xffffff,{p:[0,H,ZM],r:[PI/2,0,0],kind:3});
  const wall=(x,z0,z1,y0,y1)=>S.add(new T.PlaneGeometry(z1-z0,y1-y0),0xffffff,{p:[x,(y0+y1)/2,(z0+z1)/2],r:[0,-x*PI/2,0],kind:1});
  wall(-1,ZA,-.45,0,H); wall(-1,.45,ZB,0,H); wall(-1,-.45,.45,2.05,H);
  wall(1,ZA,EX-.5,0,H); wall(1,EX+.5,ZB,0,H); wall(1,EX-.5,EX+.5,2.15,H);
  for(const [x,segs] of [[1,[[ZA,EX-.56],[EX+.56,ZB]]],[-1,[[ZA,-.56],[.56,ZB]]]]) for(const [a,b] of segs) {
    S.add(box(.03,.13,b-a),0x0a3a44,{p:[x*.985,.065,(a+b)/2]}); S.add(box(.035,.05,b-a),0x0d4a52,{p:[x*.9825,1.245,(a+b)/2]});
    S.add(box(.06,.07,b-a),C(CREAM,.8),{p:[x*.97,H-.035,(a+b)/2]});
  }
  for(const s of [-1,1]) S.add(box(.2,2.05,.03),C(CREAM,.8),{p:[-1.1,1.025,s*.465]});
  S.add(box(.2,.03,.96),C(CREAM,.8),{p:[-1.1,2.065,0]}); S.add(box(.3,.02,.92),0x5a3a2a,{p:[-1.12,-.004,0]});
  within(xf([0,0,ZA]),()=>endWall(S,G,rnd)); within(xf([0,0,ZB],[0,PI,0]),()=>endWall(S,G,rnd));

  // Her room, as much as the doorway shows: violet walls lit by what is on them, the magenta rug, the bed.
  const glowWall=v=>{const k=.5+.75*Math.exp(-(v.x*v.x+(v.y+.4)**2)/1.6); return [.24*k,.06*k,.7*k];};
  S.add(new T.PlaneGeometry(3.6,2.7,10,8),glowWall,{p:[-2.8,1.35,-2.6],kind:4,param:1});
  S.add(new T.PlaneGeometry(4.8,2.7,10,8),glowWall,{p:[-4.6,1.35,-.2],r:[0,PI/2,0],kind:4,param:1});
  S.add(new T.PlaneGeometry(3.6,2.7,10,8),glowWall,{p:[-2.8,1.35,2.2],r:[0,PI,0],kind:4,param:1});
  S.add(new T.PlaneGeometry(3.4,4.8,18,18),v=>Math.hypot(v.x-.6,v.y+.3)<1.05?[.85,.03,.22]:[.2,.06,.42],{p:[-2.9,.001,-.2],r:[-PI/2,0,0],kind:4,param:1});
  S.add(new T.PlaneGeometry(3.4,4.8),[.1,.03,.3],{p:[-2.9,2.7,-.2],r:[PI/2,0,0],kind:4,param:1});
  S.add(box(1.5,.5,1.0),[.03,.01,.13],{p:[-3.4,.25,-2.05],kind:4,param:1}); S.add(box(1.4,.14,.95),[.0,.2,.24],{p:[-3.4,.57,-2.05],kind:4,param:1});

  // Doors down both walls. Hers is the leaf that moves; the one opposite carries the first eye.
  const COLS=[0x1f74a6,0xd69a22,0x6b2f86,0x86c070,0xb3262f,0xe07a3a,0x148a86], GLASS=[[0xffb347,1.3],[0x3a6cff,1.1],[0x2a1650,.5],[0xff5fa2,1.0],[0x2a1650,.4],[0x7fffd0,.9]];
  const MATS=[pal.magenta,0x2b8a99,pal.hoodie,0x6a2f9b,0], LEAKS=[0xffa030,0,0x3a7cff,0,0xff4f9a,0,0xffa030,0];
  const peeps=[], way=[]; let hero, n=0;
  for(let k=-5;k<=4;k++) for(const side of [-1,1]) {
    const z=k*2.6, her=k===0&&side<0, opp=k===0&&side>0, tz=(z>=0?-1:1)*(side<0?1:-1), ps=z>0?Math.min(3.1,2.1+.13*z):1; n++;
    const gl=GLASS[(n*5+k+10)%GLASS.length];
    const at=within(side<0?Lw(z):Rw(z),()=>door(S,G,her?Lf:S,her?{col:0xe8607a,inner:0xa46ae6,glass:0xb45cff,gk:1.5,tz,hz:-1}:opp?{col:0xa3202e,glass:0x2a1650,gk:.45,tz,mat:0x2b8a99}:
      {col:COLS[(n*3+k+11)%COLS.length],glass:gl[0],gk:gl[1],tz,ps,leak:LEAKS[(n+k+12)%LEAKS.length]||undefined,mat:side<0&&z>0&&z<6?undefined:MATS[(n*2+k+9)%MATS.length]||undefined}));
    if(opp) hero=at; else if(!her) (z>0?way:peeps).push({...at,z,side,ps});
  }

  // Things left in the corridor.
  within(Lw(-1.7),()=>cabinet(S)); within(Rw(3.9),()=>cabinet(S));
  within(Lw(-2.6),()=>{ within(xf([.14,0,-.72],[0,.3,.2]),()=>umbrella(S,pal.pink)); shoe(S,pal.hoodie,[.3,0,.62],1.2,true); shoe(S,pal.hoodie,[.34,.0,.76],1.45,true);
    shoe(S,RED,[.52,0,-.2],1.7); shoe(S,RED,[.5,0,-.33],1.5); shadow(.33,.69,.4,.4,.6); shadow(.5,-.26,.4,.36,.5); });
  within(Rw(2.6),()=>{ within(xf([.13,0,.74],[0,-.3,.2]),()=>umbrella(S,pal.hoodie)); shoe(S,pal.cyan,[.3,0,-.64],1.9,true); shoe(S,pal.cyan,[.36,0,-.78],1.6,true);
    shoe(S,0xf3ead8,[.5,0,.3],1.4); shoe(S,0xf3ead8,[.52,0,.17],1.75); shadow(.33,-.7,.4,.4,.6); shadow(.5,.24,.4,.36,.5); });
  within(xf([-1,0,-3.95]).multiply(xf([.47,0,0],[0,0,.17])),()=>bike(S,shadow,0xff5a3c));
  within(xf([-1,0,-7.3]).multiply(xf([.47,0,0],[0,0,.17])),()=>bike(S,shadow,pal.cyan));
  within(Rw(1.32),()=>board(S,rnd)); within(Rw(-3.9),()=>board(S,rnd));
  within(Lw(-6.5),()=>valve(S)); within(Lw(6.5),()=>valve(S)); within(Rw(-.98),()=>valve(S));   // the last one stands at the near edge of picture 2
  within(xf([-.74,0,-9.0]),()=>plant(S,shadow,rnd)); within(xf([.7,0,-11.6]),()=>plant(S,shadow,rnd));
  // The way out: a stair door at the far end, standing open, cold light off the street coming up the well.
  // Over it a lit sign: someone running, an arrow. It faces back down the corridor.
  within(xf([1,0,EX]),()=>{
    const cold=k=>[.26*k,.72*k,1.25*k], lit={kind:4,param:1}, DK=[.008,.03,.12];
    for(const e of [-1,1]) S.add(box(.24,2.15,.07),CREAM,{p:[.1,1.075,e*.53],kind:7});
    S.add(box(.24,.08,1.14),CREAM,{p:[.1,2.19,0],kind:7});
    S.add(new T.PlaneGeometry(2.4,3,1,6),v=>cold(.35+.75*(v.y+1.5)/3),{p:[2.3,1.5,0],r:[0,-PI/2,0],...lit});
    S.add(new T.PlaneGeometry(2.4,2.4),cold(.6),{p:[1.2,.002,0],r:[-PI/2,0,0],...lit}); S.add(new T.PlaneGeometry(2.4,2.4),cold(.22),{p:[1.2,2.9,0],r:[PI/2,0,0],...lit});
    for(const e of [-1,1]) S.add(new T.PlaneGeometry(2.4,3),cold(.3),{p:[1.2,1.5,e*1.2],r:[0,e>0?PI:0,0],...lit});
    within(xf([-.318,0,.182],[0,PI/4,0]),()=>{ S.add(box(.05,2.1,.9),0x1f9a5a,{p:[0,1.05,0],kind:7}); S.add(box(.07,.46,.3),cold(1.2),{p:[0,1.56,.12],...lit});   // its leaf, pushed open
      S.add(box(.1,.05,.72),STEEL,{p:[0,1.0,0],...GL}); S.add(box(.062,.2,.9),0x8c9a96,{p:[0,.1,0],...GL}); });
    S.rod([.45,.95,-.3],[2.1,.15,-.3],.03,DK,lit); for(let i=0;i<4;i++) S.rod([.5+i*.45,0,-.3],[.5+i*.45,.92-i*.21,-.3],.02,DK,lit);
  });
  within(xf([.58,2.46,EX-.64]),()=>{
    const on={kind:4,param:1}, Wt=[2.3,2.5,2.1], z=-.05;
    S.add(box(.78,.4,.06),0x0b4a2c); S.add(box(.7,.32,.02),[.03,1.45,.4],{p:[0,0,-.03],...on}); S.rod([.39,.1,0],[.44,.1,0],.02,STEEL);
    S.add(disc(.036,12),Wt,{p:[-.1,.09,z],r:[0,PI,0],...on});
    for(const [x,y,w,h,rz] of [[-.115,.005,.04,.13,-.35],[-.07,-.09,.032,.13,-.75],[-.17,-.09,.032,.13,.6],[-.06,.035,.028,.1,-1.2],[-.17,.03,.028,.09,.9],
      [.19,.045,.032,.13,PI/4],[.19,-.045,.032,.13,-PI/4],[.13,0,.15,.032,0]]) S.add(box(w,h,.008),Wt,{p:[x,y,z],r:[0,0,rz],...on});
    G.add(disc(.8,24),v=>{const k=(1-v.length()/.8)**3;return [.02*k,.55*k,.17*k];},{p:[0,0,-.09],r:[0,PI,0]});
  });
  // Pipes under the ceiling on her side, a conduit and sagging cable on the other.
  S.rod([-.84,2.8,ZA],[-.84,2.8,ZB],.05,RED); S.rod([-.89,2.67,ZA],[-.89,2.67,ZB],.028,0x7fd8b4);
  for(let z=-14.3;z<ZB;z+=2.6){ S.add(cyl(.066,.066,.1,12),C(RED,.7),{p:[-.84,2.8,z],r:[PI/2,0,0]}); S.add(box(.2,.3,.02),0x12303a,{p:[-.9,2.78,z+.12]}); }
  const sag=[[.955,2.8,ZA]]; for(let i=-11;i<=9;i++) sag.push([.955,i%2?2.66:2.93,i*1.3]); sag.push([.955,2.8,ZB]);
  S.add(pipe(sag,.011,180),0x231330); S.add(pipe(sag.map(([x,y,z])=>[x-.02,y<2.8?y-.09:y-.01,z]),.008,180),RED);
  for(let k=-5;k<=4;k++) S.add(box(.05,.1,.15),0x9aaaa4,{p:[.97,2.93,k*2.6]});
  S.rod([.3,H-.02,ZA],[.3,H-.02,ZB],.014,0x9aaaa4);
  // The lights: twin tubes in a tin batten. Their end caps will be eyes.
  TUBES.forEach((z,i)=>{
    S.add(box(.36,.06,1.56),0xd8e6da,{p:[0,H-.03,z]}); S.add(box(.27,.03,1.46),0x9fb2aa,{p:[0,H-.07,z]});
    S.add(cyl(.05,.05,.03,14),0x9aaaa4,{p:[.3,H-.015,z]});
    for(const x of [-.075,.075]) { S.add(cyl(.024,.024,1.4,10),[1,1,1],{p:[x,H-.1,z],r:[PI/2,0,0],kind:5,param:i});
      for(const e of [-1,1]) S.add(cyl(.034,.034,.07,12),0x7f918c,{p:[x,H-.1,z+e*.725],r:[PI/2,0,0]}); }
  });

  const set=new T.Mesh(S.geo(),paint()); set.frustumCulled=false; root.add(set);
  const pivot=new T.Group(); pivot.position.copy(hinge); root.add(pivot);
  const leafGeo=Lf.geo(), leafMat=paint(); pivot.add(new T.Mesh(leafGeo,leafMat));
  const ghosts=[.5,.32,.16].map(o=>{ const g=new T.Group(); g.position.copy(hinge); const m=new T.Mesh(leafGeo,paint(o)); m.renderOrder=5; g.add(m); root.add(g); return g; });
  const glow=new T.Mesh(G.geo(),glowMat()); glow.renderOrder=21; glow.frustumCulled=false; root.add(glow);
  const shade=new T.Mesh(mergeGeometries(blobs),blobMat()); shade.renderOrder=1; root.add(shade);
  // The slam lets the room out all at once: blades of its light through the gap, the colours of the eyes inside, gone in a few frames.
  const Kn=bag();
  for(let i=0;i<13;i++){ const len=.8+1.6*rn2(), az=(18+50*rn2())*deg, el=(-28+62*rn2())*deg, y=.12+1.85*rn2(), w1=.05+.07*rn2();
    const dir=V(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)), gq=new T.PlaneGeometry(len,1,5,1), pa=gq.attributes.position;
    const hot=new T.Color().setHSL([.78,.9,.52,.83,.08,.74][i%6],1,.62).convertSRGBToLinear();
    for(let j=0;j<pa.count;j++) pa.setY(j,pa.getY(j)*lerp(.012,w1,pa.getX(j)/len+.5));
    Kn.add(gq,v=>{ const k=Math.pow(cl(.5-v.x/len),1.5); return [(.6+2.2*hot.r)*k,(.25+2.2*hot.g)*k,(.9+2.2*hot.b)*k]; },
      {p:V(0,y,0).addScaledVector(dir,len/2).toArray(),q:aim(V(1,0,0),dir).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),rn2()*PI))});
  }
  const knives=new T.Mesh(Kn.geo(),glowMat()); knives.position.set(-.97,0,.43); knives.renderOrder=21; knives.frustumCulled=false; root.add(knives);
  const Hz=bag(); Hz.add(disc(1.5,40),v=>{const k=(1-v.length()/1.5)**2;return [.5*k,.12*k,.95*k];},{p:[-.985,1.1,0],r:[0,PI/2,0],s:[1,1.35,1]});
  const haze=new T.Mesh(Hz.geo(),glowMat()); haze.renderOrder=21; root.add(haze);

  // Her, and the lines she leaves in the air.
  const g=girl(r), holder=new T.Group(); holder.add(g.root); root.add(holder);
  const Sp=bag(); for(let i=0;i<7;i++) Sp.add(box(.006+.01*rnd(),.006+.008*rnd(),1),C(i%3?pal.hoodie:pal.paper,1.5),{p:[(rnd()-.5)*.5,.35+1.2*rnd(),.5+.3*rnd()]});
  const streaks=new T.Mesh(Sp.geo(),glowMat()); holder.add(streaks);
  const blob=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),blobMat()); blob.renderOrder=2; root.add(blob);

  // Paint and plaster shaken loose by the slam.
  const flakes=Array.from({length:26},(_,i)=>{ const b=bag(); b.add(box(.04+.09*rnd(),.008,.03+.07*rnd()),i%3?0x8fe0b4:CREAM);
    const m=new T.Mesh(b.geo(),paint()); m.userData={p:V(-.96+.25*rnd(),i%2?2.05+.9*rnd():1.2+1.2*rnd(),i%2?-.6+1.2*rnd():-1.35+.5*rnd()),v:V(.25+.9*rnd(),0,(rnd()-.5)*.8),d:.067+.07*rnd(),w:6+9*rnd()}; root.add(m); return m; });
  // And dust: off the wall where the leaf lands, off the lintel, off the floor.
  const dustMat=seed=>new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uK:{value:0},uS:{value:1},uSeed:{value:seed}},
    vertexShader:`uniform float uS; varying vec2 vP; void main(){ vP=position.xy*2.; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*uS; gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uK,uSeed; varying vec2 vP; ${lib}
      void main(){ float d=length(vP)+.5*(vn(vP*2.6+uSeed)-.5); float a=smoothstep(.72,.66,d)*.55+smoothstep(.98,.9,d)*.3;
        gl_FragColor=vec4(mix(vec3(.2,.5,.42),vec3(.62,.5,.9),smoothstep(.4,.9,d)),a*uK); }`});
  const dust=[[-.9,1.5,-1.22,.067],[-.9,.75,-1.2,.067],[-.88,1.95,-1.0,.067],[-.9,2.12,-.3,.067],[-.9,2.1,.3,.072],[-.85,.12,-1.1,.077],[-.8,.15,.15,.3]].map(([x,y,z,d],i)=>{
    const m=new T.Mesh(new T.PlaneGeometry(1,1),dustMat(i*7.3)); m.position.set(x,y,z); m.renderOrder=6; m.userData={p:V(x,y,z),d,g:.7+.6*rnd(),v:V(.25+.3*rnd(),.1-.3*rnd(),(rnd()-.5)*.3)}; root.add(m); return m; });

  // Eyes. The room's are already awake and locked on her. The corridor's open in a
  // wave that chases her: peepholes, the caps of the tubes, the lamp at the far end.
  const HUES=[.0,.96,.08,.52,.83,.33,.58], list=[], rnd0=rnd;
  const E=(matrix,open,lock,o={},rnd=rnd0)=>(o.to??list).push({matrix,open,lock,seed:rnd()*60,hue:o.hue??HUES[(rnd()*HUES.length)|0]+(rnd()-.5)*.04,
    kind:o.kind??(rnd()<.3?1+((rnd()*3)|0):0),pupil:.36+.12*rnd(),glow:o.glow??.7+.7*rnd(),rest:o.rest??.9+.2*rnd()});
  for(const p of onRect({origin:V(-2.85,1.3,-2.6),u:V(1.65,0,0),v:V(0,1.2,0),normal:V(0,0,1)},{count:46,size:[.09,.8],rnd,power:2.6})) E(p.matrix,0,0);
  for(const p of onRect({origin:V(-2.5,.002,-1.2),u:V(1.2,0,0),v:V(0,0,-1.3),normal:V(0,1,0)},{count:14,size:[.12,.5],rnd})) E(p.matrix,0,0);
  // Behind her, the peepholes back down the corridor: a wave going away from her door once she is out of it.
  for(const p of peeps) E(place(p.pos,p.n,.17),19.5-.016*p.z+.02*rn2(),19.58-.016*p.z,{glow:.55+.4*rn2(),rest:1.05,kind:rn2()<.6?4:0},rn2);
  for(let i=0;i<36;i++) rnd();   // (keeps every later eye the one it was)
  TUBES.forEach(z=>{ if(z>0) for(const x of [-.075,.075]) E(place(V(x,H-.11,z-.765),V(0,-.45,-.9),.125+.008*z),20.06+z*.047+(x>0?.03:0),20.15+z*.047,{hue:.42,glow:1.,kind:0,rest:1.05}); });
  rnd(); rnd();
  // It is spreading: once she is past, eyes open round her doorway, in the hose cabinet's window, behind the transom, on the floor.
  const X=V(1,0,0), Up=V(0,1,0), near=(pos,nrm,size,o)=>E(place(pos,nrm,size,(rnd()-.5)*.5),19.44+.2*Math.hypot(pos.y-1.1,pos.z)*.5+.05*rnd(),19.58+.08*rnd(),{glow:1.2,rest:1.05,...o});
  near(V(-.75,1.22,-1.7),X,.37,{hue:.0,kind:0}); near(V(-.952,2.355,0),X,.52,{hue:.83});
  for(const [z,y,sz] of [[-.74,2.5,.2],[-2.25,2.36,.3],[-2.3,1.36,.2],[-2.36,.62,.17],[.8,2.5,.16],[.74,1.5,.2],[.7,.6,.12]]) near(V(-1,y,z),X,sz);
  for(const [x,z,sz] of [[-.45,-.62,.3],[-.1,.28,.2],[.34,-.36,.26],[-.6,.52,.14]]) near(V(x,.003,z),Up,sz);
  const eyes=crowd(list); root.add(eyes);
  // On the inside of her own door, now that it faces the corridor: one in the poster, the rest in the stickers.
  const onLeaf=[]; for(const [y,z,sz,hu] of [[1.56,.47,.23,.52],[1.1,.65,.1,.08],[.86,.33,.12,.83],[.62,.67,.09,.52],[1.86,.15,.08,.0]])
    E(place(V(-.052,y,z),V(-1,0,0),sz,(rnd()-.5)*.4),19.42+.12*rnd(),19.56+.08*rnd(),{to:onLeaf,hue:hu,glow:1.1,rest:1.05});
  const leafEyes=crowd(onLeaf); pivot.add(leafEyes);
  // The peepholes ahead of her are drawn one by one, so each can open on its own beat and turn after her.
  const solo=(at,size,o,tO,tL,roam)=>{ const m=place(at.pos,at.n,size), e=m.elements, ey=eye('thing').set({...o,open:0,exist:0});
    ey.matrixAutoUpdate=false; ey.matrix.copy(m); ey.frustumCulled=false; root.add(ey);
    return {ey,size,tO,tL,roam,c:at.pos.clone(),X:V(e[0],e[1],e[2]).normalize(),Y:V(e[4],e[5],e[6]).normalize(),Z:V(e[8],e[9],e[10]).normalize(),col:V(...new T.Color().setHSL(o.hue,1,.55).convertSRGBToLinear().toArray())}; };
  const hero1=solo(hero,.17,{hue:.5,seed:11,glow:.22,kind:4,veins:1.9},0,0,[0,0]), hE=hero1.ey;
  // Like runway lights: the near pair, then on down both walls ahead of her, on the beats the sound gives them.
  const LOOKS={'-1,2.6':[{hue:.09,seed:3,glow:.4,kind:1,veins:1.7},20.07],'1,2.6':[{hue:.84,seed:27,glow:.4,kind:6,veins:1.3,tear:.5},20.12],
    '-1,5.2':[{hue:.34,seed:41,glow:.45,kind:2,veins:1.4},20.19],'1,5.2':[{hue:.0,seed:8,glow:.45,kind:7,veins:2.4},20.29],
    '-1,7.8':[{hue:.58,seed:17,glow:.5,kind:4,veins:1.5},20.37],'1,7.8':[{hue:.13,seed:33,glow:.5,kind:3,veins:1.8},20.44],
    '-1,10.4':[{hue:.78,seed:51,glow:.55,kind:5,veins:1.4},20.5],'1,10.4':[{hue:.47,seed:62,glow:.55,kind:0,veins:2.},20.55]};
  const runway=way.map(p=>{ const [o,tO]=LOOKS[p.side+','+p.z.toFixed(1)]; return solo(p,.21*p.ps,o,tO,tO+.075,[0,0]); });
  // And the window at the end of the corridor, the whole wall of it.
  const farE=solo({pos:V(0,1.72,ZB-.07),n:V(0,0,-1)},2.1,{hue:.9,seed:5,glow:.9,kind:0,veins:1.5},20.3,20.38,[0,-.12]);
  const aimAt=(o,target)=>{ tmp.copy(target).sub(o.c).normalize(); const x=tmp.dot(o.X), y=tmp.dot(o.Y), z=Math.max(tmp.dot(o.Z),.08);
    return [Math.min(.55,Math.max(-.55,Math.atan2(x,z))),Math.min(.5,Math.max(-.46,Math.atan2(y,Math.hypot(x,z))))]; };
  const emits=Object.values(g.materials).filter(m=>m.uniforms?.uEmit).map(m=>({u:m.uniforms.uEmit,base:m.uniforms.uEmit.value.clone()}));
  const armR=g.rightHand.parent.parent.parent, tmp=new T.Vector3(), cab=V(-.75,1.22,-1.7);
  [hero1,...runway].forEach((o,i)=>{ U.uGl.value[i].set(o.c.x,o.c.y,o.c.z,i?.2*o.size:.06); U.uGc.value[i].copy(o.col); U.uGp.value[i].set(0,-Math.sign(o.c.x)); });
  U.uGl.value[9].set(cab.x,cab.y,cab.z,.13); U.uGc.value[9].set(1.6,.1,.12);
  const E0=hero.pos.clone(), head=new T.Vector3(), pos=new T.Vector3(), tgt=new T.Vector3();
  holder.rotation.order='YXZ';

  return {root, update(t,shot,camera) {
    const u=t-19, p2=t>=T2, p3=t>=T3, v=t-19.9, q=t-602/30, look=ctx.look, tube=U.uTube.value;
    const dip=(a,b,k)=>t>=a&&t<b?k:1;
    // The tubes. The slam knocks out the two by her door, and they come back as she comes through it; one more dips as the window opens. Never the whole picture.
    const out=1-.8*ss(19.085,19.1,t)*(1-ss(19.56,19.72,t));
    tube[0]=.7; tube[1]=(.92+.06*Math.sin(t*37))*out; tube[2]=out; tube[3]=(.9+.05*Math.sin(t*41+1))*dip(20.3,20.367,.35); tube[4]=.75;
    U.uT.value=t;
    // The door.
    const a=swing(u), open=cl(a/1.2), f=Math.floor(u*30+1e-6);
    pivot.rotation.y=a;
    ghosts.forEach((gh,i)=>{ gh.visible=f<=2; if(gh.visible) gh.rotation.y=lerp(POSE[f],POSE[f+1],[.62,.4,.2][i]); });
    U.uDoor.value=open*(1+.06*Math.sin(t*21))*(1+.7*bump(u,-.02,.04,.3));
    const ks=.35+.65*outBack(u/.07,1.4); knives.visible=!p2; knives.scale.set(ks,1,ks); knives.material.uniforms.uGain.value=1.5*Math.exp(-u*16);
    haze.material.uniforms.uGain.value=.5*open+1.4*bump(u,.02,.12,.32);
    flakes.forEach(fl=>{ const o=fl.userData, k=u-o.d, y=o.p.y-.3*k-3.2*k*k; fl.visible=!p2&&k>0&&y>0;
      fl.position.set(o.p.x+o.v.x*k,y,o.p.z+o.v.z*k); fl.rotation.set(k*o.w,k*o.w*.7,k*3); });
    dust.forEach(d=>{ const o=d.userData, k=u-o.d, m=d.material.uniforms; d.visible=!p2&&k>0;
      m.uS.value=o.g*(.12+.5*(1-Math.exp(-6*k))); m.uK.value=.9*ss(0,.03,k)*Math.exp(-5.5*k);
      d.position.copy(o.p).addScaledVector(o.v,1-Math.exp(-3*k)); });
    // Her. Her feet fall where the sound puts them: one every fifth of a second from 19.1.
    // Picture 1: she comes down the room's light with her shadow ahead of her, a shape with a violet edge, head down,
    // looking back over her shoulder, an arm thrown up; hair across her face as she swings round to look the other way. Never her face square on.
    // Picture 3: from behind. She checks when the window opens, then leans into the cut for the stairs.
    const ph=2.5*(t-19.1);
    let gx,gz,hd;
    if(!p2){ [gx,gz]=path(u); const [fx,fz]=path(u+.012), [bx,bz]=path(u-.012); hd=Math.atan2(bx-fx,bz-fz); }
    else if(!p3){ gx=.35; gz=2.6; hd=PI; }
    else { gx=herX(q); gz=herZ(q); hd=PI+2.2*Math.atan2(herX(q+.01)-herX(q-.01),herZ(q+.01)-herZ(q-.01)); }
    const armUp=p2?0:ss(.28,.37,u)*(1-ss(.57,.7,u)), swap=ss(.46,.61,u), sil=p2?0:1-ss(.67,.78,u), sm=p2?0:bump(u,.63,.75,.86);
    const flinch=p3?bump(q,.2,.29,.46):0, veer=p3?ss(.4,.76,q):0;
    holder.position.set(gx,0,gz); holder.rotation.set(0,hd,.3*veer*(1-.4*ss(.66,.76,q))); holder.scale.set(1,1,1+1.2*sm+(p3?.2:0));
    holder.visible=p3||(!p2&&u>.03);
    if(!p2) g.pose(t,{run:ph,arms:.3,tremble:.4,lean:-.5*(1-ss(.48,.68,u)),turn:lerp(1.75,-1.7,swap),look:-.5-.4*bump(u,.4,.52,.66),tilt:lerp(.3,-.25,swap),
      sway:lerp(.5,-.3,swap)+1.3*bump(u,.42,.51,.64),wind:.4+.5*bump(u,.4,.53,.7),lids:.6,pupil:.2,eyeGlow:.02,fist:[.85,.3]});
    else g.pose(t,{run:ph,arms:.25+.55*flinch,tremble:.2,wind:.55-.3*flinch,lean:.5*flinch-.25*veer,look:.05+.4*flinch,tilt:-.2*veer,sway:.5*veer,eyeGlow:.2});
    if(armUp>0) armR.rotation.x=lerp(armR.rotation.x,1.95,armUp);
    if(p2&&!p3) head.set(.35,1.4,2.6); else g.head.getWorldPosition(head);
    U.uHer.value.set(gx,gz,ph,holder.visible?1:0); U.uHerD.value.set(-Math.sin(hd),-Math.cos(hd),p2?0:.96*(1-ss(.44,.6,u)));
    streaks.material.uniforms.uGain.value=p3?.22:p2?0:.9*bump(u,.5,.7,.8); streaks.scale.z=p3?1.:.3+1.6*sm;
    blob.position.set(gx,.012,gz); blob.scale.set(.7,1,.7+.8*sm); blob.material.uniforms.uK.value=holder.visible&&gx>-1?.75:0;
    // The window at the far end opens as she commits to it, and floods the corridor.
    const fq=t-farE.tO, farOn=fq>0?ss(0,.05,fq)*(.65+.35*Math.exp(-fq*7)):0;
    U.uMag.value.set(1,1+1.5*farOn); U.uExit.value=.9+.6*ss(20.45,20.7,t);
    // Until the tube over the camera finds her she is a shape cut out of the room's light, with a violet edge.
    emits.forEach(e=>e.u.value.copy(e.base).multiplyScalar(lerp(1,.2,sil)));
    r.key(V(.1,1,p2?-.3:.3),0xdffff0,lerp(.62,.03,sil)); r.ambient(0x2a1a70,lerp(1,.2,sil)); r.rim(p2?pal.pink:sil>.5?0xc070ff:0xff8ae0,lerp(1.3,3.2,sil)); r.haze(0x063a44,.045);
    r.point(0,V(-1.7,1.5,-1.2),0xc45cff,5,(1.6-.9*sil)*open); r.point(1,V(0,2.85,p3?gz:1.3),0xa8ffe0,4.2,.7*(p3?1:tube[2])*(1-sil)); r.point(2,V(0,2.4,p2?14:-14),pal.pink,17,1.6+2*farOn);
    // The eyes.
    eyes.u.uT.value=leafEyes.u.uT.value=t; eyes.u.uTarget.value.copy(head); leafEyes.u.uTarget.value.copy(head); eyes.u.uConstrict.value=ss(20.7,20.78,t);
    runway.forEach((o,i)=>{ const k=t-o.tO, lk=outBack((t-o.tL)/.075,2.6), [ax,ay]=aimAt(o,head), op=k>0?1.1*outBack(k/.11,2.4)+.12*bump(t,o.tL,o.tL+.04,o.tL+.14):0;
      o.ey.set({exist:ss(-.03,0,k),open:op,gx:lerp(o.roam[0],ax,lk)+.012*Math.sin(t*63+i),gy:lerp(o.roam[1],ay,lk)+.01*Math.sin(t*51+i*2),pupil:lerp(.47,.25,ss(o.tL,o.tL+.09,t))});
      U.uGk.value[i+1]=.13*cl(op); U.uGp.value[i+1].x=k>0?ss(0,.035,k)*(.8+Math.exp(-k*9)):0; });
    { const lk=outBack((t-farE.tL)/.08,2.4), [ax,ay]=aimAt(farE,head);
      farE.ey.set({exist:ss(-.03,0,fq),open:fq>0?1.12*outBack(fq/.13,2.2):0,gx:lerp(farE.roam[0],ax,lk),gy:lerp(farE.roam[1],ay,lk),pupil:lerp(.5,.22,ss(.08,.2,fq))}); }
    U.uGk.value[9]=p2?0:ss(19.46,19.6,t);
    look.bg=[.003,.03,.035]; look.bloom=1; U.uRush.value=0;
    camera.near=.05;
    if(!p2) {
      // Picture 1. On the door as it goes, stepping back with each pose so each is sharp. The blow throws the camera back and
      // down to the floor, where the room's light has laid her shadow at our feet; then up, as she comes out of the light and by.
      const fr=u*30, us=u<2/30?(Math.floor(fr)+ss(.42,1,fr-Math.floor(fr)))/30:u;
      const pre=1-ss(-.033,.057,us), hit=ss(.079,.092,u)*Math.exp(-Math.max(u-.092,0)*8), zb=ss(.079,.092,u)*Math.exp(-Math.max(u-.092,0)*38);
      const rec=1-Math.pow(1-cl((u-.08)/.2),3), rise=ss(.34,.52,u), pass=bump(u,.6,.75,.87), whip=Math.pow(ss(.73,.9,u),1.6);
      const yaw=(lerp(31,22,rec)+13*pre-5*pass)*deg-1.2*whip+.02*hit*Math.sin(u*47), pitch=(lerp(5,-19,rec)+22*rise-2*pre)*deg+.016*hit*Math.sin(u*59+1), roll=(-5+2*rec+3.5*hit*Math.sin(u*41))*deg;
      pos.set(lerp(.82,.3,rec)-.2*pre+.015*hit*Math.sin(u*53),lerp(1.02,1.46,rec)-.36*rise+.02*hit*Math.sin(u*67+2),lerp(1.75,2.95,rec)-.5*pre+.1*hit);
      camera.fov=lerp(86,88,rec)-20*pre+5*hit; camera.position.copy(pos); camera.up.set(Math.sin(roll),Math.cos(roll),0);
      camera.lookAt(pos.x-Math.sin(yaw)*Math.cos(pitch),pos.y+Math.sin(pitch),pos.z-Math.cos(yaw)*Math.cos(pitch));
      look.zoomBlur=cl(.3*zb+.3*pass+.5*whip); look.centre=[.45+.2*whip,.55]; look.warp=.12*hit; look.split=.3*zb+.15*hit+.4*pass;
      hE.set({open:0,exist:0}); U.uGk.value[0]=0;
    } else if(!p3) {
      // Picture 2, five frames. Snap in on the peephole opposite as it opens: wide, the pupil pins, it looks the way she went.
      const push=outBack(v/.09,2), tr=.004, snap=outBack((v-.085)/.045,2.5), [ax,ay]=aimAt(hero1,head), tip=.05*(1-push);
      pos.copy(E0).addScaledVector(hero.n,lerp(1.5,.54,push)-.7*v); pos.x+=tr*Math.sin(t*67); pos.y+=tr*Math.sin(t*53+1);
      camera.fov=50; camera.position.copy(pos); camera.up.set(Math.sin(tip),Math.cos(tip),0); camera.lookAt(E0);
      hE.set({exist:1,open:1.15*outBack(v/.07,2.6)-.14*bump(v,.125,.14,.165),gx:lerp(-.05,ax,snap)+.014*Math.sin(t*70),gy:lerp(.03,ay,snap)+.01*Math.sin(t*57),pupil:lerp(.5,.3,ss(.04,.085,v))-.05*snap});
      U.uGk.value[0]=.13;
      look.bloom=.45;   // keep the close-up's iris and pupil from washing out
      look.zoomBlur=cl(.8*(1-ss(0,.07,v))); look.centre=[.5,.5]; look.warp=.22*(1-.5*push); look.split=.3*(1-ss(0,.1,v));
    } else {
      // Picture 3. On the floor at her heels, as fast as she is, off to one side so the far end shows past her: one point, the doors
      // coming off both edges and the tubes overhead. Each footfall jolts us. She outruns us; the lens closes on the window as it opens.
      const [ax,ay]=aimAt(hero1,head); hE.set({exist:1,open:1,gx:ax,gy:ay,pupil:.3}); U.uGk.value[0]=.13;
      const st=(ph*2)%1, thud=Math.exp(-st*6)*Math.sin(st*30), far=ss(0,.6,q), roll=-.13*Math.exp(-q*6)+.02*thud, cz=camZ(q);
      pos.set(-.25-.13*ss(.05,.5,q)+.01*thud,.28+.3*ss(.1,.73,q)+.022*thud,cz);
      tgt.set(lerp(.1,1.05,ss(.1,.7,q)),lerp(1,1.5,far),cz+lerp(4.5,9.5,far));
      camera.fov=lerp(94,56,Math.pow(ss(.08,.7,q),.8))-4*bump(q,.2,.26,.4);
      camera.position.copy(pos); camera.up.set(Math.sin(roll),Math.cos(roll),0); camera.lookAt(tgt);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      tmp.set(0,1.6,ZB).project(camera); look.centre=[cl(tmp.x*.5+.5),cl(tmp.y*.5+.5)];
      look.zoomBlur=cl(.4*Math.exp(-q*8)+.07+.25*bump(q,.2,.25,.36)); look.warp=.1*Math.exp(-q*5); look.split=.25*Math.exp(-q*8)+.4*bump(q,.2,.25,.4);
      U.uRush.value=1-.35*ss(.3,.73,q);
    }
  }};
}
