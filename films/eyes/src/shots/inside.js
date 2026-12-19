import * as T from 'three';
import {lib} from '../kit/glsl.js';
import {eye} from '../kit/eye.js';
import {beats} from '../story.js';

// INSIDE: the ending, drawn. 39.6–46.0.
// Black. Her eye opens in the dark. We pull back: the creases round it are palm
// lines, and she is the eye in somebody else's left hand, held up exactly as
// her own was in shot 1. A fingernail comes to scratch beside her.
//
// The hand is the opening's hand (src/shots/palm.js) drawn again: the same
// palm outline and finger bones, the same ink, hard violet shadow shapes and
// rim lines, so the two ends of the film are one drawing. What differs is
// whose it is: deeper skin, pointed teal nails, a magenta cuff with teal
// stripes, the other room. One painting holds the room and the hand, the kit
// eye sits in the palm, and a second sheet in front carries the scratching
// finger. The camera is a zoom, a centre and a roll, so the pull-back is a
// multiplane move.
//   node render.mjs --shot=inside --t=39.6,40.4,40.6,41.0,41.4,42.0,42.2,42.5,43.0,43.6,44.0,44.2,44.5,44.8,45.4,45.8 --scale=.5 --samples=2 --sheet --cols=8 --out=out/inside/a
export const cuts=[beats.end];

const vs=`varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const common=`
#define PI 3.14159265
uniform float uT,uZ,uK,uRot,uPx,uSeed,uBoil;
uniform vec2 uC;
uniform vec2 uF[6]; uniform vec4 uFT;      // the scratching finger's bones in its own units; where its nail point is, its size, its lift
varying vec2 vP;
${lib}
const vec2 LXY=vec2(-.72,.42); const float LZ=.55;   // the light: from the left and a little above
const vec2 LN=vec2(-.8638,.5039);
vec3 SKIN(){return lin(vec3(.94,.70,.55));}
vec3 SHADE(){return lin(vec3(.76,.43,.62))/lin(vec3(.985,.80,.68));}   // multiplies lit skin into pink-violet shadow
vec3 BLUSH(){return lin(vec3(1.,.42,.44));}
vec3 INK(){return lin(vec3(.17,.03,.15));}
vec3 ROSE(){return lin(vec3(.66,.2,.34));}
vec3 TEAL(){return lin(vec3(.08,.86,.78));}
vec2 rt(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
// From the frame (x ±.5625, y ±1) to the drawing's own units.
vec2 toHand(vec2 f){ vec2 v=f/uZ; return uC+rt(v,uRot)*(1.+uK*dot(v,v)); }
// A tapered capsule. x distance, y which side (-1 left … 1 right of a→b), z how far along.
vec3 ucap(vec2 p,vec2 a,vec2 b,float ra,float rb){
  vec2 ba=b-a; float h=dot(ba,ba), l=sqrt(h), bb=ra-rb;
  if(h<bb*bb+1e-5) return vec3(length(p-(bb>0.?a:b))-max(ra,rb),0.,.5);
  vec2 q=vec2(dot(p-a,vec2(ba.y,-ba.x)),dot(p-a,ba))/h;
  float sx=q.x; q.x=abs(q.x);
  vec2 c=vec2(sqrt(h-bb*bb),bb);
  float k=c.x*q.y-c.y*q.x, d;
  if(k<0.) d=sqrt(h*dot(q,q))-ra; else if(k>c.x) d=sqrt(h*(dot(q,q)+1.-2.*q.y))-rb; else d=dot(c,q)-ra;
  return vec3(d,clamp(sx*l/mix(ra,rb,clamp(q.y,0.,1.)),-1.,1.),q.y);
}
// The slope of a distance, in the units of P.
vec2 grad(float d,vec2 P){
  vec2 gx=dFdx(P), gy=dFdy(P), gs=vec2(dFdx(d),dFdy(d));
  vec2 g=vec2(gy.y*gs.x-gx.y*gs.y,-gy.x*gs.x+gx.x*gs.y)/(gx.x*gy.y-gx.y*gy.x);
  return g/max(length(g),1e-5);
}
// A crease across a finger at joint J: a shallow arc that sags toward the base.
float crease(vec2 p,vec2 J,vec2 dir,float r,float curv,float w,float aa){
  vec2 q=vec2(dot(p-J,vec2(dir.y,-dir.x)),dot(p-J,dir))/r;
  float f=curv*(q.x*q.x-.45);
  float dy=(q.y-f)/sqrt(1.+4.*curv*curv*q.x*q.x);
  float tp=pow(clamp(1.-q.x*q.x/.62,0.,1.),.7), ww=w/r*tp;
  return smoothstep(ww+aa/r,ww-aa/r,abs(dy))*step(.001,tp);
}
// A curve with sides: x distance, y how far along, z +1 to the left of travel.
vec3 sdSide(vec2 p,vec2 a,vec2 b,vec2 c){
  vec2 d=sdCurve(p,a,b,c), q=mix(mix(a,b,d.y),mix(b,c,d.y),d.y), tg=mix(b-a,c-b,d.y);
  return vec3(d,sign(tg.x*(p.y-q.y)-tg.y*(p.x-q.x)));
}
// An ink stroke along a curve: put down hard, lifted off thin.
float stroke(vec2 p,vec2 a,vec2 b,vec2 c,float w,float aa){
  vec2 d=sdCurve(p,a,b,c); float t=clamp(d.y,0.,1.);
  float ww=w*smoothstep(0.,.12,t)*mix(1.,.12,t*t);
  return smoothstep(ww+aa,ww-aa,d.x)*step(.0005,ww);
}
// The scratching finger's three bones and its nail, in its own units (nail point at the origin).
float fingerD(vec2 l,out vec3 c1,out vec3 c2,out vec3 c3,out float dN){
  c1=ucap(l,uF[0],uF[1],.066,.078); c2=ucap(l,uF[1],uF[2],.078,.087); c3=ucap(l,uF[2],uF[3],.087,.104);
  vec2 dn=normalize(uF[1]-uF[0]);
  dN=ucap(l,uF[0]+dn*.075,uF[0]-dn*.115,.052,.011).x;
  return min(c1.x,min(c2.x,c3.x));
}
`;

// The painting: the other bedroom far out of focus, and the hand in front of it.
const back=`
uniform vec4 uD[15]; uniform vec4 uE[5]; uniform float uG[5];   // bones, how bent, and how much of the last bone we still see
uniform float uDetail,uLw,uOpen,uFlush,uSwell,uZb,uLight,uPool,uPre,uWarm,uSpill;
uniform vec2 uBo;
uniform vec4 uS1,uS2,uSk,uDrag;
${common}
const vec2 EC=vec2(0.,-.03); const float ER=.235, ETILT=-.14;
const int ORD[5]=int[5](0,1,4,3,2);
const vec2 PV[12]=vec2[12](vec2(-.345,.40),vec2(-.07,.455),vec2(.17,.42),vec2(.36,.315),vec2(.418,.02),vec2(.40,-.30),
  vec2(.275,-.58),vec2(.25,-1.3),vec2(-.23,-1.3),vec2(-.225,-.56),vec2(-.33,-.25),vec2(-.36,.15));
float sdPoly(vec2 p){
  float d=dot(p-PV[0],p-PV[0]), s=1.;
  for(int i=0,j=11;i<12;j=i,i++){
    vec2 e=PV[j]-PV[i], w=p-PV[i], b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
    d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=PV[i].y,p.y<PV[j].y,e.x*w.y>e.y*w.x);
    if(all(c)||all(not(c))) s=-s;
  }
  return s*sqrt(d);
}
vec2 toEye(vec2 p){return rt(p-EC,-ETILT)/ER;}
vec2 fromEye(vec2 e){return EC+rt(e*ER,ETILT);}
// The kit eye's lids ('girl'), in eye units, so the skin can be drawn round them.
float lidY(float x,float A,float pw,float s,float t){float a=max(1.-x*x,0.);return A*pow(a,pw)-s*a+t*x;}
void lids(float x,out float up,out float lo){
  float O=uOpen, Oc=clamp(O,0.,1.), seal=1.-smoothstep(0.,.55,O), xc=clamp(x,-1.,1.), sg=.07*(1.-Oc);
  up=lidY(xc,O*.86,.62+1.1*seal,sg,.035)+.035*(x-xc); lo=lidY(xc,-O*.5,.8+1.1*seal,sg,.035)+.035*(x-xc);
}
float eyeOut(vec2 e){float up,lo; lids(e.x,up,lo); return length(vec2(max(abs(e.x)-1.,0.),max(max(e.y-up,lo-e.y),0.)));}
float blob(vec2 p,vec2 c,vec2 ax,vec2 r){vec2 q=p-c; q=vec2(dot(q,ax),dot(q,vec2(-ax.y,ax.x)))/r; return exp(-dot(q,q));}
// How high the palm stands: the mounds, and the skin swelling round the eye.
float plat(vec2 p,vec2 c,vec2 ax,vec2 r){vec2 q=p-c; q=vec2(dot(q,ax),dot(q,vec2(-ax.y,ax.x)))/r; float d=dot(q,q); return exp(-d*d);}
float Hf(vec2 p){
  float h=.5*plat(p,vec2(.33,-.2),vec2(0.,1.),vec2(.42,.14));
  h+=.42*plat(p,vec2(.0,.37),vec2(.997,-.08),vec2(.47,.11));
  vec2 e=toEye(p); float dE=eyeOut(e);
  h+=uSwell*.3*exp(-dE*dE/.03)*smoothstep(1.15,.8,abs(e.x));
  return h;
}

// ---- the other bedroom. Everything is soft: a shape's edge is a blur width.
float S(float d,float b){return smoothstep(b,-b,d);}
float disc(vec2 q,float r){float d=length(q); return smoothstep(r,r*.9,d)*(.5+.5*smoothstep(r*.62,r*.97,d));}
vec3 room(vec2 f){
  vec2 b=rt(f,uRot*.5)/uZb+uBo; float n=fbm(b*2.3+3.);
  // two walls meeting in a corner, a ceiling and a floor
  float corner=.2;
  vec3 c=mix(lin(vec3(.0,.40,.47)),lin(vec3(.05,.50,.34)),smoothstep(-.03,.03,b.x-corner));
  c*=.82+.3*n;
  c=mix(c,lin(vec3(.0,.20,.30)),S(.03*abs(b.x-corner)-.012,.012)*.5);
  c=mix(c,lin(vec3(.0,.23,.34)),S(.86+.16*abs(b.x-corner)-b.y,.03));                        // ceiling
  c=mix(c,lin(vec3(.03,.12,.27)),S(b.y+.66+.2*abs(b.x-corner),.03));                         // floor
  c=mix(c,lin(vec3(.25,.9,.75))*.5,S(abs(b.y+.635+.2*abs(b.x-corner))-.012,.014)*.6);        // skirting
  // the window, on the left wall this time: dusk over other roofs
  vec2 w=b-vec2(-.42,.47); float box=sdBox(w,vec2(.125,.265),.012);
  vec3 sky=mix(lin(vec3(1.,.86,.36)),lin(vec3(.42,1.,.62)),smoothstep(-.2,.02,w.y));
  sky=mix(sky,lin(vec3(.08,.62,.78)),smoothstep(.0,.26,w.y));
  float roofs=-1.;
  for(int i=0;i<6;i++){ float fi=float(i), x0=-.125+fi*.047; float hgt=-.2+.05+.09*h11(fi*3.7+1.)+(i==2?.07:0.);
    roofs=max(roofs,min(.022-abs(w.x-x0-.022),hgt-w.y)); }
  roofs=max(roofs,min(.004-abs(w.x+.028),-.02-w.y));                                         // a mast
  vec3 town=lin(vec3(.01,.2,.3));
  town+=lin(vec3(1.,.5,.75))*step(.6,h21(floor(w*vec2(60.,46.))))*step(w.y,-.1)*.9;          // lit windows over there
  sky=mix(sky,town,S(-roofs,.006));
  sky=mix(sky,lin(vec3(1.,.97,.8))*1.6,disc(w-vec2(.05,.12),.028));                           // a low moon
  float bars=max(S(abs(w.x)-.008,.006),S(abs(w.y-.03)-.008,.006));
  c=mix(c,mix(sky*1.15,lin(vec3(.0,.24,.3)),bars),S(box,.016));
  c=mix(c,lin(vec3(.55,.95,.8))*.55,S(abs(box-.02)-.012,.012)*.7);                            // its frame
  c+=lin(vec3(.6,1.,.55))*exp(-max(box,0.)*9.)*.1;
  float cur=sdBox(w-vec2(.2+.012*sin(w.y*21.),-.03),vec2(.05,.33),.02);                       // a curtain, gathered
  c=mix(c,lin(vec3(.9,.3,.62))*(.5+.22*sin(w.x*130.)),S(cur,.014)*.92);
  // the pink lamp on the right, low: shade, stand, table, its pool on the wall
  vec2 l=b-vec2(.43,-.36);
  c=mix(c,lin(vec3(1.,.2,.55)),.85*exp(-dot(l,l)*9.)); c+=lin(vec3(1.,.15,.5))*.35*exp(-dot(l,l)*2.2);
  c=mix(c,lin(vec3(.04,.1,.24)),S(sdBox(l-vec2(.02,-.27),vec2(.17,.1),.01),.014)*.95);       // bedside table
  c=mix(c,lin(vec3(.03,.1,.22)),S(sdBox(l-vec2(0.,-.12),vec2(.009,.07),.004),.008));
  float shd=sdBox(vec2(l.x*(1.+1.3*(l.y+.02)),l.y),vec2(.095,.07),.012);
  c=mix(c,lin(vec3(1.,.55,.75))*2.2,S(shd,.014));
  c=mix(c,lin(vec3(1.,.9,.9))*2.6,S(shd+.05,.02)*.7);
  // a shelf on the right wall: books, a pot with a trailing plant
  vec2 sh=b-vec2(.44,.52);
  c=mix(c,lin(vec3(.02,.2,.2)),S(sdBox(sh,vec2(.17,.011),.004),.008));
  for(int i=0;i<7;i++){ float fi=float(i), hh=.045+.035*h11(fi*5.1), x0=-.15+fi*.031, tl=(h11(fi*2.3)-.5)*.25*step(4.5,fi);
    vec2 q=sh-vec2(x0,.011+hh); q.x-=tl*q.y;
    c=mix(c,lin(mix(vec3(.5),hue(.88+.11*fi+.3*step(3.,fi)),.75))*(.55+.3*h11(fi)),S(sdBox(q,vec2(.012,hh),.003),.007)); }
  vec2 pot=sh-vec2(.12,.05);
  c=mix(c,lin(vec3(1.,.5,.3)),S(sdBox(pot,vec2(.03,.035),.01),.008));
  for(int i=0;i<5;i++){ float fi=float(i); vec2 a=pot+vec2(0.,-.03), e=vec2(-.05+.035*fi,-.12-.07*h11(fi*3.3)+.01*sin(uT*1.1+fi));
    vec2 dc=sdCurve(a,vec2(0.,.06),vec2(e.x*1.3,.1),e); c=mix(c,lin(vec3(.2,.8,.35))*.8,S(dc.x-.008-.012*sin(PI*dc.y),.008)); }
  // posters: flat shapes, no words
  vec2 p1=rt(b-vec2(.47,.14),.06); float pd=sdBox(p1,vec2(.085,.12),.004);
  vec3 pc=mix(lin(vec3(1.,.8,.3)),lin(vec3(.95,.35,.6)),smoothstep(-.1,.1,p1.y));
  pc=mix(pc,lin(vec3(.1,.2,.5)),S(length(p1-vec2(0.,.02))-.045,.01)); pc=mix(pc,lin(vec3(.2,.9,.8)),S(abs(p1.y+.06+.015*sin(p1.x*60.))-.012,.008));
  c=mix(c,pc*.8,S(pd,.012));
  vec2 p2=rt(b-vec2(-.46,-.02),-.07); pd=sdBox(p2,vec2(.07,.1),.004);
  pc=mix(lin(vec3(.35,.2,.7)),lin(vec3(.1,.75,.85)),smoothstep(-.1,.1,p2.y));
  pc=mix(pc,lin(vec3(1.,.9,.5)),S(sdBox(rt(p2,.785),vec2(.03),.004),.008));
  c=mix(c,pc*.75,S(pd,.012));
  // a big plant in the left corner
  vec2 pl=b-vec2(-.47,-.62);
  for(int i=0;i<7;i++){ float fi=float(i), a=-1.15+fi*.37+.05*sin(uT*.8+fi*1.7), len=.2+.09*h11(fi*1.9);
    vec2 q=rt(pl-vec2(0.,.05),a)-vec2(0.,len*.55);
    float leaf=length(q*vec2(1./(.055+.02*h11(fi)),1./(len*.5)))-1.;
    leaf=max(leaf,-(abs(q.x)-.004-.02*step(.4,fract(q.y*26.+fi*.3))*step(.02,abs(q.x))));
    c=mix(c,mix(lin(vec3(.02,.3,.2)),lin(vec3(.12,.62,.3)),smoothstep(-.4,.6,sin(a)))*(.7+.3*smoothstep(-.1,.1,q.x)),S(leaf*.03,.008)); }
  c=mix(c,lin(vec3(.85,.3,.5))*.7,S(sdBox(pl-vec2(0.,-.02),vec2(.055,.06),.012),.01));
  // a string of lights along the top: bulbs, far out of focus
  for(int i=0;i<11;i++){ float fi=float(i), x=-.62+fi*.124;
    vec2 q=b-vec2(x+.012*sin(fi*5.1),.93-.1*(1.-pow(abs(x)/.62,2.))+.02*sin(fi*2.3));
    vec3 cc=lin(mix(vec3(1.),hue(.9+.37*fi),.8));
    c+=cc*disc(q,.034+.02*h11(fi+3.))*.42*(.75+.25*sin(uT*2.3+fi*2.1)); }
  for(int i=0;i<9;i++){ float fi=float(i); bool lamp=i<5;                                    // loose discs round the lamp and the window
    vec2 q=b-(lamp?vec2(.43,-.36)+vec2(h11(fi*3.1)-.6,h11(fi*5.3)-.45)*vec2(.42,.7):vec2(-.42,.47)+vec2(h11(fi*3.1)-.4,h11(fi*5.3)-.5)*vec2(.4,.8));
    q+=.006*vec2(sin(uT*.5+fi),cos(uT*.4+fi*2.));
    c+=(lamp?lin(vec3(1.,.3,.6)):lin(vec3(.6,1.,.5)))*disc(q,.03+.05*h11(fi*7.7))*.13; }
  return pow(c,vec3(1.1))*.8;
}

void main(){
  vec2 P=toHand(vP);
  float aa=length(fwidth(P))*.7+1e-5, U=uPx;
  vec3 bgc=room(vP);
  // The skin is dragged along under the nail.
  vec2 dq=P-uDrag.xy; vec2 p=P-uDrag.zw*exp(-dot(dq,dq)/.02);
  vec2 pb=p+(vec2(vn(p*7.+uSeed),vn(p*7.+uSeed+37.))-.5)*uBoil;   // line boil

  vec3 C1[5],C2[5],C3[5];
  for(int i=0;i<5;i++){ vec4 A=uD[3*i],B=uD[3*i+1],R=uD[3*i+2];
    C1[i]=ucap(pb,A.xy,A.zw,R.x,R.y); C2[i]=ucap(pb,A.zw,B.xy,R.y,R.z); C3[i]=ucap(pb,B.xy,B.zw,R.z,R.w); }

  // ---- palm: heel, mounds, wrist, webbed into the first joint of every digit
  float dP=sdPoly(pb)-.05;
  dP=smin(dP,ucap(pb,vec2(-.2,-.43),uD[0].xy,.2,.15).x,.1);
  dP=smin(dP,C1[0].x,.09);
  for(int i=1;i<5;i++) dP=smin(dP,C1[i].x,.035);
  vec2 nP=grad(dP,P);
  float edge=smoothstep(-.13,0.,dP);
  float dH=(Hf(p+LN*.012)-Hf(p))/.012;
  float litP=LZ-.12*dH+dot(nP,LXY)*edge*edge*1.15;
  float sh=smoothstep(.3+fwidth(litP)*.7,.3-fwidth(litP)*.7,litP);
  float a=smoothstep(aa,-aa,dP);
  vec2 e=toEye(pb), eu=toEye(p);
  float dE=eyeOut(eu), aaE=aa/ER, pxE=U/ER;

  // Flush: heel and mounds, and the sore skin round the eye.
  float fl=.34*blob(p,vec2(-.30,-.25),vec2(-.6,.8),vec2(.26,.16))+.3*blob(p,vec2(.31,-.24),vec2(0.,1.),vec2(.30,.11))
    +.26*blob(p,vec2(.0,.36),vec2(1.,0.),vec2(.42,.08))+.3*smoothstep(-.5,-.68,p.y);
  float itch=uFlush*(.75*exp(-dE*dE/.12)+.35*exp(-dE*dE/1.2));
  vec3 col=mix(SKIN(),BLUSH(),clamp(fl,0.,1.)*.75);
  col=mix(col,lin(vec3(1.,.34,.44)),clamp(itch,0.,1.)*.8);
  // Where the nail went: rubbed skin. Pale under the nail for a moment, then a soft flush that deepens.
  for(int i=0;i<2;i++){
    vec4 Sg=i==0?uS1:uS2; float pr=i==0?uSk.x:uSk.y, age=i==0?uSk.z:uSk.w;
    vec2 q=p+(vn(p*30.)-.5)*.008;
    float d=sdSeg(q,Sg.xy,mix(Sg.xy,Sg.zw,pr)), wd=.03+.014*age;
    float tail=smoothstep(-.12,.35,dot(q-Sg.xy,Sg.zw-Sg.xy)/dot(Sg.zw-Sg.xy,Sg.zw-Sg.xy));
    float rub=smoothstep(wd*2.6,wd*.2,d); rub*=rub;
    col=mix(col,lin(vec3(1.,.35,.46)),rub*step(.001,pr)*(.4+.25*age)*tail);
    col=mix(col,lin(vec3(1.,.86,.82)),smoothstep(.014,.003,d)*step(.001,pr)*(1.-age)*.4*tail);
  }
  float wP=U*uLw*5.5*mix(1.45,.5,smoothstep(-.6,.6,dot(nP,LXY)))*(.9+.25*vn(pb*19.+uSeed));
  float ink=smoothstep(wP+aa,wP-aa,abs(dP)), ink2=0.;

  // ---- creases, pushed outward by the swelling
  vec2 away=p-EC; float sw=uSwell*.035*exp(-dot(away,away)/.12);
  vec2 pc=pb-normalize(away+1e-4)*sw;
  float cw=U*uLw*3.1;
  vec2 cornL=fromEye(vec2(-1.04,-.035)), cornR=fromEye(vec2(1.06,.035));
  ink2=max(ink2,stroke(pc,vec2(.45,.15),vec2(.12,.175),vec2(-.19,.40),cw*1.15,aa));          // heart line
  ink2=max(ink2,stroke(pc,cornL,vec2(-.31,.03),vec2(-.415,.11),cw,aa));                        // head line, either side of the eye
  ink2=max(ink2,stroke(pc,cornR,vec2(.31,-.09),vec2(.405,-.19),cw,aa));
  ink2=max(ink2,stroke(pc,vec2(-.40,.10),vec2(-.15,-.12),vec2(-.11,-.57),cw*1.2,aa));          // life line
  // The ball of the thumb turns away from the light: a crescent of shadow lying against the life line.
  vec3 lf=sdSide(pc,vec2(-.40,.10),vec2(-.15,-.12),vec2(-.11,-.57));
  float lw0=.082*pow(sin(PI*clamp(lf.y*1.04,0.,1.)),.75)*(.7+.6*lf.y);
  sh=max(sh,smoothstep(aa,-aa,lf.x-lw0)*step(lf.z,0.)*step(.002,lw0));
  ink2=max(ink2,stroke(pc,vec2(.03,-.50),vec2(.05,-.38),vec2(.0,-.26),cw*.7,aa)*.7);          // fate line
  ink2=max(ink2,stroke(pb,vec2(-.24,-.605),vec2(.0,-.585),vec2(.27,-.615),cw*.85,aa));         // wrist
  ink2=max(ink2,stroke(pb,vec2(.25,-.665),vec2(.02,-.64),vec2(-.2,-.66),cw*.7,aa)*.8);
  ink2=max(ink2,stroke(pb,vec2(-.385,.02),vec2(-.33,-.03),vec2(-.31,-.11),cw*.7,aa)*.8);       // thumb web
  ink2=max(ink2,stroke(pb,vec2(.44,.01),vec2(.37,.0),vec2(.33,-.03),cw*.6,aa)*.7);
  for(int i=1;i<5;i++){
    vec4 A=uD[3*i]; vec2 dir=normalize(A.zw-A.xy);
    ink2=max(ink2,crease(pb,A.xy+dir*.012,dir,uD[3*i+2].x,.16,cw*.9,aa));
  }
  float wr=stroke(pc,cornL+vec2(-.012,.012),vec2(-.29,.07),vec2(-.33,.15),cw*.6,aa)+stroke(pc,cornL+vec2(-.012,-.014),vec2(-.29,-.03),vec2(-.35,-.09),cw*.6,aa)
    +stroke(pc,cornR+vec2(.012,.014),vec2(.3,-.03),vec2(.36,.03),cw*.6,aa)+stroke(pc,cornR+vec2(.01,-.014),vec2(.28,-.13),vec2(.31,-.22),cw*.6,aa);
  ink2=max(ink2,clamp(wr,0.,1.)*.85);
  // The skin bunches ahead of the nail.
  float dm=length(uDrag.zw);
  if(dm>.002){ vec2 dd=uDrag.zw/dm, pe=vec2(-dd.y,dd.x), o=uDrag.xy+dd*.03;
    float bun=stroke(P,o+pe*.075,o+dd*.03,o-pe*.075,cw*1.1,aa)+stroke(P,o+dd*.03+pe*.05,o+dd*.052,o+dd*.03-pe*.055,cw*.8,aa)+stroke(P,o-pe*.06+dd*.05,o+dd*.075,o+pe*.045+dd*.055,cw*.55,aa);
    ink2=max(ink2,clamp(bun,0.,1.)*smoothstep(.004,.025,dm)); }
  // Seen close, the skin is a country of fine lines.
  if(uDetail>.01){
    vec2 w=p+.03*vec2(fbm(p*5.+1.),fbm(p*5.+9.));
    float f1=abs(fract((w.x*.55+w.y)*13.+fbm(w*3.)*1.6)-.5), f2=abs(fract((w.x-w.y*.35)*9.+fbm(w*2.+5.)*2.)-.5);
    float fine=smoothstep(.05,.0,f1)*smoothstep(.4,.75,vn(w*vec2(9.,5.)))+smoothstep(.035,.0,f2)*smoothstep(.62,.85,vn(w*7.+3.))*.7;
    ink2=max(ink2,clamp(fine,0.,1.)*.32*uDetail*smoothstep(.0,.25,dE));
  }

  // ---- the swollen lids round her eye (the eye itself is the kit's, laid over this)
  float up,lo; lids(e.x,up,lo);
  float dU=up-e.y, dL=e.y-lo, O=uOpen, ax=max(1.-e.x*e.x,0.);
  float opn=smoothstep(-aaE,aaE,min(dU,dL))*smoothstep(1.+aaE,1.-aaE,abs(e.x))*smoothstep(.012,.05,O);
  if(abs(e.x)<1.8&&abs(e.y)<1.7){
    float crU=.2+.1*ax, bag=.13+.06*ax, xr=smoothstep(-1.,1.,e.x), tp=pow(ax,.6);
    float fU=smoothstep(-aaE,aaE,-dU-crU+(.02+.075*xr)*tp)*smoothstep(aaE,-aaE,-dU-crU)*step(abs(e.x),.97);
    float fL=smoothstep(-aaE,aaE,-dL-bag)*smoothstep(aaE,-aaE,-dL-bag-(.02+.085*xr)*tp)*step(abs(e.x),.97);
    sh=max(sh,max(fU,fL));
    float tight=smoothstep(aaE,-aaE,abs(dU+.1+.03*ax)-.024*smoothstep(-.8,-.35,e.x)*smoothstep(.15,-.25,e.x));
    col=mix(col,lin(vec3(1.,.93,.86)),tight*(1.-sh)*step(-.8,e.x)*step(e.x,.15)*smoothstep(.1,.5,O));
    col=mix(col,lin(vec3(1.,.74,.66)),smoothstep(aaE,-aaE,-dU-(crU-.03)*sqrt(tp))*smoothstep(-aaE,aaE,-dU)*step(abs(e.x),.99)*(1.-smoothstep(.1,.5,O))*(1.-sh)*.7);
    float cU=smoothstep(pxE*2.4+aaE,pxE*2.4-aaE,abs(dU+crU))*smoothstep(1.,.5,abs(e.x))*sqrt(tp);
    float cL=smoothstep(pxE*2.+aaE,pxE*2.-aaE,abs(dL+bag))*smoothstep(.9,.3,abs(e.x-.08))*sqrt(tp);
    ink2=max(ink2,max(cU,cL*.85)); col=mix(col,lin(vec3(.45,.10,.30)),cU*.5);
    sh*=1.-opn; ink2*=1.-opn;
  }

  // ---- the tear that spills: a wet track down the palm and the drop at the end of it
  if(uSpill>0.){
    float u0,l0; lids(.2,u0,l0);
    vec2 a0=vec2(.2,l0+.02), d0=a0+vec2(.06,-1.02)*uSpill;
    vec2 dq2=eu-d0; dq2.y*=dq2.y>0.?.5:1.;
    float dd=length(dq2)-.1*smoothstep(0.,.12,uSpill);
    float mT=smoothstep(aaE,-aaE,dd), trk=smoothstep(.034+aaE,.034-aaE,sdSeg(eu,a0,d0))*(1.-opn);
    col=mix(col,lin(vec3(1.,.9,.88)),trk*.5); col=mix(col,vec3(1.3),trk*smoothstep(.012+aaE,.012-aaE,abs(sdSeg(eu,a0+vec2(-.012,0.),d0+vec2(-.012,0.))))*.6);
    col=mix(col,lin(vec3(.78,.97,1.)),mT*.85);
    col=mix(col,vec3(1.6),smoothstep(aaE,-aaE,length(eu-d0-vec2(-.03,.035))-.024));
    col=mix(col,lin(vec3(.35,.75,.9)),smoothstep(aaE,-aaE,abs(dd+.02)-.012)*step(dq2.y,-.01)*mT*.7);
    sh*=1.-mT; ink2=max(ink2*(1.-mT),smoothstep(pxE*2.2+aaE,pxE*2.2-aaE,abs(dd))*step(.02,uSpill));
  }

  // ---- the cuff: a ribbed magenta band with two teal stripes, the sleeve gathered under it
  vec2 cq=pb-vec2(.012,-.865); float sag=.05*(1.-cq.x*cq.x/.16);
  float dBand=sdBox(vec2(cq.x,cq.y+sag),vec2(.405,.15),.07);
  vec2 sq=pb-vec2(.0,-1.66);
  float dSl=sdBox(vec2(sq.x,sq.y+sag*1.4),vec2(.52,.58),.16);
  float mSl=smoothstep(aa,-aa,dSl), mBand=smoothstep(aa,-aa,dBand), cuff=max(mSl,mBand);
  float sC=clamp(mix(sq.x/.52,cq.x/.405,mBand),-1.,1.);
  float litC=(sC+.35*(cq.y+sag)*mBand)*-.55+sqrt(1.-sC*sC)*.56-.13*sin(pb.y*27.+pb.x*11.)*(1.-mBand)*smoothstep(-1.0,-1.25,pb.y);
  float shC=smoothstep(.31,.29,litC);
  shC=max(shC,(1.-mBand)*smoothstep(.07,.05,dBand+.02*sin(pb.x*22.)));          // the band's shadow on the sleeve
  shC=max(shC,mBand*smoothstep(aa,-aa,cq.y+sag+.108)*smoothstep(-.3,.1,sC));     // the roll of the band turns under
  float rib=smoothstep(U*1.6+aa,U*1.6-aa,abs(fract(cq.x/.052+.07*sin(cq.y*20.))-.5)*.052)*smoothstep(-.02,-.05,dBand);
  float stripe=mBand*smoothstep(aa,-aa,abs(abs(cq.y+sag-.01)-.058)-.023);
  vec3 cl=mix(lin(vec3(.95,.11,.52)),TEAL(),stripe), cs=mix(lin(vec3(.50,.06,.47)),lin(vec3(.05,.42,.56)),stripe);
  vec3 cc=mix(cl,cs,shC);
  cc=mix(cc,mix(lin(vec3(.55,.04,.40)),lin(vec3(.03,.45,.5)),stripe),rib*mBand*.7);
  col=mix(col,cc,cuff); sh*=1.-cuff; a=max(a,cuff);
  ink*=1.-cuff; ink2*=1.-cuff;
  float fd=stroke(pb,vec2(-.2,-1.04),vec2(-.27,-1.2),vec2(-.4,-1.38),U*uLw*4.,aa)+stroke(pb,vec2(.14,-1.05),vec2(.2,-1.2),vec2(.16,-1.4),U*uLw*3.5,aa)
    +stroke(pb,vec2(-.02,-1.06),vec2(-.04,-1.15),vec2(-.12,-1.25),U*uLw*3.,aa);
  ink=max(ink,clamp(fd,0.,1.)*(1.-mBand));
  ink=max(ink,smoothstep(U*uLw*5.+aa,U*uLw*5.-aa,abs(dSl))*(1.-mBand));
  ink=max(ink,smoothstep(U*uLw*5.+aa,U*uLw*5.-aa,abs(dBand)));
  // The scratching finger's shadow on the palm: it tightens as the nail comes down to touch.
  if(uFT.w<1.5){ vec3 k1,k2,k3; float kn; vec2 lq=(p-uFT.xy-vec2(.03,-.05)*(.25+3.*uFT.w))/uFT.z;
    float fdd=min(fingerD(lq,k1,k2,k3,kn),kn)*uFT.z;
    sh=max(sh,smoothstep(aa+.012*uFT.w,-aa-.012*uFT.w,fdd)*(1.-cuff)*smoothstep(1.4,.6,uFT.w)); }

  // ---- digits, painted back to front
  float dAll=min(dP,min(dBand,dSl)), lw=U*uLw*5.5;
  for(int k=0;k<5;k++){
    int i=ORD[k];
    vec4 A=uD[3*i],B=uD[3*i+1],R=uD[3*i+2],E=uE[i];
    vec3 c1=C1[i],c2=C2[i],c3=C3[i]; if(i==0) c3.x=9.;
    float dD=min(c1.x,min(c2.x,c3.x));
    // We are on the palm side, so a nail is only the point that sticks out past the fingertip; as the
    // tip turns toward us it shortens and goes behind the pad. It goes down first so the finger covers it.
    vec2 tipJ=i==0?B.xy:B.zw, tb=i==0?B.xy-A.zw:B.zw-B.xy; float tr=i==0?R.z:R.w, bl=length(tb);
    vec2 td=tb/max(bl,1e-4); float nlen=tr*(i==0?1.4:.15+1.75*uG[i]);
    vec3 nc3=ucap(pb,tipJ+td*tr*.15,tipJ+td*nlen,tr*(i==0?.6:.86),tr*.14);
    float dNl=nc3.x, mN=smoothstep(aa,-aa,dNl);
    vec3 nl=mix(lin(vec3(.03,.50,.56)),TEAL(),smoothstep(.1+aa/tr*2.,.1-aa/tr*2.,nc3.y));
    nl=mix(nl,vec3(1.25),smoothstep(tr*.09+aa,tr*.09-aa,abs(dNl+tr*.3))*smoothstep(-.1,-.5,nc3.y)*smoothstep(.55,.75,nc3.z)*.85);
    col=mix(col,nl,mN); sh*=1.-mN; ink*=1.-mN; ink2*=1.-mN; a=max(a,mN);
    ink=max(ink,smoothstep(lw*.8+aa,lw*.8-aa,abs(dNl)));
    dAll=min(dAll,min(dD,dNl));
    // What stands nearer us throws a shadow down and to the right.
    float s2=ucap(pb+LN*(.012+.2*E.z),A.zw,B.xy,R.y,R.z).x, s3=ucap(pb+LN*(.012+.2*E.w),B.xy,B.zw,R.z,R.w).x;
    float cast2=smoothstep(aa,-aa,s2), cast3=smoothstep(aa,-aa,s3);
    sh=max(sh,max(cast2,cast3)*(1.-cuff)*(1.-mN));
    float top=c3.x<0.?3.:(c2.x<0.?2.:1.);
    vec3 ct=top>2.5?c3:(top>1.5?c2:c1);
    vec2 dv=top>2.5?B.zw-B.xy:(top>1.5?B.xy-A.zw:A.zw-A.xy); dv/=max(length(dv),1e-4);
    float nlt=dot(vec2(dv.y,-dv.x),LXY);
    float lit=ct.y*nlt+sqrt(1.-ct.y*ct.y)*LZ;
    float thr=.31+(i==0?.04:0.), es=aa/R.y*.8;
    float own=smoothstep(thr+es,thr-es,lit);
    own=max(own,max(top<2.5?cast3*smoothstep(.02,.1,E.w-E.z+.02*E.y):0.,top<1.5?cast2*smoothstep(.03,.12,E.z):0.));
    float m=smoothstep(aa,-aa,dD);
    // Pink in the tips and the joints.
    float tipF=(top>2.5?smoothstep(.15,1.05,c3.z):(i==0&&top>1.5?smoothstep(.3,1.1,c2.z):0.))*.62;
    float jf=.3*exp(-dot(pb-A.zw,pb-A.zw)/(R.y*R.y*.8))+.26*exp(-dot(pb-B.xy,pb-B.xy)/(R.z*R.z*.8));
    vec3 dc=mix(SKIN(),BLUSH(),clamp(tipF+jf,0.,1.)*.8);
    vec2 hq=vec2((ct.y+.38)/.2,(ct.z-.6)/.26);
    dc=mix(dc,lin(vec3(1.,.88,.76)),smoothstep(1.+es*3.,1.-es*3.,dot(hq,hq))*(1.-own)*((i>0&&top>2.5)||(i==0&&top>1.5)?.7:0.));
    col=mix(col,dc,m); sh=mix(sh,own,m); ink*=1.-m; ink2*=1.-m; a=max(a,m);
    // Outline: heavy away from the light, fine toward it, lifted where the digit leaves the palm.
    vec3 cn=c1.x<c2.x&&c1.x<c3.x?c1:(c2.x<c3.x?c2:c3);
    vec2 dn=c1.x<c2.x&&c1.x<c3.x?A.zw-A.xy:(c2.x<c3.x?B.xy-A.zw:B.zw-B.xy); dn/=max(length(dn),1e-4);
    float wv=mix(1.5,.5,smoothstep(-.5,.5,cn.y*dot(vec2(dn.y,-dn.x),LXY)))*(.9+.25*vn(pb*23.+uSeed));
    float root=(c1.x<c2.x&&c1.x<c3.x)?smoothstep(.0,.13,c1.z*length(A.zw-A.xy)):1.;
    ink=max(ink,smoothstep(lw*wv+aa,lw*wv-aa,abs(dD))*root);
    float w2=lw*.8*E.x, w3=lw*.72*E.y;
    float deep=smoothstep(lw*1.2,lw*4.5,-dD);                      // an inside line lifts off before it reaches the outline
    ink=max(ink,smoothstep(w2+aa,w2-aa,abs(c2.x))*step(c1.x,-w2)*step(0.,c3.x)*step(.02,E.x)*deep);
    ink=max(ink,smoothstep(w3+aa,w3-aa,abs(c3.x))*step(min(c1.x,c2.x),-w3)*step(.02,E.y)*deep);
    // Joint creases, fading as the finger folds over them.
    if(i>0){
      vec2 d1=normalize(A.zw-A.xy), d2=normalize(B.xy-A.zw);
      float cr=crease(pb,A.zw,d1,R.y,.22+.5*E.x,cw,aa)*(1.-.6*E.x)*step(c3.x,9.)+crease(pb,A.zw+d1*R.y*.2,d1,R.y*.7,.2,cw*.6,aa)*(1.-E.x)*.7;
      cr+=crease(pb,B.xy,d2,R.z,.22+.5*E.y,cw*.9,aa)*(1.-E.y);
      ink2=max(ink2,clamp(cr,0.,1.)*m*step(0.,min(c3.x,top>1.5?1.:c2.x)+1.));
    } else {
      vec2 d1=normalize(A.zw-A.xy);
      ink2=max(ink2,crease(pb,A.zw,d1,R.y,.2,cw,aa)*m);
      ink2=max(ink2,crease(pb,A.xy+d1*.03,d1,R.x,.25,cw*.9,aa)*m*.8);
    }
  }

  // ---- tones, rim light, ink
  col*=mix(vec3(1.),SHADE(),sh);
  vec2 nA=grad(dAll,P);
  float inside=smoothstep(aa,-aa,dAll);
  float rc=smoothstep(.15,.95,dot(nA,vec2(.96,.26))), ra=smoothstep(.35,1.,dot(nA,vec2(-.93,-.36)));
  float wob=smoothstep(.22,.62,vn(pb*4.3+uSeed*.3))*1.25;
  float rimC=smoothstep(-U*uLw*15.*rc*wob-aa,-U*uLw*15.*rc*wob+aa,dAll)*step(.02,rc)*inside;
  float rimA=smoothstep(-U*uLw*11.*ra*wob-aa,-U*uLw*11.*ra*wob+aa,dAll)*step(.02,ra)*inside;
  col=mix(col,lin(vec3(1.,.36,.70))*1.25,rimC);                 // the lamp's pink down the right edges
  col=mix(col,lin(vec3(.86,1.,.42))*1.2,rimA);                  // the window's lime down the left
  col=mix(col,mix(ROSE(),lin(vec3(.50,.14,.36)),sh),ink2*a);
  col=mix(col,INK(),ink);
  float alpha=max(a,ink);
  col=mix(bgc,col,alpha);
  // Light: a small pool on the eye first, then the whole picture.
  vec2 pr=vec2(1.05,.85)*(1.+1.6*uLight); float pool=uPool*exp(-dot(eu/pr,eu/pr)*1.1);
  float amt=clamp(max(uLight,pool),0.,1.);
  col=mix((col*vec3(.014,.006,.04)+vec3(.0012,.0003,.004))*uPre,col,amt);
  col+=lin(vec3(1.,.25,.2))*uWarm*exp(-dot(vP,vP)*1.2);
  gl_FragColor=vec4(col,1.);
}`;

// The sheet in front: the other hand's index finger, hooked, coming down from
// the top right. We see its back: knuckles, wrinkles, the long teal nail.
const front=`
${common}
void main(){
  vec2 P=toHand(vP);
  vec2 l0=(P-uFT.xy)/uFT.z;
  float aa=length(fwidth(l0))*.7+1e-5, U=uPx/uFT.z*1.1, lw=U*6.;
  vec2 p=l0+(vec2(vn(l0*6.+uSeed),vn(l0*6.+uSeed+37.))-.5)*uBoil;
  vec3 c1,c2,c3; float dN; float dF=fingerD(p,c1,c2,c3,dN);
  vec2 ax=normalize(uF[3]-uF[2]), sd=vec2(ax.y,-ax.x);          // sd: the side away from the palm's fingers
  vec2 hb=rt(ax,-.5);                                              // the back of the hand runs off up and to the right
  float dH=smin(ucap(p,uF[3]+sd*.2+hb*.1,uF[3]+sd*.26+hb*.9,.27,.33).x,length(p-uF[3])-.125,.07);
  dH=smin(dH,length(p-uF[3]-sd*.25-ax*.03)-.118,.05);
  vec3 cm=ucap(p,uF[3]+sd*.25-ax*.0,uF[3]+sd*.27-ax*.24,.112,.1);
  if(min(min(dF,dN),min(dH,cm.x))>lw*2.+aa){ gl_FragColor=vec4(0.); return; }
  float mH=smoothstep(aa,-aa,dH), mM=smoothstep(aa,-aa,cm.x), mF=smoothstep(aa,-aa,dF);
  // Mostly in shadow: the lamp catches the outer edge, the window rims the near one.
  vec3 ct=c1.x<0.?c1:(c2.x<0.?c2:c3);
  vec2 dv=normalize(c1.x<0.?uF[1]-uF[0]:(c2.x<0.?uF[2]-uF[1]:uF[3]-uF[2]));
  float lt=ct.y*dot(vec2(dv.y,-dv.x),LXY)+sqrt(1.-ct.y*ct.y)*LZ;
  float sF=smoothstep(.31+aa*9.,.31-aa*9.,lt);
  float sM=smoothstep(-.42-aa*9.,-.42+aa*9.,cm.y);
  vec2 nH=grad(dH,P);
  float lH=dot(nH,LN)*smoothstep(-.055,-.02,dH);                 // near us and out of the light: only its edge is lit
  float sH=smoothstep(.42+aa*9.,.42-aa*9.,lH);
  sH=max(sH,smoothstep(.05,.03,cm.x));
  float s=mix(mix(sH,max(sM,.0),mM),max(sF,smoothstep(.62,.8,c3.z)*step(c3.x,0.)*step(0.,min(c1.x,c2.x))),mF);
  s=max(s,(1.-mF)*smoothstep(.045,.03,dF));                         // the finger's own shadow on the fist
  float kn=exp(-dot(p-uF[3],p-uF[3])/.02)+exp(-dot(p-uF[5],p-uF[5])/.014);
  vec3 col=mix(SKIN(),BLUSH(),clamp(.2+.45*kn,0.,1.));
  float fj=.3*exp(-dot(p-uF[1],p-uF[1])/.008)+.4*exp(-dot(p-uF[2],p-uF[2])/.011)+.45*exp(-dot(p-uF[3],p-uF[3])/.02)+.4*smoothstep(.7,-.2,c1.z)*step(c1.x,0.);
  col=mix(col,mix(SKIN(),BLUSH(),clamp(fj,0.,1.)*.85),mF);
  float ink=smoothstep(lw+aa,lw-aa,abs(dH))*(1.-mM);
  ink=max(ink,smoothstep(lw+aa,lw-aa,abs(cm.x)));
  ink*=1.-mF;
  // Wrinkles over the knuckles.
  vec2 d2=normalize(uF[2]-uF[1]); float ink2=0.;
  for(float k=-1.;k<=1.;k++){
    ink2=max(ink2,crease(p,uF[2]+d2*k*.034,-d2*sign(k+.5),.087,.34,U*2.8,aa));
    ink2=max(ink2,crease(p,uF[1]+d2*k*.024,-d2*sign(k+.5),.078,.3,U*2.3,aa)*.8);
  }
  ink2=max(ink2,crease(p,uF[3]-ax*.02,-ax,.12,.55,U*3.2,aa));
  ink2*=mF;
  ink2=max(ink2,crease(p,uF[5]+ax*.03,ax,.105,.5,U*3.,aa)*mM*(1.-mF));
  // The nail: long, pointed, painted teal, a hard gloss down one side.
  vec2 dn=normalize(uF[1]-uF[0]), nq=vec2(dot(p-uF[0],dn),dot(p-uF[0],vec2(-dn.y,dn.x)));
  float mN=smoothstep(aa,-aa,dN);
  vec3 nc=mix(TEAL(),lin(vec3(.02,.46,.55)),smoothstep(-.004-aa,-.004+aa,nq.y*-1.-.012+.05*nq.x));
  nc=mix(nc,lin(vec3(.55,1.,.93)),smoothstep(.02,.0,abs(dN+.012))*.5);
  nc=mix(nc,vec3(1.5),smoothstep(.006+aa,.006-aa,sdSeg(nq,vec2(.04,.022),vec2(-.045,.013)))+smoothstep(.006+aa,.006-aa,length(nq-vec2(-.072,.008))));
  col=mix(col,lin(vec3(.62,.2,.36)),smoothstep(.02,.0,dN)*(1.-mN)*mF*.5);                  // the fold of skin round it
  col=mix(col,nc,mN); s*=1.-mN*.75; ink2*=1.-mN;
  float a=max(max(mH,mM),max(mF,mN));
  float dAll=min(min(dF,dN),min(dH,cm.x));
  col*=mix(vec3(1.),SHADE()*vec3(.9,.86,1.),s);
  vec2 nA=grad(dAll,P);
  float rc=smoothstep(.15,.95,dot(nA,vec2(.96,.26))), ra=smoothstep(.35,1.,dot(nA,vec2(-.93,-.36)));
  float wob=smoothstep(.22,.62,vn(p*4.3+uSeed*.3))*1.25;
  col=mix(col,lin(vec3(1.,.36,.70))*1.25,smoothstep(-U*13.*rc*wob-aa,-U*13.*rc*wob+aa,dAll)*step(.02,rc)*a);
  col=mix(col,lin(vec3(.86,1.,.42))*1.2,smoothstep(-U*10.*ra*wob-aa,-U*10.*ra*wob+aa,dAll)*step(.02,ra)*a);
  col=mix(col,mix(ROSE(),lin(vec3(.48,.13,.36)),s),ink2);
  ink=max(ink,smoothstep(lw*1.1+aa,lw*1.1-aa,abs(dF))*(1.-mN*step(dN,-lw)));
  ink=max(ink,smoothstep(U*3.6+aa,U*3.6-aa,abs(dN)));
  col=mix(col,INK(),ink);
  float alpha=max(a,ink);
  gl_FragColor=vec4(col*alpha,alpha);
}`;

const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,k)=>a+(b-a)*k;
const ss=(a,b,x)=>{const k=cl((x-a)/(b-a));return k*k*(3-2*k);};
const out3=x=>1-Math.pow(1-cl(x),3);
const back1=(x,s=1.9)=>{x=cl(x)-1;return 1+x*x*((s+1)*x+s);};          // overshoots, then settles
const hit=(x,d)=>x<0?0:Math.exp(-x/d);                                // a blow that dies away
const ring=(x,f,d)=>x<0?0:Math.exp(-x/d)*Math.sin(x*f*6.2832);        // and one that rings
const hash=n=>{const s=Math.sin(n*127.1+.37)*43758.5453;return s-Math.floor(s);};
const wob=(x,seed=0)=>{const i=Math.floor(x),f=x-i,k=f*f*(3-2*f);return mix(hash(i+seed*17.3),hash(i+1+seed*17.3),k)*2-1;};
const DEG=Math.PI/180;
// Held poses with snap moves between them: keys are [time, ...values, seconds the move takes].
function pose(keys,t){
  let i=0; while(i<keys.length-1&&t>=keys[i+1][0]) i++;
  const k=keys[i], n=k.length-2; if(i===0) return k.slice(1,1+n);
  const prev=keys[i-1], x=(t-k[0])/k[n+1], w=.85*out3(x)+.15*back1(x), o=[];
  for(let j=1;j<=n;j++) o.push(prev[j]+(k[j]-prev[j])*w);
  return o;
}

// The digits, as in the opening: where each leaves the palm, which way it
// points (degrees clockwise from up), how far it fans, its three bones and the
// radius at each joint.
const DG=[
  {b:[-.49,-.11],a:-34,L:[.285,.235,.004],r:[.128,.104,.082,.081]},
  {b:[-.295,.43],a:-6,sp:-7,cv:3,bn:1.5,L:[.36,.26,.225],r:[.105,.093,.083,.071]},
  {b:[-.065,.49],a:-1,sp:-1,cv:0,bn:.5,L:[.39,.285,.235],r:[.108,.095,.085,.073]},
  {b:[.16,.455],a:5,sp:6,cv:-3,bn:-1,L:[.365,.265,.225],r:[.102,.090,.080,.069]},
  {b:[.355,.35],a:13,sp:13,cv:-7,bn:-2.5,L:[.28,.2,.185],r:[.090,.079,.070,.061]},
];
const EC=[0,-.03], ER=.235, ETILT=-.14;

export async function build(ctx) {
  const root=new T.Group(), V2=()=>new T.Vector2(), V4=()=>new T.Vector4();
  const U=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}]));
  const shared=U({uT:0,uZ:1,uK:0,uRot:0,uPx:.001,uSeed:0,uBoil:0,uC:V2(),uF:Array.from({length:6},V2),uFT:new T.Vector4(9,9,1,2)});
  const bu={...shared,...U({uD:Array.from({length:15},V4),uE:Array.from({length:5},V4),uG:[1,1,1,1,1],uDetail:0,uLw:1,uOpen:0,uFlush:0,uSwell:0,
    uZb:1,uLight:0,uPool:0,uPre:0,uWarm:0,uSpill:0,uBo:V2(),uS1:new T.Vector4(.22,-.385,.33,-.185),uS2:new T.Vector4(.205,-.39,.32,-.175),uSk:V4(),uDrag:V4()})};
  const fu={...shared};
  const sheet=new T.PlaneGeometry(1.3,2.2);
  const painting=new T.Mesh(sheet,new T.ShaderMaterial({vertexShader:vs,fragmentShader:back,uniforms:bu,depthTest:false,depthWrite:false}));
  painting.renderOrder=1;
  const cel=new T.Mesh(sheet,new T.ShaderMaterial({vertexShader:vs,fragmentShader:front,uniforms:fu,depthTest:false,depthWrite:false,
    transparent:true,premultipliedAlpha:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}));
  cel.renderOrder=30; cel.position.z=.02;
  const her=eye('girl'); her.material.depthTest=false; her.position.z=.01;
  root.add(painting,her,cel);
  const S1=bu.uS1.value, S2=bu.uS2.value, n1=beats.nail1, n2=beats.nail2;

  // Bend the digits. curl 0 = flat, .8 = the last bone pointing straight at us. The
  // finger keeps its length: the curl is the top bone shortening and its pad, nearer
  // and so bigger, coming down over the bone below.
  function bend(curl,splay,thumb) {
    for(let i=0;i<5;i++){
      const g=DG[i]; let x=g.b[0],y=g.b[1],z=0; const P=[x,y], Zs=[0], bd=[0,0];
      if(i===0){
        let a=(g.a+thumb*26)*DEG;
        for(let k=0;k<3;k++){ x+=Math.sin(a)*g.L[k]; y+=Math.cos(a)*g.L[k]; P.push(x,y); Zs.push(.06*thumb*(k+1)); a+=(-9+40*thumb)*DEG; }
      } else {
        const c=Math.min(curl[i-1],.8), fl=[3+10*c,6+34*c,8+44*c]; let th=0, ia=(g.a+splay*g.sp+c*g.cv)*DEG;
        for(let k=0;k<3;k++){
          th+=fl[k]*DEG; let l=g.L[k]*Math.cos(th); if(Math.abs(l)<.03) l=l<0?-.03:.03;
          x+=Math.sin(ia)*l; y+=Math.cos(ia)*l; z+=g.L[k]*Math.sin(th); P.push(x,y); Zs.push(z); ia+=g.bn*DEG;
        }
        bd[0]=ss(18,36,fl[1]); bd[1]=ss(16,36,fl[2]); bu.uG.value[i]=Math.cos(th);
      }
      bu.uD.value[3*i].set(P[0],P[1],P[2],P[3]); bu.uD.value[3*i+1].set(P[4],P[5],P[6],P[7]);
      bu.uD.value[3*i+2].set(...g.r.map((r,k)=>r*(1+[.3,.3,.4,.6][k]*Zs[k])));
      bu.uE.value[i].set(bd[0],bd[1],Zs[2],Zs[3]);
    }
  }

  // Where she looks: [time, gaze x, gaze y, seconds]. Holds, then snaps.
  const gaze=[[40.4,.0,-.1,.1],[40.66,.02,.0,.08],[40.84,-.46,.03,.07],[41.12,.47,-.03,.07],[41.38,.06,.3,.07],[41.74,-.3,.2,.08],
    [42.02,.34,.12,.08],[42.22,.0,.34,.07],[42.5,-.38,.22,.07],[42.72,.36,.26,.07],[43.02,.0,.02,.06],[43.46,-.34,-.2,.07],[43.72,.44,.24,.05],
    [43.93,.5,-.3,.05],[44.16,.5,-.2,.07],[44.4,.52,-.32,.06],[44.66,.0,.03,.06]];
  // Her lids: [time, openness, seconds].
  const lids=[[40.4,0,.1],[40.4,1.12,.22],[40.7,1.0,.2],[43.02,1.17,.08],[43.26,.04,.05],[43.34,1.06,.1],[43.72,1.2,.06],
    [44.0,.34,.05],[44.13,.8,.14],[44.3,.98,.1],[44.5,.26,.05],[44.66,1.2,.1],[45.0,1.1,.4]];
  const pupils=[[40.4,.52,.1],[40.55,.3,.5],[43.02,.19,.08],[43.5,.26,.3],[43.72,.15,.06],[44.66,.17,.08],[45.0,.22,.6]];
  // The scratching nail: [time, point x, point y, lift, flex, seconds]. Each scratch: draw back, rake, spring away.
  const nail=[[43.0,1.05,1.45,1.4,0,.1],[43.42,.5,.05,.9,.1,.3],[43.68,.33,-.26,.5,.15,.24],[43.93,S1.x-.02,S1.y-.035,.12,-.2,.065],[n1,S1.z,S1.w,0,.7,.085],
    [44.2,.41,-.13,.6,.25,.2],[44.42,S2.x-.02,S2.y-.035,.12,-.2,.07],[n2,S2.z,S2.w,0,.75,.085],[44.72,.44,-.08,.75,.15,.34],[45.5,.425,-.11,.6,.2,.3]];

  return {root, update(t,shot,camera){
    const D=12; camera.fov=2*Math.atan(1/D)*180/Math.PI; camera.position.set(0,0,D); camera.lookAt(0,0,0);
    const look=ctx.look; look.ink=0; look.bg=[0,0,0];
    const alive=t>=beats.herEyeOpens-.02&&t<beats.end;
    painting.visible=t<beats.end; cel.visible=her.visible=alive;
    const tq=Math.floor(t*15+1e-4)/15;                         // the hand is animated on twos

    // ---- the move. A close-up that creeps; a first step back to where it could still be
    // a face, held for a breath; then one fast pull that lets the fingers in.
    const Z0=2.8, Zm=2.34, Z1=.68;                          // the end frame is the opening's first frame
    const a1=ss(beats.pullBack,42.14,t), a2=cl((t-42.3)/(beats.reveal-42.3));
    const k2=a2<.5?4*a2**3:1-4*(1-a2)**3;
    const creep=.05*ss(40.4,41.4,t)+.03*ss(42.1,42.3,t);
    let Z=Z0*Math.pow(Zm/Z0,a1)*Math.pow(Z1/Zm,k2)*(1-creep*(1-k2));
    Z*=(1-.035*ss(42.72,42.99,t)*(1-ss(42.99,43.35,t)))*(1+.02*ss(43.4,45.8,t));
    const kk=cl(.22*a1+.78*k2);                                // how far the whole move has gone
    const rot=mix(ETILT,.085,ss(0,1,kk))+.012*Math.sin(t*.7)*kk;
    // Blows and tremble.
    const fear=ss(42.9,43.2,t)*.5+ss(43.9,44.1,t)*.5;
    const drag=[.48,.88];
    const rec=.05*ring(t-n1,3.2,.16)+.07*ring(t-n2,3,.2);
    const jolt=.03*ring(t-n1,5,.11)+.045*ring(t-n2,5,.13)+.02*ring(t-beats.reveal,4,.1);
    const trem=.004*fear+.006*hit(t-n2,.5);
    // Where her eye sits in the frame, start to end.
    let fx=mix(0,-.035,kk)+(drag[0]*(rec+jolt)+trem*wob(tq*11,1)+.006*Math.sin(t*1.3)*kk)*Z;
    let fy=mix(mix(.13,.2,a1),-.078,ss(0,1,k2))+(drag[1]*(rec+jolt)+trem*wob(tq*13,2)+.008*Math.sin(t*1.1+1)*kk)*Z;
    const cr=Math.cos(rot), sr=Math.sin(rot);
    shared.uC.value.set(EC[0]-(cr*fx-sr*fy)/Z,EC[1]-(sr*fx+cr*fy)/Z);
    shared.uT.value=t; shared.uZ.value=Z; shared.uRot.value=rot; shared.uK.value=.5*Math.max(0,1-kk)**1.5;
    shared.uPx.value=2/1920/Z;
    const detail=ss(.9,1.7,Z);
    bu.uDetail.value=detail; bu.uLw.value=mix(1,1.25,detail);
    shared.uSeed.value=Math.floor(t*10+1e-4)*1.7; shared.uBoil.value=mix(.004,.0022,detail);
    // The room behind moves much less than the hand: that gap is the depth.
    bu.uZb.value=1.5-.5*kk; bu.uBo.value.set(.04*(1-kk)-fx*.25,.1*(1-kk)-(fy+.078)*.25);
    // Light: a pool on the eye as it opens, then the room.
    bu.uPre.value=ss(40.3,40.5,t);
    bu.uPool.value=1.25*ss(40.36,40.75,t); bu.uLight.value=ss(41.3,42.05,t)*.92+.08*ss(42.05,42.5,t);
    bu.uWarm.value=t<40.4?.0045*(Math.exp(-(((t-39.95)/.07)**2))+.8*Math.exp(-(((t-40.2)/.07)**2))):0;

    // ---- the palm's own fingers: a held pose that breathes, then flinches shut a little at each scratch
    const f1=hit(tq-n1-.02,.25), f2=hit(tq-n2-.02,.55), stay=.1*ss(n1,n1+.2,tq)+.1*ss(n2,n2+.2,tq);
    const curl=[0,1,2,3].map(i=>{
      const late=tq-i*.034, g=[.8,.9,1.1,1.25][i];
      return .12+[0,.01,.05,.08][i]+.012*wob(tq*.8,i)+g*(.3*hit(late-n1-.02,.25)+.4*hit(late-n2-.02,.55)+stay)+.035*fear*wob(tq*7,i+4);
    });
    const splay=.12+.05*Math.sin(tq*.9)-.35*f1-.45*f2-.25*ss(43.6,43.9,tq);
    const thumb=.2+.05*wob(tq*.7,9)+.25*f1+.35*f2+stay;
    bend(curl,splay,thumb);

    // ---- the other hand's finger
    const [nx,ny,lift,flex]=pose(nail,t);
    const hov=Math.min(lift,1)*.01;
    const tipx=nx+hov*Math.sin(t*5.1)+.004*hov*100*.0*0, tipy=ny+hov*Math.cos(t*4.3);
    const sc=1.4+.1*Math.min(lift,1.5);
    shared.uFT.value.set(tipx,tipy,sc,lift);
    { const F=shared.uF.value; let a=(35-8*flex+8*Math.min(lift,1))*DEG, x=0, y=0;
      const step=(l,da)=>{ x+=Math.cos(a)*l; y+=Math.sin(a)*l; a+=da*DEG; };
      step(.115,0); F[0].set(x,y); step(.2,27+20*flex); F[1].set(x,y); step(.25,22+14*flex); F[2].set(x,y); step(.36,0); F[3].set(x,y);
      const ca=Math.cos(a), sa=Math.sin(a);
      F[4].set(x+ca*.44+sa*.2,y+sa*.44-ca*.2); F[5].set(x-ca*.24+sa*.27,y-sa*.24-ca*.27); }
    const k1=out3((t-n1)/.085), kk2=out3((t-n2)/.085);
    bu.uSk.value.set(k1,kk2,ss(n1+.05,n1+.9,t),ss(n2+.05,n2+.9,t));
    // Skin pulled along with the nail, let go, and springing back.
    const pull=.05*(k1*(1-ss(n1+.09,n1+.16,t))-.3*ring(t-n1-.13,7,.07))+.06*(kk2*(1-ss(n2+.09,n2+.16,t))-.3*ring(t-n2-.13,7,.07));
    bu.uDrag.value.set(tipx,tipy,drag[0]*pull,drag[1]*pull);

    // ---- her eye
    const sacc=n=>(hash(Math.floor(t*n)+n*3.3)-.5);
    const [gx0,gy0]=pose(gaze,t), [op]=pose(lids,t), [pu]=pose(pupils,t);
    const plead=ss(44.66,44.9,t);
    const tr2=.5+.5*fear+.6*plead;
    const gx=gx0+.018*tr2*sacc(9)+.006*tr2*Math.sin(t*67), gy=gy0+.012*tr2*sacc(7)+.005*tr2*Math.cos(t*59);
    const open=op*(1+.012*Math.sin(t*23)*tr2);
    const tear=.12*ss(42.6,43.2,t)+.4*ss(43.2,44.4,t)+.48*ss(n2,n2+.16,t);
    her.set({open,gx,gy,pupil:pu+.012*Math.sin(t*5.3)+.008*sacc(5),hue:.072,seed:1,glow:.03,kind:0,exist:alive?1:0,
      tear,veins:1+.5*ss(42.9,43.4,t)+.6*ss(n1,45.2,t),wet:1});
    bu.uOpen.value=open; { const x=cl((t-n2-.1)/1.2); bu.uSpill.value=1-(1-x)**2; }
    bu.uFlush.value=.3+.12*ss(43,45.5,t)+.25*hit(t-n1,.5)+.3*hit(t-n2,.9);
    bu.uSwell.value=.45+.2*ss(.9,.4,op)*(t>43.9?1:0);
    const w=1+shared.uK.value*(fx*fx+fy*fy)/(Z*Z);
    her.position.set(fx/w,fy/w,.01); her.rotation.z=ETILT-rot; her.scale.setScalar(2*ER*Z/w);
    her.material.uniforms.uGain.value=(.55+.37*ss(40.5,41.3,t))*(1-.1*ss(44.4,44.9,t));

    // ---- finish: streaks through the fast pull, a calmer frame under the title
    const speed=Math.sin(Math.PI*a2)**2*(a2>0&&a2<1?1:0);
    look.zoomBlur=.42*speed+.3*Math.abs(ring(t-n1,5,.06))+.35*Math.abs(ring(t-n2,5,.06)); look.centre=[.5+fx*.4,.5+fy*.25];
    look.aberration=1+2.2*speed; look.warp=-.1*speed;
    look.exposure=(t<40.4?1:.94+.1*ss(41.4,43,t))*(1-.1*ss(44.4,44.95,t));
    look.vignette=1.25-.3*kk; look.bloom=.6+.1*kk; look.grain=.8;
    look.split=.5*Math.abs(ring(t-n1,6,.07))+.6*Math.abs(ring(t-n2,6,.07));
    if(t>=beats.end){ look.grain=0; look.vignette=0; }
  }};
}
