import * as T from 'three';
import {lib} from '../kit/glsl.js';
import {eye,crowd} from '../kit/eye.js';
import {rng} from '../kit/scatter.js';

// inserts 26.8–29.2: four hard-cut pictures, 0.6 s each, like four pages of a
// horror manga in full colour. Each is painted flat by one fragment shader on a
// plane (a back layer, and a front layer for what overlaps the eyes), with the
// kit's eyes set between the two. Frame units: x ±0.5625, y ±1.
//   1 magenta: a traffic light from below, its three lamps roll down to us
//   2 cyan:    fat birds on wires, every head one eye, turning together
//   3 amber:   a vending machine, every can, button and slot an eye; a moth
//   4 violet:  a cat on a wall under the moon, yawning an eye
export const cuts=[27.4,28.0,28.6];
const T0=[26.8,27.4,28.0,28.6], D=2.6; // D: how far in front of the picture the eyes converge

const clamp01=x=>Math.min(1,Math.max(0,x)), mix=(a,b,k)=>a+(b-a)*k;
const ss=(a,b,x)=>{x=clamp01((x-a)/(b-a));return x*x*(3-2*x);};
const back=(a,b,x,s=2.2)=>{x=clamp01((x-a)/(b-a))-1;return 1+x*x*((s+1)*x+s);}; // arrives with a small overshoot
const settle=(u,tau=.03,w=40)=>Math.exp(-u/tau)*Math.cos(u*w);                 // 1 at the cut, rings out in three frames
// sRGB hex to a linear GLSL colour.
const hx=h=>`vec3(${[h>>16&255,h>>8&255,h&255].map(v=>((v/255)**2.2).toFixed(4)).join(',')})`;

const head=`
varying vec2 vP; uniform float uU; uniform vec4 uA;
${lib}
float px;
float S(float d){return smoothstep(px,-px,d);}
float Ln(float d,float w){return smoothstep(px,-px,abs(d)-w);}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,-p.x*s+p.y*c);}
float sdEll(vec2 p,vec2 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-4);}
float sdTri(vec2 p,vec2 a,vec2 b,vec2 c){
  vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
  vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
  float s=sign(e0.x*e2.y-e0.y*e2.x);
  vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
  return -sqrt(d.x)*sign(d.y);
}
void put(inout vec4 o,vec3 c,float a){o=o*(1.-a)+vec4(c*a,a);}
`;
const premult={transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendEquation:T.AddEquation,
  blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor};
// One picture: the same shader twice, once opaque behind the eyes and once (FRONT) over them.
function layers(fns,body,extra={}) {
  const uniforms={uU:{value:0},uA:{value:new T.Vector4()},...extra}, g=new T.Group();
  for(const front of [0,1]) {
    const m=new T.Mesh(new T.PlaneGeometry(4,6),new T.ShaderMaterial({uniforms,defines:front?{FRONT:1}:{},
      vertexShader:`varying vec2 vP; void main(){vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`${head}${fns}
        void main(){ px=fwidth(vP.y)*.8+1e-5; vec4 o=vec4(0.); vec2 p=vP; float u=uU;
        ${body}
        #ifdef FRONT
          if(o.a<.003) discard;
          gl_FragColor=o;
        #else
          gl_FragColor=vec4(o.rgb,1.);
        #endif
        }`, ...(front?premult:{})}));
    m.position.z=front?.02:0; m.renderOrder=front?30:0; m.frustumCulled=false; g.add(m);
  }
  g.u=uniforms;
  return g;
}
// A kit eye opened right up into a ball (for lamps, bird heads, a mouth). Guarded: if the kit changes, it stays an almond.
const round=(e,k=1)=>{const u=e.material.uniforms; if(u.uShape) u.uShape.value.set(.99*k,.99*k,0,0); return e;};
// The gaze that meets the lens from where this eye sits (in its own turned frame).
function aim(e) {
  const x=-Math.atan(e.position.x/D), y=-Math.atan(e.position.y/D), c=Math.cos(e.rotation.z), s=Math.sin(e.rotation.z);
  return [x*c+y*s,-x*s+y*c];
}
// The same eye with a larger iris, so its pupil reads from far off. Guarded the same way.
const iris=(e,r)=>{const u=e.material.uniforms; if(u.uLook) u.uLook.value.x=r; return e;};
// An eye that looks somewhere else, then snaps to the lens at `find` (taking `dur`) and pins its pupil.
// `to` overrides the converging gaze, for an eye that should stare dead ahead.
function findLens(e,u,find,from,pupil=[.46,.2],dur=.07,to=aim(e)) {
  const k=back(find,find+dur,u);
  e.set({gx:mix(from[0],to[0],k),gy:mix(from[1],to[1],k),pupil:mix(pupil[0],pupil[1],ss(find+dur*.6,find+dur+.04,u))});
}

// ───────────────────────── 1 · MAGENTA · the traffic light ─────────────────────────
function traffic() {
  const A=-.13, K=.3, C=[.02,-.03], LY=[.53,0,-.53];
  const fns=`
  #define A ${A}
  #define K ${K}
  vec3 lampC(int i){return i==0?${hx(0xff2440)}:(i==1?${hx(0xffb21e)}:${hx(0x1df2a2)});}
  // Slanted streaks falling down the frame.
  float rain(vec2 p,float sc,float sp,float seed){
    p=rot(p,-.13)*sc;
    float c=floor(p.x),h=h11(c+seed*17.3),h2=h11(c*1.7+seed*5.1);
    float f=fract(p.y*.05+uU*sp*(.8+.5*h)+h*37.), len=.1+.16*h2, e=px*sc;
    return smoothstep(0.,.012,f)*smoothstep(len,len*.15,f)*smoothstep(.1+e,.1-e,abs(fract(p.x)-.5))*step(.42,h2);
  }`;
  const body=`
  vec2 q=rot(p-vec2(${C[0]},${C[1]}),A), w=vec2(q.x*(1.+K*q.y),q.y);
  float dH=sdBox(w,vec2(.27,.8),.06);
  vec3 INK=${hx(0x12051e)}, BODY=${hx(0x1b0a33)};
  #ifndef FRONT
    // Sky: hot pink low, deep magenta high, with flat bands of cloud.
    float gy=p.y*.5+.5;
    vec3 sky=mix(${hx(0xff4f9a)},${hx(0x8a0f86)},smoothstep(.05,1.,gy));
    sky=mix(sky,${hx(0xffa3c4)},smoothstep(.3,-.1,gy)*.85);
    float n=fbm(vec2(p.x*1.2+p.y*.8,p.y*3.)+3.);
    sky=mix(sky,${hx(0xff86bd)},smoothstep(.56,.565,n)*.6);
    sky=mix(sky,${hx(0xffc2da)},smoothstep(.66,.665,n)*.7);
    sky=mix(sky,${hx(0x6a0a72)},smoothstep(.37,.365,n)*.55);
    put(o,sky,1.);
    // Buildings leaning in from the corners, a few windows lit.
    float dl=max(p.x-(-.41+.07*p.y),p.y-(.3+.45*(p.x+.56)));
    float dr=max((.45-.06*p.y)-p.x,p.y-(-.02-.5*(p.x-.56)));
    vec3 bc=${hx(0x7a1180)};
    vec2 g=vec2(p.x+(p.x<0.?-.07:.06)*p.y,p.y)/vec2(.04,.062), gi=floor(g), gf=abs(fract(g)-.5);
    float win=S((gf.x-.26)*.04)*S((gf.y-.28)*.062);
    bc=mix(bc,mix(${hx(0x5c0a6c)},${hx(0xff9ed2)},step(.72,h21(gi+7.))),win);
    put(o,bc,S(min(dl,dr)));
    // Wires.
    for(int i=0;i<4;i++){float f=float(i); float y=.8-.15*f+(.34-.2*f)*p.x+.2*p.x*p.x; put(o,INK,Ln(p.y-y,.0035));}
    // The mast arm it hangs from.
    float dm=sdBox(q-vec2(.95,.37),vec2(.95,.05),.02);
    put(o,BODY,S(dm)); put(o,${hx(0xff7fb6)},S(dm)*step(.395,q.y)); put(o,INK,Ln(dm,.006));
    // Backplate, then the housing in three flat tones with its underside showing.
    float dp=sdBox(w,vec2(.38,.91),.08);
    put(o,${hx(0x2d0d52)},S(dp)); put(o,${hx(0xff8cc4)},Ln(dp+.035,.011)); put(o,INK,Ln(dp,.007));
    vec3 hc=mix(BODY,${hx(0x35145f)},step(w.x,-.12)); hc=mix(hc,${hx(0x110622)},step(.16,w.x)); hc=mix(hc,${hx(0x52237f)},step(w.y,-.71));
    put(o,hc,S(dH));
    float inH=S(dH+.012);
    for(int i=0;i<3;i++){
      float ly=.53-.53*float(i); vec3 lc=lampC(i);
      float d=length(w-vec2(0.,ly))-.2;
      put(o,mix(hc,lc,.5),inH*S(d-.11)*.5);   // the lamp's colour thrown on the housing, in two flat bands
      put(o,mix(hc,lc,.85),inH*S(d-.065)*.7);
      put(o,INK,S(d-.03));
      put(o,lc*.45,S(d-.004));
    }
    put(o,INK,Ln(dH,.008)); put(o,INK,S(dH)*Ln(w.y+.71,.004));
    float r=rain(p,34.,3.4,1.)*.35+rain(p+.3,22.,4.2,2.)*.5;
    put(o,${hx(0xffd6ea)},r);
  #else
    // The hoods: heavy lids over each lamp, lit from underneath by it.
    for(int i=0;i<3;i++){
      float ly=.53-.53*float(i); vec3 lc=lampC(i);
      float outer=length(w-vec2(0.,ly+.03))-.275, inner=length(w-vec2(0.,ly-.16))-.3;
      float hd=max(outer,-inner);
      vec3 c=mix(mix(INK,lc,.5),${hx(0x1f0c3a)},step(.075,inner)); c=mix(lc*1.25,c,step(.028,inner));
      c=mix(c,${hx(0xff8cc4)},step(-.02,outer)*step(w.x,.08));
      // The lens: a ring trims the eye to a ball, tinted by its own lamp, darker at the edge.
      float d=length(w-vec2(0.,ly))-.2;
      put(o,lc,S(d)*(i==0?uA.x:(i==1?uA.y:uA.z))); put(o,lc*.5,S(d)*step(-.04,d)*.5);
      put(o,INK,S(abs(d-.012)-.022));
      put(o,c,S(hd)); put(o,INK,Ln(hd,.006));
    }
    put(o,${hx(0xffe6f2)},rain(p+.7,13.,5.,3.)*.75);
  #endif`;
  const g=layers(fns,body);
  const eyes=LY.map((ly,i)=>{
    const e=round(eye('thing'));
    e.position.set(C[0]-Math.sin(A)*ly,C[1]+Math.cos(A)*ly,.01); e.rotation.z=A; e.scale.set(.44/(1+K*ly),.44,1);
    e.set({seed:3+i*7.3,hue:[.99,.1,.41][i],glow:1.1,kind:0,open:1,veins:2}); g.add(e); return e;
  });
  // They start rolled up and aside, lit like lamps; each drops to the lens and clears: .06, .10, .14 s.
  const from=[[-.5,.42],[.5,.42],[-.42,.42]], FIND=[.005,.045,.085], DUR=.055;
  return {g,update(u,look) {
    g.u.uU.value=u;
    eyes.forEach((e,i)=>findLens(e,u,FIND[i],from[i],[.46,.2],DUR));   // tick, tick, tick
    g.u.uA.value.set(...FIND.map(f=>mix(.5,.16,ss(f,f+DUR,u))),0);
    // In on the tail of the street's drift upward: one short vertical streak, then still.
    const s=settle(u,.018,30);
    look.bloom=.55; look.aberration=1.6; look.posterize=.15;
    return {x:.015*s,y:-.2*s,zoom:(1+.08*s)*(1+.04*u),roll:.03*s};
  }};
}

// ───────────────────────── 2 · CYAN · birds on the wires ─────────────────────────
function birds() {
  const WY=[-.8,-.2,.25], wy=(i,x)=>WY[i]+(.05-.01*i)*x+.1*x*x, HR=.92, HY=1.78; // head radius and height, in bird units
  // wire, x, body half-width, the side each faces before it turns
  const B=[[0,-.38,.165,1],[0,-.01,.178,-1],[0,.38,.165,-1],[1,-.39,.13,1],[1,-.08,.135,1],[1,.31,.13,-1],[2,-.27,.1,-1],[2,.1,.105,1],[2,.35,.098,-1]]
    .map(([w,x,r,dir])=>({x,y:wy(w,x),r,dir}));
  const fns=`
  uniform vec4 uB[9];
  float wy(int i,float x){return (i==0?${WY[0]}:i==1?${WY[1]}:${WY[2]})+(.05-.01*float(i))*x+.1*x*x;}
  float cloudD(vec2 p){
    float d=length(p-vec2(.62,.2))-.3;
    d=min(d,length(p-vec2(.4,.5))-.27); d=min(d,length(p-vec2(.12,.66))-.22); d=min(d,length(p-vec2(.5,.8))-.26);
    d=min(d,length(p-vec2(-.12,.5))-.17); d=min(d,length(p-vec2(.2,.36))-.26);
    return max(d,.12+.02*sin(p.x*19.)-p.y);
  }
  float cloudE(vec2 p){
    float d=length(p-vec2(-.55,-.36))-.2; d=min(d,length(p-vec2(-.36,-.44))-.13); d=min(d,length(p-vec2(-.68,-.48))-.14);
    return max(d,-.51-p.y);
  }
  // A fat bird in units of its own half-width, feet at the origin. k: 0 in profile, 1 turned to us.
  float birdD(vec2 s,float dir,float k){
    float d=smin(sdEll(s-vec2(0.,.74),vec2(1.,.82)),length(s-vec2(dir*.14*(1.-k),${HY}))-${HR},.25);
    d=min(d,sdSeg(s,vec2(-.3*dir,.4),vec2(-.95*dir,-.5))-.17);
    d=min(d,sdTri(vec2(abs(s.x),s.y),vec2(.8,.95),vec2(.86,.3),vec2(1.24,.36)));
    return min(d,sdTri(s,vec2(-.16,2.6),vec2(.16,2.62),vec2(-.28*dir,3.04)));
  }`;
  const body=`
  vec3 SIL=${hx(0x06202f)}, RIM=${hx(0xd4fff6)}, BEAK=${hx(0xffa62b)};
  #ifndef FRONT
    // A sky in flat steps, teal down to hot cyan.
    float gy=p.y*.5+.5, st=floor(gy*7.+.35*sin(p.x*2.+1.))/7.;
    put(o,mix(${hx(0x4ff5e0)},${hx(0x075f86)},smoothstep(.05,.95,st)),1.);
    float cd=cloudD(p), ce=cloudE(p);
    put(o,${hx(0xc4fbf0)},S(cd)); put(o,${hx(0x7fe6dc)},S(cd)*(1.-S(cloudD(p+vec2(.06,.09)))));
    put(o,${hx(0x3ccfd0)},S(cd)*(1.-S(cloudD(p+vec2(.13,.2)))));
    put(o,${hx(0xc4fbf0)},S(ce)); put(o,${hx(0x7fe6dc)},S(ce)*(1.-S(cloudE(p+vec2(.04,.06)))));
    put(o,${hx(0xc4fbf0)},S(sdEll(p-vec2(-.3,.9),vec2(.3,.018)))*.8);
    put(o,${hx(0xc4fbf0)},S(sdEll(p-vec2(.3,-.56),vec2(.24,.014)))*.8);
    for(int i=0;i<3;i++) put(o,SIL,Ln(p.y-wy(i,p.x),.005-.001*float(i)));
    put(o,SIL,Ln(p.y-(.7+.02*p.x+.1*p.x*p.x),.003));
  #endif
  float k=uA.x, keep=px;
  for(int i=0;i<9;i++){
    vec4 b=uB[i]; vec2 s=(p-b.xy)/b.z; float dir=b.w;
    if(abs(s.x)>2.4||s.y<-1.2||s.y>3.4) continue;
    px=keep/b.z;
    vec2 hc=vec2(dir*.14*(1.-k),${HY});
    float dh=length(s-hc)-${HR};
    #ifndef FRONT
      float d=birdD(s,dir,k);
      put(o,SIL,S(d));
      put(o,${hx(0x0c3a50)},S(sdEll(s-vec2(0.,.62),vec2(.66,.54)))*S(-dh-.02));
      float sc=abs(length(vec2(fract(s.x/.36+.5*step(.5,fract(s.y/.5)))-.5,fract(s.y/.25)-.75)*vec2(.36,.25))-.1)-.018;
      put(o,${hx(0x15566e)},S(sc)*S(sdEll(s-vec2(0.,.56),vec2(.5,.36))));
      float wg=abs(length(vec2(abs(s.x)-.25,s.y-.95))-.72)-.022;
      put(o,${hx(0x15566e)},S(wg)*step(.6,abs(s.x))*step(s.y,1.)*S(d+.06));
      put(o,RIM,S(d)*(1.-S(birdD(s+vec2(-.06,.07),dir,k)))*.95);
      put(o,BEAK,S(length(vec2(abs(s.x)-.34,s.y-.01))-.12)); put(o,SIL,Ln(length(vec2(abs(s.x)-.34,s.y-.01))-.12,.02));
      // The shut lid, seen only while the eye is closed.
      float lid=length(s-hc-vec2(0.,.75))-.95;
      put(o,${hx(0x2c93ad)},S(dh+.1)*step(.6,k)); put(o,${hx(0x186680)},S(dh+.1)*S(-lid)*step(.6,k));
      put(o,SIL,Ln(lid,.035)*S(dh+.1)*step(.6,k));
      for(int j=0;j<5;j++){float a=(float(j)-2.)*.3; vec2 c=hc+vec2(0.,.75)+.95*vec2(sin(a),-cos(a)); put(o,SIL,S(sdSeg(s,c,c+.16*vec2(sin(a*1.6),-cos(a*1.6)))-.02)*S(dh+.1)*step(.6,k));}
    #else
      // In profile, an ordinary beady eye.
      float be=length(s-hc-vec2(dir*.44,.14));
      put(o,RIM,S(be-.115)*step(k,.3)); put(o,SIL,S(be-.06)*step(k,.3));
      // The rim of the head trims the eye to a ball.
      put(o,SIL,S(abs(dh+.085)-.085)*step(.02,k));
      put(o,RIM,S(abs(dh+.02)-.02)*(1.-S(length(s-hc+vec2(-.06,.07))-${HR}))*step(.02,k));
      // The beak: out to one side in profile, a small kite under the eye once the head has turned.
      float bs=sdTri(s-hc,vec2(dir*.8,.2),vec2(dir*.8,-.16),vec2(dir*(.8+.62*(1.-k)),0.));
      put(o,BEAK,S(bs)*step(k,.97));
      float bf=sdTri(s,vec2(-.24*k,1.14),vec2(.24*k,1.14),vec2(0.,1.14-.5*k));
      put(o,BEAK,S(bf)*step(.03,k)); put(o,${hx(0xd9741a)},S(bf)*step(.03,k)*step(0.,s.x)); put(o,SIL,Ln(bf,.022)*step(.03,k));
    #endif
  }
  px=keep;
  #ifdef FRONT
    // A feather on its way down.
    float fa=u*5.+1.;
    vec2 fq=rot(p-vec2(.3+.07*sin(fa),.93-.42*u-.03*cos(fa*2.)),.5+.9*sin(fa));
    float fd=sdEll(fq,vec2(.018,.07));
    put(o,SIL,S(fd)); put(o,SIL,Ln(fq.x,.003)*step(abs(fq.y+.02),.1)); put(o,RIM,Ln(fq.x,.002)*S(fd+.005));
  #endif`;
  const g=layers(fns,body,{uB:{value:B.map(b=>new T.Vector4(b.x,b.y,b.r,b.dir))}});
  const hues=[.02,.14,.9,.3,.07,.6,.78,.12,.0];
  const KIND=[6,5,7,4,0,7,3,2,6];   // an eye for a pupil, star, three, keyhole, round (the one that blinks), three, double, goat, an eye
  const eyes=B.map((b,i)=>{const e=iris(round(eye('thing')),.64); e.set({seed:11+i*5.1,hue:hues[i],glow:.7,kind:KIND[i],veins:1.6}); g.add(e); return e;});
  return {g,update(u,look) {
    const k=back(.066,.118,u,1.8);   // two frames of ordinary birds, then every head comes round
    g.u.uU.value=u; g.u.uA.value.x=k;
    eyes.forEach((e,i)=>{
      const b=B[i], late=i===4?1-ss(.335,.362,u)*(1-ss(.487,.53,u)):1;   // the one in the middle blinks late: shut for four frames
      e.position.set(b.x+b.dir*(1-k)*.6*b.r,b.y+HY*b.r,.01); e.scale.set(2*HR*b.r*Math.max(k,.001),2*HR*b.r,1);
      const a=aim(e);
      e.set({open:late,exist:k>.02?1:0,gx:mix(b.dir*.8,a[0],k),gy:a[1],pupil:mix(.5,KIND[i]?.46:.2,ss(.12,.19,u))});
    });
    look.bloom=.45; look.posterize=.12;
    return {x:-.12*settle(u,.018,30)+.015*u,y:0,zoom:1+.03*u,roll:-.05};
  }};
}

// ───────────────────────── 3 · AMBER · the vending machine ─────────────────────────
function vending() {
  const ROWS=[.715,.49,.265], XS=[-2,-1,0,1,2].map(i=>i*.158), rnd=rng(31);
  const fns=`
  vec3 canC(float h){h=floor(h*5.);return h<1.?${hx(0xd81e3a)}:h<2.?${hx(0x0f8f8a)}:h<3.?${hx(0xe8358a)}:h<4.?${hx(0x2a3fd0)}:${hx(0x6a2fd8)};}
  // A moth in units of its own size; f folds the wings.
  float mothD(vec2 m,float f){
    vec2 a=vec2(abs(m.x),m.y);
    float d=sdEll(rot(a-vec2(.52*f,.3),.45),vec2(.56*f+.05,.3));
    d=min(d,sdEll(a-vec2(.36*f,-.3),vec2(.32*f+.04,.27)));
    d=min(d,sdEll(m,vec2(.11,.46)));
    return min(d,sdSeg(a,vec2(.03,.44),vec2(.24,.86))-.014);
  }
  // It keeps flying up at the strip light and bumping off the glass.
  vec2 mothP(float u){return vec2(.1+.15*sin(u*5.+.6)+.02*sin(u*31.),.77-.1*abs(sin(u*14.+.4)));}`;
  const body=`
  vec3 INK=${hx(0x2a0812)}, AMB=${hx(0xff9d1c)}, AMBD=${hx(0xc4540c)}, CREAM=${hx(0xffe9b8)};
  float dM=sdBox(p-vec2(0.,.02),vec2(.46,.9),.035);
  float dW=sdBox(p-vec2(0.,.5),vec2(.41,.34),.012);
  float d5=sdBox(p-vec2(0.,-.56),vec2(.35,.15),.02);
  vec2 mp=mothP(u); float ma=.45*sin(u*9.+1.), fl=.72+.28*sin(u*55.);
  #ifndef FRONT
    // A brick wall at night, the machine's light on it in flat bands.
    float rw=floor(p.y/.1);
    float jd=min((.5-abs(fract((p.x+mod(rw,2.)*.13)/.26)-.5))*.26,(.5-abs(fract(p.y/.1)-.5))*.1);
    put(o,mix(${hx(0x2e0d3a)},${hx(0x47174d)},smoothstep(.004+px,.004-px,jd)),1.);
    put(o,${hx(0x56163f)},S(dM-.3)*.6); put(o,${hx(0x8a2a36)},S(dM-.17)*.6); put(o,${hx(0xc65222)},S(dM-.07)*.75);
    // A drainpipe and a sagging cable on the wall.
    float pd=min(abs(p.x+.535)-.016,max(abs(p.x+.535)-.026,abs(fract(p.y/.5)-.5)*.5-.012));
    put(o,${hx(0x6a1e46)},S(pd)); put(o,${hx(0xb84a3a)},S(pd)*step(p.x,-.543)); put(o,INK,Ln(pd,.003));
    put(o,INK,Ln(p.y-(1.02-.25*(p.x+.56)+.5*(p.x+.56)*(p.x-.3)),.004)*step(p.x,.3));
    // Wet ground with the machine broken up in it.
    float gnd=step(p.y,-.9);
    put(o,${hx(0x1d0828)},gnd);
    float pool=sdEll(p-vec2(0.,-.93),vec2(.62,.1));
    put(o,${hx(0x56163f)},gnd*S(pool-.05)); put(o,${hx(0x9c3326)},gnd*S(pool)); put(o,${hx(0xe8771c)},gnd*S(pool+.035));
    put(o,INK,Ln(p.y+.9,.004));
    // The machine.
    put(o,AMB,S(dM)); put(o,AMBD,S(dM)*S(.428-abs(p.x))); put(o,${hx(0xffd27a)},S(dM)*Ln(p.x+.44,.004));
    float df=sdBox(p-vec2(0.,.878),vec2(.41,.026),.01);
    put(o,CREAM,S(df)); put(o,${hx(0xe63946)},S(df)*step(.5,fract((p.x+p.y*.6)*9.))); put(o,INK,Ln(df,.004));
    // The lit window, three shelves of cans, a button under each.
    put(o,${hx(0xfff3bf)}*1.12,S(dW));
    put(o,${hx(0xffd27a)},S(dW)*step(.79,p.y));
    for(int j=0;j<3;j++){
      float ry=.715-.225*float(j);
      put(o,${hx(0xffb53d)},S(dW)*S(abs(p.y-(ry-.085))-.027));
      put(o,INK,S(dW)*Ln(p.y-(ry-.058),.0025));
      float ci=clamp(floor(p.x/.158+.5),-2.,2.); vec2 cp=vec2(p.x-ci*.158,p.y-(ry+.025));
      float dc=sdBox(cp,vec2(.062,.082),.02);
      vec3 cc=canC(h21(vec2(ci+3.,float(j)+1.)*1.37+.5));
      cc=mix(cc,cc*.5,step(.035,cp.x)); cc=mix(cc,${hx(0xfff7e0)},step(.068,abs(cp.y)));
      put(o,${hx(0xe89a2a)},S(sdBox(cp-vec2(.012,-.01),vec2(.062,.082),.02))*.6);
      put(o,cc,S(dc)); put(o,INK,Ln(dc,.004));
      float dbt=sdBox(vec2(cp.x,p.y-(ry-.085)),vec2(.043,.02),.02);
      put(o,CREAM,S(dbt)); put(o,INK,Ln(dbt,.003));
    }
    put(o,vec3(2.2,2.,1.5),S(sdBox(p-vec2(0.,.826),vec2(.39,.006),.006)));
    put(o,INK,Ln(dW,.006));
    // The moth's shadow on the glass.
    put(o,${hx(0xe89a2a)},S(dW)*S(mothD(rot(p-mp-vec2(.025,-.03),ma)/.145,fl)*.145)*.55);
    // Money panel: a note slot, a column of lamps, a coin slot.
    float d1=sdBox(p-vec2(-.2,-.06),vec2(.17,.085),.02), d2=sdBox(p-vec2(.27,-.07),vec2(.075,.13),.02), d3=sdBox(p-vec2(.085,-.07),vec2(.045,.13),.02);
    put(o,CREAM,S(min(d1,d2))); put(o,${hx(0x8c2f0c)},S(d3)); put(o,INK,Ln(min(min(d1,d2),d3),.004));
    put(o,INK,S(dM)*Ln(p.y-.135,.003)); put(o,INK,S(dM)*Ln(p.y+.33,.003)); put(o,INK,S(dM)*Ln(p.y+.775,.003));
    put(o,CREAM,S(dM)*S(abs(p.y+.275)-.012)*S(abs(p.x)-.4)); put(o,${hx(0xe63946)},S(dM)*S(abs(p.y+.275)-.012)*S(abs(p.x)-.4)*step(.5,fract(p.x*14.)));
    float dk=length(p-vec2(.36,-.275))-.024;
    put(o,AMB,S(dk-.012)); put(o,${hx(0xffe9b8)},S(dk)); put(o,INK,Ln(dk,.003)); put(o,INK,S(sdBox(p-vec2(.36,-.275),vec2(.003,.012),0.)));
    // The hatch the cans drop into.
    float dh=sdBox(p-vec2(0.,-.56),vec2(.39,.19),.03);
    put(o,AMBD,S(dh)); put(o,INK,Ln(dh,.004));
    put(o,mix(${hx(0x5a1420)},${hx(0x2e0a1c)},smoothstep(-.7,-.45,p.y)),S(d5)); put(o,INK,Ln(d5,.005));
    // Vents in the kick plate.
    for(int i=0;i<3;i++) put(o,AMBD,S(sdBox(p-vec2(0.,-.8-.026*float(i)),vec2(.3,.006),.006)));
    put(o,INK,Ln(dM,.008));
  #else
    // Glass: two slanted glints over the cans, the flap's edge and a glint over the hatch.
    put(o,vec3(1.,.97,.85),S(dW+.012)*(S(abs(p.x+p.y*.45-.02)-.05)+S(abs(p.x+p.y*.45-.17)-.014))*.17);
    put(o,AMBD,S(d5)*step(-.445,p.y)); put(o,INK,S(d5)*Ln(p.y+.445,.003));
    put(o,vec3(1.,.9,.7),S(d5+.01)*S(abs(p.x+p.y*.45+.47)-.03)*.14);
    // The moth.
    vec2 m=rot(p-mp,ma)/.14; float dmo=mothD(m,fl)*.14, sp=length(vec2(abs(m.x)-.56*fl,m.y-.34));
    put(o,${hx(0x5a1a16)},S(dmo)); put(o,INK,S(dmo)*(1.-S(dmo+.014)));
    put(o,${hx(0xffb53d)},S(dmo+.012)*S((sp-.15)*.14)); put(o,INK,S(dmo)*S((sp-.07)*.14));
    put(o,INK,S(sdEll(m,vec2(.12,.46))*.14));
  #endif`;
  const g=layers(fns,body);
  // Cans, buttons and the lamp column are one crowd; they roam, then find the lens row by row.
  const list=[], HUES=[.0,.96,.08,.52,.83,.33,.58,.12];
  const add=(x,y,size,lock,o={})=>list.push({matrix:new T.Matrix4().makeScale(size,size,1).setPosition(x,y,.01),open:20,lock,
    seed:rnd()*60,hue:HUES[Math.floor(rnd()*HUES.length)]+(rnd()-.5)*.04,kind:[0,0,0,0,0,0,1,1,3,6][Math.floor(rnd()*10)],pupil:.36+.1*rnd(),glow:.45+.4*rnd(),rest:.95+.15*rnd(),...o});
  ROWS.forEach((ry,j)=>XS.forEach((x,i)=>{
    const lock=T0[2]+.02+.02*j+.006*Math.abs(i-2);
    add(x,ry+.025,.118,lock); add(x,ry-.085,.074,lock+.012,{glow:.9});
  }));
  [.02,-.07,-.16].forEach((y,i)=>add(.085,y,.072,T0[2]+.08+.01*i,{glow:1.2,hue:[.0,.1,.4][i],kind:0}));
  const c=crowd(list); g.add(c);
  // The note slot (a bar pupil), the coin slot (the same, stood on end) and the big one behind the hatch flap.
  const note=eye('thing'), coin=eye('thing'), hatch=eye('thing');
  note.position.set(-.2,-.06,.01); note.scale.setScalar(.27); note.set({seed:5,hue:.06,kind:2,glow:.5,open:1});
  coin.position.set(.27,-.07,.01); coin.scale.setScalar(.2); coin.rotation.z=Math.PI/2; coin.set({seed:9,hue:.13,kind:2,glow:.6,open:1});
  hatch.position.set(0,-.575,.01); hatch.scale.setScalar(.62); hatch.set({seed:2,hue:.09,kind:0,glow:.8,veins:2.2});
  g.add(note,coin,hatch);
  return {g,update(u,look) {
    g.u.uU.value=u;
    c.u.uT.value=T0[2]+u; c.u.uTarget.value.set(0,0,D); c.u.uConstrict.value=ss(.1,.17,u);
    findLens(note,u,.06,[.6,-.25]); findLens(coin,u,.08,[-.3,.5]);
    // The scare: the slot stays shut until the buttons have found us, then its eye rolls up from below, dead ahead.
    hatch.set({open:mix(.05,.9,back(.14,.21,u,2.8))}); findLens(hatch,u,.165,[-.45,-.8],[.5,.17],.065,[0,.03]);
    look.bloom=.8; look.tint=[1.04,1,.93];
    return {x:0,y:0,zoom:.92*(1-.22*settle(u,.022,38))*(1+.035*u),roll:0};
  }};
}

// ───────────────────────── 4 · VIOLET · the cat ─────────────────────────
function cat() {
  const fns=`
  float catHead(vec2 p,float yw,vec2 hc){
    float h=smin(sdEll(p-hc,vec2(.225,.185+.012*yw)),sdEll(p-hc-vec2(0.,-.1-.085*yw),vec2(.16+.03*yw,.13+.06*yw)),.06);
    vec2 e=vec2(abs(p.x-hc.x),p.y-hc.y);
    h=min(h,sdTri(e,vec2(.06,.13),vec2(.205,.05),vec2(.2+.045*yw,.33-.04*yw))-.006);
    return min(h,sdTri(e,vec2(.17,0.),vec2(.18,-.09),vec2(.275,-.075)));
  }
  float flick(float x){return step(0.,x)*1.7*sin(x*42.)*exp(-x*13.);}
  float ss01(float x){x=clamp(x/.35,0.,1.);return x*x*(3.-2.*x);}
  float tailD(vec2 p,float u){
    // A slow sway, and two whip-cracks of the tip while the eyes hold.
    float fk=.2*sin(u*7.)+flick(u-.22)+flick(u-.44);
    vec2 a=vec2(.17,-.45),b=vec2(.47,-.56),c=vec2(.42+.085*fk,-.2);
    vec2 d1=sdCurve(p,a,b,c), d2=sdCurve(p,c,c+vec2(.02+.06*fk,.11),c+vec2(-.1-.07*fk,.14+.03*fk));
    return min(d1.x-.036,d2.x-.036*(1.-.6*d2.y));
  }
  float catD(vec2 p,float yw,vec2 hc,float u){
    float b=smin(sdEll(p-vec2(0.,-.35),vec2(.26,.19)),sdEll(p-vec2(-.01,-.13),vec2(.15,.25)),.1);
    b=min(b,sdEll(vec2(abs(p.x+.02)-.07,p.y+.5),vec2(.055,.035)));
    float fz=abs(fract(p.y/.05)-.5)*.05; b=min(b,max(abs(p.x+.01)-.165-fz*.7,abs(p.y+.12)-.1));
    return min(min(b,catHead(p,yw,hc)),tailD(p,u));
  }`;
  const body=`
  vec3 CAT=${hx(0x0d0524)}, RIM=${hx(0xd2bfff)}, MOON=${hx(0xf6f1ff)}, MSH=${hx(0xd6c8fb)};
  float yw=uA.x; vec2 hc=vec2(-.02,.14+.03*yw), mo=hc+vec2(0.,-.12-.075*yw); float rm=.15*yw;
  vec2 mc=vec2(.03,.36); float dMoon=length(p-mc)-.6;
  #ifndef FRONT
    float gy=p.y*.5+.5;
    put(o,mix(${hx(0x7d3cf0)},${hx(0x1b0a5a)},smoothstep(.2,1.,gy)),1.);
    // Stars that twinkle.
    vec2 sg=p/.16, si=floor(sg), sf=fract(sg)-.5-(vec2(h21(si),h21(si+9.))-.5)*.6; float sh=h21(si+3.);
    float tw=.55+.45*sin(u*20.+sh*40.), e=px/.16;
    float st=abs(sf.x)*abs(sf.y)*40.+dot(sf,sf)*3.-.03*tw;
    put(o,${hx(0xf0e8ff)},smoothstep(e*.6,-e*.6,st)*step(.5,sh)*step(.26,dMoon));
    // The moon: two flat rings of glow, a pale disc, seas, a shaded limb.
    put(o,${hx(0x9a6cff)},S(dMoon-.22)*.35); put(o,${hx(0xc4a8ff)},S(dMoon-.1)*.5);
    put(o,MOON,S(dMoon));
    float cr=min(min(length(p-mc-vec2(-.27,.27))-.12,length(p-mc-vec2(.22,.34))-.07),min(length(p-mc-vec2(.33,.0))-.1,length(p-mc-vec2(-.4,-.08))-.06));
    cr=min(cr,min(length(p-mc-vec2(.04,.45))-.04,length(p-mc-vec2(-.1,.36))-.03));
    put(o,${hx(0xc4b2f5)},S(cr)*S(dMoon+.02));
    put(o,MSH,S(dMoon)*(1.-S(length(p-mc-vec2(-.04,.045))-.6)));
    // Thin clouds sliding across it.
    float cl=min(sdEll(p-vec2(-.3+.14*u,.0),vec2(.5,.024)),min(sdEll(p-vec2(.4-.1*u,-.13),vec2(.42,.03)),sdEll(p-vec2(.25+.08*u,.7),vec2(.4,.02))));
    put(o,${hx(0x6a3bd8)},S(cl)); put(o,${hx(0xa98bff)},S(cl)*(1.-S(cl+.006)));
    // The wall: a row of round ridge tiles on a cap, blocks below.
    float sc=length(vec2((fract(p.x/.15)-.5)*.15,p.y+.5))-.068;
    vec3 CAP=${hx(0x4a2cb0)};
    put(o,CAP,S(sc)*step(-.5,p.y)); put(o,RIM,S(sc)*(1.-S(sc+.008))*step(-.5,p.y));
    put(o,CAP,step(p.y,-.5)); put(o,${hx(0x2f1880)},step(p.y,-.535));
    float rw=floor((p.y+.58)/.12);
    float jd=min((.5-abs(fract((p.x+mod(rw,2.)*.16)/.32)-.5))*.32,(.5-abs(fract((p.y+.58)/.12)-.5))*.12);
    put(o,mix(${hx(0x170a40)},${hx(0x2b1670)},smoothstep(.004+px,.004-px,jd)),step(p.y,-.58));
    put(o,CAT,Ln(p.y+.58,.004));
    // The cat, backlit: a rim of moonlight all round it.
    float d=catD(p,yw,hc,u);
    put(o,CAT,S(d));
    put(o,RIM,S(d)*(1.-S(d+.011))*smoothstep(-.56,-.38,p.y));
    float lg=min(sdCurve(vec2(abs(p.x+.02),p.y),vec2(.085,-.22),vec2(.05,-.36),vec2(.068,-.475)).x,sdSeg(p,vec2(-.02,-.3),vec2(-.02,-.475)));
    for(int i=0;i<2;i++) lg=min(lg,sdSeg(vec2(abs(abs(p.x+.02)-.045)-.012,p.y),vec2(0.,-.5),vec2(0.,-.482)));
    put(o,${hx(0x4a2aa0)},S(d+.015)*S(lg-.0032));
    float fur=sdCurve(vec2(abs(p.x+.02),p.y),vec2(0.,-.17),vec2(.03,-.12),vec2(.06,-.13)).x;
    put(o,${hx(0x4a2aa0)},S(fur-.003)*step(.3,yw));
    put(o,${hx(0x4f2ea8)},S(d+.02)*Ln(length(vec2(abs(p.x+.02)-.2,p.y+.37))-.13,.004)*step(.14,abs(p.x+.02))*step(-.5,p.y));
    vec2 ee=vec2(abs(p.x-hc.x),p.y-hc.y);
    put(o,${hx(0x6a2a8a)},S(sdTri(ee,vec2(.1,.14),vec2(.18,.1),vec2(.19+.04*yw,.27-.035*yw))));
    put(o,${hx(0xff7ab0)},S(sdTri(p-hc,vec2(-.022,.03),vec2(.022,.03),vec2(0.,.008))));
    // Whiskers, and the wet edge of the mouth.
    for(int i=0;i<3;i++){
      float f=float(i)-1.;
      put(o,CAT,Ln(sdSeg(ee,vec2(.12,-.05+.012*f),vec2(.36,-.03+.07*f-.02*yw)),.0028));
    }
    put(o,${hx(0x7a1c5c)},S(length(p-mo)-rm-.02)*step(.04,yw));
  #else
    // Four fangs over the eye in its mouth.
    float dmo=length(p-mo)-rm;
    put(o,${hx(0x7a1c5c)},S(abs(dmo-.006)-.016)*step(.04,yw)); put(o,${hx(0xff7ab0)},Ln(dmo+.008,.003)*step(.04,yw)*step(p.y,mo.y));
    float top=mo.y+rm*.9, bot=mo.y-rm*.92, sx=abs(p.x-mo.x);
    float fg=min(sdTri(vec2(sx,p.y),vec2(.04,top+.014),vec2(.1,top-.03),vec2(.066,top-.1*yw)),
                 sdTri(vec2(sx,p.y),vec2(.03,bot-.012),vec2(.082,bot+.022),vec2(.052,bot+.062*yw)));
    put(o,${hx(0xfff8ff)},S(fg)*step(.3,yw)); put(o,CAT,Ln(fg,.004)*step(.3,yw));
    // Wet: a shine low on the ball, strings of spit between the fangs, and a thread of drool that stretches.
    float wetK=step(.9,yw);
    put(o,${hx(0xfff8ff)},S(abs(dmo+.03)-.006)*smoothstep(-.35,-.6,(p.y-mo.y)/max(rm,.01))*smoothstep(.75,.5,abs(p.x-mo.x)/max(rm,.01))*wetK*.85);
    vec2 sa=vec2(mo.x+.066,top-.1*yw), sb=vec2(mo.x+.052,bot+.062*yw);
    put(o,${hx(0xfff8ff)},S(sdCurve(p,sa,mix(sa,sb,.5)+vec2(.012+.006*sin(u*9.),0.),sb).x-.0025)*wetK*.9);
    vec2 sc=vec2(mo.x-.066,top-.1*yw), sd=vec2(mo.x-.052,bot+.062*yw);
    put(o,${hx(0xfff8ff)},S(sdCurve(p,sc,mix(sc,sd,.5)-vec2(.018+.007*sin(u*7.+2.),0.),sd).x-.002)*wetK*.8);
    float dl=.05+.045*ss01(u-.2)+.006*sin(u*11.);
    vec2 da=vec2(mo.x-.022,mo.y-rm-.012), db=da-vec2(.004*sin(u*8.),dl);
    put(o,${hx(0xf2e6ff)},max(S(sdSeg(p,da,db)-.0028),S(length(p-db)-.0085-.002*sin(u*11.)))*wetK*.95);
  #endif`;
  const g=layers(fns,body);
  const own=[-1,1].map((s,i)=>{const e=eye('thing'); e.scale.setScalar(.125); e.rotation.z=s*.3; e.set({seed:4+i*9,hue:.15,kind:1,glow:1.3}); g.add(e); return e;});
  const mouth=round(eye('thing')); mouth.set({seed:21,hue:.94,kind:0,glow:.6,open:1,veins:2.6,wet:1,tear:.8}); g.add(mouth);
  return {g,update(u,look) {
    const yw=back(.06,.2,u,2.6), hy=.14+.03*yw;
    g.u.uU.value=u; g.u.uA.value.x=yw;
    own.forEach((e,i)=>{
      const s=i?1:-1; e.position.set(-.02+s*.098,hy+.07,.01);
      e.set({open:(.04+.96*back(.03,.1,u))*(1-.3*clamp01(yw))}); findLens(e,u,.07,[s*.5,-.4],[.5,.26]);   // they narrow as it yawns
    });
    mouth.position.set(-.02,hy-.12-.075*yw,.01); mouth.scale.setScalar(Math.max(.001,2*.158*yw));
    mouth.set({exist:yw>.03?1:0}); findLens(mouth,u,.13,[.3,.95]);
    look.bloom=.7; look.posterize=.1;
    return {x:0,y:.1+.5*settle(u,.022,34),zoom:1.08*(1+.05*u),roll:0};
  }};
}

export async function build(ctx) {
  const root=new T.Group(), pics=[traffic(),birds(),vending(),cat()];
  pics.forEach(p=>root.add(p.g));
  return {root, update(t,shot,camera) {
    const i=t<T0[1]?0:t<T0[2]?1:t<T0[3]?2:3, u=Math.max(0,t-T0[i]);
    pics.forEach((p,j)=>p.g.visible=j===i);
    const v=pics[i].update(u,ctx.look);
    camera.fov=2*Math.atan(1/(10*v.zoom))*180/Math.PI;
    camera.position.set(v.x,v.y,10); camera.up.set(Math.sin(v.roll),Math.cos(v.roll),0); camera.lookAt(v.x,v.y,0);
    ctx.look.ink=0; ctx.look.bg=[.02,.005,.04];
  }};
}
