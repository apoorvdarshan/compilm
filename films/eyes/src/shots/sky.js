import * as T from 'three';
import {lib} from '../kit/glsl.js';
import {rig} from '../kit/toon.js';
import {crowd} from '../kit/eye.js';
import {girl} from '../kit/girl.js';
import {rng,place} from '../kit/scatter.js';
import {beats as B} from '../story.js';

// SKY (29.2–36.2). She stands at the top of a stairway street; we are low
// behind her and tilt up. The sky is a real dome built in shells: the painted
// gradient, the eyes that sit behind the cloud, the moon, a cloud deck, the
// eyes in front. Each shell is drawn far away (so it sits behind the town) but
// slides as if it were much nearer, so the layers move against each other when
// the camera cranes. A seam tears across the stars; a wave of eyes bursts out
// along it, comes in from the edges of the sky and closes on the moon, the giants
// opening one by one round it. The moon splits open last, finds her, and its pupil
// snaps to a pin: we drop in low behind her, and its stare is a cone of light on her.
//   node render.mjs --shot=sky --t=29.2,30.0,31.4,33.2,34.0,35.1 --scale=.5 --samples=2 --sheet --out=out/sky/a

const RAD=Math.PI/180, V=(x,y,z)=>new T.Vector3(x,y,z);
const sat=x=>Math.min(1,Math.max(0,x)), ss=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k);};
const E={lin:k=>k, io:k=>k*k*(3-2*k), out:k=>1-(1-k)**3, in:k=>k*k*k, snap:k=>1-(1-k)**5,
  back:k=>{k-=1;return 1+k*k*(2.9*k+1.9);}, whip:k=>k<.5?16*k**5:1-((2-2*k)**5)/2};
// A value over time from keys [time, value, ease into this key].
const track=keys=>t=>{
  if(t<=keys[0][0]) return keys[0][1];
  for(let i=1;i<keys.length;i++) if(t<keys[i][0]){
    const [t0,v0]=keys[i-1],[t1,v1,e='io']=keys[i]; return v0+(v1-v0)*E[e]((t-t0)/(t1-t0));
  }
  return keys.at(-1)[1];
};
// A direction from a compass angle (0 = straight ahead, down -z; + = right) and a height, in degrees.
const dir=(az,el)=>V(Math.sin(az*RAD)*Math.cos(el*RAD),Math.sin(el*RAD),-Math.cos(az*RAD)*Math.cos(el*RAD));
const wob=(t,f,s)=>Math.sin(t*f+s)*.6+Math.sin(t*f*1.73+s*2.1)*.4;

const C0=V(0,.5,3.4);                         // where the shells line up: the camera's resting place
const SEAM=31, POLE=V(0,Math.cos(SEAM*RAD),Math.sin(SEAM*RAD)), S0=dir(0,SEAM);
const MOON=dir(0,52), MOON_R=13*RAD;
const R={sky:380,far:300,moon:290,cloud:280,near:262}, RV={far:170,moon:900,cloud:32,near:100};
const AMAX=1.15, T0=B.domeStart, DUR=B.domeEnd-B.domeStart;
// A place on the frame at its widest (x across, y up, both -1…1), as a direction in the sky.
const PF=45.5*RAD, aim=(x,y)=>V(x*.577,Math.sin(PF)+y*1.025*Math.cos(PF),-Math.cos(PF)+y*1.025*Math.sin(PF)).normalize();
// The giants: place on the frame, width in degrees, roll, hue, pupil kind, when it opens, how long it takes.
// They open one after another round the moon, each slower than the last; the widest, straight above the moon, last.
const BIG=[[-.2,-.38,20,.05,.0,0,30.95,.45],[.3,-.3,11,.3,.76,2,31.2,.4],[.62,.1,11,-.42,.33,7,31.5,.5],[.46,.55,17,-.3,.1,1,31.8,.6],
  [.5,.93,15,-.12,.9,5,32.05,.5],[-.66,.97,14,.2,.14,3,32.2,.5],[-.63,.48,13,.45,.52,4,32.35,.6],[-.2,.7,24,.1,.6,6,32.5,.8]];
// How a giant opens over its own time (0…1): a peek, nearly shut again, then a slow heavy lift that goes a little too far.
const slowOpen=x=>{ if(x<=0) return 0; if(x>=1) return 1; if(x<.22) return .04*x/.22+.15*Math.sin(Math.PI*x/.22);
  const k=(x-.22)/.78; return .04+.96*(k*k*(3-2*k)+.08*Math.sin(Math.PI*k)*k); };
// The wave. It bursts out along the tear, then comes in from the edges of the sky and closes on the moon;
// the eyes that hug the moon wait, and go last, running up round its rim from the bottom.
const WV={up:2.3,along:.33,rim:.36,close:.86,ring:1.36,fuse0:1.0,fuse1:1.12};
// The grade laid over the open sky in the same three places: what the eyes and cloud are multiplied by.
const TINT=[[30.6,[1,.36,.62],[1,.3,.72],[.5,.22,1]],[32.2,[1,.34,.5],[1,.27,.66],[.46,.18,.95]],[33.4,[1,.32,.44],[.9,.24,.6],[.4,.15,.85]],
  [34.3,[.95,.2,.3],[.5,.1,.42],[.16,.05,.45]],[34.97,[.95,.17,.25],[.45,.08,.36],[.13,.04,.4]],
  [35.0,[.5,.01,.03],[.05,0,.05],[.02,0,.05]],[35.11,[.5,.01,.03],[.05,0,.05],[.02,0,.05]],[35.17,[.92,.04,.05],[.5,.02,.2],[.1,.02,.4]]];
// The sky's three colours once it is hot (by the seam, round the moon, overhead), keyed over the shot.
const SKYC=[[30.6,[1,.26,.64],[.84,.06,.56],[.46,.07,.72]],[32.2,[1,.3,.56],[.86,.05,.5],[.44,.05,.64]],[33.4,[1,.28,.5],[.8,.04,.46],[.4,.04,.6]],
  [34.3,[.95,.12,.3],[.5,.02,.33],[.2,.03,.42]],[34.97,[.96,.1,.24],[.46,.02,.27],[.16,.02,.36]],
  [35.0,[.75,0,.03],[.04,0,.05],[.015,0,.04]],[35.11,[.75,0,.03],[.04,0,.05],[.015,0,.04]],[35.17,[1,.03,.05],[.5,0,.1],[.07,0,.22]]];

const BOW=.6;
const reachG=`
float reach(vec3 d){
  float ph=atan(d.x,dot(d,uS0)), a=asin(clamp(dot(d,uP),-1.,1.))-BOW*(1.-cos(ph));
  return min(length(vec2(a*${WV.up.toFixed(2)},ph*${WV.along.toFixed(2)})),${WV.rim.toFixed(2)}+(1.-acos(clamp(dot(d,uMoon),-1.,1.)))*${WV.close.toFixed(2)});
}`;
const shared=`
#define BOW ${BOW.toFixed(2)}
vec2 cloudBoth(vec3 d,float t){
  vec2 uv=d.xz/(max(d.y,0.)+.24)+vec2(.013,-.021)*t;
  vec2 q=uv*4.1+11.;                                       // rounded lobes on the big masses
  float puff=abs(2.*vn(q)-1.)*.55+abs(2.*vn(q*2.1+3.)-1.)*.3+abs(2.*vn(q*4.3+7.)-1.)*.15;
  float mass=fbm(uv*1.7+vec2(3.1,1.7))*.74;
  return vec2(mass+puff*.3-.005,mass+.125);
}
float cloudField(vec3 d,float t){ return cloudBoth(d,t).x;
}`;
const shellV=`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// The painted sky: gradient, dust stars, the seam, and the colour that spreads from it.
const skyF=`
uniform float uT,uFront,uHeat,uViolet,uSeam,uTip,uSlit,uFlash,uGlow,uLash,uDim;
uniform vec3 uP,uS0,uMoon,uCA,uCB,uCC;
varying vec3 vD;
${lib}
#define BOW ${BOW.toFixed(2)}
${reachG}
void main(){
  vec3 d=normalize(vD);
  float a0=asin(clamp(dot(d,uP),-1.,1.)), ph=atan(d.x,dot(d,uS0));
  a0-=BOW*(1.-cos(ph));                                    // the seam lifts toward its ends, like a closed lid
  float a=a0+.006*(vn(vec2(ph*13.,3.))-.5)+.01*(vn(vec2(ph*3.,9.))-.5)+.0025*(vn(vec2(ph*60.,5.))-.5), ad=abs(a), el=d.y;
  vec3 night=mix(lin(vec3(.12,.5,.9)),lin(vec3(.07,.17,.66)),smoothstep(-.05,.5,el));
  night=mix(night,lin(vec3(.035,.05,.36)),smoothstep(.4,1.,el));
  night+=lin(vec3(.8,.25,.7))*.3*exp(-max(el,0.)*8.);
  float neb=fbm(vec2(ph*1.6,a0*5.)+3.);
  night+=lin(vec3(.3,.42,1.))*.4*smoothstep(.42,.8,neb)*exp(-abs(a0)*3.2);
  night+=lin(vec3(.6,.3,.9))*.25*smoothstep(.5,.85,fbm(d.xz*3.+8.));
  // the tear turns the night violet, outward from the seam
  float vio=uViolet*smoothstep(.2+1.5*uViolet,.0,ad);
  night=mix(night,lin(vec3(.4,.12,.84))*(.6+.8*neb),vio*.9);
  vec2 sg=vec2(ph,a0)*110., id=floor(sg), f=fract(sg)-.5; float h=h21(id);
  float st=smoothstep(.1,.0,length((f-(vec2(h21(id+3.7),h21(id+8.1))-.5)*.7)*vec2(max(cos(a0+BOW*(1.-cos(ph))),.25),1.)))*step(.7,h)*(.35+.65*h21(id+1.3));   // kept round away from the seam
  st*=.7+.3*sin(uT*(2.+5.*h)+h*50.);
  night+=st*mix(vec3(.8,.95,1.),vec3(1.,.7,.95),vio)*1.5;
  // behind the wave: violet for a moment, then the three colours of the hour
  float age=uFront-reach(d), hot=smoothstep(-.02,.15,age)*uHeat;
  vec3 hotC=mix(uCA,uCB,smoothstep(.0,.42,ad)); hotC=mix(hotC,uCC,smoothstep(.36,1.,ad));
  hotC=mix(lin(vec3(.36,.1,.8)),hotC,smoothstep(.03,.42,age));
  hotC+=uCA*.25*smoothstep(.45,.9,fbm(vec2(ph*2.,a0*7.)-uT*.05))*exp(-ad*3.);
  hotC*=.78+.5*fbm(d.xz*2.3+4.);
  hotC*=1.-.5*smoothstep(.5,.24,acos(clamp(dot(d,uMoon),-1.,1.)));                           // a darker pocket round the moon
  vec3 c=mix(night,hotC,hot);
  c+=lin(vec3(1.,.55,.9))*exp(-pow(age/.022,2.))*1.3*uHeat*smoothstep(1.3,1.,uFront);  // the front itself
  // the seam: a ragged bright line, ripped left to right, then a slit of light. It is gone once the dome is open.
  float tip=smoothstep(uTip+.03,uTip-.03,ph)*uSeam;
  float w=.0022+uSlit*pow(max(cos(ph*.96),0.),.7), fw=fwidth(a)*1.5;
  float core=smoothstep(w+fw,w-fw,ad);
  float gl=exp(-ad/(.014+uSlit*1.6))*uGlow+exp(-ad/.17)*uFlash;
  c+=(lin(vec3(1.,.2,.55))*gl+vec3(1.6,1.35,1.5)*core*(1.+uFlash))*tip;
  float lash=0.;                                             // lashes of light under it
  for(int j=-1;j<=1;j++){
    float ci=floor(ph/.05)+float(j), xi=(ci+.5+.5*(h11(ci*1.3)-.5))*.05, len=.035+.05*h11(ci*2.7);
    vec2 b=vec2(xi,0.), e=vec2(xi+(xi*.5+.012*(h11(ci*4.1)-.5))*len/.04,-len), pa=vec2(ph,a)-b, ba=e-b;
    float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    lash=max(lash,smoothstep(.005*(1.-.85*hh)+fw,.0006,length(pa-ba*hh)));
  }
  c+=lin(vec3(1.,.5,.85))*lash*uLash*tip*2.2;
  c+=vec3(1.8,1.4,1.7)*exp(-(pow(ph-uTip,2.)*.5+a*a)/.003)*step(-1.85,uTip)*step(uTip,1.85);
  gl_FragColor=vec4(c*uDim,1.);
}`;

// The cloud deck: flat-toned painted cumulus on a plane overhead, cyan on the
// edges that face the moon, lit from under once the sky is hot. They recoil from
// the seam, and a bank rolls back off each giant like a brow and a lower lid.
const cloudF=`
#define NB ${BIG.length}
uniform float uT,uFront,uHeat,uViolet,uRecoil,uDim,uMoonR;
uniform vec3 uP,uS0,uMoon,uCA,uCB;
uniform vec3 uBigD[NB],uBigX[NB],uTA,uTB,uTC; uniform vec2 uBigS[NB]; uniform float uBigO[NB],uDuo;
varying vec3 vD;
${lib}${shared}${reachG}
void main(){
  vec3 d=normalize(vD);
  if(d.y<.0) discard;
  float a=asin(clamp(dot(d,uP),-1.,1.))-BOW*(1.-cos(atan(d.x,dot(d,uS0)))), ad=abs(a);
  vec3 ds=normalize(d-uP*sign(a)*uRecoil*.2*exp(-ad/.24));
  vec2 cb=cloudBoth(ds,uT); float n0=cb.x, n=n0, cut=0., lid=9.;
  for(int i=0;i<NB;i++){
    float k=dot(d,uBigD[i]); if(k<.5) continue;
    vec3 v=d/k-uBigD[i];
    vec2 e=vec2(dot(v,uBigX[i]),dot(v,cross(uBigX[i],uBigD[i])))/uBigS[i].x;     // eye units: its corners at x = ±1
    if(dot(e,e)>9.) continue;
    float fi=float(i), o=uBigO[i];
    float X=clamp(e.x/1.06,-1.,1.), ax=1.-X*X, nz=fbm(e*2.3+fi*7.3)-.5;
    float sc=.05*abs(sin(e.x*6.5+fi*2.))+.14*nz;                                 // scalloped, like cumulus
    float top=o*.47*pow(ax,.6)+sc, bot=-o*.3*pow(ax,.75)+sc*.7-.02*(1.-o);
    float lens=max(max(e.y-top,bot-e.y),(abs(e.x)-1.04)*.8);                     // under 0 inside the opening
    float bank=smoothstep(1.,.5,length(e/vec2(1.5,1.))+.3*nz);
    cut=max(cut,smoothstep(.03,-.03,lens)*step(.01,o));
    n+=(.03+.23*smoothstep(.0,.5,o))*bank;
    lid=min(lid,lens+(1.-bank)*3.+(1.-smoothstep(.0,.3,o))*3.);
  }
  float md=acos(clamp(dot(d,uMoon),-1.,1.))/uMoonR;
  n-=.3*smoothstep(1.6,1.05,md+.4*(fbm(d.xz*7.)-.5));
  n-=.4*uRecoil*smoothstep(.09,.0,ad);
  float age=uFront-reach(d), hot=smoothstep(-.05,.2,age)*uHeat;
  float th=.5+.05*hot, m=smoothstep(th,th+.014,n)*(1.-cut)*smoothstep(.0,.22,d.y);
  if(m<.004) discard;
  float thick=n-th, mass=cb.y+(n-n0)*.4-th;
  vec3 Lm=normalize(uMoon-d*dot(uMoon,d));
  float lit=n0-cloudField(normalize(ds+Lm*.03),uT);                          // falls away toward the moon: a lit edge
  float under=n0-cloudField(normalize(ds-uP*sign(a)*.03),uT);                // and the side that faces the seam
  float tone=mass-1.3*lit+.9*under*hot;
  float s1=smoothstep(.04,.05,tone), s2=smoothstep(.095,.105,tone);
  float vio=uViolet*smoothstep(.2+1.5*uViolet,.0,ad);
  vec3 B1=mix(lin(vec3(.2,.36,.88)),lin(vec3(.52,.3,.95)),vio), B2=mix(lin(vec3(.1,.17,.62)),lin(vec3(.3,.12,.7)),vio), B3=mix(lin(vec3(.06,.09,.42)),lin(vec3(.16,.06,.46)),vio);
  // after the pin the shadows of the cloud go violet-black: the grade will multiply them, so they are written over it
  vec3 gT=mix(uTA,uTB,smoothstep(.0,.34,ad)); gT=mix(gT,uTC,smoothstep(.4,.95,ad));
  vec3 deep=vec3(.05,.004,.15)/max(gT,vec3(.02));
  vec3 H1=mix(uCA,uCB,.55)*.95+.02, H2=uCB*.5+vec3(.012,0.,.03), H3=mix(uCB*.2+vec3(.014,0.,.04),deep,uDuo);
  vec3 body=mix(mix(B1,B2,s1),B3,s2), hotB=mix(mix(H1,H2,s1),H3,s2);
  float lw=smoothstep(.52,.36,lid);                                           // the rolls of a giant's lids
  if(lw>0.){
    float r1=smoothstep(.15,.17,lid), r2=smoothstep(.32,.34,lid);
    float crease=1.-.4*max(smoothstep(.014,.0,abs(lid-.16)),smoothstep(.014,.0,abs(lid-.33)));
    body=mix(body,mix(mix(B1,B2,r1),B3,r2)*crease,lw);
    hotB=mix(hotB,mix(mix(H2*1.9,mix(H2*1.05,deep*2.1,uDuo),r1),H3*1.25,r2)*crease,lw);
  }
  body=mix(body,hotB,hot);
  float thin=1.-smoothstep(.02,.05,thick);
  float rimM=max(smoothstep(.006,.02,lit)*thin,.5*(1.-smoothstep(.0,.012,thick)));
  float rimS=smoothstep(.004,.02,under)*(1.-smoothstep(.04,.09,thick))*hot;
  vec3 c=mix(body,mix(mix(lin(vec3(.5,.95,1.)),lin(vec3(.95,.7,1.)),vio),uCA*.9+.25,hot*.6),rimM*.9);
  c=mix(c,uCA*1.2+.12,rimS*.9);
  c=mix(c,mix(lin(vec3(.6,.97,1.)),uCA*1.25+.2,hot),smoothstep(.06,.035,lid)*lw);   // the wet, lit edge of the lid
  c+=lin(vec3(1.,.5,.85))*exp(-pow(age/.04,2.))*.8*uHeat;                    // the front washes over them
  c=mix(c,c+lin(vec3(.2,.5,.8))*.25,smoothstep(.3,.0,d.y)*(1.-hot));          // haze low down
  gl_FragColor=vec4(c*m*uDim,m);
}`;

// Haze on the horizon, in front of the eyes, so she stands dark against light.
const hazeF=`
uniform float uHeat,uViolet,uT,uDim; uniform vec3 uCA;
varying vec3 vD;
${lib}
void main(){
  vec3 d=normalize(vD);
  float a=exp(-max(d.y-.16,0.)/.075)*(.7+.6*fbm(vec2(atan(d.x,-d.z)*5.+uT*.02,d.y*26.)));
  vec3 c=mix(mix(lin(vec3(.25,.62,1.)),lin(vec3(.62,.36,1.)),uViolet)*.5,uCA*.9+.03,uHeat);
  a=clamp(a*mix(.5,.7,uHeat)*uDim,0.,.92);
  gl_FragColor=vec4(c*a,a);
}`;

// A grade over the open sky (not the moon, not the town): once the wave has passed, everything
// behind this shell is multiplied toward the colour of the hour, so the eyes swing with the sky.
const tintF=`
uniform float uFront,uHeat,uMoonR;
uniform vec3 uP,uS0,uMoon,uTA,uTB,uTC;
varying vec3 vD;
#define BOW ${BOW.toFixed(2)}
${reachG}
void main(){
  vec3 d=normalize(vD);
  float ad=abs(asin(clamp(dot(d,uP),-1.,1.))-BOW*(1.-cos(atan(d.x,dot(d,uS0))))), age=uFront-reach(d);
  vec3 tint=mix(uTA,uTB,smoothstep(.0,.34,ad)); tint=mix(tint,uTC,smoothstep(.4,.95,ad));
  tint=mix(vec3(.74,.52,1.),tint,smoothstep(.05,.6,age));                    // violet first, just behind the wave
  float md=acos(clamp(dot(d,uMoon),-1.,1.))/uMoonR;
  gl_FragColor=vec4(mix(vec3(1.),tint,smoothstep(-.02,.2,age)*uHeat*smoothstep(.985,1.005,md)),1.);
}`;

// A star for every eye. It swells and reddens before the eye takes its place.
const starV=`
attribute vec4 aS; // open time, seed, brightness, 0
uniform float uT;
varying vec2 vQ; varying vec3 vC;
${lib}${shared}
void main(){
  vQ=position.xy;
  vec3 c=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  float veil=smoothstep(.47,.53,cloudField(normalize(c),uT));
  float go=1.-smoothstep(aS.x-.5,aS.x-.16,uT), pre=smoothstep(aS.x-1.3,aS.x-.45,uT);
  float tw=.72+.28*sin(uT*(2.5+5.*h11(aS.y))+aS.y*40.);
  vec3 tintC=mix(vec3(.75,.92,1.),mix(vec3(1.,.9,.7),vec3(1.,.6,.9),step(.5,h11(aS.y*3.3))),step(.6,h11(aS.y*1.7)));
  vC=mix(tintC,vec3(1.,.35,.6),pre*.8)*aS.z*go*(1.-veil)*tw*(1.+1.6*pre);
  gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position*(1.+.7*pre),1.);
}`;
const starF=`
varying vec2 vQ; varying vec3 vC;
void main(){
  vec2 q=abs(vQ); float r=length(vQ);
  float s=exp(-r*r*38.)+.5*exp(-q.x*26.-q.y*3.2)+.5*exp(-q.y*26.-q.x*3.2);
  s*=smoothstep(1.,.6,r);
  if(s<.004) discard;
  gl_FragColor=vec4(vC*s,1.);
}`;

// The moon. Its skin is the lids; under them the whole ball is an eye.
const moonV=`uniform float uQ; varying vec2 vQ; void main(){ vQ=position.xy*uQ; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const moonF=`
uniform float uT,uOpen,uLine,uPupil,uFlare,uBurn,uVein,uHot,uGain,uDusk,uPull,uVTip,uWetL;
uniform vec2 uGaze,uShake;
varying vec2 vQ;
${lib}
// value noise that wraps in x, for things that run round a circle
float pvn(vec2 p,float per){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float x0=mod(i.x,per),x1=mod(i.x+1.,per);
  return mix(mix(h21(vec2(x0,i.y)),h21(vec2(x1,i.y)),f.x),mix(h21(vec2(x0,i.y+1.)),h21(vec2(x1,i.y+1.)),f.x),f.y);
}
// pale cyan ground, darker seas, bowls of three sizes lit from the upper left
vec3 skin(vec2 P){
  float m=fbm(P*1.3+vec2(4.2,1.3))*.7+fbm(P*3.4+9.)*.3;
  vec3 c=mix(lin(vec3(.9,.99,1.)),lin(vec3(.6,.85,.97)),smoothstep(.47,.52,m));
  c=mix(c,lin(vec3(.4,.64,.92)),smoothstep(.56,.6,m)*.9);
  for(int k=0;k<3;k++){
    float sc=k==0?2.2:(k==1?4.3:7.9);
    vec2 g=P*sc+float(k)*7.3, id=floor(g), f=fract(g)-.5;
    vec2 v=f-(vec2(h21(id+1.7),h21(id+5.3))-.5)*.5;
    float dd=length(v)/(.12+.2*h21(id+2.1)), on=step(.5,h21(id+9.7));
    float side=dot(v/(length(v)+1e-4),vec2(-.6,.8));
    c=mix(c,c*mix(vec3(.42,.58,.95),vec3(.92,.97,1.),.5-.5*side),smoothstep(1.,.8,dd)*on*.9);
    c+=vec3(.3,.34,.34)*smoothstep(.16,.0,abs(dd-1.))*on*max(-side,0.);
  }
  return c;
}
float restY(float x){ float X=clamp(x/.985,-1.,1.); return -.06*(1.-X*X)+.03*x; }
float upY(float x){ float X=clamp(x/.985,-1.,1.), ax=max(1.-X*X,0.); return restY(x)+uOpen*.54*pow(ax,.5)+.05*ax*clamp(uOpen,0.,1.); }
float loY(float x){ float X=clamp(x/.985,-1.,1.), ax=max(1.-X*X,0.); return restY(x)-uOpen*.4*pow(ax,.72)+.05*ax*clamp(uOpen,0.,1.); }
void main(){
  vec2 q=vQ+uShake; float r=length(q), aa=fwidth(r)*1.2+1e-4;
  vec3 hc=mix(mix(lin(vec3(.4,.88,1.)),lin(vec3(.8,.5,1.)),uHot),lin(vec3(1.,.16,.08)),uBurn);
  float o_=max(r-1.,0.), ang=atan(q.y,q.x)/6.2832+.5;
  vec3 halo=hc*(exp(-o_*5.)*.36+exp(-o_*1.5)*.09)*(1.+1.4*uFlare);
  halo+=mix(hc,vec3(1.,.8,.6),.35)*pow(pvn(vec2(ang*56.,uT*.6),56.),5.)*exp(-o_*1.7)*2.*uFlare;
  float disc=smoothstep(1.+aa,1.-aa,r);
  vec3 col=vec3(0.);
  if(disc>0.){
    float z=sqrt(max(1.-r*r,0.));
    float X=clamp(q.x/.985,-1.,1.), ax=max(1.-X*X,0.), O=uOpen, Oc=clamp(O,0.,1.);
    float rest=restY(q.x), up=upY(q.x), lo=loY(q.x), dU=up-q.y, dL=q.y-lo;
    float inX=smoothstep(.985+aa,.985-aa,abs(q.x));
    float open=smoothstep(-aa,aa,min(dU,dL))*inX*smoothstep(.004,.03,O);

    // ---- the ball
    vec3 n=vec3(q,z);
    vec3 G=normalize(vec3(sin(uGaze.x)*cos(uGaze.y),sin(uGaze.y),cos(uGaze.x)*cos(uGaze.y)));
    vec3 Tn=normalize(cross(vec3(0.,1.,0.),G)), Bn=cross(G,Tn);
    float sI=.57, cosT=dot(n,G);
    vec2 a=vec2(dot(n,Tn),dot(n,Bn))/sI;
    vec2 pv=vec2(Tn.z,Bn.z)/max(G.z,.4)/sI;                       // deeper layers slide against the surface
    vec2 ai=a-pv*.05; float ri=length(ai)+step(cosT,0.)*9., aw=fwidth(ri)+1e-4;
    float ph=atan(ai.y,ai.x)/6.2832+.5;
    vec3 scl=lin(vec3(.98,.96,.95));
    float lidSh=smoothstep(.0,.3*max(Oc,.3),dU);
    scl*=mix(vec3(.46,.4,.8),vec3(1.),lidSh);
    scl*=mix(vec3(.55,.45,.8),vec3(1.),smoothstep(.05,.6,z));
    scl=mix(scl,lin(vec3(1.,.5,.66)),smoothstep(.6,1.,abs(q.x))*.6);
    scl=mix(scl,scl*vec3(1.,.72,.86),uHot*.6);
    // once it burns the white stays cool: pale blue, deep blue under the lid and at the limb, sore only in the corners
    vec3 cool=mix(lin(vec3(.2,.22,.7)),lin(vec3(.8,.9,1.)),lidSh*smoothstep(.0,.55,z));
    cool=mix(cool,lin(vec3(.95,.3,.42)),smoothstep(.62,1.,abs(q.x))*.4);
    scl=mix(scl,cool*.74,uBurn);
    // veins: they stand at the rim, then race in to the iris
    vec2 rv=q-G.xy*.55; float vr=length(rv), va=atan(rv.y,rv.x)/6.2832+.5, wig=.006*sin(vr*31.+va*70.)+.004*sin(vr*13.+va*40.);
    float v1=abs(pvn(vec2((va+wig)*26.,vr*1.6+3.),26.)-.5), v2=abs(pvn(vec2((va-wig)*70.,vr*3.+8.),70.)-.5), v3=abs(pvn(vec2((va+wig*2.)*150.,vr*5.+2.),150.)-.5);
    float fr=vr-mix(1.2,.6,uVein), fat=smoothstep(0.,.35,fr);
    float vw=1.+.5*uBurn;                                           // thicker once it burns, so they read from the street
    float vein=smoothstep((.03+.05*fat)*vw,.0,v1)*smoothstep(.0,.06,fr);
    vein=max(vein,.85*smoothstep((.02+.035*fat)*vw,.0,v2)*smoothstep(.05,.2,fr));
    vein=max(vein,.6*smoothstep(.03,.0,v3)*smoothstep(.14,.4,fr));
    vec3 veinC=mix(lin(vec3(.95,.06,.22)),lin(vec3(.5,.0,.07)),fat);
    veinC=mix(veinC,vec3(1.4,.55,.3),smoothstep(.0,.03,fr)*smoothstep(.17,.04,fr)*uVTip);        // the tips burn while they run
    scl=mix(scl,veinC,clamp(vein,0.,1.)*.92*step(.001,uVein));
    scl*=1.-.4*smoothstep(1.2,1.,ri);
    scl+=lin(vec3(1.,.3,.08))*.3*uBurn*smoothstep(1.55,1.,ri)*lidSh;                             // the iris lights the white next to it

    float flow=uT*.03, pr=uPupil*(1.+.03*sin(uT*2.3)+.012*sin(uT*9.1));
    float span=1.-pr, rho=(ri-pr)/span;                             // the iris is a sheet stretched from the pupil to its rim: all of it moves when the pupil does
    float f1=pvn(vec2(ph*90.,rho*1.4+.8-flow),90.), f2=pvn(vec2((ph+uT*.003)*230.,rho*2.85+1.6+flow*2.),230.), f3=pvn(vec2((ph-uT*.004)*34.,rho*.76+7.4),34.);
    float fib=f1*.45+f2*.3+f3*.35;
    float coll=pr+span*.14+.05*(pvn(vec2(ph*64.,2.+uT*.25),64.)-.5)+.03*(pvn(vec2(ph*17.,5.),17.)-.5)+.01*sin(uT*1.7);
    vec3 cy=lin(vec3(.1,.9,1.));
    // calm: blue to cyan outside the collar, pink inside it
    vec3 outer=mix(lin(vec3(.02,.05,.45)),cy,smoothstep(.32,.85,fib))+lin(vec3(.8,1.,1.))*pow(f1,4.)*.9;
    vec3 inner=mix(lin(vec3(.5,.0,.34)),lin(vec3(1.,.25,.58)),smoothstep(.25,.8,fib));
    inner=mix(inner,lin(vec3(1.,.86,.4)),smoothstep(pr+.22,pr,ri)*.85);
    // burning: each fibre a hard stroke, black-red through orange to gold, so the drawing holds at full brightness
    float deep=smoothstep(mix(.36,.3,uBurn),mix(.6,.52,uBurn),fib), hotF=smoothstep(mix(.64,.56,uBurn),mix(.86,.78,uBurn),fib);
    vec3 bo=mix(mix(lin(vec3(.2,.0,.03)),lin(vec3(.95,.12,.03)),deep),lin(vec3(1.,.56,.1)),hotF);
    vec3 bi=mix(mix(lin(vec3(.42,.02,.0)),lin(vec3(1.,.4,.04)),deep),lin(vec3(1.,.88,.36)),hotF);
    outer=mix(outer,bo,uBurn); inner=mix(inner,bi,uBurn);
    vec3 ic=mix(inner,outer,smoothstep(coll-.015,coll+.05,ri));
    ic=mix(ic,mix(lin(vec3(1.,.82,.9)),lin(vec3(1.,.82,.3)),uBurn),smoothstep(.02,.004,abs(ri-coll))*.75);   // the collar
    ic*=1.-.45*smoothstep(.035,.01,abs(ri-coll-.045));                                                       // and the trough outside it
    float crypt=smoothstep(.6,.7,pvn(vec2(ph*24.,rho*2.15+3.2),24.))*smoothstep(coll+.03,coll+.14,ri)*smoothstep(.93,.78,ri);
    ic*=1.-.72*crypt;
    float rw=.012*(f3-.5);                                         // rings that stay drawn
    ic*=1.-.6*max(smoothstep(.016,.004,abs(ri-pr-span*.42-rw)),smoothstep(.014,.004,abs(ri-pr-span*.6-rw)))*mix(.5,1.,uBurn);
    ic=mix(ic,mix(lin(vec3(.01,.02,.2)),lin(vec3(.06,.0,.05)),uBurn),smoothstep(.82,.9,ri)*.93);              // the limbal ring
    ic+=mix(cy,lin(vec3(1.,.3,.06)),uBurn)*smoothstep(.02,.0,abs(ri-.845))*.6;
    ic*=mix(.42,1.,smoothstep(.0,.42,dU));
    ic+=mix(cy,lin(vec3(1.,.5,.15)),uBurn)*.28*smoothstep(-.1,-.9,ai.y)*smoothstep(.84,.5,ri);
    ic*=1.+.25*uFlare;
    ic+=vec3(1.2,.8,.35)*smoothstep(.07,.0,abs(ri-mix(.93,pr+.03,uPull)))*sin(3.1416*uPull)*.85*step(pr,ri);   // a ring of light drawn in as it tightens
    // round the pupil: a bright ring, then a dark gap so the ring reads
    float rgW=mix(.028,.05,uBurn), rgC=pr+rgW*.65;
    ic*=1.-.6*uBurn*smoothstep(.05,.01,abs(ri-rgC-rgW-.03));
    ic=mix(ic,mix(lin(vec3(1.,.9,.6)),vec3(1.3,1.18,.82),uBurn),smoothstep(rgW*.5+aw,rgW*.5-aw,abs(ri-rgC))*mix(.5,1.,uBurn));
    // the hole: stepped rings, each one deeper and slid further, while it is calm; a hard black point once it pins
    vec3 pc=lin(vec3(.16,.03,.3))*smoothstep(.05,.3,pr);
    for(int k=1;k<=3;k++){
      float fk=float(k); vec2 ak=a-pv*(.05+.09*fk);
      pc=mix(pc,mix(lin(vec3(.07,.0,.16)),vec3(.002,.0,.006),fk/3.),smoothstep(aw*2.,-aw*2.,length(ak)-pr*(1.-.21*fk)));
    }
    pc+=lin(vec3(1.,.1,.4))*.3*exp(-length(a-pv*.35)/(pr*.3+.01))*uHot*(1.-uBurn);
    pc=mix(pc,vec3(.003,.0,.008),uBurn);
    ic=mix(ic,pc,smoothstep(pr+aw*1.5,pr-aw*1.5,ri));
    vec3 eyeC=mix(scl,ic,smoothstep(1.+aw,1.-aw,ri));
    // wet highlights: fixed on the ball's surface, the iris slides under them
    float h1=sdBox((q-vec2(-.25,.3))*mat2(.94,-.34,.34,.94),vec2(.12,.075),.065), h2=length(q-vec2(.26,-.26))-.045, h3=length(q-vec2(-.44,.13))-.026;
    eyeC=mix(eyeC,vec3(1.35,1.35,1.4),max(max(smoothstep(aa*3.,-aa*3.,h1),smoothstep(aa*3.,-aa*3.,h2)),smoothstep(aa*3.,-aa*3.,h3))*smoothstep(.0,.06,dU));
    eyeC+=lin(vec3(1.,.3,.62))*.22*uHot*(1.-uBurn)*smoothstep(1.,.3,ri)*smoothstep(.1,-.7,ai.y);

    // ---- the lids: the moon's skin, slid back and bunched a little, with a thick cut edge and a wet inner rim
    float top=sqrt(max(1.-q.x*q.x,0.));
    float sU=clamp((q.y-up)/max(top-up,1e-3),0.,1.), sL=clamp((lo-q.y)/max(top+lo,1e-3),0.,1.);
    float isU=step(.5*(up+lo),q.y);
    float ty=mix(mix(rest-sL*(top+rest),rest+sU*(top-rest),isU),q.y-mix(lo-rest,up-rest,isU)*.8,.6);
    vec3 sk=skin(vec2(q.x,ty)*(1.+.2*r*r));
    sk*=mix(vec3(.5,.66,1.),vec3(1.),smoothstep(1.,.5,r));
    float sh=smoothstep(-.03,.03,dot(q,vec2(.5,-.866))-.56+.12*(fbm(q*3.+2.)-.5));
    sk=mix(sk,sk*mix(vec3(.5,.62,.98),vec3(1.,.5,.82),uHot),sh*.85);
    float sE=mix(sL,sU,isU);
    sk*=1.-.3*Oc*(smoothstep(.03,.0,abs(sE-.16))+.7*smoothstep(.03,.0,abs(sE-.32)))*smoothstep(.2,.9,ax);
    sk*=mix(vec3(1.),vec3(.04,.02,.13),uDusk);                                                    // after the pin the lids fall dark
    float tU=.075*Oc*pow(ax,.35), tL=.06*Oc*pow(ax,.35), gU=-dU/max(tU,1e-3), gL=-dL/max(tL,1e-3);
    sk+=lin(vec3(1.,.2,.06))*uDusk*Oc*(.55*exp(-max(gU-1.,0.)*.9)*isU+.45*exp(-max(gL-1.,0.)*.9)*(1.-isU));   // and the iris lights their edges
    // the underside of the upper lid, in shadow, pink and wet where it meets the ball
    vec3 edU=mix(lin(vec3(.95,.5,.66)),lin(vec3(.36,.2,.56)),smoothstep(.15,.6,gU));
    edU=mix(edU,vec3(1.3),smoothstep(.07,.03,abs(gU-.22))*smoothstep(.3,.6,pvn(vec2(q.x*9.,1.),64.))*.8);
    // the shelf of the lower lid, pale, with a broken line of wet light along it
    vec3 edL=mix(lin(vec3(1.,.66,.74)),lin(vec3(1.,.86,.9)),smoothstep(.2,.8,gL));
    edL=mix(edL,vec3(1.4),smoothstep(.1,.04,abs(gL-.45))*smoothstep(.35,.6,pvn(vec2(q.x*7.+3.,2.),64.))*.9);
    vec3 edge=mix(edL,edU,isU)*mix(vec3(1.),vec3(.8,.5,.6),uDusk);
    float eM=mix(smoothstep(1.+aa/max(tL,1e-3),1.-aa/max(tL,1e-3),gL),smoothstep(1.+aa/max(tU,1e-3),1.-aa/max(tU,1e-3),gU),isU)*smoothstep(.1,.4,Oc)*smoothstep(.0,.15,ax);
    sk=mix(sk,edge,eM);
    col=mix(sk,eyeC,open);

    // ---- ink: the line across the middle, then the lids, and cracks running off them
    vec3 ink=lin(vec3(.09,.03,.24));
    float grown=smoothstep(uLine*.99+.01,uLine*.99-.02,abs(q.x))*step(.001,uLine);
    float wU=(.011+.03*ax*smoothstep(.0,.4,O)), wL=.009+.012*ax;
    float lines=max(smoothstep(wU+aa,wU-aa,abs(dU+wU*.5)),smoothstep(wL+aa,wL-aa,abs(dL+wL*.4)))*grown*inX;
    lines=max(lines,.8*eM*max(smoothstep(.006+aa,.006-aa,abs(dU+tU)),smoothstep(.005+aa,.005-aa,abs(dL+tL))));   // where the cut edge meets the skin
    float crack=0.;
    for(int j=-1;j<=1;j++){
      float cu=floor((q.x*.5+.5)*19.)+float(j), xu=((cu+.5+.6*(h11(cu*1.7)-.5))/19.)*2.-1.;
      vec2 b=vec2(xu,upY(xu)+tU); float len=(.04+.15*h11(cu*3.3))*(.4+.6*(1.-xu*xu))*uLine;
      vec2 e=b+normalize(vec2(xu*1.2+.3*(h11(cu*5.1)-.5),1.))*len;
      crack=max(crack,smoothstep(.011+aa,.011-aa,sdSeg(q,b,e)+.012*length(q-b)/max(len,.01))*step(abs(xu),.93)*step(up,q.y+.01));
      float cl=floor((q.x*.5+.5)*13.)+float(j), xl=((cl+.5+.6*(h11(cl*2.9)-.5))/13.)*2.-1.;
      b=vec2(xl,loY(xl)-tL); len=(.03+.09*h11(cl*4.7))*(.4+.6*(1.-xl*xl))*uLine;
      e=b+normalize(vec2(xl*1.2+.3*(h11(cl*6.3)-.5),-1.))*len;
      crack=max(crack,smoothstep(.009+aa,.009-aa,sdSeg(q,b,e)+.012*length(q-b)/max(len,.01))*step(abs(xl),.93)*step(q.y-.01,lo));
    }
    col=mix(col,ink,max(lines,crack*.9));
    // the split is wet: light runs out along it with the crack, lies broken on the lower lip, and pulls into threads as the lids part
    if(uWetL>0.){
      float lip=smoothstep(.011+aa,.003,abs(q.y-lo+.017+.012*Oc))*smoothstep(.4,.62,pvn(vec2(q.x*8.+uT*.9,3.),64.));
      float run=exp(-(pow(abs(q.x)-uLine,2.)*.6+pow(q.y-rest,2.))/.0016)*step(uLine,.985)*step(.001,uLine)*2.;
      float thr=0.;
      for(int j=-1;j<=1;j++){
        float ci=floor(q.x/.15)+float(j), xi=(ci+.5+.6*(h11(ci*3.7)-.5))*.15, snapAt=.25+.6*h11(ci*5.3);
        float mid=clamp((q.y-lo)/max(up-lo,1e-3),0.,1.), wdt=(.0035+.011*pow(abs(2.*mid-1.),2.))*(1.-.8*smoothstep(snapAt-.3,snapAt,O));
        thr=max(thr,smoothstep(wdt+aa,wdt-aa,abs(q.x-xi-.01*sin(mid*3.+ci)))*step(O,snapAt)*step(.45,h11(ci*9.1))*step(abs(xi),.8));
      }
      col=mix(col,vec3(1.25,1.35,1.5),clamp((lip*grown*inX*(1.-.7*open)+thr*open*smoothstep(.02,.08,O))*uWetL+run,0.,1.));
    }
    col=mix(col,mix(lin(vec3(.12,.3,.75)),lin(vec3(.5,.04,.1)),uDusk),smoothstep(.972-aa,.972+aa,r)*.75);
  }
  gl_FragColor=vec4((col*disc+halo*(1.-disc))*uGain,disc);
}`;

// The town: flat black-violet shapes that take the sky's colour on top, a few lit windows.
const townV=`
varying vec3 vW,vN;
void main(){
  #ifdef USE_INSTANCING
    mat4 m=modelMatrix*instanceMatrix;
  #else
    mat4 m=modelMatrix;
  #endif
  vec4 w=m*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(m)*normal);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const townF=`
uniform vec3 uBase,uSky,uHaze,uEmit,uSpotC,uShade; uniform vec4 uSpot; uniform float uHazeK,uWin,uT,uLit,uUp,uCool,uLamp; uniform vec2 uCell;
varying vec3 vW,vN;
${lib}
void main(){
  vec3 N=normalize(vN); float upF=max(N.y,0.);
  vec3 c=uBase*(.5+.5*smoothstep(0.,14.,vW.y));
  c+=uSky*(.015+uUp*upF*upF+.03*abs(N.x));
  if(uUp>.5){                                   // the street: steps with a lit nosing, and a sheen that dies toward us
    float nose=smoothstep(.8,.86,fract(vW.y/.15+.02))*step(abs(N.y),.5)*step(vW.y,2.12)*step(-4.3,vW.z);
    c+=uSky*(.22*nose+.05*max(N.z,0.));
    c*=.55+.45*smoothstep(4.,-6.,vW.z);
    if(N.y>.5&&vW.y>2.){                        // the landing is paved: joints, staggered row by row
      float row=floor(vW.z/.62), jx=abs(fract(vW.x/.95+.5*mod(row,2.))-.5)*.95, jz=abs(fract(vW.z/.62)-.5)*.62, jw=fwidth(vW.z)*.8+.004;
      c*=1.-.4*max(smoothstep(.012+jw,.012-jw,jx),smoothstep(.012+jw,.012-jw,jz))*smoothstep(24.,5.,length(vW-cameraPosition));
    }
    c*=1.-.4*uSpot.w;                           // everything on the ground falls back, so the pool is the one lit place
    if(uSpot.w>0.){                             // the moon's light: a pool round her on the landing and the treads, her shadow thrown down the steps
      vec3 Lm=vec3(0.,.788,-.616), pl=vW-Lm*((vW.y-2.1)/Lm.y);
      float dr=length(pl.xz-uSpot.xy)/uSpot.z+.05*(vn(pl.xz*3.)-.5), fwp=fwidth(dr)*1.5+.004;
      float pool=smoothstep(1.+fwp,1.-fwp,dr)*step(.3,dot(N,Lm));
      float k=(vW.z-uSpot.y)/.866;                                  // back along a lower light to where she crouches
      vec2 hp=vec2(vW.x-uSpot.x,vW.y+.5*k-2.1);
      float fig=min(length((hp-vec2(0.,.4))/vec2(.3,.42))-1.,(length(hp-vec2(0.,.84))-.19)/.19);
      fig=min(fig,(length(vec2(abs(hp.x)-.27,hp.y-.8))-.1)/.1);
      float shd=smoothstep(.07,-.07,fig)*step(.02,k);
      c+=uSpotC*uSpot.w*pool*(1.-shd)*(.62+.38*smoothstep(.76,.7,dr));
      c=mix(c,vec3(.012,.002,.045),.85*shd*uSpot.w*smoothstep(9.,2.,k));          // and the shadow runs on past the pool, toward us
    }
  }
  c+=uShade*(.4+.6*smoothstep(0.,10.,vW.y));
  if(uWin>.5&&abs(N.y)<.5){
    float along=abs(N.x)>.5?vW.z:vW.x;
    vec2 g=vec2(along,vW.y)/uCell, id=floor(g), f=fract(g);
    float h=h21(id+31.*N.xz), box=step(.24,f.x)*step(f.x,.76)*step(.3,f.y)*step(f.y,.78), lit=step(1.-uLit,h);
    float k=h21(id+4.4);
    vec3 wc=k<.4?lin(vec3(1.,.74,.32)):(k<.6?lin(vec3(.3,.92,1.)):(k<.78?lin(vec3(1.,.32,.62)):(k<.9?lin(vec3(.45,1.,.62)):lin(vec3(.7,.5,1.)))));
    wc=mix(wc,(k<.55?lin(vec3(.25,.95,1.)):lin(vec3(.4,1.,.6)))*(h21(id+2.2)<.62?1.:.22),uCool);   // only the cold ones stay on
    wc*=mix(1.,.35,step(f.y,.5)*step(.5,h21(id+7.)));                 // a blind half down
    c+=wc*box*lit*(1.25+.25*sin(uT*4.+h*60.)*step(.985,h));
    c+=uSky*.06*box*(1.-lit);
  }
  c+=uEmit*uLamp;
  c=mix(uHaze,c,exp(-uHazeK*length(vW-cameraPosition)));
  gl_FragColor=vec4(c,1.);
}`;

// The moon's stare made visible: a hard cone of light from its pupil down to her. A strip that turns to
// face us; the cone's edge, its streaks and its core are cut in the fragment shader from the true distance to the axis.
const beamV=`
uniform vec3 uA,uB; uniform vec2 uR; varying vec3 vW;
void main(){
  vec3 c=mix(uA,uB,position.y), ax=normalize(uB-uA);
  vW=c+normalize(cross(ax,cameraPosition-c))*position.x*mix(uR.x,uR.y,position.y)*1.2;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const beamF=`
uniform vec3 uA,uB,uC; uniform vec2 uR; uniform float uK,uT; varying vec3 vW;
${lib}
void main(){
  vec3 ax=uB-uA; float len=length(ax); ax/=len;
  vec3 rel=vW-uA; float sl=dot(rel,ax);
  float u=dot(rel-ax*sl,normalize(cross(ax,cameraPosition-vW)))/mix(uR.x,uR.y,sl/len), v=abs(u), fw=fwidth(u)*1.2+1e-4;
  float inC=smoothstep(1.+fw,1.-fw,v);
  if(inC<.003) discard;
  float st=step(.55,vn(vec2(u*5.+3.,uT*.35)))*.5+step(.62,vn(vec2(u*13.+9.,uT*.5+4.)))*.3;
  float a=.1+.13*st+.2*smoothstep(.1+fw,.1-fw,v)+.26*smoothstep(.92-fw,.92+fw,v);
  a*=mix(1.,.3,smoothstep(2.,20.,sl));                    // thinner where it crosses the moon itself
  gl_FragColor=vec4(uC,a*inC*uK);
}`;
const premult={transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,
  blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor};
const U=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}]));

// ---- the town, as lists of matrices for a few instanced shapes
function town(rnd) {
  const walls=[], props=[], ground=[], far=[], farP=[], farCyl=[], farCone=[], cyl=[], cone=[], lamps=[], wires=[], cloth=[[],[],[]], fl=Math.floor;
  const M=(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(sx,sy,sz));
  const block=(L,x0,x1,y0,h,z0,z1)=>L.push(M((x0+x1)/2,y0+h/2,(z0+z1)/2,Math.abs(x1-x0),h,Math.abs(z1-z0)));
  const rod=(x,y0,z,rad,h,rx=0,rz=0)=>cyl.push(M(x,y0+h/2,z,rad,h,rad,rx,0,rz));
  const tank=(x,y,z,s)=>{
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) props.push(M(x+a*.42*s,y+.45*s,z+b*.42*s,.07*s,.9*s,.07*s));
    props.push(M(x,y+.9*s,z,1.1*s,.08*s,1.1*s));
    rod(x,y+.94*s,z,.62*s,1.25*s); cone.push(M(x,y+2.19*s+.2*s,z,.66*s,.4*s,.66*s));
    props.push(M(x+.66*s,y+1.3*s,z,.04*s,2.2*s,.04*s));
  };
  const antenna=(x,y,z,h)=>{
    props.push(M(x,y+h/2,z,.06,h,.06));
    const n=3+Math.floor(rnd()*4);
    for(let i=0;i<n;i++) props.push(M(x,y+h*(.55+.42*i/n),z,1.5-.9*i/n+rnd()*.3,.045,.045,0,.4));
    props.push(M(x,y+h*.45,z,.045,.045,1.1,0,.4));
  };
  const roof=(x0,x1,z0,z1,y,what)=>{                       // clutter on a roof, by letters
    const left=x0+x1<0, px=()=>(left?x1:x0)+(left?-1:1)*(.55+rnd()*1.7), pz=()=>z0+(z1-z0)*(.12+.76*rnd());   // near the street edge, where we see them
    block(props,x0,x1,y,.28,z0,z0+.18); block(props,x0,x1,y,.28,z1-.18,z1); block(props,x0,x0+.18,y,.28,z0,z1); block(props,x1-.18,x1,y,.28,z0,z1);
    for(const c of what){
      if(c==='t') tank(px(),y,pz(),.8+rnd()*.5);
      if(c==='a') antenna(px(),y,pz(),2.4+rnd()*2.4);
      if(c==='h'){ const x=px(),z=pz(); walls.push(M(x,y+1.1,z,2.2,2.2,2.6)); props.push(M(x,y+2.26,z,2.5,.12,2.9)); }
      if(c==='b') props.push(M(px(),y+.35,pz(),.9+rnd(),.7,.7));
      if(c==='p') rod(px(),y,pz(),.09,1.2+rnd()*1.4);
      if(c==='l') laundry(px(),y,z0+1,Math.min(z1-1,z0+5.5));
    }
    // a railing all the way round: posts and one bar
    for(const [ax,az,bx,bz] of [[x0,z0,x1,z0],[x0,z1,x1,z1],[x0,z0,x0,z1],[x1,z0,x1,z1]]){
      const n=Math.max(2,Math.round(Math.hypot(bx-ax,bz-az)/.95));
      for(let i=0;i<=n;i++) props.push(M(ax+(bx-ax)*i/n,y+.6,az+(bz-az)*i/n,.045,.75,.045));
      props.push(M((ax+bx)/2,y+.97,(az+bz)/2,Math.abs(bx-ax)+.05,.05,Math.abs(bz-az)+.05));
    }
  };
  // washing on two lines between posts
  const laundry=(x,y,z0,z1)=>{
    for(const z of [z0,z1]){ props.push(M(x,y+1.15,z,.07,2.3,.07)); props.push(M(x,y+2.2,z,1,.06,.06)); }
    for(const dx of [-.4,.4]){
      props.push(M(x+dx,y+2.2,(z0+z1)/2,.02,.02,z1-z0));
      for(let z=z0+.25;z<z1-.5;){ const w=.35+rnd()*.7, h=.45+rnd()*.95; cloth[fl(rnd()*3)].push(M(x+dx,y+2.18-h/2,z+w/2,.03,h,w,(rnd()-.5)*.1)); z+=w+.08+rnd()*.4; }
    }
  };
  // what hangs off a wall that faces the street: air-conditioners on brackets, a drain pipe
  const wallKit=(x,side,y0,h,z0,z1)=>{
    for(let i=0;i<3;i++){
      const y=y0+1.5+rnd()*Math.max(h-3,.5), z=z0+.9+rnd()*Math.max(z1-z0-1.8,.2);
      props.push(M(x+side*.24,y,z,.48,.5,.82)); props.push(M(x+side*.22,y-.3,z,.5,.05,.95)); cyl.push(M(x+side*.49,y,z,.19,.03,.19,0,0,Math.PI/2));
      rod(x+side*.07,y-1.9,z+.33,.025,1.65);
    }
    rod(x+side*.09,y0,z0+.5+rnd()*(z1-z0-1),.06,h);
  };
  const house=(x0,x1,y0,h,z0,z1,what='')=>{
    block(walls,x0,x1,y0,h,z0,z1); roof(x0,x1,z0,z1,y0+h,what);
    if(Math.abs(x0+x1)<24) wallKit(x0+x1<0?x1:x0,x0+x1<0?1:-1,y0,h,z0,z1);
    block(props,x0-.22,x1+.22,y0+h-.16,.16,z0-.22,z1+.22);                           // a cornice, and a ledge at every floor
    for(let y=y0+2.6;y<y0+h-1.2;y+=2.5) block(props,x0-.1,x1+.1,y,.1,z0-.1,z1+.1);
  };
  // ground, the stairs (14 steps up to y=2.1 at z=-4.2), the upper street
  block(ground,-14,14,-1,1,-4.2,24); block(ground,-14,14,-6,8.1,-62,-4.2);
  for(let i=0;i<14;i++) block(ground,-3.3,3.3,0,.15*(i+1),-.3*(i+1),-.3*i);
  for(let i=0;i<=4;i++) props.push(M(1.25,.45+.525*i+.15,-1.05*i-.1,.05,.9,.05));
  props.push(M(1.25,2.0,-2.2,.07,.07,4.75,Math.atan2(2.1,4.2)));
  props.push(M(1.25,1.62,-2.2,.04,.04,4.75,Math.atan2(2.1,4.2)));
  // lower street: houses either side, and one tall block by the camera that leans in at the edge of frame
  house(-11,-3.3,0,7,-4.2,2.5,'tabl'); house(-11,-3.7,0,9.6,2.5,12,'ah'); house(-11,-3.3,0,8,12,24,'');
  house(3.3,11,0,5.6,-4.2,1.5,'hbl'); house(4.0,9.5,0,15,1.5,6.5,'ta'); house(3.3,11,0,7,6.5,24,'a');
  // the upper street
  house(-11,-4.0,2.1,4.6,-12.5,-4.2,'abp'); house(-11,-3.6,2.1,3.4,-23,-13.2,'tl'); house(-11,-4.2,2.1,6,-36,-24,'ah');
  house(4.2,11,2.1,3.5,-10.5,-4.2,'tpl'); house(3.8,11,2.1,5.4,-21,-11.2,'ahb'); house(4.2,11,2.1,4,-34,-22,'bta');
  // the end of the street and the blocks behind the houses
  house(-9,-1.5,2.1,6.5,-54,-45,'ta'); house(1,8.5,2.1,8.5,-58,-47,'ahl'); house(-19,-11.5,2.1,9,-40,-27,'th'); house(11.5,19,2.1,7.5,-36,-24,'at');
  house(-20,-11.5,0,11,-20,-6,'ta'); house(11.5,20,0,10,-18,-5,'ah');
  // balconies on the near walls, and shop signs as small glowing shapes
  for(let i=0;i<3;i++){ block(props,-3.3,-2.7,2.6+i*1.5,.1,-3.6+rnd()*.5,-1.4); block(props,-2.75,-2.7,2.6+i*1.5,.6,-3.6,-1.4); }
  for(let i=0;i<2;i++) block(props,2.7,3.3,2.4+i*1.5,.1,-2.8,-.6+rnd()*.6);
  lamps.push([M(-3.22,1.9,-.6,.1,.9,.3),[1.,.16,.5]],[M(3.22,2.6,-1.6,.1,.35,.9),[.1,.85,1.]],[M(3.22,1.5,.3,.1,.6,.3),[1.,.6,.15]],
    [M(-3.92,4.,-6.4,.1,.35,.9),[.1,.85,1.]],[M(4.12,3.6,-7.4,.1,.8,.3),[1.,.16,.5]]);
  // utility poles: one beside us, one at the top of the stairs, more down the upper street
  const pole=(x,y,z,h,lamp)=>{
    rod(x,y,z,.11,h);
    for(const [dy,wd] of [[.5,2.3],[1.15,1.8]]){
      props.push(M(x,y+h-dy,z,wd,.1,.1));
      for(let i=-2;i<=2;i++) if(i) rod(x+i*wd*.22,y+h-dy+.05,z,.045,.2);
    }
    rod(x+.3,y+h-2.9,z,.26,.75); props.push(M(x+.15,y+h-2.4,z,.4,.06,.06));
    if(lamp){ props.push(M(x+lamp*.55,y+h-3.7,z,1.1,.06,.06)); lamps.push([M(x+lamp*1.05,y+h-3.78,z,.42,.1,.2),[.7,.95,1.]]); }
    return V(x,y+h,z);
  };
  const pA=pole(-2.9,0,1.3,9.6,1), pB=pole(3.3,2.1,-5.6,8.4,-1), pC=pole(-3.5,2.1,-15,8,0), pD=pole(3.4,2.1,-26,8,0);
  const wire=(a,b,sag,rad=.02)=>{
    const pts=[]; for(let i=0;i<=10;i++){ const s=i/10; pts.push(a.clone().lerp(b,s).add(V(0,-sag*4*s*(1-s),0))); }
    wires.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,rad,3));
  };
  for(const dx of [-1,-.5,.5,1]){
    wire(pA.clone().add(V(dx,-.45,0)),pB.clone().add(V(dx,-.45,0)),.9+.25*dx);
    wire(pB.clone().add(V(dx,-.45,0)),pC.clone().add(V(dx,-.45,0)),.7);
    wire(pC.clone().add(V(dx,-.45,0)),pD.clone().add(V(dx,-.45,0)),.6);
    wire(pA.clone().add(V(dx*.8,-1.1,0)),V(dx*.8-1.5,9.3,16),1.1);
  }
  wire(pA.clone().add(V(0,-2.6,0)),V(4,9.4,4),.6,.016); wire(pA.clone().add(V(0,-2.2,0)),V(3.3,5.2,-2.5),.8,.016);
  wire(pB.clone().add(V(0,-2.4,0)),V(-4,6.,-7),.5,.016); wire(pB.clone().add(V(0,-1.2,0)),V(4,13.6,4),.9,.016);
  wire(pB.clone().add(V(0,-2.,0)),V(4.2,5.2,-8),.25,.016); wire(pA.clone().add(V(0,-1.6,0)),V(-3.7,9.,7),.3,.016);
  wire(V(-3.3,6.6,-3),V(4,11.6,4.5),1.2,.016);
  // a round traffic mirror at the top of the stairs
  rod(-2.8,2.1,-4.7,.04,2.3); cyl.push(M(-2.8,4.55,-4.7,.42,.06,.42,Math.PI/2-.25,.2,0));
  // towers a long way off, to give the sky something to be behind: a setback floor, a parapet, and roof clutter big enough to read
  for(let i=0;i<40;i++){
    const az=(15+50*rnd())*(i%2?1:-1)*RAD, dist=62+rnd()*95, x=Math.sin(az)*dist, z=-8-Math.cos(az)*dist, ry=rnd()*1.5, c=Math.cos(ry), sn=Math.sin(ry);
    let w=5+rnd()*8, dp=w*(.7+.6*rnd()), y=10+rnd()**2*36;
    far.push(M(x,y/2-4,z,w,y+8,dp,0,ry));
    if(rnd()<.55){ const k=.5+.3*rnd(), hh=3+rnd()*7; farP.push(M(x,y+.3,z,w+.6,.6,dp+.6,0,ry)); w*=k; dp*=k; far.push(M(x,y+hh/2,z,w,hh,dp,0,ry)); y+=hh; }
    farP.push(M(x,y+.3,z,w+.5,.6,dp+.5,0,ry));
    for(let j=0,n=1+fl(rnd()*3);j<n;j++){
      const u=(rnd()-.5)*w*.6, v=(rnd()-.5)*dp*.6, px=x+u*c+v*sn, pz=z-u*sn+v*c, k=rnd();
      if(k<.35){ const q=1.7+rnd()*1.3;                       // a water tank on legs
        for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) farP.push(M(px+a*.42*q,y+.5*q,pz+b*.42*q,.1*q,1*q,.1*q));
        farCyl.push(M(px,y+1.6*q,pz,.62*q,1.25*q,.62*q)); farCone.push(M(px,y+2.42*q,pz,.68*q,.4*q,.68*q));
      } else if(k<.6){ farP.push(M(px,y+1.7,pz,3.2,3.4,3.8,0,ry)); farP.push(M(px,y+3.5,pz,3.7,.3,4.3,0,ry)); }   // a stair head
      else { const h=5+rnd()*8;                                // an aerial
        farP.push(M(px,y+h/2,pz,.2,h,.2));
        for(let m=0;m<4;m++) farP.push(M(px,y+h*(.5+.12*m),pz,3.4-.7*m,.14,.14,0,ry+.4));
      }
    }
    if(y>26){ farP.push(M(x,y+3,z,.3,6,.3)); lamps.push([M(x,y+6.2,z,.7,.7,.7),[1.,.1,.2]]); }
  }
  return {walls,props,ground,far,farP,farCyl,farCone,cyl,cone,lamps,wires,cloth};
}

// ---- the eyes of the dome
function dome(rnd) {
  const Q=new T.Quaternion().setFromUnitVectors(V(0,1,0),POLE), Qm=new T.Matrix4().makeRotationFromQuaternion(Q), Qi=Q.clone().invert();
  const axis=dir(0,50), capQ=new T.Quaternion().setFromUnitVectors(V(0,0,1),axis), cap=Math.cos(62*RAD);
  const all=[], heavy=[], fl=Math.floor;
  const frame=(d,roll)=>{                                  // the axes place() will give this eye
    const X0=new T.Vector3().crossVectors(d,POLE).normalize(), Y0=new T.Vector3().crossVectors(d.clone().negate(),X0);
    return [X0.clone().multiplyScalar(Math.cos(roll)).addScaledVector(Y0,Math.sin(roll)),Y0.clone().multiplyScalar(Math.cos(roll)).addScaledVector(X0,-Math.sin(roll))];
  };
  const inside=(d,o,grow)=>{                               // is direction d inside eye o's almond (grown by a margin)?
    const k=d.dot(o.d); if(k<.3) return false;
    const x=(d.dot(o.X)/k)/(o.hw*grow), y=(d.dot(o.Y)/k)/(o.hw*grow*.66);
    return x*x+y*y<1;
  };
  // No eye sits on another. The few wide ones are tested one by one; the rest are kept in two
  // grids of cells (middle sizes, small sizes), so a new one only asks its neighbours.
  const grid=c=>{
    const m=new Map(), key=(x,y,z)=>(x+600)*1440000+(y+600)*1200+(z+600);
    return {
      add(o){ const k=key(fl(o.d.x/c),fl(o.d.y/c),fl(o.d.z/c)); if(!m.has(k)) m.set(k,[]); m.get(k).push(o); },
      hit(d,w){
        const x=fl(d.x/c), y=fl(d.y/c), z=fl(d.z/c);
        for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++){
          const L=m.get(key(x+i,y+j,z+k)); if(!L) continue;
          for(const o of L){
            const s=(w+o.w)*.5, vx=d.x-o.d.x, vy=d.y-o.d.y, vz=d.z-o.d.z;
            const px=(vx*o.X.x+vy*o.X.y+vz*o.X.z)/(s*1.03), py=(vx*o.Y.x+vy*o.Y.y+vz*o.Y.z)/(s*.6);
            if(px*px+py*py<1) return true;
          }
        }
        return false;
      }};
  };
  const coarse=grid(.09), fine=grid(.03), MID=1.6*RAD, WIDE=4.8*RAD;
  const upM=V(0,1,0).addScaledVector(MOON,-MOON.y).normalize(), rtM=new T.Vector3().crossVectors(upM,MOON);
  const reach=(d,fuse)=>{                                 // the same measure the shaders use, plus the ring round the moon
    const ph=Math.atan2(d.x,d.dot(S0)), a=Math.asin(Math.min(1,Math.max(-1,d.dot(POLE))))-BOW*(1-Math.cos(ph)), m=d.angleTo(MOON);
    if(fuse&&m<MOON_R*WV.ring) return WV.fuse0+(WV.fuse1-WV.fuse0)*Math.atan2(Math.abs(d.dot(rtM)),-d.dot(upM))/Math.PI;
    return Math.min(Math.hypot(a*WV.up,ph*WV.along),WV.rim+(1-m)*WV.close);
  };
  const when=(a,spread)=>T0+DUR*Math.min(a/AMAX,1.25)**(1/.85)+rnd()*spread;      // the wave reaches it
  const add=(d,w,roll,far,extra={})=>{
    const [X,Y]=frame(d,roll), o={d,w,roll,far,X,Y,hw:Math.tan(w/2),open:when(reach(d,true),d.angleTo(MOON)<MOON_R*WV.ring?.04:.16),...extra};
    all.push(o); if(w>WIDE) heavy.push(o); else (w>MID?coarse:fine).add(o);
    return o;
  };
  BIG.forEach(([x,y,w,roll,hue,kind,open,dur])=>add(aim(x,y),w*RAD,roll,true,{hue,kind,open,dur,colossal:true}));
  const pick=()=>{                                         // a direction in the part of the sky the shot can see
    for(;;){
      const z=1-rnd()*(1-cap), p=rnd()*2*Math.PI, s=Math.sqrt(1-z*z), d=V(s*Math.cos(p),s*Math.sin(p),z).applyQuaternion(capQ);
      if(d.y>-.03) return d;
    }
  };
  const scatter=(count,w0,w1,pow,farShare)=>{
    for(let i=0,tries=0;i<count&&tries<count*40;tries++){
      const w=(w0+(w1-w0)*rnd()**pow)*RAD, d=pick();
      if(d.angleTo(MOON)<MOON_R*1.09+w*.5) continue;
      if(heavy.some(o=>inside(d,o,1.1+w/o.w))||coarse.hit(d,w)||fine.hit(d,w)) continue;
      add(d,w,(rnd()-.5)*.7+(rnd()<.05?Math.PI/2:0),rnd()<farShare||d.angleTo(MOON)<MOON_R*WV.ring+w*.5); i++;   // the ones by the moon sit behind it, so it can swell over them
    }
  };
  // a few wide ones, a middle tier you can read across a room, then small ones packed into what is left
  scatter(26,5,10,1.5,1); scatter(520,1.7,4.6,1.6,.7); scatter(15000,.85,1.6,1.3,.72); scatter(9000,.62,.85,1,.75);
  all.sort((a,b)=>b.w-a.w);
  const HUES=[.0,.96,.08,.52,.83,.33,.58,.14,.45,.7];
  const lists={far:[],near:[],big:[]}, stars={far:[],near:[]};
  const star=(o,Rr,dl,s,mag)=>stars[o.far?'far':'near'].push({matrix:place(dl.clone().multiplyScalar(Rr-1),dl.clone().negate(),s,rnd()*.8).premultiply(Qm),open:o.open,seed:rnd()*60,mag});
  for(const o of all){
    const Rr=o.far?R.far:R.near, size=2*Rr*o.hw, dl=o.d.clone().applyQuaternion(Qi), k=rnd(), small=o.w<MID;
    const matrix=place(dl.clone().multiplyScalar(Rr),dl.clone().negate(),size,o.roll).premultiply(Qm);
    lists[o.colossal?'big':o.far?'far':'near'].push({matrix,open:o.open,lock:B.moonOpens+.12+.3*o.d.angleTo(MOON)/1.4+rnd()*.05,seed:rnd()*60,
      hue:o.hue??HUES[fl(rnd()*HUES.length)]+(rnd()-.5)*.05,
      kind:o.kind??(small?(k<.14?1:k<.2?2:0):(k<.14?1:k<.23?2:k<.29?3:k<.33?4:k<.37?5:k<.4?7:0)),
      pupil:.34+.14*rnd(), glow:o.colossal?.3:small?0:.25+.35*rnd(), rest:o.colossal?1:.8+.28*rnd()});
    star(o,Rr,dl,Rr*Math.max(.0075,o.hw*.9)*(.7+.6*rnd()),(.5+1.3*rnd()**2)*(1+2.5*ss(1*RAD,12*RAD,o.w)));
  }
  for(let i=0;i<7000;i++){                                 // and dust between them, which the wave puts out
    const d=pick(), o={far:true,open:when(reach(d,false),.2)};
    star(o,R.far,d.clone().applyQuaternion(Qi),R.far*.0075*(.6+.6*rnd()),.35+.9*rnd()**2);
  }
  return {lists,stars,big:all.filter(o=>o.colossal),count:all.length};
}

export async function build(ctx) {
  const root=new T.Group(), rnd=rng(88), r=rig();
  const {lists,stars,big,count}=dome(rnd), set=town(rng(31));
  if(ctx.job?.debug) console.log('sky: eyes',count);

  // ---- shells
  const shell=(order)=>{ const g=new T.Group(); g.renderOrder=order; root.add(g); return g; };
  const G={sky:shell(),far:shell(),moon:shell(),cloud:shell(),near:shell()};
  const seamU={uT:{value:0},uFront:{value:-1},uHeat:{value:0},uViolet:{value:0},uDim:{value:1},
    uP:{value:POLE},uS0:{value:S0},uMoon:{value:MOON},uCA:{value:V(0,0,0)},uCB:{value:V(0,0,0)},uCC:{value:V(0,0,0)},uTA:{value:V(1,1,1)},uTB:{value:V(1,1,1)},uTC:{value:V(1,1,1)},uMoonR:{value:MOON_R}};
  const sky=new T.Mesh(new T.SphereGeometry(R.sky,48,32),new T.ShaderMaterial({vertexShader:shellV,fragmentShader:skyF,side:T.BackSide,
    depthWrite:false,uniforms:{...seamU,...U({uTip:-2,uSlit:0,uFlash:0,uGlow:0,uLash:0,uSeam:1})}}));
  sky.renderOrder=-30; sky.frustumCulled=false; G.sky.add(sky);
  const cloud=new T.Mesh(new T.SphereGeometry(R.cloud,48,32),new T.ShaderMaterial({vertexShader:shellV,fragmentShader:cloudF,side:T.BackSide,
    ...premult,uniforms:{...seamU,...U({uRecoil:0,uDuo:0,uBigD:big.map(o=>o.d.clone()),uBigX:big.map(o=>o.X),
      uBigS:big.map(o=>new T.Vector2(o.hw,o.open)),uBigO:big.map(()=>0)})}}));
  cloud.renderOrder=-2; cloud.frustumCulled=false; G.cloud.add(cloud);
  const starMesh=list=>{
    const m=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:starV,fragmentShader:starF,
      uniforms:{uT:seamU.uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending}),list.length);
    const a=new Float32Array(list.length*4);
    list.forEach((s,i)=>{ m.setMatrixAt(i,s.matrix); a.set([s.open,s.seed,s.mag,0],i*4); });
    m.geometry.setAttribute('aS',new T.InstancedBufferAttribute(a,4)); m.frustumCulled=false; return m;
  };
  const farStars=starMesh(stars.far), nearStars=starMesh(stars.near);
  farStars.renderOrder=-8; nearStars.renderOrder=-1; G.far.add(farStars); G.near.add(nearStars);
  const farEyes=crowd(lists.far), nearEyes=crowd(lists.near);
  farEyes.renderOrder=-6; nearEyes.renderOrder=1; G.far.add(farEyes); G.near.add(nearEyes);
  farEyes.u.uRim?.value.setRGB(.05,.004,.12);
  // each giant is its own draw, so its lids can be lifted slowly by hand
  const bigEyes=lists.big.map(e=>{ const m=crowd([e]); m.renderOrder=-6; G.far.add(m); m.u.uRim?.value.setRGB(.05,.004,.12); return m; });
  const crowds=[[farEyes,G.far,R.far],[nearEyes,G.near,R.near],...bigEyes.map(m=>[m,G.far,R.far])];
  const grade=new T.Mesh(new T.SphereGeometry(256,48,32),new T.ShaderMaterial({vertexShader:shellV,fragmentShader:tintF,side:T.BackSide,uniforms:seamU,
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}));
  grade.renderOrder=3; grade.frustumCulled=false; G.moon.add(grade);
  const haze=new T.Mesh(new T.SphereGeometry(250,48,12,0,Math.PI*2,Math.PI*.3,Math.PI*.24),new T.ShaderMaterial({vertexShader:shellV,fragmentShader:hazeF,
    side:T.BackSide,...premult,uniforms:{uHeat:seamU.uHeat,uViolet:seamU.uViolet,uT:seamU.uT,uCA:seamU.uCA,uDim:{value:1}}}));
  haze.renderOrder=5; haze.frustumCulled=false; G.sky.add(haze);
  const QE=2.6, moon=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:moonV,fragmentShader:moonF,...premult,
    uniforms:U({uQ:QE,uT:0,uOpen:0,uLine:0,uPupil:.36,uFlare:0,uBurn:0,uVein:0,uHot:0,uGain:1,uDusk:0,uPull:0,uVTip:0,uWetL:0,uGaze:new T.Vector2(),uShake:new T.Vector2()})}));
  moon.renderOrder=-4; moon.frustumCulled=false; moon.matrixAutoUpdate=false; G.moon.add(moon);
  const beam=new T.Mesh(new T.PlaneGeometry(2,1,1,48).translate(0,.5,0),new T.ShaderMaterial({vertexShader:beamV,fragmentShader:beamF,
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:U({uA:V(0,0,0),uB:V(0,1,0),uC:V(1,.86,.62),uR:new T.Vector2(1,1),uK:0,uT:0})}));
  beam.renderOrder=8; beam.frustumCulled=false; beam.visible=false; root.add(beam);
  const bu=beam.material.uniforms;
  const mu=moon.material.uniforms, su=sky.material.uniforms, cu=cloud.material.uniforms;

  // ---- the town and her
  const townU={uSky:{value:new T.Vector3()},uHaze:{value:new T.Vector3()},uT:seamU.uT,uSpot:{value:new T.Vector4()},uSpotC:{value:new T.Vector3(.95,.66,.36)},uShade:{value:new T.Vector3()},uCool:{value:0},uLamp:{value:1}};
  const mat=(base,o={})=>new T.ShaderMaterial({vertexShader:townV,fragmentShader:townF,uniforms:{...townU,
    ...U({uBase:new T.Vector3(...base),uEmit:new T.Vector3(...(o.emit||[0,0,0])),uHazeK:o.haze??.004,uWin:o.win?1:0,uLit:o.lit??.15,uUp:o.up??.4,
      uCell:new T.Vector2(...(o.cell||[.85,1.25]))})}});
  const inst=(geo,list,m)=>{ const x=new T.InstancedMesh(geo,m,list.length); list.forEach((q,i)=>x.setMatrixAt(i,q)); x.frustumCulled=false; root.add(x); return x; };
  const dark=[.011,.005,.035], box=new T.BoxGeometry(1,1,1);
  inst(box,set.walls,mat(dark,{win:1})); inst(box,set.props,mat([.008,.004,.028])); inst(box,set.ground,mat([.008,.004,.028],{up:.75}));
  inst(box,set.far,mat([.012,.006,.045],{win:1,lit:.3,cell:[1.7,2.3],haze:.0085}));
  const farM=mat([.01,.005,.04],{haze:.0085}); inst(box,set.farP,farM); inst(new T.CylinderGeometry(1,1,1,10),set.farCyl,farM); inst(new T.ConeGeometry(1,1,10),set.farCone,farM);
  [[.03,.012,.07],[.05,.01,.04],[.012,.03,.06]].forEach((c,i)=>set.cloth[i].length&&inst(box,set.cloth[i],mat(c)));
  inst(new T.CylinderGeometry(1,1,1,14),set.cyl,mat([.009,.004,.03])); inst(new T.ConeGeometry(1,1,14),set.cone,mat([.009,.004,.03]));
  const wireM=mat([.006,.003,.022]); set.wires.forEach(g=>root.add(new T.Mesh(g,wireM)));
  set.lamps.forEach(([m,c])=>{ const x=new T.Mesh(box,mat([0,0,0],{emit:c.map(v=>v*2.2)})); x.matrixAutoUpdate=false; x.matrix.copy(m); root.add(x); });
  const g=girl(r); g.root.position.set(0,2.1,-5.5); root.add(g.root);
  // The kit has no pose with both arms up, so after pose() her arm joints are turned here: each
  // wrist reaches for the back of her head, elbows out. Same two-bone reach the kit uses.
  const armOf=mark=>{ const fore=mark?.parent?.parent, arm=fore?.parent; return arm?{fore,arm,bend:arm.children.find(c=>c.material?.uniforms?.uBA)?.material.uniforms.uBA}:null; };
  const ARMS=[[armOf(g.leftPalm),-1],[armOf(g.rightHand),1]].filter(a=>a[0]), torso=g.chest.parent;   // if the kit's arms are ever built another way, she keeps the kit's pose
  const qI=new T.Quaternion(), mB=new T.Matrix4(), vA=V(), vB=V(), vC=V(), vX=V(), vY=V(), vZ=V(), cl1=x=>Math.min(1,Math.max(-1,x));
  const overHead=k=>{
    if(k<=0) return;
    g.root.updateMatrixWorld(true);
    const hp=torso.worldToLocal(g.head.getWorldPosition(vA)), l1=.25, l2=.245;
    for(const [A,sd] of ARMS){
      const d=vB.set(hp.x+sd*.07,hp.y+.09,hp.z+.04).sub(A.arm.position), len=Math.min(Math.max(d.length(),.08),(l1+l2)*.999); d.normalize();
      const fold=Math.PI-Math.acos(cl1((l1*l1+l2*l2-len*len)/(2*l1*l2))), an=Math.acos(cl1((l1*l1+len*len-l2*l2)/(2*l1*len)));
      const f=vC.set(sd,.3,-.4); f.addScaledVector(d,-f.dot(d)).normalize();
      vY.copy(d).multiplyScalar(-Math.cos(an)).addScaledVector(f,-Math.sin(an));
      vZ.copy(f).multiplyScalar(Math.cos(an)).addScaledVector(d,-Math.sin(an));
      A.arm.quaternion.slerp(qI.setFromRotationMatrix(mB.makeBasis(vX.crossVectors(vY,vZ),vY,vZ)),k);
      A.fore.rotation.set(A.fore.rotation.x+(fold-A.fore.rotation.x)*k,A.fore.rotation.y*(1-k),0);
      const q=A.fore.quaternion, w=cl1(q.w), sn=Math.sqrt(1-w*w); let ang=2*Math.acos(w); if(ang>Math.PI) ang-=2*Math.PI;
      if(A.bend) sn<1e-5?A.bend.value.set(1,0,0,0):A.bend.value.set(q.x/sn,q.y/sn,q.z/sn,ang);
    }
  };
  const back=track([[30.62,0],[30.82,.3,'out'],[31.08,.6,'io'],[34.4,.6,'lin'],[34.5,.66,'out'],[35.0,.66,'lin'],[35.2,1,'out']]);

  // ---- the camera
  const TWIST=2.1, HIT=4/30, LAND=6/30;                    // the fx overlay's impact frames end; our snap has landed
  const pitch=track([[29.2,19.5],[29.38,18,'io'],[29.86,47,'whip'],[30.03,44.5,'io'],[33.4,45.5,'io'],[34.4,46,'io'],[35+HIT,46,'lin'],[35+LAND,28.5,'snap'],[36.2,29,'io']]);
  const fov=track([[29.2,40],[29.38,39,'io'],[29.84,97,'whip'],[30.02,94,'io'],[33.4,91,'io'],[34.38,87,'in'],[34.46,81,'snap'],[35+HIT,80,'lin'],[35+LAND,85,'snap'],[36.2,82,'io']]);
  // at the pin we drop in low and close behind her: she is the dark shape in the lower third, the moon over her
  const camX=track([[29.2,.3],[29.9,0,'whip'],[31.5,-.9,'io'],[33.4,.8,'io'],[35+HIT,.3,'io'],[35+LAND,.38,'snap'],[36.2,.3,'io']]);
  const camY=track([[29.2,.55],[29.9,.5,'whip'],[33.4,1.4,'io'],[35+HIT,1.6,'io'],[35+LAND,2.42,'snap'],[36.2,2.36,'out']]);
  const camZ=track([[29.2,6.2],[29.36,6.35,'io'],[29.88,3.4,'whip'],[33.4,3.1,'io'],[35+HIT,3.0,'io'],[35+LAND,-2.2,'snap'],[36.2,-2.5,'out']]);
  const roll=track([[30,0],[33.4,-3,'io'],[35+HIT,-4.5,'io'],[35+LAND,-1.5,'snap']]);
  // the moon
  // the lids: a peek with something sliding under it, a squeeze, then flung open too far and settling
  const mOpen=track([[33.52,0],[33.6,.2,'out'],[33.68,.16,'io'],[33.76,.04,'io'],[33.82,.35,'in'],[33.9,1.18,'out'],[34.0,.96,'io'],[34.1,1,'io'],[34.3,1,'lin'],[34.4,1.1,'io'],[34.47,.9,'whip'],[34.6,1.07,'out'],[35.0,1.05,'io'],[35.05,1.2,'snap']]);
  // it looks about, winds back, whips down to her, goes past, and comes back to rest on her
  const gx=track([[33.5,-.55],[33.74,.5,'io'],[33.98,.5,'lin'],[34.03,-.46,'snap'],[34.2,-.44,'lin'],[34.25,-.12,'snap'],[34.31,-.11,'lin'],[34.4,-.2,'io'],[34.47,.04,'whip'],[34.56,-.015,'io'],[34.66,0,'io']]);
  const gy=track([[33.5,.02],[33.74,.06,'lin'],[33.88,.42,'io'],[33.98,.36,'lin'],[34.03,.26,'snap'],[34.2,.28,'lin'],[34.25,.46,'snap'],[34.31,.45,'lin'],[34.4,.56,'io'],[34.47,-.2,'whip'],[34.56,.03,'io'],[34.66,-.03,'io']]);
  const pupil=track([[33.6,.4],[34.4,.37,'io'],[34.5,.42,'out'],[34.7,.3,'io'],[35.0,.3,'lin'],[35.04,.1,'snap'],[35.14,.16,'io'],[35.22,.16,'lin'],[35.42,.085,'snap'],[36.2,.095,'io']]);
  const mRad=track([[33.4,1],[34.0,1.04,'out'],[35.0,1.06,'io'],[35.06,1.12,'snap'],[35+LAND,1.2,'io'],[36.2,1.25,'io']]);
  const slit=track([[T0,0],[31.2,.004,'out'],[33.2,.006,'io'],[35.0,.007,'io'],[35.05,.01,'snap'],[36.2,.008,'out']]);
  const tmp=new T.Vector3(), tgt=new T.Vector3(), setShell=(grp,Rr,Rv,cam)=>grp.position.copy(cam).multiplyScalar(1-Rr/Rv).addScaledVector(C0,Rr/Rv);

  return {root, update(t,shot,camera){
    const after=t-B.moonPin, pin=after>=0, hold=ss(.5,.85,after);                      // the freeze, then the tremble
    const jolt=(t>=B.tear?Math.exp(-(t-B.tear)*7):0)+(t>=B.moonFinds?.6*Math.exp(-(t-B.moonFinds)*9):0);
    const trem=hold*(.6+.5*sat(after-.3))+ss(B.domeStart,B.domeEnd,t)*.05;
    const sx=wob(t,43,1)*(.05*jolt+.024*trem), sy=wob(t,37,4)*(.05*jolt+.024*trem);
    camera.fov=fov(t);
    camera.position.set(camX(t)+sx*.5,camY(t)+sy*.5,camZ(t));
    camera.rotation.set((pitch(t)+sy*14)*RAD,sx*14*RAD,(roll(t)+wob(t,29,2)*trem*.5)*RAD,'YXZ');
    const cam=camera.position;
    G.sky.position.copy(cam); setShell(G.far,R.far,RV.far,cam); setShell(G.moon,R.moon,RV.moon,cam);
    setShell(G.cloud,R.cloud,RV.cloud,cam); setShell(G.near,R.near,RV.near,cam);

    // the seam and the wave
    const heat=ss(T0-.05,T0+.25,t), k=sat((t-B.tear)/.17), wave=t<T0?-1:AMAX*((t-T0)/DUR)**.85;
    const blood=.6*ss(33.4,34.3,t)+(pin?.4*E.out(sat(after/.13)):0);
    seamU.uT.value=t; seamU.uFront.value=wave; seamU.uHeat.value=heat; seamU.uViolet.value=ss(B.tear,B.tear+.5,t);
    const keyed=(K,us,gamma)=>{                                                       // three colours from a keyed table
      let i=1; while(i<K.length-1&&t>K[i][0]) i++;
      const k=E.io(sat((t-K[i-1][0])/(K[i][0]-K[i-1][0])));
      us.forEach((u,j)=>u.value.set(...K[i-1][j+1].map((v,n)=>(v+(K[i][j+1][n]-v)*k)**gamma)));
    };
    keyed(SKYC,[seamU.uCA,seamU.uCB,seamU.uCC],2.2); keyed(TINT,[seamU.uTA,seamU.uTB,seamU.uTC],1);
    su.uSeam.value=1-ss(31.5,32.7,t); haze.material.uniforms.uDim.value=1-(pin?.45*E.out(sat(after/.13)):0);
    su.uTip.value=t<B.tear?-2:-.8+2.8*k*k; su.uSlit.value=slit(t)*(1+.12*wob(t,31,3)*(heat+hold));
    su.uFlash.value=t<B.tear?0:Math.exp(-(t-B.tear)*3.6)*1.5;
    su.uGlow.value=t<B.tear?0:.5+.25*ss(T0,31.4,t);
    su.uLash.value=t<B.tear?0:.25+1.1*Math.exp(-(t-B.tear)*3)-.15*ss(T0,31.6,t);
    cu.uRecoil.value=t<B.tear?0:E.back(sat((t-B.tear)/.45));

    // the moon
    const mr=MOON_R*mRad(t);
    moon.matrix.copy(place(tmp.copy(MOON).multiplyScalar(R.moon),tgt.copy(MOON).negate(),R.moon*Math.tan(mr)*QE,0));
    seamU.uMoonR.value=mr;
    const quiver=ss(33.4,33.5,t)*(1-ss(33.56,33.7,t));
    mu.uT.value=t; mu.uLine.value=E.out(sat((t-B.moonOpens)/.16)); mu.uOpen.value=mOpen(t)*(1+.012*wob(t,53,7)*hold);
    mu.uGaze.value.set(gx(t)+.006*wob(t,71,1)*(1+3*hold),gy(t)+.006*wob(t,63,5)*(1+3*hold));
    mu.uPupil.value=pupil(t)*(1+.05*wob(t,59,2)*hold);
    mu.uFlare.value=pin?.7*Math.exp(-after*5)+.3+.12*hold*wob(t,23,9):0;
    mu.uBurn.value=pin?E.out(sat(after/.12)):0;
    mu.uVein.value=.36*ss(33.9,34.9,t)+(pin?.64*E.out(sat((after-.09)/.55)):0);
    mu.uVTip.value=pin?ss(.05,.12,after)*(1-ss(.5,.75,after)):0; mu.uPull.value=E.out(sat((t-35.2)/.26));
    mu.uWetL.value=ss(33.4,33.44,t)*(1-ss(33.95,34.15,t));
    mu.uDusk.value=pin?.92*E.out(sat(after/.13)):0;
    mu.uHot.value=.75*ss(31.2,33.2,t)+.25*blood;
    mu.uShake.value.set(wob(t,67,3)*.01*(quiver+hold*.5),wob(t,59,8)*.01*(quiver+hold*.5));

    // the giants: each lifts its lids in its own time, and its cloud parts a little ahead of it and stays wrapped round it
    big.forEach((o,i)=>{
      bigEyes[i].u.uShut.value=1-slowOpen((t-o.open)/o.dur);
      cu.uBigO.value[i]=E.out(sat((t-o.open+.22)/(o.dur*.75+.22)));
      const dv=tmp.copy(o.d).multiplyScalar(R.far).add(G.far.position).sub(cam).normalize(), oc=tgt.copy(cam).sub(G.cloud.position), b=oc.dot(dv);
      cu.uBigD.value[i].copy(dv).multiplyScalar(-b+Math.sqrt(Math.max(b*b-oc.lengthSq()+R.cloud*R.cloud,0))).add(oc).normalize();
    });
    // the eyes: they search, then look to the moon as it opens, then come down to her with it
    const find=E.snap(sat((t-B.moonFinds)/.12));
    const clock=pin?B.moonPin+Math.max(after-.5,0):t;                                 // their own time stops for the beat
    for(const [m,grp,Rr] of crowds){
      m.u.uT.value=clock; m.u.uConstrict.value=pin?1:0; m.u.uWide.value=pin?1:.5*find;
      m.u.uSync.value=ss(33.2,33.29,t)*(1-ss(33.33,33.42,t));
      m.u.uTarget.value.copy(grp.position).addScaledVector(MOON,Rr*.62).lerp(cam,find);
      m.u.uGain.value=(grp===G.far?.85:1)*(1-.2*blood-(pin?.2*E.out(sat(after/.13)):0));
      m.u.uVeins.value=1+find+(pin?E.out(sat((after-.1)/.4)):0); m.u.uTear.value=.6*ss(.5,1.1,after);
    }

    // the town takes the sky's colour; she is a rim of it
    const hotSky=ss(T0,B.domeEnd,t);
    const vio=seamU.uViolet.value;
    townU.uSky.value.set(.05,.16,.5).lerp(tmp.set(.2,.07,.55),vio).lerp(tmp.copy(seamU.uCB.value).lerp(seamU.uCA.value,.35),hotSky).multiplyScalar(.6+.3*hotSky+jolt*.8);
    townU.uHaze.value.set(.03,.09,.38).lerp(tmp.set(.12,.05,.42),vio).lerp(tmp.copy(seamU.uCB.value).multiplyScalar(.7),hotSky);
    const cower0=pin?E.out(sat(after/.2)):0, duo=pin?E.out(sat(after/.16)):0;
    cu.uDuo.value=pin?E.out(sat((after-.1)/.1)):0; townU.uCool.value=duo; townU.uLamp.value=1-.72*duo; townU.uShade.value.set(.012,.002,.042).multiplyScalar(duo);
    townU.uHaze.value.lerp(tmp.set(.05,.005,.13),duo*.85);
    // the beam: from the pupil to where she crouches. It stabs down thin at the pin and opens.
    beam.visible=pin;
    if(pin){
      const wk=.12+.88*E.snap(sat(after/.1)), hp=g.chest.getWorldPosition(tgt), gz=mu.uGaze.value;
      bu.uA.value.set(hp.x,2.1,hp.z);
      bu.uB.value.set(Math.sin(gz.x)*Math.cos(gz.y)/QE,Math.sin(gz.y)/QE,0).applyMatrix4(moon.matrix).add(G.moon.position);
      bu.uR.value.set(.66*wk,1.7*wk); bu.uT.value=t; bu.uK.value=(after<HIT?1.6:1)*(1+.06*wob(t,41,3)*hold);
      townU.uSpot.value.set(hp.x,hp.z,.7*wk,1);
    } else townU.uSpot.value.w=0;
    // she is lit by the sky: a soft key from it, and a thin rim in its colour of the moment
    const rimC=tmp.set(.21,.88,1).lerp(tgt.set(.6,.4,1),vio).lerp(tgt.copy(seamU.uCA.value).multiplyScalar(1.2).addScalar(.06),hotSky);
    rimC.lerp(tgt.set(1,.84,.6),duo);                                                // and after the pin, of the beam she is in
    r.key(V(0,.79,-.62),new T.Color(0x5a6ad6).lerp(new T.Color(0xffdcae),duo),.3+.25*duo);
    r.ambient(new T.Color(0x565c96).lerp(new T.Color(0x6a3a78),hotSky).lerp(new T.Color(0x2c1658),duo),.8-.1*hotSky-.3*blood-.2*duo);
    r.rim(new T.Color(rimC.x,rimC.y,rimC.z),1.5+.6*hotSky-.5*cower0+1.6*duo);
    for(const m of Object.values(g.materials)) if(m.uniforms.uRimK) m.uniforms.uRimK.value=.55-.25*duo;
    const lookUp=E.back(sat((t-29.2)/.36)), cower=pin?E.back(sat((after-.02)/.22)):0, flinch=jolt;
    g.pose(t,{look:(.08+1.02*lookUp)*(1-cower)-1.25*cower,lean:(.45*lookUp+.3*flinch)*(1-cower)-1.0*cower,arms:.15+.4*flinch,crouch:.25*flinch+3.4*cower,
      tremble:ss(B.domeStart,B.domeEnd,t)*.6+cower,turn:.12*Math.sin(t*1.3)*(1-cower),clutch:ss(31.2,32.5,t)*(1-cower),stumble:back(t),tilt:.07*lookUp*(1-cower),
      wind:Math.min(1,.15+.7*jolt)*(1-.6*cower0),fist:.3+.6*cower});
    // she twists away from the stare as she drops, so we see her folded up small and not just her back; turned on the spot
    g.root.rotation.y=0; g.root.position.set(0,2.1,-5.5);
    if(cower0>0){
      g.root.updateMatrixWorld(true);
      const c=g.chest.getWorldPosition(tgt), ox=c.x, oz=c.z+5.5, a=TWIST*cower0, cs=Math.cos(a), sn=Math.sin(a);
      g.root.rotation.y=a; g.root.position.set(ox-(ox*cs+oz*sn),2.1,-5.5+oz-(-ox*sn+oz*cs));
    }
    overHead(cower);

    const L=ctx.look, whip=ss(29.36,29.6,t)*(1-ss(29.7,29.9,t)), land=pin?Math.exp(-Math.max(after-HIT,0)*6)*(after>=HIT?1:0):0;
    L.bg=[.01,.02,.1]; L.exposure=1+.22*(t>=B.tear?Math.exp(-(t-B.tear)*6):0);
    L.bloom=.9+.1*hotSky+(pin?.12:0);
    L.warp=.1*ss(29.4,30,t);
    L.aberration=1+.3*hotSky+2*jolt+1.4*land+(pin?.5*hold:0);
    L.vignette=1.05+.25*blood;
    L.split=.35*jolt+.3*land*Math.exp(-Math.max(after-HIT,0)*6)+(pin?.12*hold*Math.abs(wob(t,27,6)):0);
    if(t>=33.7){                                 // the impact frame and its speed lines aim at the moon
      camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      tmp.copy(MOON).multiplyScalar(R.moon).add(G.moon.position).project(camera);
      L.centre=[.5+.5*tmp.x,.5+.5*tmp.y];
    }
    // no streaks of ours on the impact frames themselves; the push-in streaks as it lands, then the picture is still
    L.zoomBlur=Math.max(.25*whip,after>=HIT&&after<HIT+.1?.3*(1-(after-HIT)/.1):0);
  }};
}
