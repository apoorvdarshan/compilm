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
//   node render.mjs --shot=inside --t=39.6,40.4,40.7,41.2,41.6,42.0,42.4,42.7,43.0,43.2,43.6,43.9,44.1,44.25,44.6,44.9,45.4,45.8 --scale=.5 --samples=2 --sheet --cols=9 --out=out/inside/p3/a
export const cuts=[beats.end];

const vs=`varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const common=`
#define PI 3.14159265
uniform float uT,uZ,uK,uRot,uPx,uSeed,uBoil,uOpen;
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
const vec2 EC=vec2(0.,-.03); const float ER=.235, ETILT=-.14;
vec2 toEye(vec2 p){return rt(p-EC,-ETILT)/ER;}
vec2 fromEye(vec2 e){return EC+rt(e*ER,ETILT);}
// The kit eye's lids ('girl'), in eye units, so the skin can be drawn round them.
float lidY(float x,float A,float pw,float s,float t){float a=max(1.-x*x,0.);return A*pow(a,pw)-s*a+t*x;}
void lids(float x,out float up,out float lo){
  float O=uOpen, Oc=clamp(O,0.,1.), seal=1.-smoothstep(0.,.55,O), xc=clamp(x,-1.,1.), sg=.07*(1.-Oc);
  up=lidY(xc,O*.86,.62+1.1*seal,sg,.035)+.035*(x-xc); lo=lidY(xc,-O*.5,.8+1.1*seal,sg,.035)+.035*(x-xc);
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
uniform float uDetail,uLw,uFlush,uSwell,uZb,uLight,uPool,uPre,uWarm,uSpill,uPalm,uRoomG,uFold;
uniform vec4 uHit;                       // where the nail has just bitten, and how hard
uniform vec2 uBo;
uniform vec4 uS1,uS2,uSk,uDrag;
${common}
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
  vec3 bgc=mix(lin(vec3(.05,.19,.24)),room(vP),uRoomG);     // seen through a gap, close, the room is only its colour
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
  float litP=LZ-.12*dH*uPalm+dot(nP,LXY)*edge*edge*1.15;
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
  sh=max(sh,smoothstep(aa,-aa,lf.x-lw0)*step(lf.z,0.)*step(.002,lw0)*uPalm);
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

  ink2*=uPalm;
  // The valleys that run down into the palm from between the fingers. The first is long: the dark between
  // the first two fingers runs on down it. Close on the eye it hangs into the corner of the frame like a lock of hair.
  float lock=0.; vec3 lockC=vec3(0.);
  { vec2 w0=.5*(uD[3].xy+uD[6].xy)+vec2(.004,.06), w1=.5*(uD[6].xy+uD[9].xy)+vec2(0.,.03), w2=.5*(uD[9].xy+uD[12].xy)+vec2(.0,.035);
    vec2 dc=sdCurve(pb,w0,w0+vec2(-.035,-.13),w0+vec2(.07,-.27)); float wd=.036*pow(1.-clamp(dc.y,0.,1.),.7);
    lock=smoothstep(aa,-aa,dc.x-wd)*step(.0005,wd);
    // her hair's colours from the close-ups: dark teal, a lighter strand down the middle, one band of shine
    float side=dot(pb-w0,vec2(.9,-.44))+.5*dc.y*.05;
    lockC=mix(lin(vec3(.07,.235,.29)),lin(vec3(.17,.54,.6)),smoothstep(wd*.5,wd*.15,abs(dc.x-wd*.45))*.75*step(.001,wd));
    lockC=mix(lockC,lin(vec3(.5,.9,.88)),smoothstep(.06,.0,abs(dc.y-.42-.05*vn(pb*30.)))*smoothstep(wd*.9,wd*.4,dc.x)*.55);
    lockC=mix(lockC,lin(vec3(.03,.09,.14)),smoothstep(cw*.7+aa,cw*.7-aa,abs(dc.x-wd*.12))*.6);
    vec3 v1=ucap(pb,w1,w1+vec2(.02,-.13),.02,.002), v2=ucap(pb,w2,w2+vec2(-.02,-.11),.018,.002);
    sh=max(sh,smoothstep(aa,-aa,dc.x-wd*1.7-.006)*step(.0005,wd)*smoothstep(-.01,.03,dot(pb-w0,vec2(.9,-.44))+.01));   // and its own shadow beside it
    sh=max(sh,smoothstep(aa,-aa,min(v1.x,v2.x))*uPalm); }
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
    float m=smoothstep(aa,-aa,dD)*(i>0?mix(smoothstep(.35,.75,c1.z),1.,max(uPalm,step(c1.x,min(c2.x,c3.x))<.5?1.:0.)):1.);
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
  sh=max(sh,lock*(1.-uFold));
  col*=mix(vec3(1.),SHADE(),sh);
  col=mix(col,lockC,lock*uFold);
  ink2*=1.-lock*uFold;
  vec2 nA=grad(dAll,P);
  float inside=smoothstep(aa,-aa,dAll);
  float rc=smoothstep(.15,.95,dot(nA,vec2(.96,.26))), ra=smoothstep(.35,1.,dot(nA,vec2(-.93,-.36)));
  float wob=smoothstep(.22,.62,vn(pb*4.3+uSeed*.3))*1.25;
  float rimC=smoothstep(-U*uLw*15.*rc*wob-aa,-U*uLw*15.*rc*wob+aa,dAll)*step(.02,rc)*inside*uPalm;
  float rimA=smoothstep(-U*uLw*11.*ra*wob-aa,-U*uLw*11.*ra*wob+aa,dAll)*step(.02,ra)*inside*uPalm;
  col=mix(col,lin(vec3(1.,.36,.70))*1.25,rimC);                 // the lamp's pink down the right edges
  col=mix(col,lin(vec3(.86,1.,.42))*1.2,rimA);                  // the window's lime down the left
  col=mix(col,mix(ROSE(),lin(vec3(.50,.14,.36)),sh),ink2*a);
  col=mix(col,INK(),ink);
  float alpha=max(a,ink);
  col=mix(bgc,col,alpha);
  // The bite: a few short pale strokes thrown out from the nail for the frames the blow is held.
  if(uHit.z>0.){ vec2 hq=P-uHit.xy; float hr=length(hq), ha=atan(hq.y,hq.x);
    float k=floor(ha/.7854+.5), sp=h11(k*3.1+uHit.w), ang=k*.7854+(sp-.5)*.3;
    vec2 hd=vec2(cos(ang),sin(ang)); float al=dot(hq,hd), ac=abs(dot(hq,vec2(-hd.y,hd.x)));
    float r0=.085+.03*sp, r1=r0+(.07+.06*h11(k*7.7+uHit.w))*uHit.z;
    float tick=smoothstep(.011*(1.-(al-r0)/(r1-r0))+aa,.011*(1.-(al-r0)/(r1-r0))-aa,ac)*step(r0,al)*step(al,r1)*step(.25,sp);
    col=mix(col,lin(vec3(1.,.93,.9))*1.25,tick); }
  // Light: a small pool on the eye first, then the whole picture.
  vec2 pr=vec2(1.05,.85)*(1.+1.6*uLight); float pool=uPool*exp(-dot(eu/pr,eu/pr)*1.1);
  float amt=clamp(max(uLight,pool),0.,1.);
  col=mix((col*vec3(.014,.006,.04)+vec3(.0012,.0003,.004))*uPre,col,amt);
  col+=lin(vec3(1.,.25,.2))*uWarm*exp(-dot(vP,vP)*1.2);
  gl_FragColor=vec4(col,1.);
}`;

// The sheet in front: the other hand. Her right, seen from its back as it reaches
// in from the top right: the index hooked out with its long teal nail, the other
// three fingers folded under in a stack, the thumb tucked along the near edge,
// the wrist going up into the same magenta cuff. It is drawn like the palm hand:
// tapered bones, hard violet shadow shapes, ink that is heavy away from the light,
// the room's two rim lights. The same sheet carries the small bright window in
// her iris (the highlight her eye has in the face close-ups).
const front=`
uniform vec4 uWin;                       // her iris centre (eye units), its radius, how bright the window is
uniform vec4 uHand;                      // how far the folded fingers clench, the cuff's swing
${common}
void main(){
  vec2 P=toHand(vP);
  vec4 o=vec4(0.);
  // ---- the window in her eye
  if(uWin.w>0.){ vec2 e=toEye(P);
    if(abs(e.x)<1.1&&abs(e.y)<1.1){
      float ae=length(fwidth(e))*.7+1e-5, up,lo; lids(e.x,up,lo);
      float R=uWin.z; vec2 q=(e-uWin.xy-vec2(.36,.36)*R)/(R*.17);
      q=rt(q,-.1); q.x+=q.y*.16;
      vec2 pane=abs(abs(q)-.56)-.44; float d=max(pane.x,pane.y)*R*.17;
      float hl=smoothstep(ae,-ae,d)*smoothstep(-ae,ae,min(up-e.y,e.y-lo)-.05)*smoothstep(R*.97,R*.9,length(e-uWin.xy))*uWin.w;
      o=vec4(lin(vec3(1.,.97,.9))*1.5*hl,hl); } }
  // ---- the hand
  vec2 l0=(P-uFT.xy)/uFT.z;
  vec2 K=uF[3], h=uF[4], r=vec2(-h.y,h.x);                       // the index knuckle; toward the wrist; toward the little finger
  if(uFT.w>1.39||sdSeg(l0,vec2(0.),K+h*2.4)>.95){ gl_FragColor=o; return; }
  float aa=length(fwidth(l0))*.7+1e-5, U=uPx/uFT.z, lw=U*5.5, cw=U*3.;
  vec2 p=l0+(vec2(vn(l0*6.+uSeed),vn(l0*6.+uSeed+37.))-.5)*uBoil;
  vec2 q=vec2(dot(p-K,r),dot(p-K,h));                             // the hand's own frame: across the knuckles, up the arm
  vec2 Lq=vec2(dot(LXY,r),dot(LXY,h));
  float clench=uHand.x;
  vec3 col=SKIN(); float sh=0., ink=0., ink2=0., a=0., dAll=9.;

  // sleeve and cuff, going off the top of the frame
  vec2 cq=vec2(q.x-.1,.66-q.y); float sag=.03*(1.-cq.x*cq.x/.04);
  float dBand=sdBox(vec2(cq.x,cq.y+sag),vec2(.2,.095),.05);
  vec2 sq=vec2(q.x-.1-.05*uHand.y,1.36-q.y);
  float dSl=sdBox(vec2(sq.x,sq.y+sag*1.4),vec2(.265,.6),.1);
  { float mS=smoothstep(aa,-aa,dSl);
    float sC=clamp(sq.x/.265,-1.,1.);
    float lit=sC*Lq.x*.8+sqrt(1.-sC*sC)*.56-.13*sin(q.y*30.+q.x*12.)*smoothstep(.95,1.2,q.y);
    float s=smoothstep(.31,.29,lit); s=max(s,smoothstep(.06,.04,dBand+.015*sin(q.x*40.)));
    col=mix(col,mix(lin(vec3(.95,.11,.52)),lin(vec3(.50,.06,.47)),s),mS); a=max(a,mS); dAll=min(dAll,dSl);
    float fd=stroke(q,vec2(-.02,.8),vec2(-.07,.95),vec2(-.12,1.15),U*4.,aa)+stroke(q,vec2(.2,.8),vec2(.25,.96),vec2(.22,1.2),U*3.5,aa)+stroke(q,vec2(.09,.81),vec2(.08,.9),vec2(.03,1.02),U*3.,aa);
    ink=max(ink,max(clamp(fd,0.,1.)*mS,smoothstep(lw+aa,lw-aa,abs(dSl)))); }

  // the thumb, tucked along the near edge, under the hand
  { vec2 Tb=vec2(-.085,.34), Tm=vec2(-.185,.13), Tt=vec2(-.135,-.07-.02*clench);
    vec3 t1=ucap(q,Tb,Tm,.105,.08), t2=ucap(q,Tm,Tt,.078,.06);
    float dT=min(t1.x,t2.x), m=smoothstep(aa,-aa,dT);
    vec3 ct=t2.x<t1.x?t2:t1; vec2 dv=normalize(t2.x<t1.x?Tt-Tm:Tm-Tb);
    float lit=ct.y*dot(vec2(dv.y,-dv.x),Lq)+sqrt(1.-ct.y*ct.y)*LZ;
    vec2 tn=normalize(Tt-Tm); float dTn=ucap(q,Tt+tn*.02,Tt+tn*.15,.045,.01).x, mN=smoothstep(aa,-aa,dTn);
    col=mix(col,mix(lin(vec3(.03,.50,.56)),TEAL(),smoothstep(-.02,.02,dot(q-Tt,vec2(-tn.y,tn.x)))),mN); sh*=1.-mN; ink*=1.-mN; a=max(a,mN); dAll=min(dAll,dTn);
    ink=max(ink,smoothstep(U*3.6+aa,U*3.6-aa,abs(dTn)));
    col=mix(col,mix(SKIN(),BLUSH(),clamp(.25+.5*exp(-dot(q-Tm,q-Tm)/.01)+.5*smoothstep(.4,1.,t2.z)*step(t2.x,t1.x),0.,1.)*.8),m);
    sh=mix(sh,smoothstep(.31+aa*9.,.31-aa*9.,lit),m); ink*=1.-m; a=max(a,m); dAll=min(dAll,dT);
    ink=max(ink,smoothstep(lw*1.1+aa,lw*1.1-aa,abs(dT)));
    ink2=max(ink2*(1.-m),crease(q,Tm,normalize(Tm-Tb),.08,.3,cw,aa)*m); }

  // the back of the hand and the wrist: one shape, the knuckles standing out of its edge
  vec2 KN[4]=vec2[4](vec2(0.),vec2(.086,.02),vec2(.162,.012),vec2(.23,-.014));
  float RK[4]=float[4](.104,.085,.077,.067);
  float dB=min(ucap(q,vec2(.105,.085),vec2(.1,.4),.19,.135).x,ucap(q,vec2(.1,.4),vec2(.1,.7),.135,.125).x);
  for(int i=0;i<4;i++) dB=smin(dB,length(q-KN[i])-RK[i]-.004,.035);
  { float m=smoothstep(aa,-aa,dB);
    vec2 nB=grad(dB,l0); vec2 nq=vec2(dot(nB,r),dot(nB,h));
    float eB=smoothstep(-.11,0.,dB), lit=LZ+dot(nq,Lq)*eB*eB*1.15;
    float s=smoothstep(.3+aa*6.,.3-aa*6.,lit);
    float kb=0., kn=0.;
    for(int i=0;i<4;i++){ vec2 d=q-KN[i]; float dl=length(d), rr=RK[i];
      kn+=exp(-dl*dl/(rr*rr*.7));
      s=max(s,smoothstep(aa,-aa,dl-rr*1.02)*smoothstep(-aa,aa,dl-rr*.5-rr*.5*smoothstep(-.6,.5,dot(d/max(dl,1e-4),normalize(Lq)))));   // each knuckle's own crescent
      kb=max(kb,crease(q,KN[i]+vec2(0.,.01),vec2(0.,1.),rr*.9,.5,cw,aa)*smoothstep(rr*1.1,rr*.6,dl)); }
    s=max(s,smoothstep(aa,-aa,ucap(q,vec2(-.06,.34),vec2(-.1,.1),.06,.03).x));                                    // the hollow beside the thumb
    col=mix(col,mix(SKIN(),BLUSH(),clamp(.14+.5*kn+.3*smoothstep(.45,.62,q.y),0.,1.)*.8),m);
    sh=mix(sh,s,m); ink*=1.-m; ink2*=1.-m; a=max(a,m); dAll=min(dAll,dB);
    float wv=mix(1.5,.55,smoothstep(-.5,.5,dot(nq,Lq)))*(.9+.25*vn(p*23.+uSeed));
    ink=max(ink,smoothstep(lw*wv+aa,lw*wv-aa,abs(dB)));
    // tendons to the knuckles, the wrinkle at each, the wrist's fold
    float td=stroke(q,KN[0]+vec2(.01,.07),vec2(.05,.2),vec2(.085,.36),cw*.8,aa)+stroke(q,KN[1]+vec2(.0,.075),vec2(.095,.2),vec2(.1,.34),cw*.8,aa)
      +stroke(q,KN[2]+vec2(-.005,.07),vec2(.145,.19),vec2(.125,.33),cw*.7,aa)+stroke(q,KN[3]+vec2(-.01,.065),vec2(.2,.17),vec2(.16,.31),cw*.6,aa);
    ink2=max(ink2,max(clamp(td,0.,1.)*.75,kb)*m);
    ink2=max(ink2,stroke(q,vec2(-.02,.5),vec2(.1,.47),vec2(.22,.5),cw*.8,aa)*m*.8); }
  // the cuff over the wrist
  { float mB=smoothstep(aa,-aa,dBand);
    float sC=clamp(cq.x/.2,-1.,1.), lit=(sC+.35*(cq.y+sag))*Lq.x*.8+sqrt(1.-sC*sC)*.56;
    float s=smoothstep(.31,.29,lit); s=max(s,smoothstep(aa,-aa,cq.y+sag+.068)*smoothstep(-.3,.1,-sC*sign(Lq.x)));
    float stripe=smoothstep(aa,-aa,abs(abs(cq.y+sag-.006)-.037)-.015);
    float rib=smoothstep(U*1.6+aa,U*1.6-aa,abs(fract(cq.x/.036+.07*sin(cq.y*30.))-.5)*.036)*smoothstep(-.012,-.035,dBand);
    vec3 cc=mix(mix(lin(vec3(.95,.11,.52)),TEAL(),stripe),mix(lin(vec3(.50,.06,.47)),lin(vec3(.05,.42,.56)),stripe),s);
    cc=mix(cc,mix(lin(vec3(.55,.04,.40)),lin(vec3(.03,.45,.5)),stripe),rib*.7);
    col=mix(col,cc,mB); sh*=1.-mB; ink*=1.-mB; ink2*=1.-mB; a=max(a,mB); dAll=min(dAll,dBand);
    ink=max(ink,smoothstep(lw+aa,lw-aa,abs(dBand)));
    sh=max(sh,(1.-mB)*smoothstep(aa,-aa,dB)*smoothstep(.05,.03,dBand+.01)*step(cq.y,0.)); }   // its shadow on the wrist

  // the three folded fingers: we see the back of the first bone, down to the bent knuckle
  for(int k=3;k>=1;k--){
    vec2 A=KN[k], dir=normalize(vec2(.07+.03*float(k),-1.)), B=A+dir*(.165-.012*float(k)-.02*clench);
    float ra=RK[k], rb=ra*.93;
    vec3 c=ucap(q,A,B,ra,rb); float m=smoothstep(aa,-aa,c.x);
    float lit=c.y*dot(vec2(dir.y,-dir.x),Lq)+sqrt(1.-c.y*c.y)*LZ;
    float s=smoothstep(.31+aa*9.,.31-aa*9.,lit);
    s=max(s,smoothstep(aa,-aa,ucap(q+normalize(Lq)*.03,KN[k-1],KN[k-1]+dir*.17,RK[k-1],RK[k-1]*.93).x)*step(.5,float(k-1)));   // the next finger's shadow on it
    float pad=exp(-dot(q-B,q-B)/(rb*rb*.8));
    col=mix(col,mix(SKIN(),BLUSH(),clamp(.2+.55*pad+.4*exp(-dot(q-A,q-A)/(ra*ra*.7)),0.,1.)*.8),m);
    sh=mix(sh,s,m); ink*=1.-m; ink2*=1.-m; a=max(a,m); dAll=min(dAll,c.x);
    float wv=mix(1.5,.55,smoothstep(-.5,.5,c.y*dot(vec2(dir.y,-dir.x),Lq)))*(.9+.25*vn(p*23.+uSeed));
    ink=max(ink,smoothstep(lw*wv+aa,lw*wv-aa,abs(c.x))*smoothstep(.02,.3,c.z+.2));
    ink2=max(ink2,(crease(q,B-dir*.012,-dir,rb,.45,cw,aa)+crease(q,B-dir*.04,-dir,rb*.8,.35,cw*.7,aa)*.7+crease(q,A+dir*.01,-dir,ra*.9,.4,cw*.9,aa))*m);
  }

  // the index finger and its nail, over everything
  vec3 c1,c2,c3; float dN; float dF=fingerD(p,c1,c2,c3,dN);
  { float mF=smoothstep(aa,-aa,dF);
    vec3 ct=c1.x<0.?c1:(c2.x<0.?c2:c3);
    vec2 dv=normalize(c1.x<0.?uF[1]-uF[0]:(c2.x<0.?uF[2]-uF[1]:uF[3]-uF[2]));
    float lt=ct.y*dot(vec2(dv.y,-dv.x),LXY)+sqrt(1.-ct.y*ct.y)*LZ;
    float sF=smoothstep(.31+aa*9.,.31-aa*9.,lt);
    sh=max(sh,(1.-mF)*smoothstep(.04,.02,dF)*a*step(-.3,q.y));                                    // its shadow on the folded fingers beside it
    float fj=.3*exp(-dot(p-uF[1],p-uF[1])/.008)+.4*exp(-dot(p-uF[2],p-uF[2])/.011)+.45*exp(-dot(p-uF[3],p-uF[3])/.02)+.4*smoothstep(.7,-.2,c1.z)*step(c1.x,0.);
    col=mix(col,mix(SKIN(),BLUSH(),clamp(fj,0.,1.)*.85),mF);
    vec2 hq=vec2((ct.y+.4)/.2,(ct.z-.5)/.3);
    col=mix(col,lin(vec3(1.,.88,.76)),smoothstep(1.2,.8,dot(hq,hq))*(1.-sF)*mF*step(c3.x,0.)*step(0.,min(c1.x,c2.x))*.6);
    float joined=smoothstep(.0,.1,q.y+.05);                                                      // where it runs into the hand there is no line
    sh=mix(sh,sF,mF*(1.-.6*joined)); ink*=1.-mF; ink2*=1.-mF; a=max(a,mF); dAll=min(dAll,dF);
    vec3 cn=c1.x<c2.x&&c1.x<c3.x?c1:(c2.x<c3.x?c2:c3);
    vec2 dn2=normalize(c1.x<c2.x&&c1.x<c3.x?uF[1]-uF[0]:(c2.x<c3.x?uF[2]-uF[1]:uF[3]-uF[2]));
    float wv=mix(1.5,.55,smoothstep(-.5,.5,cn.y*dot(vec2(dn2.y,-dn2.x),LXY)))*(.9+.25*vn(p*23.+uSeed));
    ink=max(ink,smoothstep(lw*wv+aa,lw*wv-aa,abs(dF))*(1.-joined*step(dB,-lw)));
    // wrinkles over its knuckles
    vec2 d2=normalize(uF[2]-uF[1]), ax=normalize(uF[3]-uF[2]); float wr=0.;
    for(float k=-1.;k<=1.;k++){
      wr=max(wr,crease(p,uF[2]+d2*k*.034,-d2*sign(k+.5),.087,.34,cw,aa));
      wr=max(wr,crease(p,uF[1]+d2*k*.024,-d2*sign(k+.5),.078,.3,cw*.8,aa)*.8); }
    ink2=max(ink2,wr*mF);
    // the nail: long, pointed, painted teal, a hard gloss down one side
    vec2 dn=normalize(uF[1]-uF[0]), nq=vec2(dot(p-uF[0],dn),dot(p-uF[0],vec2(-dn.y,dn.x)));
    float mN=smoothstep(aa,-aa,dN);
    vec3 nc=mix(TEAL(),lin(vec3(.02,.46,.55)),smoothstep(-.004-aa,-.004+aa,nq.y*-1.-.012+.05*nq.x));
    nc=mix(nc,lin(vec3(.55,1.,.93)),smoothstep(.02,.0,abs(dN+.012))*.5);
    nc=mix(nc,vec3(1.5),smoothstep(.006+aa,.006-aa,sdSeg(nq,vec2(.04,.022),vec2(-.045,.013)))+smoothstep(.006+aa,.006-aa,length(nq-vec2(-.072,.008))));
    col=mix(col,lin(vec3(.62,.2,.36)),smoothstep(.02,.0,dN)*(1.-mN)*mF*.5);                  // the fold of skin round it
    col=mix(col,nc,mN); sh*=1.-mN*.75; ink2*=1.-mN; a=max(a,mN); dAll=min(dAll,dN);
    ink*=1.-mN*step(dN,-lw);
    ink=max(ink,smoothstep(U*3.6+aa,U*3.6-aa,abs(dN))); }

  // ---- tones, rim light, ink
  col*=mix(vec3(1.),SHADE(),sh);
  vec2 nA=grad(dAll,P);
  float rc=smoothstep(.15,.95,dot(nA,vec2(.96,.26))), ra=smoothstep(.35,1.,dot(nA,vec2(-.93,-.36)));
  float wob=smoothstep(.22,.62,vn(p*4.3+uSeed*.3))*1.25;
  col=mix(col,lin(vec3(1.,.36,.70))*1.25,smoothstep(-U*13.*rc*wob-aa,-U*13.*rc*wob+aa,dAll)*step(.02,rc)*a);
  col=mix(col,lin(vec3(.86,1.,.42))*1.2,smoothstep(-U*10.*ra*wob-aa,-U*10.*ra*wob+aa,dAll)*step(.02,ra)*a);
  col=mix(col,mix(ROSE(),lin(vec3(.48,.13,.36)),sh),ink2*a);
  col=mix(col,INK(),ink);
  float alpha=max(a,ink);
  gl_FragColor=vec4(col*alpha,alpha)+o*(1.-alpha);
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
  const shared=U({uT:0,uZ:1,uK:0,uRot:0,uPx:.001,uSeed:0,uBoil:0,uOpen:0,uC:V2(),uF:Array.from({length:6},V2),uFT:new T.Vector4(9,9,1,2)});
  const bu={...shared,...U({uD:Array.from({length:15},V4),uE:Array.from({length:5},V4),uG:[1,1,1,1,1],uDetail:0,uLw:1,uFlush:0,uPalm:1,uRoomG:1,uFold:0,uHit:V4(),uSwell:0,
    uZb:1,uLight:0,uPool:0,uPre:0,uWarm:0,uSpill:0,uBo:V2(),uS1:new T.Vector4(.22,-.385,.33,-.185),uS2:new T.Vector4(.205,-.39,.32,-.175),uSk:V4(),uDrag:V4()})};
  const fu={...shared,...U({uWin:V4(),uHand:V4()})};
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
  function bend(curl,splay,thumb,fan) {
    for(let i=0;i<5;i++){
      const g=DG[i]; let x=g.b[0],y=g.b[1],z=0; const P=[x,y], Zs=[0], bd=[0,0];
      if(i===0){
        let a=(g.a+thumb*26)*DEG;
        for(let k=0;k<3;k++){ x+=Math.sin(a)*g.L[k]; y+=Math.cos(a)*g.L[k]; P.push(x,y); Zs.push(.06*thumb*(k+1)); a+=(-9+40*thumb)*DEG; }
      } else {
        const c=Math.min(curl[i-1],.8), fl=[3+10*c,6+34*c,8+44*c]; let th=0, ia=(g.a+splay*g.sp+c*g.cv+fan[i-1])*DEG;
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
  // In the dark she darts about; in the light she looks left, right; as the frame
  // opens she looks down for her own cheek and finds a wrist; then at us, knowing;
  // then at the hand that is coming. After the second scratch she looks at us and stays.
  const gaze=[[40.4,.0,-.1,.1],[40.66,.02,.0,.08],[40.9,-.4,.03,.07],[41.16,.36,-.03,.07],[41.44,.0,.05,.07],[41.76,-.5,.04,.07],
    [42.1,.5,-.02,.07],[42.4,.12,.16,.07],[42.6,-.08,-.5,.06],[43.2,.0,.02,.06],[43.5,.5,.42,.05],[43.82,.5,-.05,.06],
    [43.97,.46,-.34,.04],[44.2,.5,-.1,.07],[44.44,.46,-.34,.05],[44.74,.0,.02,.06]];
  // Her lids: [time, openness, seconds].
  const lids=[[40.4,0,.1],[40.4,1.12,.22],[40.7,1.0,.2],[41.44,.9,.06],[41.6,1.02,.2],[42.6,1.12,.06],[43.2,1.22,.06],[43.5,1.27,.05],
    [43.985,.42,.03],[44.2,.86,.12],[44.38,1.02,.08],[44.485,.36,.03],[44.74,1.2,.1],[45.1,1.12,.5]];
  const pupils=[[40.4,.52,.1],[40.55,.36,.5],[41.44,.26,.1],[42.6,.22,.08],[43.2,.16,.06],[43.5,.13,.05],[44.74,.16,.08],[45.1,.21,.6]];
  // The scratching nail: [time, point x, point y, lift, flex, seconds]. It arrives and hangs there,
  // works the air once, then for each scratch: draw back, drop, a two-frame rake, the blow held, spring away.
  const HOLD=.17;
  const nail=[[43.3,1.6,1.75,1.38,.1,.1],[43.33,.45,.0,.95,.15,.22],[43.62,.43,-.04,.95,.6,.08],[43.72,.44,-.01,.95,.1,.1],
    [43.82,.47,-.1,.75,-.35,.1],[43.93,S1.x,S1.y,.04,-.1,.04],[n1-.02,S1.z,S1.w,0,.75,.035],[n1+HOLD,.5,-.04,.7,.2,.2],
    [44.34,.47,-.1,.8,-.35,.09],[44.43,S2.x,S2.y,.04,-.1,.04],[n2-.02,S2.z,S2.w,0,.8,.035],[n2+HOLD,.52,-.02,.8,.15,.3],
    [45.42,.47,-.1,.85,-.3,.3]];
  // A blow: nothing, then all at once, held, then let go.
  const held=(t,a,d)=>t<a?0:t<a+HOLD?cl((t-a)/.025):Math.exp(-(t-a-HOLD)/d);
  const e3=x=>1-(1-cl(x))**3, L=Math.log;

  return {root, update(t,shot,camera){
    const D=12; camera.fov=2*Math.atan(1/D)*180/Math.PI; camera.position.set(0,0,D); camera.lookAt(0,0,0);
    const look=ctx.look; look.ink=0; look.bg=[0,0,0];
    const alive=t>=beats.herEyeOpens-.02&&t<beats.end;
    painting.visible=t<beats.end; cel.visible=her.visible=alive;
    const tq=Math.floor(t*15+1e-4)/15;                         // the hand is animated on twos
    const f=t*30;

    // ---- the move: four framings and three steps between them.
    //   dark  her eye fills the frame, a pool of light on it
    //   A     41.4 the light comes up and we ease back: an eye, skin, a lock of hair at the top edge. Her face.
    //   B     frames 1276-1278 snap; held 1279-1286: palm lines, no brow, no nose, the roots of fingers along the top
    //   C     frames 1287-1289 snap; from 1290 (43.0): the whole hand, held up in somebody else's room
    const sA=e3((t-beats.pullBack)/.2), pB=cl((f-1275)/4), pC=cl((f-1286)/4), sB=e3(pB), sC=e3(pC);
    const st=(d,a,b,c)=>mix(mix(mix(d,a,sA),b,sB),c,sC);
    let Z=Math.exp(st(L(2.7),L(2.2),L(1.5),L(.54)));
    Z*=1+.035*ss(40.4,41.4,t)*(1-sA)-.02*ss(41.6,42.5,t)*(1-sB)-.012*cl((f-1279)/7)*(1-sC)+.03*ss(43.1,45.8,t);
    Z*=1-.03*(f>=1290?Math.exp(-(f-1290)/1.6):0)-.02*(f>=1279&&f<1287?Math.exp(-(f-1279)/1.3):0);   // each landing overshoots and settles
    const kk=st(0,.08,.4,1);                                   // how far the whole move has gone
    const rot=st(-.2,-.2,-.06,.03)+.012*Math.sin(t*.7)*sC;
    // Blows and tremble.
    const fear=ss(42.9,43.2,t)*.4+ss(43.45,43.6,t)*.6;
    const drag=[.48,.88];
    const b1=held(t,n1-.01,.12), b2=held(t,n2-.01,.16);
    const rec=.035*b1+.05*b2-.012*ring(t-n1-HOLD+.01,4,.14)-.018*ring(t-n2-HOLD+.01,3.5,.18);
    const quiet=(t>=n1-.03&&t<n1+HOLD-.01)||(t>=n2-.03&&t<n2+HOLD-.01)?0:1;      // nothing drifts while a blow is held
    const trem=(.004*fear+.006*hit(t-n2-HOLD,.5))*quiet;
    // Where her eye sits in the frame.
    let fx=st(0,.05,.0,-.135)+(drag[0]*rec+trem*wob(tq*11,1)+.006*Math.sin(t*1.3)*sC*quiet)*Z;
    let fy=st(-.02,-.19,.09,-.06)+(drag[1]*rec+trem*wob(tq*13,2)+.008*Math.sin(t*1.1+1)*sC*quiet)*Z;
    const cr=Math.cos(rot), sr=Math.sin(rot);
    shared.uC.value.set(EC[0]-(cr*fx-sr*fy)/Z,EC[1]-(sr*fx+cr*fy)/Z);
    shared.uT.value=t; shared.uZ.value=Z; shared.uRot.value=rot; shared.uK.value=.5*Math.max(0,1-st(0,.62,.8,1))**1.5;
    shared.uPx.value=2/1920/Z;
    const detail=ss(.9,1.7,Z);
    bu.uDetail.value=detail; bu.uLw.value=mix(1,1.25,detail);
    shared.uSeed.value=Math.floor(t*10+1e-4)*1.7; shared.uBoil.value=mix(.004,.0022,detail);
    // The room behind moves much less than the hand: that gap is the depth.
    bu.uZb.value=1.5-.5*kk; bu.uBo.value.set(.04*(1-kk)-fx*.25,.1*(1-kk)-(fy+.06)*.25);
    bu.uRoomG.value=st(0,0,.6,1); bu.uPalm.value=sB; bu.uFold.value=(1-.85*sB)*(1-sC);
    // Light: a pool on the eye as it opens, then her face, then the room.
    bu.uPre.value=ss(40.3,40.5,t);
    bu.uPool.value=1.25*ss(40.36,40.75,t); bu.uLight.value=st(0,.86,.95,1)*ss(beats.pullBack,beats.pullBack+.3,t);
    bu.uWarm.value=t<40.4?.0045*(Math.exp(-(((t-39.95)/.07)**2))+.8*Math.exp(-(((t-40.2)/.07)**2))):0;

    // ---- the palm's own fingers. Close in, the first finger stands apart from the others (the gap is the
    // lock of hair); wide, they are as the opening's. They pull together as the hand arrives and flinch at each blow.
    const fl1=held(tq,n1+.02,.3), fl2=held(tq,n2+.02,.5), stay=.08*ss(n1,n1+.2,tq)+.1*ss(n2,n2+.2,tq);
    const curl=[0,1,2,3].map(i=>{
      const g=[.8,.9,1.1,1.25][i];
      return .12+[0,.01,.05,.08][i]+.012*wob(tq*.8,i)*quiet+g*(.3*fl1+.4*fl2+stay)+.035*fear*wob(tq*7,i+4)*quiet;
    });
    const tense=ss(43.35,43.6,tq);
    const splay=.12+.05*Math.sin(tq*.9)*quiet-.3*fl1-.4*fl2-.3*tense;
    const thumb=.2+.05*wob(tq*.7,9)*quiet+.25*fl1+.35*fl2+stay;
    const open=1-sC;
    bend(curl,splay,thumb,[-8*open,3*open,-2*open-4*tense,-5*open-9*tense]);

    // ---- the other hand
    const [nx,ny,lift,flex]=pose(nail,t);
    const hov=Math.min(lift,1)*.012*quiet;
    const tipx=nx+hov*Math.sin(t*5.1), tipy=ny+hov*Math.cos(t*4.3);
    const sc=1.06+.07*Math.min(lift,1.5);
    shared.uFT.value.set(tipx,tipy,sc,lift);
    { const F=shared.uF.value; let a=(22-7*flex+8*Math.min(lift,1))*DEG, x=0, y=0;
      const step=(l,da)=>{ x+=Math.cos(a)*l; y+=Math.sin(a)*l; a+=da*DEG; };
      step(.115,0); F[0].set(x,y); step(.2,22+16*flex); F[1].set(x,y); step(.25,17+12*flex); F[2].set(x,y); step(.36,0); F[3].set(x,y);
      // The wrist: the hand hangs from it, and flicks with each rake.
      const ha=(99+5*flex-5*Math.min(lift,1)+2.5*Math.sin(t*2.3)*quiet)*DEG;
      F[4].set(Math.cos(ha),Math.sin(ha)); F[5].set(0,0); }
    fu.uHand.value.set(.5*flex+.5*(b1+b2),Math.sin(t*3.1)*quiet,0,0);
    const k1=out3((t-n1+.02)/.035), k2=out3((t-n2+.02)/.035);
    bu.uSk.value.set(k1,k2,ss(n1+.05,n1+.9,t),ss(n2+.05,n2+.9,t));
    // Skin pulled along with the nail, held with the blow, then let go and springing back.
    const pull=.075*(k1*(t<n1+HOLD?1:0)-.35*ring(t-n1-HOLD,7,.07))+.09*(k2*(t<n2+HOLD?1:0)-.35*ring(t-n2-HOLD,7,.07));
    bu.uDrag.value.set(tipx,tipy,drag[0]*pull,drag[1]*pull);
    const biting=t>=n1+.015&&t<n1+HOLD-.01?1:t>=n2+.015&&t<n2+HOLD-.01?2:0;
    bu.uHit.value.set(biting===1?S1.z:S2.z,biting===1?S1.w:S2.w,biting?(biting===1?.8:1.1):0,biting*3.7);

    // ---- her eye
    const sacc=n=>(hash(Math.floor(t*n)+n*3.3)-.5);
    const [gx0,gy0]=pose(gaze,t), [op]=pose(lids,t), [pu]=pose(pupils,t);
    const plead=ss(44.74,45.,t);
    const tr2=(.5+.5*fear+.5*plead)*(.3+.7*quiet);
    const gx=gx0+.018*tr2*sacc(9)+.006*tr2*Math.sin(t*67), gy=gy0+.012*tr2*sacc(7)+.005*tr2*Math.cos(t*59);
    const lid=op*(1+.012*Math.sin(t*23)*tr2);
    // A tear line from the first: she shut her eyes on the sky. It wells with fear, brims at the first scratch, spills at the second.
    const tear=.3*ss(40.6,41.3,t)+.08*ss(42.9,43.6,t)+.22*ss(n1,n1+.12,t)+.4*ss(n2,n2+.14,t);
    her.set({open:lid,gx,gy,pupil:pu+.012*Math.sin(t*5.3)*quiet+.008*sacc(5),hue:.072,seed:1,glow:.03,kind:0,exist:alive?1:0,
      tear,veins:1+.5*ss(42.9,43.4,t)+.6*ss(n1,45.2,t),wet:1});
    shared.uOpen.value=lid; { const x=cl((t-n2-.1)/1.2); bu.uSpill.value=1-(1-x)**2; }
    bu.uFlush.value=.3+.12*ss(43,45.5,t)+.25*hit(t-n1,.5)+.3*hit(t-n2,.9);
    bu.uSwell.value=.45+.2*ss(.9,.4,op)*(t>43.9?1:0);
    const w=1+shared.uK.value*(fx*fx+fy*fy)/(Z*Z);
    her.position.set(fx/w,fy/w,.01); her.rotation.z=ETILT-rot; her.scale.setScalar(2*ER*Z/w);
    her.material.uniforms.uGain.value=(.55+.37*ss(40.5,41.3,t))*(1-.08*ss(44.4,44.9,t));
    // The window in her iris, as in the close-ups of her face: it sits on the cornea, so it follows the iris only part of the way.
    const cy=.12*(Math.min(lid,1.3)*.36-.14*(1-cl(lid)));
    fu.uWin.value.set(1.2*Math.sin(gx)*Math.cos(gy),1.2*Math.sin(gy)+cy,.66,alive?ss(40.5,40.8,t)*ss(.3,.6,lid):0);

    // ---- finish: two frames of streaks in each snap, a hard split on each blow, a calmer frame under the title
    const smear=(pB>0&&pB<1?(1-pB)**2:0)+(pC>0&&pC<1?(1-pC)**2:0);
    const blow=(t>=n1-.015&&t<n1+.018?1:0)+(t>=n2-.015&&t<n2+.018?1:0);
    look.zoomBlur=cl(1.1*smear+.3*blow); look.centre=[.5+fx*.4,.5+fy*.25];
    look.aberration=1+2.4*smear+1.2*blow; look.warp=-.12*smear;
    look.exposure=(t<40.4?1:.94+.1*sC)*(1-.08*ss(44.4,44.95,t));
    look.vignette=1.25-.3*kk; look.bloom=.6+.1*kk; look.grain=.8;
    look.split=.6*blow;
    if(t>=beats.end){ look.grain=0; look.vignette=0; }
  }};
}
