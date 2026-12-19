import * as T from 'three';
import {lib} from '../kit/glsl.js';
import {beats,heartbeats} from '../story.js';

// Her eyes, twice: `her` (7.4–10) and `shut` (36.2–39.6). Both are drawn flat,
// like cel animation, by one fragment shader on a card that fills the lens.
// The drawing lives in "face units": each eye is 2 wide (corners at ±1 around
// its centre), the eyes sit at x = ±1.75, y = 0, and up is the top of her head.
// A view is a 3×3 matrix from the screen to the face, so the same drawing can
// be framed as one huge eye, a tilted pair, or two stacked manga panels.
// The eye itself follows kit/eye.js 'girl' (lash band, wing, flicks, iris layers,
// highlights), so it is the eye that opens in the palm at the end.
//   node render.mjs --shot=her  --t=7.45,7.55,7.7,8.0,8.5,8.8,9.1,9.38,9.5,9.9 --scale=.5 --samples=2 --sheet --cols=5 --out=out/face/her
//   node render.mjs --shot=shut --t=36.3,36.9,36.98,37.07,37.2,37.5,37.95,38.25,38.45,38.7 --scale=.5 --samples=2 --sheet --cols=5 --out=out/face/shut
// Motion, twelve consecutive frames at a time: the gasp --range=223-234, the pupils --range=234-245,
// the flick --range=280-291, the squeeze --range=1104-1115 (add --scale=.4 --samples=2 --sheet --cols=12 --tw=165).
export const cuts=[8.7];
const NL=21, EX=1.75;

const vertex=`varying vec2 vS; void main(){ vS=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const fragment=`
#define NL ${NL}
#define EX ${EX.toFixed(2)}
varying vec2 vS;
uniform mat3 uView[2]; uniform vec4 uSplit, uSky, uDrip; uniform vec3 uPx;
uniform vec4 uEye[2], uEyeB[2], uBrow[2], uLockA[NL], uLockB[NL], uDrop[5];
uniform vec4 uJit, uLight, uGlow, uRefl, uFx, uHairK, uRoom, uAct, uAfter; uniform vec3 uFocus; uniform float uT, uMote, uBurst;
vec2 gS; float gShd;   // this pixel on the screen; the fringe's shadow here
${lib}
float tri(float x){return abs(fract(x)-.5)*2.;}
float cov(float d,float p){return clamp(.5-d/p,0.,1.);}
// A curved thorn (a lash, the wing) from b along ang: length L, half-width w, curl k, taper power e. As in kit/eye.js.
float thorn(vec2 p,vec2 b,float ang,float L,float w,float k,float e,float aa){
  vec2 d=vec2(cos(ang),sin(ang)),l=p-b; float u=dot(l,d),v=dot(l,vec2(-d.y,d.x))-k*u*u,t=clamp(u/L,0.,1.);
  return smoothstep(aa,-aa,max(abs(v)-w*(1.-pow(t,e)),max(-u-w,u-L)));
}
// A tapered, curling spike (a lash, a crease, a hatch mark) from a to b.
float spike(vec2 p,vec2 a,vec2 b,float w,float bend,float aa){
  vec2 ba=b-a; float L=length(ba); vec2 n=ba/L, pa=p-a;
  float h=dot(pa,n)/L, hc=clamp(h,0.,1.), v=pa.x*n.y-pa.y*n.x-bend*L*hc*hc;
  float d=abs(v)-w*(1.-hc);
  d=max(d,max(-h-.08,h-1.)*L);
  return smoothstep(aa,-aa,d);
}
// A brush stroke along y=f(x): it swells quickly and tapers away slowly.
float arc(float dy,float x,float x0,float x1,float w,float aa){
  float u=(x-x0)/(x1-x0), e=smoothstep(0.,.3,u)*smoothstep(1.,.25,u);
  return smoothstep(w*e+aa,w*e-aa,abs(dy))*step(.001,e);
}
// One lock of hair, root A.xy to tip A.zw. Returns the depth inside (>0) and
// k = (across −1…1, along 0…1, half-width).
float lockD(vec2 p,vec4 A,vec4 B,out vec3 k){
  vec2 ax=A.zw-A.xy; float len=length(ax); ax/=len; vec2 pr=p-A.xy;
  float u=dot(pr,ax)/len, v=pr.x*ax.y-pr.y*ax.x, uc=clamp(u,0.,1.);
  float c=B.y*len*sin(3.14159*uc)+B.w*pow(uc,2.5);
  float w=B.x*pow(1.-uc,.55)*(1.+.4*sin(3.14159*uc));
  k=vec3((v-c)/max(w,1e-3),u,w);
  return u>1.?-length(vec2((u-1.)*len,v-c))-.001:(w-abs(v-c))*.85;   // past the tip: the distance to it, so nothing leaks sideways
}
// The eyelids. x runs from the inner corner (−1) to the outer (+1).
float lidU(float x,float O){ float s=clamp(x,-1.,1.), u=s+.13*(1.-s*s); return O*.82*pow(max(1.-u*u,0.),.55); }
float lidL(float x,float O){ float s=clamp(x,-1.,1.), u=s-.22*(1.-s*s); return -O*.5*pow(max(1.-u*u,0.),.8); }
float lidBase(float x,float O,float S){ float s=clamp(x,-1.,1.), k=min(S,1.); return mix(.05,.12,k)*x-mix(.17,-.11,k)*(1.-s*s)*(1.-min(O,1.)); }
float lidW(float x,float S){ return mix(.04,.135,smoothstep(-1.,.7,x))*smoothstep(-1.1,-.75,x)*mix(1.,.6,smoothstep(.75,1.02,x))*(1.+.55*min(S,1.)); }

// The eyes of the sky, mirrored in hers: a jittered grid of small watching eyes.
vec3 skyHot(){ return mix(lin(vec3(1.,.66,.84)),lin(vec3(1.,.5,.98)),uSky.y)*(1.15+.35*uSky.y); }
vec4 tiny(vec2 uv,float t,float seed,float die,float ol){   // die: how many have gone out; ol: with an ink outline
  vec2 id=floor(uv), f=fract(uv)-.5; float h=h21(id+seed*17.3);
  if(h<.1||h21(id+9.9+seed)<die) return vec4(0.);
  f-=(vec2(h21(id+3.1+seed),h21(id+7.7+seed))-.5)*.34;
  if(h>.55) f-=.1*vec2(sin(t*.9+h*40.),cos(t*.7+h*31.));
  float rot=(h21(id+5.5+seed)-.5)*1.5, cr=cos(rot), sr=sin(rot);
  mat2 Rm=mat2(cr,-sr,sr,cr);
  vec2 c=Rm*f/(.27+.2*h21(id+11.3+seed));
  float kk=floor(t*1.7+h*7.);
  vec2 go=Rm*(vec2(h21(id+kk),h21(id+kk*1.7+2.))-.5)*1.7*(1.-uSky.x)*vec2(.4,.17);   // glancing about; then every one of them straight out at us
  float per=1.1+2.2*h, ph=fract(t/per+h*9.)*per;
  float blink=max(smoothstep(.0,.04,ph)*(1.-smoothstep(.07,.16,ph)),uRefl.w);
  float d=abs(c.y)-.6*(1.-blink*.95)*(1.-c.x*c.x);
  float in_=smoothstep(.1,-.06,d)*step(abs(c.x),1.);
  float lc=length((c-go)*vec2(1.,.92));
  vec3 hc=lin(mix(vec3(.55),hue(h21(id+1.7+seed)*.38+.78),.92))*1.5;   // magenta, red, amber, violet…
  if(h>.82) hc=lin(vec3(.2,.95,1.))*1.5;                                   // …and a few cyan
  vec3 col=mix(vec3(1.25,1.1,1.2),hc,smoothstep(.5,.4,lc));
  col=mix(col,vec3(.03,.0,.06),smoothstep(.2,.12,lc));
  if(ol<.5) return vec4(col*in_,in_);
  float o=smoothstep(.27,.13,d)*step(abs(c.x),1.16);
  return vec4(mix(vec3(.09,.0,.1),col,in_)*o,o);
}
float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float boke(vec2 d,float r){float l=length(d)/r;return smoothstep(1.,.84,l)*(.6+.4*smoothstep(.5,.95,l));}
// Her bedroom, far behind her and far out of focus: the window's blue, the desk lamp, the fairy lights
// over the bed (the colours kit/bedroom.js paints them). It is drawn on the screen, not on her face,
// so it slides against her when she moves. uRoom.z puts out the lights near the corner she will look into.
vec3 bedroom(vec2 s){
  vec2 r=s-uRoom.xy; float dk=1.-.9*uRoom.z*smoothstep(.62,.12,length(r-vec2(.4,.88)));
  vec3 c=mix(lin(vec3(.34,.15,.56)),lin(vec3(.1,.045,.27)),smoothstep(.2,1.05,r.y+.3*r.x));            // violet wall
  vec2 w=mat2(.93,-.37,.37,.93)*(r-vec2(-.03,.93)); float wd=bx(w,vec2(.2,.29));                         // the window, tilted with the camera
  vec3 wc=mix(lin(vec3(.62,.5,1.)),lin(vec3(.2,.56,1.)),smoothstep(-.3,.0,w.y))*.85;
  float pane=smoothstep(.05,-.03,wd)*(1.-.8*smoothstep(.045,.008,abs(w.x)))*(1.-.8*smoothstep(.045,.008,abs(w.y+.06)));
  c+=lin(vec3(.2,.42,1.))*.3*exp(-max(wd,0.)*5.5); c=mix(c,wc,pane*.95);
  vec2 l=r-vec2(.49,.47);                                                                             // the desk lamp
  c+=lin(vec3(1.,.42,.22))*(.7*exp(-length(l)*7.)+.2*exp(-length(l)*2.2))*dk;
  c=mix(c,lin(vec3(1.,.74,.36))*1.5,boke(l,.062)*dk);
  for(int i=0;i<8;i++){                                                                               // fairy lights along their wire
    float k=float(i), u=(k+.5)/8.; vec2 b=mix(vec2(-.2,1.0),vec2(.6,.66),u)-vec2(0.,.09*sin(3.1416*u))+.012*vec2(sin(k*2.+uT*.8),cos(k*3.+uT*.6));
    int m=i-6*(i/6); vec3 fc=m==3?lin(vec3(1.,.5,.69)):m==5?lin(vec3(.5,.91,1.)):lin(vec3(1.,.72,.38));
    float on=dk*(.75+.25*sin(uT*2.3+k*1.9))*(1.-uRoom.z*step(.5,u)*step(u,.9));
    c+=fc*(1.1*boke(r-b,.03+.012*h11(k+4.))+.35*exp(-length(r-b)*16.))*on;
  }
  for(int i=0;i<5;i++){ float k=float(i); vec2 b=vec2(-.1+.17*k+.08*h11(k*3.),.52+.5*h11(k*5.+1.));        // dim things catching the light
    c+=mix(lin(vec3(.5,.2,.9)),lin(vec3(.2,.5,.9)),h11(k))*.22*boke(r-b,.05+.04*h11(k+9.))*dk; }
  return c*dk;
}

// One eye with its lids and lashes, over whatever is in col. q is eye-local
// with the outer corner at +x. e = (open, gaze x, gaze y, pupil),
// f = (squeeze, iris size, wet, lower lid tremble). thru: ink that shows through hair.
vec3 eyeDraw(vec3 col,vec2 q,vec4 e,vec4 f,float fi,float px,vec3 skinS,out float thru,out float em){
  float aa=px*1.3, M=uLight.z, O=e.x, S=f.x, cx=clamp(q.x,-1.,1.), x2=1.-cx*cx;
  vec3 ink=lin(vec3(.075,.03,.11));
  float base=lidBase(q.x,O,S)+min(S,1.)*.011*sin(q.x*7.+uJit.w*.8+fi*2.)*x2;
  float tre=f.w*.022*sin(q.x*8.+uJit.w*(1.+fi*.3)+fi*2.)*x2;
  float up=lidU(q.x,O)+base, lo=lidL(q.x,O)+base+tre;
  float inX=smoothstep(1.+aa,1.-aa,abs(q.x));
  float dU=up-q.y, dL=q.y-lo;
  float inside=smoothstep(-aa,aa,min(dU,dL))*inX*smoothstep(.03,.1,O);
  float th=lidW(q.x,S);

  // The white, with the lid's shadow cut hard across the top.
  vec3 wh=mix(lin(vec3(.995,.965,.94)),lin(vec3(1.,.84,.93)),M);
  vec3 whS=mix(lin(vec3(.72,.63,.9)),lin(vec3(.55,.22,.66)),M);
  float lit=smoothstep(-aa,aa,dU-(.13+.1*x2)*min(O,1.2));
  vec3 ball=mix(whS,wh,lit);
  ball=mix(ball,lin(vec3(1.,.6,.62)),smoothstep(.74,1.02,-q.x)*.85);
  ball=mix(ball,ball*lin(vec3(1.,.84,.86)),smoothstep(.55,1.,q.x)*.7);
  ball+=lin(vec3(1.,.62,.2))*.3*uLight.y*smoothstep(.55,.0,dL)*(1.-M);

  // The iris, layered as kit/eye.js draws hers so it is the same eye: gold below, amber, deep
  // above, fibres, dark teeth in from an inked rim, a bright lower crescent, three sparks.
  float R=.62*f.y, flip=fi<.5?-1.:1.;
  vec2 ic=vec2(e.y*.47,e.z*.3+.02+base*.5)+uJit.xy;
  vec2 rad=vec2(.94*(1.-.16*abs(e.y)),1.05)*R;
  vec2 a=(q-ic)/rad; float r=length(a), aw=aa/R, phi=atan(a.y,a.x);
  vec2 dir=a/max(r,1e-3);
  float pr=e.w, pd=length(a*vec2(1.06,.96)), dP=pd-pr;
  vec3 C=mix(lin(mix(vec3(.5),hue(.09),.9)),lin(vec3(1.,.2,.16)),M*.5);
  vec3 lite=C*1.9+vec3(.16,.12,.05), deep=C*.26+lin(vec3(.2,.03,.3));
  vec3 I=mix(lite,C*.95,smoothstep(-.8,-.05,a.y)); I=mix(I,deep,smoothstep(-.05,.85,a.y)*.82);
  float f1=vn(dir*3.3+3.1+fi*2.+r*.8), f2=vn(dir*6.5+1.+fi+vec2(r*.5,-r*.3)), f3=vn(dir*13.+1.7+r*.4), f4=vn(dir*27.+fi*5.+r*.3);
  I*=mix(.8,1.14,mix(.55*f1+.45*f2,f3,.35));
  I*=mix(.66,1.2,smoothstep(.3,.7,mix(f3,f4,.6)));                        // fibres, fine and radial
  I*=1.-.42*smoothstep(.6,.95,r)*smoothstep(-.75,.1,a.y);                 // a dark ring inside the rim, open at the bottom
  I=mix(I,lite,smoothstep(-.02,.02,f1-.24-1.55*clamp((r-pr)/max(1.-pr,.1),0.,1.))*.3*smoothstep(.5,-.2,a.y));
  float tt=tri(phi*3.50141+fi*.3), teeth=smoothstep(-aw*2.5,aw*2.5,r-.95+(.08+.3*f2)*tt*sqrt(tt));
  float cres=cov(r-.87,aw)*cov(.95-length(a-vec2(.03,.36)),aw);
  I=mix(I,(C*2.5+vec3(.34,.3,.16))*(1.+.5*uLight.y*(1.-M)),cres*.62);
  I*=1.-.3*smoothstep(.02+aw,.02-aw,abs(dP-.13));                       // a ring round the pupil
  I*=1.-.45*smoothstep(.12,.0,dP);
  float spark=min(length(a-vec2(-.4,-.58)),min(length(a-vec2(-.1,-.74)),length(a-vec2(.24,-.68))));
  I=mix(I,vec3(1.3),cov(spark-.03,aw)*.9);
  I=mix(I,ink+C*.05,max(cov(1.-mix(.05,.12,smoothstep(-1.,1.,a.y))-r,aw),teeth*.5)*.92);   // inked rim, heavier on top
  float pup=cov(dP,aw);
  I=mix(I,lin(vec3(.03,.008,.06))+C*.025*smoothstep(.4,-1.,a.y/max(pr,.05)),pup);

  // What she is looking at, mirrored in it.
  if(uAct.z>0.){                       // something red has opened behind us: a slit of light, then an eye
    vec2 c=(a-vec2(.46*flip,.12))/.3; float d=abs(c.y)-.6*uAct.w*(1.-c.x*c.x), e=aw*3.4;
    I+=lin(vec3(1.,.06,.1))*1.8*exp(-max(d,0.)*3.2)*smoothstep(1.7,.8,abs(c.x))*uAct.z;
    vec3 re=mix(vec3(1.8,1.4,1.3),lin(vec3(1.,.1,.06))*1.8,smoothstep(.6,.5,length(c))); re=mix(re,vec3(.08,0.,.02),smoothstep(.27,.2,length(c)));
    I=mix(I,lin(vec3(.25,.0,.04)),smoothstep(.16,.04,abs(d))*step(abs(c.x),1.05)*uAct.z*smoothstep(.1,.4,uAct.w));
    I=mix(I,re,smoothstep(e,-e,d)*step(abs(c.x),1.)*uAct.z);
  }
  if(uRefl.x>0.){                      // the eye in her palm, below: veined white, amber iris, sore pink rim
    vec2 c=(q-ic*.7-vec2(-.1,-.56)*R)/(.43*R); c.y/=.9;
    float lidc=.52*uRefl.y*(1.-c.x*c.x), d=abs(c.y)-lidc, in_=smoothstep(aw*2.,-aw*2.,d)*step(abs(c.x),1.);
    float lc=length(c*vec2(1.,1.05)-vec2(0.,.02));
    vec3 pe=vec3(1.6,1.52,1.45);
    float vv=abs(vn(vec2(atan(c.y,abs(c.x))*6.+sign(c.x)*5.,abs(c.x)*3.))-.5);
    pe=mix(pe,lin(vec3(.95,.12,.18))*1.2,smoothstep(.085,.03,vv)*smoothstep(.36,.7,abs(c.x))*.9);
    pe=mix(pe,lin(vec3(1.,.5,.55))*1.3,smoothstep(.72,1.,abs(c.x))*.6);
    vec3 pi=mix(lin(vec3(1.,.82,.1))*1.7,lin(vec3(.95,.42,.04))*1.3,smoothstep(-.28,.2,c.y));
    pi=mix(pi,lin(vec3(.3,.07,.02)),smoothstep(.3,.37,lc));
    pe=mix(pe,pi,smoothstep(.4,.37,lc));
    pe=mix(pe,lin(vec3(.05,.01,.04)),smoothstep(.16,.13,lc));
    vec2 wv=c-vec2(.11,.1); wv.x+=wv.y*.3;
    pe=mix(pe,vec3(1.9),smoothstep(.012,-.012,max(abs(wv.x)-.075,abs(wv.y)-.085))*step(.014,abs(wv.x))*step(.014,abs(wv.y)));
    pe=mix(pe,pe*vec3(.72,.58,.8),smoothstep(-.03,.03,c.y-lidc+.15)*.8);
    float halo=exp(-max(d,0.)*4.5)*smoothstep(1.5,.7,abs(c.x));
    I+=lin(vec3(1.,.55,.1))*halo*.9*uRefl.x*(1.-in_);
    I=mix(I,lin(vec3(1.,.4,.5))*1.15,smoothstep(.17,.11,d)*smoothstep(-.02,.02,d)*smoothstep(1.3,1.08,abs(c.x))*uRefl.x*.9);
    I=mix(I,lin(vec3(.3,.05,.08)),smoothstep(.06,.0,abs(d))*step(abs(c.x),1.05)*uRefl.x*.8);
    I=mix(I,pe,in_*uRefl.x);
  }
  if(uRefl.z>0.){                      // the sky of eyes, above: dozens, sliding across her iris, and in the middle of it the moon's
    vec2 w=a/sqrt(max(1.-.6*r*r,.12)), mc=a/.62; float ml=length(mc), am=aw*3.2;
    float dm=max(ml-1.,max(mc.y-.66+.5*mc.x*mc.x,-.86+.3*mc.x*mc.x-mc.y));                  // a ball under its lids
    vec4 t1=tiny(w*1.9+vec2(fi*3.7,1.3+uT*.07),uT,fi+1.,0.,1.), t2=tiny(w*3.5+vec2(4.1-uT*.05,fi*2.),uT+3.,fi+5.,0.,1.);
    float mk=uRefl.z*smoothstep(1.,.9,r)*smoothstep(.03,.14,dm);
    I=mix(I,I*lin(vec3(.66,.2,.5)),uRefl.z*.62*smoothstep(1.,.9,r));                        // the sky's red under them
    I=mix(I,t2.rgb/max(t2.a,1e-3)*.75,t2.a*mk*.85);
    I=mix(I,t1.rgb/max(t1.a,1e-3),t1.a*mk);
    vec3 mo=mix(vec3(1.5,1.3,1.42),lin(vec3(.8,.42,.9)),smoothstep(.0,.55,mc.y));            // its white, shaded under its lid
    vec3 mi=mix(lin(vec3(1.,.12,.05))*1.5,lin(vec3(1.,.66,.1))*1.8,smoothstep(.72,.92,tri(atan(mc.y,mc.x)*2.228))*smoothstep(.36,.5,ml));   // red, rayed with gold
    mi=mix(mi,lin(vec3(1.,.82,.2))*2.1,smoothstep(.035+am,.012,abs(ml-.4)));
    mo=mix(mo,mi,smoothstep(.64+am,.64-am,ml));
    mo=mix(mo,lin(vec3(.22,.02,.08)),smoothstep(.06+am,.02,abs(ml-.64)));
    float pm=pr/.62;
    mo=mix(mo,vec3(.04,.0,.06),smoothstep(pm+am,pm-am,ml));                                 // its pupil is hers
    mo=mix(mo,vec3(1.8),smoothstep(.1+am,.1-am,length(mc-vec2(.34*flip,.3))));
    I=mix(I,lin(vec3(.16,.0,.1)),smoothstep(.16,.04,abs(dm))*uRefl.z);                       // its lids, in ink
    I=mix(I,mo,smoothstep(am,-am,dm)*uRefl.z);
  }
  float iris=smoothstep(1.+aw,1.-aw,r);
  ball=mix(ball,I*mix(mix(vec3(.5,.4,.8),vec3(.6,.3,.68),M),vec3(1.),lit*.88+.12),iris);
  ball=mix(ball,lin(vec3(.13,.03,.08)),smoothstep(aw*2.5+.035,.02,abs(r-1.))*.95);
  ball=mix(ball,ball*vec3(.66,.56,.92),gShd*.8*(1.-M));                   // the fringe's shadow falls across the eyeball too

  // Wet highlights. They stay put while the iris moves, and they wobble.
  vec2 hw=vec2(sin(uJit.z*1.3+fi),cos(uJit.z+fi))*.014;
  vec2 hq=q-ic*.92; hq.x*=flip;
  vec2 h1=hq-vec2(-.34-.14*M,.36+.16*M)*R+hw; h1=vec2(h1.x*.94+h1.y*.34,h1.y*.94-h1.x*.34)/(vec2(.31,.2)*R*(1.-.5*M));
  float H=smoothstep(1.+aw*3.,1.-aw*3.,length(h1)+.05*sin(atan(h1.y,h1.x)*3.+uJit.z*2.));
  H=max(H,cov(length(hq-vec2(.36,-.4)*R-hw)/R-.12,aw));
  H=max(H,cov(length(hq-vec2(-.6,.1)*R)/R-.055,aw));
  H=max(H,cov(length((hq-vec2(.16,-.56)*R)/vec2(1.7,1.))/R-.05,aw)*(1.-uRefl.x));   // (it would sit on the palm's eye)
  if(M<.5){                            // the bedroom window, small and blue
    vec2 wv=(hq-vec2(.38,.36)*R)/R; wv.x+=wv.y*.3;
    float wb=max(abs(wv.x)-.1,abs(wv.y)-.15);
    float win=smoothstep(aw,-aw,wb)*smoothstep(.012,.012+aw,abs(wv.x))*smoothstep(.012,.012+aw,abs(wv.y+.02));
    ball=mix(ball,lin(vec3(.6,.93,1.))*1.25,win*.9*iris);
  }
  ball=mix(ball,vec3(1.7,1.65,1.6),H);

  // The wet rim of the lower lid, thicker as tears well up.
  // The waterline: a pink band along the lower lid, thicker and wetter as tears well up.
  float wetH=.05+.07*f.z;
  float wl=smoothstep(wetH+aa,wetH-aa,dL);
  vec3 wc=mix(lin(vec3(1.,.6,.6)),lin(vec3(1.,.44,.7)),M);
  ball=mix(ball,wc,wl*.85);
  ball=mix(ball,lin(vec3(.7,.2,.3)),smoothstep(.01+aa,.01-aa,abs(dL-wetH))*.55*(1.-min(f.z,1.)));
  if(uRefl.z>0.&&f.z>0.){ vec4 t3=tiny(vec2(q.x*9.+fi,dL/wetH*.9-.45),uT+7.,fi+9.,0.,0.); ball=mix(ball,t3.rgb/max(t3.a,1e-3),t3.a*wl*f.z*.8); }
  float glint=smoothstep(.7,.82,vn(vec2(q.x*4.5+uJit.z*.25+fi*4.,2.)))*wl*smoothstep(wetH*.2,wetH*.6,dL);
  ball=mix(ball,vec3(1.45),glint*(.35+.5*min(f.z,1.)));
  ball=mix(ball,vec3(1.4),smoothstep(.01+aa,.01-aa,abs(dL-wetH))*min(f.z,1.)*.55);

  col=mix(col,ball,inside); em=inside;

  // Squeezed shut: creases fan out of both corners, the lid bunches above the lashes and
  // the lower lid is pushed up under them.
  float line=0., soft=0.;
  if(S>.01){
    float sq=min(S,1.3), on=smoothstep(.1,.45,sq), sl=0.;
    vec2 n0=vec2(-1.02,lidBase(-1.,O,S)), o0=vec2(1.05,lidBase(1.,O,S)+.03);
    for(int i=0;i<4;i++){
      float k=float(i), an=i<2?1.22-.52*k:-.6-.5*(k-2.);
      sl=max(sl,thorn(q,o0+vec2(cos(an),sin(an))*.17,an,(.46+.14*sin(k*2.3+1.))*sq,.03,i<2?-.5:.5,1.2,aa));
    }
    for(int i=0;i<3;i++){
      float k=float(i), an=2.5+.68*k;
      sl=max(sl,thorn(q,n0+vec2(cos(an),sin(an))*.07,an,(.34+.1*sin(k*3.1+.5))*sq,.028,i==0?.5:-.4,1.2,aa));
    }
    line=max(line,sl*on*.9);
    float fy=q.y-up-th;
    soft=max(soft,arc(fy-.11-.09*x2,q.x,-.86,.9,.022,aa)*on);
    soft=max(soft,arc(fy-.22-.2*x2,q.x,-.5,.72,.015,aa)*on*.8);
    soft=max(soft,arc(q.y-base+.16+.06*x2,q.x,-.62,.84,.02,aa)*on);
    soft=max(soft,arc(q.y-base+.36-.05*x2,q.x,-.2,.7,.013,aa)*on*.7);
  }
  // Under the sky: its light lies on the top of the lid, above the lashes.
  if(M>0.){
    float top=q.y-up-th-.012, hw2=(.03+.06*x2)*(1.-.35*min(S,1.));
    col=mix(col,skyHot(),smoothstep(-aa,aa,top)*smoothstep(aa,-aa,top-hw2)*smoothstep(-.95,-.6,q.x)*smoothstep(1.,.7,q.x)*(1.-inside)*M);
  }
  // Water squeezed out along the lashes, gathering toward the corners.
  if(uSky.z>0.){
    float wy=up-q.y, tw=(.03+.08*uSky.z)*(.5+.5*smoothstep(.1,.95,abs(q.x)))*smoothstep(1.06,.92,abs(q.x));
    float in2=smoothstep(-aa,aa,wy)*smoothstep(aa,-aa,wy-tw);
    col=mix(col,col*1.12+vec3(.07,.09,.13),in2*.85);
    col=mix(col,col*.5,smoothstep(.012+aa,.012-aa,abs(wy-tw))*.6);
    float gw=.016*smoothstep(.52,.8,vn(vec2(q.x*5.5+fi*3.,uJit.z*.1)));
    col=mix(col,vec3(1.7),smoothstep(gw+aa,gw-aa,abs(wy-tw*.5))*in2*step(.002,gw));
  }

  // Upper lid: one heavy band, heavier toward the outer corner, with a wing.
  float band=smoothstep(aa,-aa,max(up-q.y,q.y-up-th))*smoothstep(-1.1-aa,-1.1+aa,q.x)*smoothstep(1.02+aa,1.02-aa,q.x);
  line=max(line,band);
  float shutK=1.-min(O,1.), yb=lidBase(.7,O,S)+lidU(.7,O), tb=.128*(1.+.3*S);
  line=max(line,thorn(q,vec2(.7,yb+tb*.4),-.77*(1.-shutK)-.25*shutK-.2*S+uAct.y*.5*sin(uJit.w*1.7+fi*3.),.76,tb*.6,.52,2.4,aa));
  // Flicks off the top of the band; meshed and pointing down when squeezed.
  for(int i=0;i<5;i++){
    float k=float(i), lx=.2+.185*k, ly=lidBase(lx,O,S)+lidU(lx,O)+lidW(lx,S)*mix(.6,.1,S);
    line=max(line,thorn(q,vec2(lx,ly),mix(.75-.15*k-.55*shutK,-1.05+.13*k,S)+uAct.y*sin(uJit.w*1.7+k*2.1+fi*3.),(.16+.035*k)*(1.+.45*S),.047,mix(1.2,-.8,S),1.,aa));
  }
  // Lower lid: a fine line on the outer half, and three small lashes.
  float wL=mix(.012,.042,smoothstep(.0,1.,q.x));
  line=max(line,smoothstep(wL+aa,wL-aa,abs(dL+wL*.6))*smoothstep(-.4,.15,q.x)*smoothstep(1.02+aa,1.02-aa,q.x)*smoothstep(.0,.15,O+S));
  for(int i=0;i<3;i++){
    float k=float(i), lx=.5+.17*k, ly=lidBase(lx,O,S)+lidL(lx,O);
    line=max(line,thorn(q,vec2(lx,ly+.006),mix(-.95+.2*k,.62-.12*k,S)+uAct.y*sin(uJit.w*2.3+k*1.7+fi),(.07+.022*k)*(1.+1.2*S),.018,1.5,1.,aa));
  }
  // The fold above the lid, and the line of strain beneath the eye.
  float gap=(.09+.06*x2)*clamp(1.6-O,.3,1.);
  soft=max(soft,arc(q.y-up-th-gap,q.x,-.8,.86,.017,aa)*(1.-smoothstep(0.,.5,S))*smoothstep(.1,.4,O));
  soft=max(soft,arc(q.y-lo+.13+.04*x2,q.x,-.35,.7,.012,aa)*.7*smoothstep(.9,1.15,O));
  col=mix(col,skinS*lin(vec3(.62,.42,.6)),soft);
  col=mix(col,mix(ink,lin(vec3(.42,.1,.12)),smoothstep(.35,1.,-q.x)*.6+smoothstep(1.15,1.6,q.x)*.5),line);   // warm ends
  thru=line;
  return col;
}

float browD(vec2 q,vec4 b,float aa){   // b = (raise, inner end up, pinch toward the nose, arch)
  vec2 A=vec2(-.62-.1*b.z,1.12+b.x+b.y*.34-b.z*.76), B=vec2(.12-.2*b.z,1.39+b.x+.04*b.y+.3*b.w-b.z*.42), C=vec2(.96,1.12+b.x-b.y*.24-.05*b.w-b.z*.16);
  vec2 d=sdCurve(q,A,B,C);
  float w=(.06+.035*b.z)*smoothstep(-.03,.16,d.y)*(1.-.96*smoothstep(.2,1.,d.y))+.022*b.z*smoothstep(.3,.0,d.y)+.003;
  return max(smoothstep(w+aa,w-aa,d.x),thorn(q,A+vec2(.05,.03),-2.15,.24*b.z,.045*b.z,-1.4,1.,aa));   // pinched, its inner end knots
}

// A bead of water, hanging: h is measured from its centre.
vec3 bead(vec3 col,vec2 h,float w,float aa){
  float up=max(h.y,0.)/w;
  float d=length(vec2(h.x*(1.+.75*up),h.y*(h.y>0.?.5:1.)))-w;
  float in_=smoothstep(aa,-aa,d);
  vec3 body=mix(col*1.15+vec3(.06,.07,.1),lin(vec3(.8,.97,1.)),.22+.1*uLight.z);
  float low=smoothstep(.2,-.9,h.y/w);
  body=mix(body,col*.5,smoothstep(-.32*w,-.02*w,d)*(.3+.7*low)*.85);                 // the rim, darkest underneath
  body=mix(body,col*1.5+vec3(.25),smoothstep(aa,-aa,abs(length(h-vec2(0.,.08)*w)-.56*w)-.08*w)*step(h.y,-.18*w)*.9); // light gathered at the bottom
  body=mix(body,col*.3,smoothstep(aa,-aa,abs(d+.06*w)-.06*w)*(.6+.4*low));                  // a drawn outline
  body=mix(body,vec3(1.9),smoothstep(aa,-aa,length((h-vec2(-.28,.22)*w)/vec2(.27,.36))-w));
  return mix(col,body,in_);
}
// A bead of water on skin: D = (x, y of where it started, how far it has run, size).
vec3 drop(vec3 col,vec2 p,vec4 D,float seed,float aa,vec3 skinS){
  if(D.w<.004) return col;
  float s=D.y-p.y;
  float wig=.06*sin(s*2.3+seed)+.025*sin(s*5.1+seed*2.), wigH=.06*sin(D.z*2.3+seed)+.025*sin(D.z*5.1+seed*2.);
  float tw=D.w*.46*smoothstep(-.02,.15,s)*mix(.55,1.,smoothstep(D.z-.6,D.z,s));
  float dt=abs(p.x-D.x-wig)-tw, on=step(0.,s)*step(s,D.z), tr=smoothstep(aa,-aa,dt)*on;
  col=mix(col,col*1.12+vec3(.04,.06,.08),tr*.85);
  col=mix(col,skinS*.7,smoothstep(.016+aa,.004,abs(dt))*on*step(p.x,D.x+wig)*.6);
  col=mix(col,vec3(1.4,1.5,1.6),smoothstep(aa,-aa,abs(p.x-D.x-wig-tw*.45)-tw*.15)*tr*.9*step(.22,tri(s*1.3+seed)));
  return bead(col,p-vec2(D.x+wigH,D.y-D.z),D.w,aa);
}

vec3 face(vec2 p,float px){
  float aa=px*1.3, M=uLight.z;
  vec3 skinL=mix(lin(vec3(.98,.84,.75)),lin(vec3(1.,.58,.7)),M);
  vec3 skinS=mix(lin(vec3(.78,.53,.69)),lin(vec3(.37,.09,.47)),M);
  vec3 hairD=mix(lin(vec3(.07,.235,.29)),lin(vec3(.11,.06,.27)),M);
  vec3 hairL=mix(lin(vec3(.17,.54,.6)),lin(vec3(.74,.14,.6)),M);
  vec3 hairH=mix(lin(vec3(.5,.9,.88)),lin(vec3(1.,.56,.85)),M);
  vec3 hairI=mix(lin(vec3(.03,.09,.14)),lin(vec3(.07,.03,.13)),M);

  // Hair first: every lock gives a shape, a shaded side, strands, a shine band
  // and an ink edge, and throws a hard shadow on the skin beneath it.
  float hair=0., shd=0.; vec3 hc=hairD;
  vec2 so=mix(vec2(.1,-.26),vec2(.06,-.34),M)+uAct.x*vec2(.04,-.34);     // the shadow slides down as her head goes back
  float inkW=max(.02,3.5*px);
  for(int i=0;i<NL;i++){
    vec4 A=uLockA[i], B=uLockB[i]; vec3 k; float fi=float(i);
    float d=lockD(p,A,B,k);
    vec3 k2; float d2=lockD(p-so,A,B,k2);
    shd=max(shd,smoothstep(-aa,aa,d2)*(i<15||i>17?1.:0.));
    if(d<-aa) continue;
    bool fine=B.x<.1;                                                          // a loose strand
    vec3 lc=fine?mix(mix(hairI,hairD,.55),hairL,smoothstep(-.1,.6,k.x)*.55):mix(hairD*.6,hairD,B.z);
    if(!fine){
      // a thin darker underside
      lc=mix(lc,lc*mix(vec3(.5,.6,.8),vec3(.6,.5,.85),M),smoothstep(.5,.6,k.x+.05*sin(k.y*7.+fi*1.9)));
      // the highlight: one soft band round the head, a tapered sliver on each lock
      float yb=uHairK.x-.05*p.x*p.x+uHairK.z*(h11(fi*1.3)-.5)-.045*k.x*k.x, bd=p.y-yb;
      float Tb=uHairK.y*pow(max(1.-k.x*k.x,0.),.5)*(.55+.45*B.z), sf=uHairK.y*.6;
      float sh=smoothstep(Tb+sf*.5,Tb-sf*.5,abs(bd))*step(.02,Tb);
      float sh2=smoothstep(Tb*.42+sf*.18,Tb*.42-sf*.18,abs(bd-.015))*step(.02,Tb);
      lc=mix(lc,hairL,sh*.8*B.z); lc=mix(lc,mix(hairL,hairH,.7),sh2*B.z);
      // two strands cut through it
      float st=0.;
      for(int j=0;j<2;j++){
        float s0=-.3+.62*float(j)+.24*(h11(fi+float(j)*7.)-.5), u0=.2+.3*h11(fi*3.+float(j));
        st=max(st,smoothstep(.009+aa,.009-aa,abs(k.x-s0)*k.z)*smoothstep(u0,u0+.2,k.y)*smoothstep(1.,.85,k.y));
      }
      lc=mix(lc,hairI,st*.55);
    }
    // amber catching the tips from below; magenta falling on the tops from above
    lc=mix(lc,lin(vec3(1.,.55,.16)),smoothstep(inkW+.032,inkW+.014,d)*smoothstep(.5,.95,k.y)*max(smoothstep(-.3,.3,k.x),smoothstep(.9,.97,k.y))*uLight.y*.8*(1.-M));
    lc=mix(lc,hairH,smoothstep(inkW+.045,inkW+.02,d)*step(k.x,0.)*smoothstep(1.,.6,k.y)*M*.7);
    if(!fine) lc=mix(lc,hairI,smoothstep(inkW+aa,inkW-aa,d));
    float a=smoothstep(-aa,aa,d);
    hc=mix(hc,lc,a); hair=max(hair,a);
  }
  // behind the fringe, and behind the cheeks, there is only more hair
  float hl=2.55-.08*p.x*p.x, edge=3.62-.035*p.y*p.y-.1*smoothstep(-.5,-3.,p.y);
  float back=max(smoothstep(-aa,aa,p.y-hl),smoothstep(-aa,aa,abs(p.x)-edge));
  float backShd=max(smoothstep(-aa,aa,p.y-so.y-hl),smoothstep(-aa,aa,abs(p.x-so.x)-edge));
  shd=max(shd,backShd);

  // Skin: two flat tones, cut hard.
  float sh=shd; gShd=shd;
  vec3 col=mix(skinL,skinS,sh);
  if(M>0.){ vec2 hp=mat2(.707,-.707,.707,.707)*p*13.; col=mix(col,skinS*.66,smoothstep(.34,.26,length(fract(hp)-.5))*sh*M*.55); }
  // under the sky, a hard shadow down each side of the nose
  if(M>0.){
    float xn=abs(p.x);
    col=mix(col,skinS,smoothstep(-aa,aa,xn-.2-.04*sin(p.y*2.3))*smoothstep(aa,-aa,xn-mix(.2,.7,smoothstep(-2.1,-.5,p.y)))*smoothstep(aa,-aa,p.y-.9+1.1*(xn-.2))*M);
  }
  // nose: one small mark
  float nose=spike(p,vec2(.17,-.2),vec2(.27,-.8),.034,.28,aa);
  col=mix(col,skinS*.55,nose*.9);

  float thru=0., eyeM=0., browS=0., browT=0.;
  for(int i=0;i<2;i++){
    float sd=i==0?-1.:1., fi=float(i);
    vec2 q=vec2((p.x-sd*EX)*sd,p.y);
    if(abs(q.x)>2.1||q.y<-2.||q.y>2.4) continue;
    if(M>0.){   // and a hard crescent of it under each lower lid
      float lo2=lidL(q.x,uEye[i].x)+lidBase(q.x,uEye[i].x,uEyeB[i].x), cx2=(q.x-.05)/.98;
      col=mix(col,skinS,smoothstep(-aa,aa,lo2-.07-q.y)*smoothstep(-aa,aa,q.y-lo2+.07+(.23-.1*min(uEyeB[i].x,1.))*pow(max(1.-cx2*cx2,0.),.6))*.85*M);
    }
    // blush: a soft bloom and hard hatch marks
    vec2 bv=(q-vec2(.25,-1.02))/vec2(1.,.36);
    vec3 blush=mix(lin(vec3(1.,.5,.52)),lin(vec3(1.,.36,.62)),M);
    col=mix(col,blush,.34*exp(-dot(bv,bv)*1.6));
    for(int j=0;j<5;j++){
      float hx=-.25+.25*float(j), hy=-1.02+.02*sin(float(j)*2.);
      col=mix(col,blush*.9,spike(q,vec2(hx+.09,hy+.12),vec2(hx-.07,hy-.13),.02,.1,aa)*.85);
    }
    vec4 e=uEye[i], f=uEyeB[i]; e.y*=sd;
    float th;
    float em; col=eyeDraw(col,q,e,f,fi,px,skinS,th,em); eyeM=max(eyeM,em);
    float br=browD(q,uBrow[i],aa);
    if(M>0.) col=mix(col,skyHot(),browD(q-vec2(.02,.085),uBrow[i],aa)*.9*M);   // light on the brow bone
    col=mix(col,mix(hairD*.8,hairI,.4),br);
    thru=max(thru,th*.45); browS=max(browS,browD(q+vec2(0.,.02),uBrow[i],aa*2.+.045)); browT=max(browT,br);
    // drops flung from the lashes as the lids slam
    if(uBurst>0.&&uBurst<.6){
      for(int j=0;j<5;j++){
        float fj=float(j)+fi*7., h1=h11(fj*1.3+.2), h2=h11(fj*2.1+.7), h3=h11(fj*3.7+.1), tt=uBurst-.02*float(j);
        if(tt<0.) continue;
        float x0=mix(-.7,.95,h1);
        vec2 vel=vec2((h1-.4)*6.,2.6+3.4*h2), pos=vec2(x0,lidBase(x0,0.,1.)-.03)+vel*(1.-exp(-7.*tt))/7.*1.5+vec2(0.,-2.6)*tt*tt;   // flung hard, then slowing, then falling
        float r=(.024+.03*h3)*smoothstep(.55,.25,tt)*smoothstep(0.,.03,tt);
        vec2 dv=q-pos, vd=normalize(vel*1.5*exp(-7.*tt)+vec2(0.,-5.2)*tt);
        float al=dot(dv,vd), pe=dot(dv,vec2(-vd.y,vd.x));
        float dd=length(vec2(al*(al<0.?.3:1.),pe))-r;
        col=mix(col,col*.4,smoothstep(aa,-aa,dd-.014));
        col=mix(col,mix(col,lin(vec3(.82,.97,1.)),.6)*1.12,smoothstep(aa,-aa,dd));
        col=mix(col,vec3(1.8),smoothstep(aa,-aa,length(dv-vec2(-.25,.3)*r)-r*.36));
      }
    }
    // creases between the brows when they are driven down
    float pz=uBrow[i].z;
    if(pz>.01) col=mix(col,skinS*.55,max(spike(q,vec2(-1.3,1.0-pz*.3),vec2(-1.22,.52-pz*.3),.032,.25,aa),spike(q,vec2(-1.52,.86-pz*.3),vec2(-1.5,.5-pz*.3),.024,.2,aa))*smoothstep(.2,.7,pz));
  }
  // water
  col=drop(col,p,uDrop[0],1.,aa,skinS);
  for(int i=1;i<5;i++) col=drop(col,p,uDrop[i],float(i)*2.3,aa,skinS);

  // Light from the palm, rising: a hard amber front climbing the face.
  if(uLight.y>0.){
    float dg=length(p-uGlow.xy)+.1*sin(p.x*1.7+uT*1.3)+.045*sin(p.x*4.3-uT*2.1);
    float f1=smoothstep(aa*2.,-aa*2.,dg-uLight.x), f2=smoothstep(aa*2.,-aa*2.,dg-uLight.x+.7);
    col*=mix(mix(mix(vec3(.7,.52,1.22),vec3(.9,.82,1.1),eyeM*.7),vec3(1.),f1),vec3(1.),1.-uLight.y);
    col=mix(col,col*mix(vec3(1.05,.76,.46),vec3(1.03,.9,.7),eyeM*.6),f1*uLight.y);
    col=mix(col,col*vec3(1.06,.9,.68)+lin(vec3(1.,.5,.1))*.05,f2*uLight.y);
  }
  // Light from the sky, falling: magenta on what faces up, cyan creeping in below.
  if(M>0.){
    float top=smoothstep(-1.4,1.6,p.y);
    col=mix(col,col*vec3(.55,.6,1.3),(1.-top)*.55*M);
    col=mix(col,col*vec3(1.08,.86,.9)+lin(vec3(1.,.1,.4))*.03,smoothstep(.3,1.6,p.y)*M);
    col*=mix(vec3(1.),mix(vec3(1.07,.92,.98),vec3(.9,.86,1.13),uSky.y),M);     // it shifts as the eyes up there move
  }

  // hair over the top; brows and lashes ghost through it, as they do in anime
  vec3 hcol=mix(hairD*.55,hc,hair);
  float cover=max(hair,back);
  col=mix(col,hcol,cover);
  col=mix(col,mix(hairL,hairH,.3),thru*cover*.75);
  col=mix(col,mix(hairL,hairH,.25)*1.15,browS*cover*.8);    // the brows show through the fringe, as they do in anime: a light edge…
  col=mix(col,hairI*.45,browT*cover*.95);      // …and the line itself
  // beyond her hair, the dark of her room; uHairK.w thickens it, as if something stood there
  float room=smoothstep(-aa,aa,abs(p.x)-4.4-.12*sin(p.y*1.1))*(1.-hair);
  if(room>0.) col=mix(col,bedroom(gS),room);
  col*=1.-.4*uHairK.w*smoothstep(2.9,5.,p.x)*(1.-room);
  // ink where skin meets the hair behind
  col=mix(col,hairI,smoothstep(inkW+aa,inkW-aa,abs(abs(p.x)-edge))*(1.-hair));

  // The glow itself, in hard bands, hiding everything under her eyes that we must not draw.
  if(uGlow.w>0.){
    vec2 gd=p-uGlow.xy; float gl=length(gd)/uGlow.z, ga=atan(gd.y,gd.x);
    float rn=ga*22./6.2832+uT*.04, rh=h11(floor(rn)+2.), rf=abs(fract(rn)-.5);
    float ray=smoothstep(aa*3.,-aa*3.,(rf-.08-.22*rh)*gl)*step(.5,rh)*smoothstep(2.3+1.2*rh,1.2,gl);
    col=mix(col,col*vec3(1.12,.96,.7)+lin(vec3(1.,.5,.1))*.07,ray*.55*uGlow.w);
    col=mix(col,col*vec3(1.,.74,.44)+lin(vec3(1.,.42,.08))*.2,smoothstep(aa,-aa,gl-1.)*uGlow.w*.9);
    col=mix(col,lin(vec3(1.,.5,.1)),smoothstep(aa,-aa,gl-.84)*uGlow.w);
    col=mix(col,lin(vec3(1.,.72,.22))*1.15,smoothstep(aa,-aa,gl-.7)*uGlow.w);
    col=mix(col,vec3(1.4,1.16,.62),smoothstep(aa,-aa,gl-.42)*uGlow.w);
  }
  return col;
}

void main(){
  vec2 s=vS; int v=0; float gut=0.; gS=s;
  if(uSplit.w>0.){
    float d=dot(s,uSplit.xy)-uSplit.z; v=d>0.?0:1;
    gut=smoothstep(uSplit.w+.002,uSplit.w-.002,abs(d));
    gut=max(gut,smoothstep(.002,-.002,min(.5625-abs(s.x),1.-abs(s.y))-uSplit.w*.8));
  }
  vec2 p=((v==0?uView[0]:uView[1])*vec3(s,1.)).xy;
  vec3 c=face(p,v==0?uPx.x:uPx.y);

  // Shock: lines driven in from the edges at the eye, redrawn every other frame.
  if(uFx.x>0.){
    vec2 d=s-uFocus.xy; float len=length(d*vec2(1.,.8)), ang=atan(d.y,d.x), fr=floor(uT*10.+.01);
    float n=ang*64./6.2832+fr*.37, cell=floor(n), fx=fract(n)-.5, h=h11(cell+fr*13.), h2=h11(cell*1.7+fr*5.+3.);
    float r0=uFocus.z*(.9+.9*h2);
    float w=.38*clamp((len-r0)/(len+.001),0.,1.)*uFx.x;
    float ln=smoothstep(w,w-.05,abs(fx))*step(.35,h)*step(r0,len);
    c=mix(c,h>.72?vec3(1.5,1.4,1.2):lin(vec3(.12,.02,.22)),ln*.94);
  }
  // …and a ring thrown outward from the pupil.
  if(uFx.z>0.&&uFx.w<=0.){
    vec2 d=s-uFocus.xy; float len=length(d);
    float rg=smoothstep(.012,.004,abs(len-uFx.z))+.6*smoothstep(.007,.002,abs(len-uFx.z*.72));
    c=mix(c,vec3(1.8,1.6,1.2),rg*clamp(1.6-uFx.z*1.5,0.,1.));
  }
  // Sparks of the palm's light, drifting up past her face.
  if(uMote>0.){
    for(int i=0;i<2;i++){
      float L=i==0?5.:9.; vec2 g=s*L+vec2(float(i)*3.3+.3*sin(uT*.7+s.y*3.),-uT*(i==0?.55:.3)*L*.2);
      vec2 id=floor(g), f=fract(g)-.5; float h=h21(id+float(i)*9.1);
      f-=(vec2(h21(id+2.2),h21(id+4.4))-.5)*.6;
      float r=.035+.07*h21(id+6.6), m=smoothstep(r,r*.35,length(f))*step(.62,h);
      c+=lin(vec3(1.,.7,.25))*1.6*m*(.45+.55*sin(uT*5.+h*50.))*smoothstep(.7,-1.,s.y)*uMote;
    }
  }
  // The colour snap: one drawing in three inks.
  if(uFx.y>0.){
    float y=dot(c,vec3(.3,.6,.1));
    vec3 k=mix(lin(vec3(.16,.02,.32)),lin(vec3(.93,.1,.42)),smoothstep(.06,.08,y));
    k=mix(k,lin(vec3(1.,.72,.14)),smoothstep(.3,.33,y));
    k=mix(k,vec3(1.3,1.25,1.1),smoothstep(.8,.86,y));
    if(uFx.y>1.5){   // the slam of her lids, seen from inside them: hot pink lines on deep violet, the sky's eyes burnt in
      k=mix(lin(vec3(1.,.3,.66))*1.5,lin(vec3(.5,.05,.55)),smoothstep(.035,.055,y));
      k=mix(k,lin(vec3(.2,.02,.36)),smoothstep(.22,.26,y));
      k=mix(k,lin(vec3(.11,.01,.24)),smoothstep(.8,.86,y));
      vec4 b1=tiny(s*4.6+vec2(.5,2.),uT*.5,31.,0.,0.);
      k=mix(k,lin(vec3(1.,.3,.7))*dot(b1.rgb,vec3(.3)),b1.a*.55*smoothstep(.02,.05,abs(dot(s,uSplit.xy)-uSplit.z)));
    }
    c=mix(c,k,min(uFx.y,1.));
  }
  // panel borders in ink
  c=mix(c,lin(vec3(.07,.02,.1)),gut);
  // a tear lets go of the bottom of the panel and falls across the one below
  if(uDrip.z>0.) c=bead(c,(s-uDrip.xy)*vec2(1.+.5*uDrip.w,1./(1.+uDrip.w)),uDrip.z,uPx.z*1.3);
  c*=uLight.w;
  // Behind her lids: the eyes of the sky still burn there, pink, then violet, and go out one by one. The moon's goes last.
  if(uAfter.x>0.||uAfter.z>0.){
    float tm=uAfter.w;
    vec3 hot=mix(lin(vec3(1.,.26,.6)),lin(vec3(.5,.16,1.)),smoothstep(.15,.8,tm));
    vec2 mc=(s-vec2(.0,.08+.05*tm))/(.33-.04*tm); float ml=length(mc);
    float dm=max(ml-1.,max(mc.y-.66+.5*mc.x*mc.x,-.86+.3*mc.x*mc.x-mc.y)), in_=smoothstep(.03,-.03,dm);
    float ai=0.;                                             // scattered: three sparse layers, each turned and sized differently
    for(int i=0;i<3;i++){
      float k=float(i), an=.6+2.1*k, sc=3.-.25*tm+1.9*k;
      vec2 w=mat2(cos(an),-sin(an),sin(an),cos(an))*s*sc+vec2(.5+3.7*k+.15*sin(tm*2.+k),2.+tm*.35-1.3*k);
      vec4 t1=tiny(w,uT*.5+k*3.,31.+k*7.,mix(.5+.1*k,1.,uAfter.y),0.);
      ai=max(ai,dot(t1.rgb,vec3(.33))*(1.-.2*k));
    }
    c+=hot*ai*uAfter.x*smoothstep(1.5,.3,length(s*vec2(1.2,.8)))*smoothstep(.0,.2,dm);
    float g=.85*smoothstep(.07,.01,abs(dm))+.1*exp(-max(dm,0.)*7.)
      +in_*(.13+.5*smoothstep(.66,.6,ml)*smoothstep(.2,.27,ml)*(.5+.5*smoothstep(.5,.8,tri(atan(mc.y,mc.x)*2.228)))+.6*smoothstep(.05,.015,abs(ml-.4)));
    c+=hot*1.25*g*uAfter.z;
  }
  gl_FragColor=vec4(c,1.);
}`;

// Small tools for drawn timing. All pure functions of time.
const sat=x=>Math.min(1,Math.max(0,x));
const ss=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x);};
const mix=(a,b,k)=>a+(b-a)*k;
const hh=n=>{const x=Math.sin(n*127.1+.37)*43758.5453;return x-Math.floor(x);};
const spr=(x,w,d)=>x<=0?0:1-Math.exp(-d*x)*(Math.cos(w*x)+d/w*Math.sin(w*x));   // snap to 1 with an overshoot, then settle
const ring=(x,w,d)=>x<=0?0:Math.exp(-d*x)*Math.sin(w*x);                         // a knock that dies away
const frame=t=>Math.floor(t*30+1e-3);

// The fringe: [root x, tip x, tip y, half-width, bow, front(1)/back(0), how far the tip hooks sideways].
// Roots are far above the frame. Back locks first, then the front ones, then the sides.
const LOCKS=[
  [-2.1,-2.0,1.5,.62,.02,.35,.1],[-.8,-.62,1.56,.6,-.02,.35,-.1],[.95,1.08,1.6,.62,.02,.35,.1],[2.2,2.36,1.5,.6,-.02,.35,-.12],
  [-2.95,-3.25,.2,.42,-.03,1,.22],[-2.3,-2.45,1.0,.36,-.03,1,.3],[-1.7,-1.6,.9,.4,.02,1,-.24],[-1.1,-1.0,1.22,.3,.02,1,.2],
  [-.5,-.32,.3,.3,.04,1,-.28],[.05,.2,.9,.3,.03,1,.18],[.6,.8,1.25,.34,.03,1,-.25],[1.15,1.3,1.0,.38,.03,1,-.3],
  [1.75,1.95,1.25,.36,.03,1,.22],[2.35,2.55,.82,.4,.04,1,-.3],[2.95,3.3,1.0,.42,.04,1,.26],
  [-4.05,-4.25,-3.8,.5,-.02,.8,0],[4.05,4.25,-3.8,.5,.02,.8,0],[3.85,3.74,-1.7,.2,.05,1,-.2],
  [1.5,2.25,1.3,.034,.1,1,.4],[-1.3,-1.05,1.22,.03,-.08,1,-.36],   // loose strands across each brow
  [2.3,2.48,-.15,.042,.03,1,-.33],                                    // and one that falls loose across her left eye at the gasp
];

export async function build(ctx) {
  const root=new T.Group();
  const V4=n=>Array.from({length:n},()=>new T.Vector4());
  const u={
    uView:{value:[new T.Matrix3(),new T.Matrix3()]}, uSplit:{value:new T.Vector4()}, uPx:{value:new T.Vector3(0,0,2/ctx.h)}, uSky:{value:new T.Vector4()}, uDrip:{value:new T.Vector4()},
    uEye:{value:V4(2)}, uEyeB:{value:V4(2)}, uBrow:{value:V4(2)}, uLockA:{value:V4(NL)}, uLockB:{value:V4(NL)}, uDrop:{value:V4(5)},
    uJit:{value:new T.Vector4()}, uLight:{value:new T.Vector4()}, uGlow:{value:new T.Vector4()}, uRefl:{value:new T.Vector4()},
    uFx:{value:new T.Vector4()}, uHairK:{value:new T.Vector4()}, uRoom:{value:new T.Vector4()}, uAct:{value:new T.Vector4()}, uAfter:{value:new T.Vector4()}, uFocus:{value:new T.Vector3()}, uT:{value:0}, uMote:{value:0}, uBurst:{value:-1},
  };
  const card=new T.Mesh(new T.PlaneGeometry(2.4,2.4),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:u,depthTest:false,depthWrite:false}));
  card.frustumCulled=false; root.add(card);

  // Frame the face: turn it by ang, k screen units to one face unit, face point (px,py) at screen point (sx,sy).
  const view=(i,ang,k,sx,sy,px,py)=>{
    const c=Math.cos(ang),s=Math.sin(ang);
    u.uView.value[i].set(c/k,s/k,px-(c*sx+s*sy)/k, -s/k,c/k,py-(-s*sx+c*sy)/k, 0,0,1);
    u.uPx.value.setComponent(i,2/ctx.h/k);
  };
  const onScreen=(ang,k,sx,sy,px,py,fx,fy)=>{const c=Math.cos(ang),s=Math.sin(ang),x=fx-px,y=fy-py;return [sx+k*(c*x-s*y),sy+k*(s*x+c*y)];};
  // Her heart, as a small throb of the frame.
  const throb=t=>{let b=-9;for(const h of heartbeats){if(h<=t)b=h;else break;}return Math.exp(-(t-b)*11);};
  // Hair: each lock is knocked by the same events a little later than its neighbour, and rings on its own.
  const locks=(knocks,t,tremble,low=0,fall=1)=>LOCKS.forEach((L,i)=>{
    const [rx,tx,ty,w,bow,tone,hook]=L, long=3.5-ty, thin=w<.1;
    const f=(thin?16:12.5)-1.3*long+2*hh(i*3.1), lag=.02+.016*long+.035*hh(i*7.7)+.01*Math.abs(tx);
    let sx=0,sy=0,b=0;
    for(const [t0,ax,ay] of knocks){
      const x=t-t0-lag, m=.7+.5*hh(i*1.3+t0);
      sx+=ax*m*ring(x,f,3.4); sy+=ay*m*ring(x,f*1.3,5); b+=ax*m*ring(x-.07,f,3);    // the belly of the lock follows its tip
    }
    const tr=tremble*.006*(hh(frame(t)*1.7+i*9.1)-.5)*2;
    const loose=i===20, far=i>14&&i<18?.35:loose?.25:thin?1.5:1;
    const up=loose?(1-fall):0, sway=loose?(.032+.02*Math.sin(t*2.6)+.012*Math.sin(t*6.1+1))*sat(fall):0;   // it only ever sways outward, away from the iris
    if(loose) b=b*.2+.25*Math.sin(t*2.6-.9);                                              // the loose strand, still tucked into the fringe
    u.uLockA.value[i].set(rx,3.5,tx+(sx+tr)*far-.25*up+sway,ty+sy*far-low*far+1.75*up);
    u.uLockB.value[i].set(w,bow+b*.12*far,tone,hook*(1+b*(loose?.4:2)));
  });

  return {root, update(t,shot,camera){
    camera.fov=20; camera.position.set(0,0,1/Math.tan(Math.PI/18)); camera.lookAt(0,0,0);
    const look=ctx.look, f=frame(t), E=u.uEye.value, B=u.uEyeB.value, W=u.uBrow.value, D=u.uDrop.value;
    look.ink=0; look.bg=[.01,.004,.03];
    u.uT.value=t; u.uSplit.value.set(0,1,0,0); u.uSky.value.set(0,.5,0,0); u.uDrip.value.set(0,0,0,0); u.uFx.value.set(0,0,0,0); u.uRefl.value.set(0,1,0,0); u.uRoom.value.set(0,0,0,0); u.uAct.value.set(0,0,0,0); u.uAfter.value.set(0,0,0,0);
    D.forEach(d=>d.set(0,0,0,0)); u.uMote.value=0; u.uBurst.value=-1;
    const beat=throb(t);
    // a per-frame shiver: two alternating positions with a little noise, as on ones
    const shiver=(amp)=>[amp*((f%2?1:-1)*.7+(hh(f*1.3)-.5)*.9),amp*((f%2?-1:1)*.35+(hh(f*2.9)-.5)*.9)];

    if(shot.name==='her'){
      const g=t-beats.gasp, k=t-beats.shrink, gl=t-beats.glance, hd=gl-.13, two=t>=cuts[0];
      // the intake: a held, heavy look, a one-frame squint, then the lids snap wide and overshoot; a second small jolt as the pupils go
      let open=.76-.1*ss(-.04,0,g)+(1.2-.66)*spr(g,44,15)+.07*ring(k,30,9);
      open-=.1*spr(gl,50,22)-.05*ring(gl,26,8);
      const pupil=Math.max(.075,mix(mix(.36,.43,spr(g,30,14)),.1,spr(k,34,19)));   // wide with the gasp; pins three frames after 7.9
      const irisK=1-.15*spr(k,34,19);
      const trem=(.55*ss(0,.06,g)+.45*ss(0,.05,k))*mix(1,.4,ss(0,.1,gl));
      const [jx,jy]=shiver(.02*trem);
      // 9.4: her eyes go first, in two frames; her head follows four frames later (hd)
      const flick=spr(gl,38,22), head=spr(hd,21,8);
      const gx=.98*flick, gy=mix(-.2,-.04,spr(g,40,18))+.1*flick;
      E[0].set(open*(1-.06*sat(gx)),gx,gy,pupil); E[1].set(open,gx,gy,pupil);
      B[0].set(0,irisK,.25*ss(0,.5,k),.75*trem); B[1].set(0,irisK,.25*ss(0,.5,k),.75*trem);
      // worried brows: up, and tilted so the inner ends ride high
      const raise=-.12+.24*spr(g,36,13)+.03*ring(k,28,8), fear=.2+.8*spr(g,24,12), arch=.15+.85*spr(g,30,12);
      W[0].set(raise,fear,0,arch); W[1].set(raise+.04*flick,fear,0,arch);
      u.uJit.value.set(jx,jy,t*9,t*31);
      locks([[beats.gasp,.22,.12],[beats.shrink,-.08,.05],[beats.glance+.15,-.22,.05]],t,trem,0,spr(g-.14,13,4.5));
      // the palm's light jumps up her face with the gasp; then her head goes back and the shadow of her brow slides down over the eye
      const rise=(two?5.3:mix(3.3,6.5,ss(-.1,.18,g))-1.4*ss(.2,1.1,g))+.06*beat+.03*Math.sin(t*23);
      u.uLight.value.set(rise,1,0,1); u.uGlow.value.set(-.3,-4.3,mix(1.3,2.05,ss(-.1,.5,g))+.04*beat,1);
      u.uAct.value.set(ss(.2,1.1,g),(.1*ss(0,.06,g)*(1-.6*ss(.3,1.2,g))+.06*ring(k,40,7))*(1-ss(0,.08,gl))+.07*ring(gl,44,9),ss(.13,.2,gl),.1+.9*spr(gl-.25,24,9));
      // the palm's eye is in hers until she looks away
      u.uRefl.value.set(ss(-.05,.1,g)*(1-ss(0,.045,gl)),1-.92*(ss(8.98,9.02,t)-ss(9.06,9.16,t)),0,0);
      u.uHairK.value.set(1.88,.16,.1,ss(9.1,9.38,t)); u.uMote.value=ss(-.05,.4,g);
      // one bead of sweat swells at her temple, creeps, catches, and runs
      D[0].set(3.22,.02,.12*ss(9.0,9.3,t)+.5*Math.pow(ss(9.3,9.6,t),2)+1.25*Math.pow(ss(9.58,10.05,t),1.7),.33*spr(t-8.8,13,6));
      const jolt=ring(g,60,12)*.02+ring(k,70,14)*.012;
      if(!two){
        // one enormous eye
        const zoom=.49*(1+.08*spr(g,40,14)-.06*ss(.12,1.1,g)+.035*spr(k,50,18)+.008*beat);   // a jolt in, then her head pulls back
        const sh=[jolt*(hh(f)-.5)*2,jolt*(hh(f+.5)-.5)*2];
        const a=[.09-.012*spr(g,30,10),zoom,sh[0],sh[1],1.74,.02];
        view(0,...a); view(1,...a);
        const [fx,fy]=onScreen(...a,EX,.1);
        u.uFocus.value.set(fx,fy,.34);
        const on=k>=0&&k<.5?1:0;
        u.uFx.value.set(on*(1-.7*ss(.3,.5,k)),k>=0&&k<2/30-1e-4?1:0,k>0&&k<.42?.1+k*2.6:0,0);
        look.zoomBlur=.5*Math.exp(-Math.max(g,0)*14)*(g>=0?1:0); look.centre=[.5+fx/1.125,.5+fy/2];
        look.warp=.1*ring(g,30,9);
      } else {
        // both eyes on a steep diagonal under the fringe: one low in the corner, one at the centre,
        // and above them the dark of the room, where she will look
        const x=t-cuts[0];
        const zoom=.205*(1+.05*ss(0,1.3,x)-.035*head+.006*beat);
        const a=[1.12+.06*head,zoom,-.255-.034*head+.004*trem*(hh(f)-.5),-.655-.024*head+.004*trem*(hh(f+.5)-.5),-EX,0];
        // the room slides the other way, and the lights near where she will look go out just before
        u.uRoom.value.set(.03*ss(0,1.3,x)+.05*head,-.02*ss(0,1.3,x)+.034*head,ss(9.1,9.38,t),1);
        u.uGlow.value.set(-.2,-4.5,2.6+.05*beat,1);
        view(0,...a); view(1,...a);
        look.split=.5*Math.exp(-Math.max(gl,0)*10)*(gl>=0?1:0);
      }
      look.bloom=.8; look.vignette=.8;
    } else {
      const q=t-beats.squeeze, q2=q-.6, ant=ss(-.17,-.03,q);
      // one last widening, then shut hard in three frames; a second clench after
      const shutK=Math.pow(sat(q/.085),1.6);
      const open=(1.14+.04*Math.sin(t*5)+.3*ant)*(1-shutK);
      const sq=sat(q/.1)*(1+.3*Math.exp(-Math.max(q-.1,0)*9)*Math.cos(Math.max(q-.1,0)*30))+.16*ring(q2,16,4)*(q2>0?1:0);
      const strain=q>0?.045*(hh(f*1.9)-.5):0;
      const [jx,jy]=shiver(.017*(1-shutK));
      const wet=mix(.85,1.3,ss(36.2,36.95,t));                    // tears already standing
      // her eyes jump between the things that are looking at her
      const sx=.05-.4*spr(t-36.48,60,24)+.72*spr(t-36.76,60,24)-.3*sat(q/.08), sy=.3+.06*spr(t-36.48,60,24)-.14*spr(t-36.76,60,24);
      const pp=.17+.03*beat-.06*ant;
      E[0].set(open,sx,sy,pp); E[1].set(open,sx,sy,pp);
      B[0].set(sq+strain,.92-.07*ant,wet,1); B[1].set(sq-strain,.92-.07*ant,wet,1);
      const pinch=spr(q,34,13)+.12*ring(q2,16,4)*(q2>0?1:0);
      W[0].set((.2+.1*ant)*(1-pinch)-.02,.9*(1-.6*pinch),pinch+strain,0); W[1].set((.2+.1*ant)*(1-pinch),.9*(1-.6*pinch),pinch-strain,0);
      u.uJit.value.set(jx,jy,t*11,t*37); u.uAct.value.y=.05*(1-shutK)+.035*shutK;
      locks([[beats.squeeze,.12,-.2],[beats.squeeze+.6,-.05,-.06]],t,.6,.14+.12*spr(q,30,12));
      u.uLight.value.set(0,0,1,1); u.uGlow.value.set(0,-9,1,0);
      // the eyes of the sky blink all at once, once, before she breaks
      u.uRefl.value.set(0,1,1,ss(36.62,36.66,t)-ss(36.72,36.8,t));
      // …and when they open again every one of them is looking at her. The sky's light shifts as they move.
      u.uSky.value.set(ss(36.74,36.8,t),.5+.25*Math.sin(t*5.1)+.14*Math.sin(t*12.7+1)+.22*(hh(Math.floor(t*7))-.5),ss(.03,.14,q)*(1-.75*ss(.35,1.1,q)),0);
      u.uHairK.value.set(1.9,.15,.1,0); u.uBurst.value=q-.05;
      // tears: they spill at both corners of each eye, cling, then run. [slot, x, y, spills, size, runs this far, by this time]
      const tear=(i,x,y,t0,size,len,t1)=>{
        const x0=t-t0, run=len*(.08*ss(.04,.18,x0)+.92*Math.pow(ss(.22,t1-t0,x0),1.6));
        D[i].set(x,y,run,size*(.5*ss(36.25,36.85,t)+.5*ss(0,.16,x0))*(1-.15*ss(.5,1.5,run)));
      };
      tear(1,-EX-.93,.1,37.2,.19,1.62,37.86); tear(2,-EX+.86,-.09,37.34,.13,1.0,38.5);
      tear(3,EX+.93,.1,37.26,.2,1.7,38.2); tear(4,EX-.86,-.09,37.42,.12,.9,38.55);
      // two stacked panels, slanted
      const jolt=ring(q,64,11)*.02+ring(q2,50,10)*.008*(q2>0?1:0), creep=ss(36.2,38.6,t);
      const tr=(.003+.009*sat(q/.1)*(.65+.35*Math.sin(t*9)))*(hh(f*1.1)-.5), z=1+.05*creep+.025*ant-.055*spr(q,40,15)+.007*beat;
      const a0=[-.1,.4*z,tr+jolt*(hh(f)-.5)*2,.5+jolt*(hh(f+.3)-.5)*2,-EX+.06-.16*spr(q,30,12),.24-.2*spr(q,30,12)];
      view(0,...a0);
      view(1,-.13,.45*z,-tr-jolt*(hh(f+.6)-.5)*2,-.515+jolt*(hh(f+.9)-.5)*2,EX-.1+.2*spr(q,30,12),-.2-.05*spr(q,30,12));
      const sl=-.115;
      u.uSplit.value.set(Math.sin(sl),Math.cos(sl),-.01,.014);
      // the first tear reaches the bottom of its panel, hangs there, and falls across the panel below
      const dz=D[1].z, [dx]=onScreen(...a0,D[1].x+.06*Math.sin(dz*2.3+2.3)+.025*Math.sin(dz*5.1+4.6),D[1].y-dz);
      const edge=(-.01-.014-Math.sin(sl)*dx)/Math.cos(sl), fall=Math.max(t-38.0,0);
      u.uDrip.value.set(dx,edge-.02*ss(37.8,38,t)-3.4*fall*fall,.03*ss(37.78,37.98,t),Math.min(fall*3,.6));
      // fade to black, eased, as seen from behind her lids: while the picture goes, the eyes of the sky burn on in
      // pink and violet and go out one by one; the moon's is still there at 38.6, and gone by 39. Then true black.
      const fade=1-ss(beats.fadeOut,beats.black,t), gone=t>=39-1e-4, ft=t-beats.fadeOut;
      look.exposure=1; u.uLight.value.w=gone?0:Math.pow(fade,2.2);
      if(ft>0&&!gone) u.uAfter.value.set(.34*ss(0,.3,ft)*(1-ss(.42,.64,ft)),ss(.28,.62,ft),.5*ss(.05,.4,ft)*(1-ss(.62,.98,ft)),ft);
      u.uFx.value.y=q>=.1-1e-4&&q<.1+2/30-1e-4?2:0;
      look.bloom=.8*(1-ss(38.7,38.98,t)); look.vignette=.7*(1-ss(38.2,38.9,t)); look.grain=mix(1,.25,ss(38,38.6,t))*(1-ss(38.7,38.98,t));
      look.split=.6*Math.exp(-Math.max(q,0)*9)*(q>=0?1:0);
      if(gone) look.bg=[0,0,0];
    }
  }};
}
