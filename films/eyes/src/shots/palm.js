import * as T from 'three';
import {lib} from '../kit/glsl.js';
import {beats} from '../story.js';

// Shot 1, drawn take. Her left palm as cel animation: three flat plates in
// depth (painted room, the hand, her right hand come to scratch it) and everything on
// them drawn in fragment shaders from distance shapes: ink with weight, two
// skin tones with a hard edge, a pink flush, cyan and amber rim light. The eye
// is drawn inside the hand's shader so the lids can push the skin about.
//   node render.mjs --shot=palm --t=0.5,0.9,1.5,2.6,3.4,3.9,4.4,4.6,4.9,5.3,5.7,6.2,6.4,7.2 --scale=.5 --samples=2 --sheet --cols=7 --out=out/palm/a
export const cuts=[beats.macroCut];

const vertex=`varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// Shared by the hand and the finger: a tapered capsule that also says which
// side of it you are on, a gradient in plate units, colours.
const common=`
${lib}
const vec2 LXY=vec2(-.72,.42); const float LZ=.55;   // the lamp: to the left and a little above
const vec2 LN=vec2(-.8638,.5039);
vec3 SKIN(){return lin(vec3(.985,.80,.68));}
vec3 SHADE(){return lin(vec3(.76,.43,.62))/lin(vec3(.985,.80,.68));}   // multiplies lit skin into pink-violet shadow
vec3 BLUSH(){return lin(vec3(1.,.47,.48));}
vec3 INK(){return lin(vec3(.17,.03,.15));}
vec3 ROSE(){return lin(vec3(.70,.24,.36));}
vec2 rt(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
// x distance, y which side (-1 left … 1 right of a→b), z how far along.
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
// The slope of a distance in plate units (the plates are turned and the camera rolls).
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
// A palm line seen close: x the inked groove, y the shadowed bank beside it (bank < 0: the other side).
vec2 pline(vec2 p,vec2 a,vec2 b,vec2 c,float w,float bank,float aa){
  vec3 d=sdSide(p,a,b,c); float t=clamp(d.y,0.,1.);
  float ww=w*smoothstep(0.,.12,t)*mix(1.,.12,t*t), bw=abs(bank)*smoothstep(0.,.15,t)*mix(1.,.1,t);
  return vec2(smoothstep(ww+aa,ww-aa,d.x)*step(.0005,ww),smoothstep(bw+aa,bw-aa,d.x)*step(0.,d.z*sign(bank))*step(.0005,bw));
}
// An ink stroke along a curve: put down hard, lifted off thin.
float stroke(vec2 p,vec2 a,vec2 b,vec2 c,float w,float aa){
  vec2 d=sdCurve(p,a,b,c); float t=clamp(d.y,0.,1.);
  float ww=w*smoothstep(0.,.12,t)*mix(1.,.12,t*t);
  return smoothstep(ww+aa,ww-aa,d.x)*step(.0005,ww);
}
`;

// The room behind, far out of focus: her bedroom at night (the colours and things of
// kit/bedroom.js, seen from where she stands facing the window wall). Three depths slide
// against each other as the camera drifts: the wall and window, what stands against the
// wall, what is nearer her.
const roomFrag=`
varying vec2 vP; uniform float uT,uDim,uLamp; uniform vec2 uPar;
${lib}
float sft(float d,float b){return smoothstep(b,-b,d);}
vec3 bok(vec2 q,vec2 c,float r,vec3 k){ float d=length(q-c), disc=smoothstep(r,r*.9,d); return k*(disc*.55+smoothstep(r*.66,r*.96,d)*disc*.45); }
vec3 spine(float i){ i=mod(i,10.);
  return i<1.?vec3(1.,.24,.55):i<2.?vec3(.21,.88,1.):i<3.?vec3(1.,.70,.28):i<4.?vec3(.76,.09,.36):i<5.?vec3(.06,.64,.69):
         i<6.?vec3(.72,.61,1.):i<7.?vec3(.95,.92,.85):i<8.?vec3(1.,.48,.36):i<9.?vec3(.29,.42,.85):vec3(1.,.82,.40); }
void main(){
  float B=.19;
  vec2 q=vP, qm=vP+uPar*1.5, qn=vP+uPar*3.4;
  float n=fbm(q*.3+3.), n2=fbm(q*vec2(.7,.22)+11.);
  // the wall: violet, brushed, falling to indigo toward the ceiling
  vec3 col=mix(lin(vec3(.24,.12,.50)),lin(vec3(.58,.30,.80)),smoothstep(4.6,-2.6,q.y+n*2.2));
  col=mix(col,lin(vec3(.70,.26,.72)),smoothstep(.3,.9,n2)*.3);
  // the lamp's pool on it, and the moonlight
  vec2 lp=vec2(-1.78,-1.22);
  vec2 l0=q-lp; col+=lin(vec3(1.,.46,.14))*(exp(-(l0.x*l0.x*.5+(l0.y-.9)*(l0.y-.9)*.16))*.55+exp(-(l0.x*l0.x*.7+(l0.y+.7)*(l0.y+.7)*.6))*.3)*uLamp;
  // skirting, floorboards
  col=mix(col,lin(vec3(.78,.70,.94)),sft(abs(q.y+3.02)-.1,B)*.6);
  col=mix(col,lin(vec3(.72,.34,.52))*(.75+.25*sin(q.x*9.)),sft(q.y+3.2,B));
  // snapshots taped by the desk, the clock that has lost its numbers
  for(int i=0;i<4;i++){ float f=float(i); vec2 c=vec2(-1.2-.42*mod(f,2.)-.1*f,-.25+.52*floor(f*.5)+.1*sin(f*4.));
    vec2 r=q-c; float a=.3*sin(f*7.); r=vec2(cos(a)*r.x-sin(a)*r.y,sin(a)*r.x+cos(a)*r.y);
    col=mix(col,mix(lin(vec3(.95,.92,.85)),lin(spine(f*3.+1.)),.45+.25*sin(r.y*9.+f)),sft(sdBox(r,vec2(.15,.18),.02),B*.8)*.85); }
  vec2 ck=q-vec2(-1.5,3.2); float dk=length(ck);
  col=mix(col,lin(vec3(1.,.44,.65)),sft(dk-.4,B*.7));
  col=mix(col,lin(vec3(1.,.93,.88)),sft(dk-.29,B*.7));
  col=mix(col,lin(vec3(.16,.09,.31)),max(sft(sdSeg(ck,vec2(0.),vec2(.1,.17))-.03,B*.5),sft(sdSeg(ck,vec2(0.),vec2(-.2,.03))-.025,B*.5))*.8);
  // ---- the window: night, a moon, the city
  vec2 w=q-vec2(1.72,.78); float dW=sdBox(w,vec2(.98,1.56),.04);
  vec3 sky=mix(lin(vec3(.08,.10,.52)),lin(vec3(.36,.22,.84)),smoothstep(-1.4,1.5,w.y));
  sky+=lin(vec3(.5,.7,1.))*exp(-dot(w-vec2(.34,1.02),w-vec2(.34,1.02))*3.)*.35;
  sky=mix(sky,lin(vec3(.86,.94,1.))*1.5,sft(length(w-vec2(.34,1.02))-.25,B*.55));
  float sk=-.5+.42*step(.0,sin(w.x*4.6+1.))+.3*step(.25,sin(w.x*10.+2.))-.2*step(.6,sin(w.x*7.+4.));
  sky=mix(sky,lin(vec3(.08,.05,.30)),sft(w.y-sk,B*.6));
  for(int i=0;i<13;i++){ float f=float(i); vec2 c=vec2(-.85+1.7*h11(f*3.7+1.),-1.45+1.45*h11(f*5.1+2.)*h11(f*1.9+4.)+.3);
    float tw=.8+.2*sin(uT*.9+f*2.4);
    vec3 k=i%3==0?vec3(1.,.82,.34):(i%3==1?vec3(1.,.30,.62):vec3(.30,.92,1.));
    sky+=bok(w,c,.07+.07*h11(f*7.7),lin(k))*(.55+.5*h11(f*2.9))*tw; }
  col=mix(col,sky,sft(dW,B));
  col+=lin(vec3(.10,.34,1.))*exp(-max(dW,0.)*.9)*.2;
  float fr=max(sft(abs(dW)-.07,B*.7),max(sft(abs(w.x+.02)-.045,B*.7),sft(abs(w.y-.12)-.045,B*.7))*sft(dW,B));
  col=mix(col,lin(vec3(.62,.52,.90))*(.7+.5*smoothstep(-1.,1.,w.x)),fr*.9);
  // ---- against the wall: curtains, the radiator, shelves of books
  for(int i=0;i<2;i++){ vec2 c=qm-vec2(i==0?.62:2.86,.2); float hw=i==0?.3:.34;
    float fold=sin(c.x*13.+.5*sin(c.y*.8)+float(i)*2.);
    vec3 cu=mix(lin(vec3(.90,.17,.50)),lin(vec3(.46,.05,.34)),smoothstep(-.4,.7,fold));
    cu+=lin(vec3(.2,.5,1.))*.14*smoothstep(.3,1.,fold)*float(1-i);
    col=mix(col,cu,sft(sdBox(c,vec2(hw+.03*sin(c.y*2.+float(i)),2.75),.05),B)); }
  col=mix(col,lin(vec3(.30,.16,.50)),sft(abs(qm.y-2.98)-.04,B*.7)*sft(-qm.x+.2,B));
  vec2 rd=qm-vec2(1.72,-1.62);
  col=mix(col,lin(vec3(.70,.62,.93))*(.72+.28*sin(rd.x*24.)),sft(sdBox(rd,vec2(.86,.5),.05),B)*.95);
  for(int j=0;j<2;j++){ float y0=j==0?.72:2.02; vec2 c=qm-vec2(-1.9,y0);
    float board=sft(sdBox(c,vec2(.95,.045),.01),B*.7);
    float cell=floor(c.x/.115), hgt=.30+.24*h11(cell*3.3+float(j)*7.), lean=.06*(h11(cell*5.7)-.5);
    float bk=sft(sdBox(vec2(fract(c.x/.115)-.5-lean*c.y*8.,c.y-.045-hgt*.5)*vec2(.115,1.),vec2(.046,hgt*.5),.01),B*.55)*step(abs(c.x+.1),.72)*step(.12,h11(cell*1.7+float(j)*3.));
    col=mix(col,lin(spine(floor(h11(cell*9.1+float(j)*5.)*10.)))*(.8+.2*sin(c.y*30.)),bk*.92);
    col=mix(col,lin(vec3(.76,.42,.32)),board); }
  col=mix(col,lin(vec3(.23,.66,1.)),sft(length(qm-vec2(-1.16,2.36))-.2,B*.7));                      // the globe
  for(int i=0;i<6;i++){ float f=float(i); vec2 c=vec2(-2.02+.1*sin(f*2.),1.0-.2*f);                     // the plant, grown down the wall
    col=mix(col,lin(i%2==0?vec3(.18,.82,.63):vec3(.12,.71,.55)),sft(length((qm-c)*vec2(1.,1.5))-.15,B*.7)*.9); }
  // fairy lights over the bed
  for(int i=0;i<9;i++){ float f=float(i); vec2 c=vec2(.25+.31*f,3.52-.5*sin(3.14159*fract(f/4.))-.05*f);
    vec3 k=i%4==0?vec3(1.,.77,.42):(i%4==1?vec3(1.,.50,.69):(i%4==2?vec3(1.,.63,.31):vec3(.50,.91,1.)));
    col+=bok(qm,c,.1+.03*sin(f*5.),lin(k))*(.5+.12*sin(uT*.7+f*1.9)); }
  // ---- nearer her: the desk with its lamp and her things, the bed
  vec2 dk2=qn-vec2(-1.9,-2.1);
  float dDesk=sdBox(dk2-vec2(0.,-1.),vec2(1.02,1.),.04);
  vec3 wood=mix(lin(vec3(.75,.42,.32)),lin(vec3(.54,.27,.38)),sft(dk2.y+.14,B*.6));
  wood+=lin(vec3(1.,.5,.15))*exp(-dot(qn-lp,qn-lp)*1.4)*.5*uLamp;
  col=mix(col,wood,sft(dDesk,B));
  for(int i=0;i<3;i++){ float f=float(i); vec2 c=qn-vec2(-1.22+.03*f,-2.03+.085*f);                     // a stack of books, a mug
    col=mix(col,lin(i==0?vec3(.21,.78,.88):(i==1?vec3(1.,.70,.28):vec3(1.,.36,.60))),sft(sdBox(c,vec2(.24-.02*f,.04),.01),B*.5)); }
  col=mix(col,lin(vec3(1.,.44,.65)),sft(sdBox(qn-vec2(-2.3,-1.95),vec2(.085,.12),.03),B*.55));
  vec2 l=qn-lp;
  col=mix(col,lin(vec3(.96,.79,.85)),sft(length(vec2(l.x,(l.y+.52)*.5))-.1,B*.55));                    // the lamp's foot
  float shade=sdBox(vec2(l.x/(1.-.42*clamp(l.y/.2,-1.,1.)*.5),l.y),vec2(.27,.19),.03);
  col+=lin(vec3(1.,.50,.10))*(exp(-dot(l,l)*.22)*.42+exp(-dot(l,l)*1.5)*.8)*uLamp;
  col=mix(col,lin(vec3(1.,.72,.30))*mix(.5,1.75,uLamp),sft(shade,B*.5));
  col+=bok(qn,lp+vec2(0.,-.24),.13,lin(vec3(1.,.93,.75)))*1.2*uLamp;
  float bedM=sft(qn.y+2.42-.22*sin(qn.x*1.6+.6)-.06*sin(qn.x*5.),B)*sft(.75-qn.x,B);
  vec3 duvet=mix(lin(vec3(.09,.71,.76)),lin(vec3(.05,.42,.60)),smoothstep(-.3,.6,sin(qn.x*4.+qn.y*3.)));
  duvet+=lin(vec3(.2,.5,1.))*.2*smoothstep(-2.8,-2.3,qn.y);
  col=mix(col,duvet,bedM);
  col=mix(col,lin(vec3(1.,.77,.86)),sft(length((qn-vec2(2.1,-2.3))*vec2(.6,1.))-.22,B*.7)*.95);        // the plush rabbit
  col=mix(col,lin(vec3(1.,.77,.86)),sft(sdSeg(qn,vec2(2.02,-2.1),vec2(1.95,-1.78))-.05,B*.6)*.95);
  // a few big soft discs close to the lens
  for(int i=0;i<6;i++){ float f=float(i); bool warm=i<3;
    vec2 c=(warm?vec2(-2.5,-.6):vec2(2.4,2.2))+vec2(h11(f*3.1)-.5,h11(f*5.3)-.5)*vec2(1.6,3.6)+.05*vec2(sin(uT*.5+f),cos(uT*.4+f*2.));
    col+=bok(vP+uPar*6.,c,.3+.4*h11(f*7.7),warm?lin(vec3(1.,.55,.2))*uLamp:lin(vec3(.3,.6,1.)))*.1; }
  col=pow(col,vec3(1.12))*.66;
  col=mix(col,col*vec3(.26,.42,.95)*.62,uDim);             // the room goes cold and far when the eye has her
  gl_FragColor=vec4(col,1.);
}`;

// The hand.
const handFrag=`
#define PI 3.14159265
uniform vec4 uD[15]; uniform vec4 uE[5];
uniform float uPx,uSeed,uBoil,uDetail,uStr,uFlush,uSwell,uGlow,uLash,uLw,uTw,uSweat,uTear,uVein,uTense,uDim,uLamp,uCord,uCordX,uPeel,uBlink,uWrk,uShakeR;
uniform vec2 uShake,uCuff; uniform vec4 uBead;
uniform vec4 uEye,uEye2,uS1,uS2,uSk,uTip,uPress; uniform vec2 uTipD;
varying vec2 vP;
${common}
const vec2 DRG=vec2(.89,-.46);
const vec2 EC=vec2(0.,-.03); const float ER=.235, ETILT=-.14, IR=.47;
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
// The lids, in eye units: corners at x = ±1. Shut, both lie on one sagging seam.
float seamY(float x){float ax=max(1.-x*x,0.);return -.085*ax+.022*sin(x*2.6+.6)*ax;}
float peelM(float x){return smoothstep(0.,1.,uPeel*2.7-(x+1.)*.85);}     // the lids come unstuck from the left corner
void lids0(float x,out float up,out float lo){
  float xc=clamp(x,-1.,1.), ax=1.-xc*xc, O=uEye.x*peelM(xc), Oc=clamp(O,0.,1.);
  float s=seamY(xc)*(1.-Oc);
  float bump=uEye2.y*.1*exp(-pow((xc-uEye2.x)/.3,2.));     // the ball pressing under a shut lid
  float corn=.045*Oc*exp(-pow((xc-uEye.y*.8)/.4,2.));         // the cornea lifts the lid where it looks
  up= O*(.70+.10*uEye.z)*pow(ax,.56)*(1.-.07*xc)+s+bump+corn;
  lo=-O*(.47-.07*uEye.z)*pow(ax,.8)*(1.+.06*xc)+s+bump*.35;
}
void lids(float x,out float up,out float lo){
  lids0(x,up,lo); float xc=clamp(x,-1.,1.);
  lo+=.05*(1.-xc*xc)*uBlink; up=mix(up,lo+.004,uBlink);
}
float eyeOut(vec2 e){float up,lo; lids(e.x,up,lo); return length(vec2(max(abs(e.x)-1.,0.),max(max(e.y-up,lo-e.y),0.)));}
float blob(vec2 p,vec2 c,vec2 ax,vec2 r){vec2 q=p-c; q=vec2(dot(q,ax),dot(q,vec2(-ax.y,ax.x)))/r; return exp(-dot(q,q));}
// How high the palm stands: the mounds, the hollow, the skin swelling round the eye.
float plat(vec2 p,vec2 c,vec2 ax,vec2 r){vec2 q=p-c; q=vec2(dot(q,ax),dot(q,vec2(-ax.y,ax.x)))/r; float d=dot(q,q); return exp(-d*d);}
float Hf(vec2 p){
  float h=.5*plat(p,vec2(.33,-.2),vec2(0.,1.),vec2(.42,.14));
  h+=.42*plat(p,vec2(.0,.37),vec2(.997,-.08),vec2(.47,.11));
  vec2 e=toEye(p); float dE=eyeOut(e);
  h+=uSwell*.3*exp(-dE*dE/.03)*smoothstep(1.15,.8,abs(e.x));
  h+=uEye2.y*.25*(1.-uLash)*exp(-dot(e-vec2(uEye2.x,.12),e-vec2(uEye2.x,.12))/.09);
  return h;
}

// The eyeball seen through the opening (after the kit's eye, drawn larger).
vec3 ball(vec2 q,float up,float lo,float dU,float dL,float aw0){
  vec2 c0=vec2(0.,(up+lo)*.12);
  vec2 ee=(q-c0)/1.22; vec3 n=vec3(ee,sqrt(max(1.-dot(ee,ee),0.)));
  float gx=uEye.y, gy=uEye.z;
  vec3 G=normalize(vec3(sin(gx)*cos(gy),sin(gy),cos(gx)*cos(gy)));
  float cosT=dot(n,G), sinI=IR/1.22;
  vec3 Tn=normalize(cross(vec3(0.,1.,0.),G)), Bn=cross(G,Tn);
  vec2 a=vec2(dot(n,Tn),dot(n,Bn))/sinI;
  float r=length(a)+step(cosT,0.)*9., aw=aw0/IR*1.4;
  // White: a hard violet shadow under the upper lid, veins creeping in from the corners.
  vec3 scl=lin(vec3(.95,.91,.88));
  scl=mix(scl,lin(vec3(1.,.80,.80)),smoothstep(.45,1.05,abs(q.x))*.8);
  float vein=0.;
  for(int k=0;k<2;k++){
    float fk=float(k), sd=step(0.,q.x)*5.;
    float y=(q.y+.10*vn(q*vec2(5.,3.)+fk*7.)+.035*vn(q*13.+fk*3.)+fk*(.037+.3*abs(q.x)))*mix(7.,10.,fk), id=floor(y);
    float reach=(.22+.5*h11(id*3.7+fk*11.+sd))*mix(1.,.46,uVein), wd=(.04+.13*smoothstep(reach,1.,abs(q.x)))*(1.+.5*uVein);
    vein=max(vein,smoothstep(wd,wd*.3,abs(fract(y)-.5))*smoothstep(reach,reach+.3,abs(q.x))*step(.3-.1*uVein,h11(id*1.3+fk+sd*2.)));
  }
  scl=mix(scl,lin(vec3(.88,.12,.22)),clamp(vein,0.,1.)*.85);
  scl*=mix(vec3(.80,.74,.92),vec3(1.),smoothstep(.55,.9,n.z));
  float lidSh=smoothstep(.15+aw0,.15-aw0,dU-.05*sin(q.x*3.+1.));
  // Iris: dark rim, amber fibres, a yellow ragged ring round the pupil, a hot lower crescent.
  float phi=atan(a.y,a.x);
  float fib=.55*vn(vec2(phi*5.+3.,r*2.6))+.45*vn(vec2(phi*16.,r*1.4+2.));
  vec3 ic=mix(lin(vec3(.62,.13,.02)),lin(vec3(1.,.58,.05)),smoothstep(.28,.72,fib));
  float zig=.40+.22*vn(vec2(phi*6.,2.))+.08*vn(vec2(phi*19.,7.));
  ic=mix(ic,lin(vec3(1.,.74,.12)),smoothstep(zig+.03,zig-.03,r)*.7);
  ic*=mix(1.,.55,smoothstep(.5,.0,abs(vn(vec2(phi*30.,r*1.2+5.))-.5)*4.)*smoothstep(.15,.5,r)*.6);
  ic=mix(ic,lin(vec3(1.,.84,.28)),smoothstep(.94-aw,.94+aw,length(a-vec2(0.,.55)))*smoothstep(.93,.9,r)*.8);
  ic=mix(ic,lin(vec3(.30,.03,.05)),smoothstep(.80,.97,r));
  float pr=uEye.w;
  ic=mix(ic,lin(vec3(.50,.07,.02)),smoothstep(pr+.2,pr,length(a))*.8);
  ic=mix(ic,lin(vec3(.05,.01,.07)),smoothstep(pr+aw,pr-aw,length(a)));
  ic+=lin(vec3(1.,.42,.04))*uGlow*(.2+.8*fib)*smoothstep(pr,pr+.25,length(a))*smoothstep(.3,.8,r);
  float onIr=smoothstep(1.+aw,1.-aw,r);
  vec3 col=mix(scl,ic,onIr);
  col*=mix(vec3(1.),mix(vec3(.50,.40,.72),vec3(.52,.17,.09),onIr),lidSh);             // under the lid the iris stays amber, only darker
  col*=mix(mix(vec3(.62,.36,.56),vec3(.55,.30,.20),onIr),vec3(1.),smoothstep(.15,.75,uEye.x));
  // The room in it: the window (four panes) and the lamp, fixed while the iris slides under.
  vec2 ctr=G.xy*1.22*.8+c0;
  vec2 hw=rt(q-ctr-vec2(.17,.17),.2);
  float pane=max(abs(hw.x)-.105,abs(hw.y)-.125);
  float win=smoothstep(aw0,-aw0,pane)*smoothstep(.012-aw0,.012+aw0,min(abs(hw.x),abs(hw.y+.01)));
  float lamp=smoothstep(.04+aw0,.04-aw0,length((q-ctr-vec2(-.2,-.2))*vec2(1.,1.4)));
  float onI=smoothstep(1.2,1.,r)*(1.-lidSh);
  col=mix(col,lin(vec3(.86,.98,1.))*1.35,win*onI);
  col=mix(col,lin(vec3(1.,.90,.62))*1.25,lamp*onI);
  // Wet rims: pink flesh along the lower lid with a bright bead of water.
  col=mix(col,lin(vec3(1.,.60,.64)),smoothstep(.075,.03,dL));
  float tw=.011+.02*uTear*exp(-pow((q.x-.5)/.3,2.));
  col=mix(col,lin(vec3(.84,.93,1.)),smoothstep(.11+.05*uTear,.07,dL)*.4);                 // water standing along the lid
  col=mix(col,vec3(1.3),smoothstep(tw+aw0,tw-aw0,abs(dL-.048-tw*.5))*(.6+.4*smoothstep(.3,.6,vn(q*vec2(7.,1.)+4.))));
  col=mix(col,lin(vec3(.55,.17,.34)),smoothstep(.05,.015,dU));
  return col;
}
float lashes(vec2 e,float aaE,float pxE){
  float acc=0., sp=1.9/13., c0=floor((e.x+.95)/sp);
  for(float k=-3.;k<=3.;k++){
    float i=c0+k; if(i<0.||i>12.) continue;
    float h=h11(i*7.3+1.), h2=h11(i*3.1+5.), x=-.95+(i+.15+.7*h)*sp, up,lo; lids(x,up,lo);
    float ol=smoothstep(.1,.5,uEye.x*peelM(x)*(1.-uBlink)), flip=mix(-1.,1.,ol);
    vec2 r=vec2(x,up), d=normalize(vec2(x*.8+(h2-.5)*.9+uTw*sin(i*2.7+1.),flip*(1.05-.4*x*x)));
    float len=(.16+.2*h2+.1*step(.6,h))*(1.-.4*x*x)*mix(1.5,1.,ol);
    vec2 tip=r+d*len, ctl=r+d*len*.45+vec2(d.y,-d.x)*len*.42*sign(x+.001)*flip;
    vec2 dc=sdCurve(e,r,ctl,tip);
    float w=pxE*(3.4*pow(1.-dc.y,1.3)+.3)*mix(1.7,1.,ol);
    acc=max(acc,smoothstep(w+aaE,w-aaE,dc.x)*step(dc.y,.995));
  }
  return acc;
}
// Threads of wet between the lids as they part: thick where they hold on, drawn thin in
// the middle as they stretch; each snaps in its turn and the halves spring back into a bead.
// x fill, y the pale core, z the line round it.
vec3 strands(vec2 e,float aaE,float pxE){
  float T=uStr, dmin=9.;
  for(int j=0;j<6;j++){
    float fj=float(j), h=h11(fj*5.7+2.), h2=h11(fj*9.1+4.);
    float x=-.62+fj*.262+(h-.5)*.1, x2=x+(h2-.5)*.26+.05, up,lo,up2,lo2;
    lids(x,up,lo); lids(x2,up2,lo2);
    vec2 a=vec2(x,up), b=vec2(x2,lo2);
    float g=length(a-b); if(g<.02) continue;
    float snap=.2+.05*fj+.02*(h-.5), w0=(.055+.035*h2+.012*fj)*smoothstep(.02,.15,g);
    vec2 c=mix(a,b,.5)+vec2((h-.5)*.3*g,0.);
    float d;
    if(T<snap){
      vec2 dc=sdCurve(e,a,c,b); float u=abs(dc.y*2.-1.);
      float waist=.55*(1.-.7*smoothstep(snap-.04,snap,T))/(1.+g*g*3.5);          // it necks just before it goes
      d=dc.x-w0*(waist+(1.-waist)*pow(u,1.8));
    } else {
      float k=T-snap, gone=1.-smoothstep(.12,.36,k);
      if(gone<.01) continue;
      float rem=.5*exp(-k/.04)*(.7+.3*cos(k*80.));
      float wr=w0*.26*gone, rb=(.016+.02*(1.-exp(-k/.03)))*gone*(.7+.5*h2);
      d=min(ucap(e,a,mix(a,c,rem),wr,rb).x,ucap(e,b,mix(b,c,rem),wr,rb).x);
    }
    dmin=min(dmin,d);
  }
  return vec3(smoothstep(aaE,-aaE,dmin),smoothstep(aaE,-aaE,dmin+.022),smoothstep(pxE*1.6+aaE,pxE*1.6-aaE,abs(dmin+pxE*1.6)));
}

void main(){
  float aa=length(fwidth(vP))*.7+1e-5, U=uPx;
  // The hand shakes; the eye does not: the skin slides round it.
  float shk=smoothstep(.1,.8,length(vP-EC));
  vec2 p=EC+rt(vP-uShake*shk-EC,uShakeR*shk);
  vec2 ps=p;
  p-=DRG*uPress.y*exp(-dot(p-uTip.xy,p-uTip.xy)/.03);            // the skin goes with the nail and springs back
  p-=rt(vec2(1.,0.),ETILT)*uEye2.x*uEye2.y*.016*uLash*exp(-dot(p-EC,p-EC)/.06);   // and with the ball turning under the lid
  vec2 pb=p+(vec2(vn(p*7.+uSeed),vn(p*7.+uSeed+37.))-.5)*uBoil;   // line boil

  vec3 C1[5],C2[5],C3[5];
  for(int i=0;i<5;i++){ vec4 A=uD[3*i],B=uD[3*i+1],R=uD[3*i+2];
    C1[i]=ucap(pb,A.xy,A.zw,R.x,R.y); C2[i]=ucap(pb,A.zw,B.xy,R.y,R.z); C3[i]=ucap(pb,B.xy,B.zw,R.z,R.w); }

  // ---- palm: heel, mounds, wrist, webbed into the first joint of every digit
  float dP=sdPoly(pb)-.05;
  dP=smin(dP,ucap(pb,vec2(-.2,-.43),uD[0].xy,.2,.15).x,.1);
  dP=smin(dP,C1[0].x,.09);
  for(int i=1;i<5;i++) dP=smin(dP,C1[i].x,.035);
  vec2 nP=grad(dP,vP);
  float edge=smoothstep(-.13,0.,dP);
  float dH=(Hf(p+LN*.012)-Hf(p))/.012;
  float litP=LZ-.12*dH+dot(nP,LXY)*edge*edge*1.15;
  float sh=smoothstep(.3+fwidth(litP)*.7,.3-fwidth(litP)*.7,litP);
  float a=smoothstep(aa,-aa,dP);
  vec2 e=toEye(pb), eu=toEye(p);
  float dE=eyeOut(eu), aaE=aa/ER, pxE=U/ER;

  // Flush: heel and mounds, and the itch.
  float fl=.34*blob(p,vec2(-.30,-.25),vec2(-.6,.8),vec2(.26,.16))+.3*blob(p,vec2(.31,-.24),vec2(0.,1.),vec2(.30,.11))
    +.26*blob(p,vec2(.0,.36),vec2(1.,0.),vec2(.42,.08))+.3*smoothstep(-.5,-.68,p.y);
  float itch=uFlush*(.75*exp(-dE*dE/.12)+.35*exp(-dE*dE/1.2));
  vec3 col=mix(SKIN(),BLUSH(),clamp(fl,0.,1.)*.75);
  col=mix(col,lin(vec3(1.,.5,.58)),clamp(itch,0.,1.)*.66);
  // Her fingertip pressing in: the skin pales round it and pits.
  { vec2 dq=ps-uTip.xy; float dd=length(dq), pr=min(uPress.x,1.);
    col=mix(col,lin(vec3(1.,.93,.86)),pr*.4*smoothstep(.105,.055,dd));
    sh=max(sh,step(.02,pr)*smoothstep(aa,-aa,dd-.06-.012*pr)*smoothstep(-aa,aa,length(dq+LN*.013*uPress.x)-.06-.012*pr)*a); }
  // Where the nail went.
  for(int i=0;i<2;i++){
    vec4 S=i==0?uS1:uS2; float pr=i==0?uSk.x:uSk.y, age=i==0?uSk.z:uSk.w;
    vec2 q=p+(vn(p*30.)-.5)*.006;
    float d=sdSeg(q,S.xy,mix(S.xy,S.zw,pr)), wd=.012+.012*age;
    float tail=smoothstep(0.,.25,dot(q-S.xy,S.zw-S.xy)/dot(S.zw-S.xy,S.zw-S.xy));
    float deep=float(i);
    col=mix(col,lin(vec3(1.,.36-.08*deep,.46-.06*deep)),smoothstep(wd*(2.6+deep),wd*.2,d)*step(.001,pr)*(.4+.3*age+.2*deep)*tail);
    col=mix(col,lin(vec3(1.,.30-.1*deep,.44-.08*deep)),smoothstep(U*(4.+2.*deep)+aa*3.,U*1.-aa,d-U*1.5*tail)*step(.001,pr)*age*.8*tail*(1.-.8*uLash));
    col=mix(col,lin(vec3(1.,.93,.90)),smoothstep(U*2.2+aa,U*2.2-aa,d)*step(.001,pr)*(1.-age)*.9);
  }
  float wP=U*uLw*5.5*mix(1.45,.5,smoothstep(-.6,.6,dot(nP,LXY)))*(.9+.25*vn(pb*19.+uSeed));
  float ink=smoothstep(wP+aa,wP-aa,abs(dP)), ink2=0.;

  for(float k=-1.;k<=1.;k++){ vec2 dr=rt(LN,k*.62+.25); ink2=max(ink2,stroke(ps,uTip.xy+dr*.084,uTip.xy+dr*.095,uTip.xy+dr*(.112-.01*abs(k)),U*uLw*2.2,aa)*min(uPress.x,1.)*.65); }
  // ---- creases, pushed outward by the swelling
  vec2 away=p-EC; float sw=uSwell*.035*exp(-dot(away,away)/.12);
  vec2 pc=pb-normalize(away+1e-4)*sw;
  float cw=U*uLw*3.1;
  vec2 cornL=fromEye(vec2(-1.02,seamY(-1.))), cornR=fromEye(vec2(1.02,seamY(1.)));
  float big=0., bank=0., bk=.013*uDetail, cwB=cw*(1.+.8*uDetail); vec2 pl;
  pl=pline(pc,vec2(.45,.15),vec2(.12,.175),vec2(-.19,.40),cwB*1.15,-bk,aa); big=max(big,pl.x); bank=max(bank,pl.y);    // heart line
  pl=pline(pc,cornL,vec2(-.31,.03),vec2(-.415,.11),cwB,bk*.8,aa); big=max(big,pl.x); bank=max(bank,pl.y);                // head line, either side of the seam
  pl=pline(pc,cornR,vec2(.31,-.09),vec2(.405,-.19),cwB,-bk*.8,aa); big=max(big,pl.x); bank=max(bank,pl.y);
  pl=pline(pc,vec2(-.40,.10),vec2(-.15,-.12),vec2(-.11,-.57),cwB*1.2,-bk,aa); big=max(big,pl.x);                         // life line
  pl=pline(pc,vec2(.03,-.50),vec2(.05,-.38),vec2(.0,-.24),cwB*.8,bk*.7,aa); big=max(big,pl.x*.85); bank=max(bank,pl.y);  // fate line
  ink2=max(ink2,big); sh=max(sh,bank);
  // The ball of the thumb turns away from the lamp: a crescent of shadow lying against the life line.
  vec3 lf=sdSide(pc,vec2(-.40,.10),vec2(-.15,-.12),vec2(-.11,-.57));
  float lw0=.082*pow(sin(PI*clamp(lf.y*1.04,0.,1.)),.75)*(.7+.6*lf.y);
  sh=max(sh,smoothstep(aa,-aa,lf.x-lw0)*step(lf.z,0.)*step(.002,lw0));
  ink2=max(ink2,stroke(pb,vec2(-.24,-.605),vec2(.0,-.585),vec2(.27,-.615),cw*.85,aa));         // wrist
  ink2=max(ink2,stroke(pb,vec2(.25,-.665),vec2(.02,-.64),vec2(-.2,-.66),cw*.7,aa)*.8);
  ink2=max(ink2,stroke(pb,vec2(-.385,.02),vec2(-.33,-.03),vec2(-.31,-.11),cw*.7,aa)*.8);       // thumb web
  ink2=max(ink2,stroke(pb,vec2(.44,.01),vec2(.37,.0),vec2(.33,-.03),cw*.6,aa)*.7);
  for(int i=1;i<5;i++){
    vec4 A=uD[3*i]; vec2 dir=normalize(A.zw-A.xy);
    ink2=max(ink2,crease(pb,A.xy+dir*.012,dir,uD[3*i+2].x,.16,cw*.9,aa));
    vec2 b0=A.xy-dir*.035, b1=mix(b0,vec2(0.,-.2),.36);
    ink2=max(ink2,stroke(pb,b0+vec2(uCordX*.5,0.),mix(b0,b1,.5)+vec2(.012*(float(i)-2.5),0.),b1,cw*1.1,aa)*max(uTense,uCord*.45)*.85);     // cords standing out under the skin
  }
  // The tendons of the wrist: cords under the skin, lit on the lamp's side, shadowed on the other,
  // sliding as the fingers work and standing right out when the hand goes rigid.
  { float Tn=max(uTense,uCord*.55), sx=uCordX*2., hiT=0., soft=0., hard=smoothstep(.55,.9,Tn);
    for(int k=0;k<3;k++){
      float fk=float(k)-1., amp=k==2?hard:1.;
      vec2 a0=vec2(.0+fk*mix(.05,.092,hard)+sx,mix(-.45,-.33,hard)+abs(fk)*.03), c0=vec2(.01+fk*mix(.035,.06,hard),-.73), b0=mix(a0,c0,.5)+vec2(sx-.014*fk,0.);
      vec3 d=sdSide(pb,a0,b0,c0); float t=clamp(d.y,0.,1.);
      float w=(.010+.015*Tn)*smoothstep(0.,.5,t)*(k==1?1.:.8);
      float band=smoothstep(aa,-aa,d.x-w)*step(0.,d.z)*amp*step(.002,w);
      sh=max(sh,band*hard); soft=max(soft,band*(1.-hard)*smoothstep(.1,.5,Tn));
      hiT=max(hiT,smoothstep(aa,-aa,d.x-w*.7)*step(d.z,0.)*amp*Tn*step(.002,w));
      ink2=max(ink2,smoothstep(cw*.75+aa,cw*.75-aa,d.x)*smoothstep(.12,.45,t)*smoothstep(.55,1.,Tn)*amp*.75);
    }
    col=mix(col,lin(vec3(1.,.93,.86)),hiT*.45*(1.-sh));
    col*=mix(vec3(1.),vec3(.95,.80,.86),soft);
    // rigid, the pads under the fingers are pushed out toward us
    float pad=plat(p,vec2(-.01,.365),vec2(.997,-.08),vec2(.40,.062));
    col=mix(col,lin(vec3(1.,.93,.86)),smoothstep(.45,.55,pad)*uTense*.3*(1.-sh)); }
  float wr=stroke(pc,cornL+vec2(-.012,.012),vec2(-.29,.07),vec2(-.33,.15),cw*.6,aa)+stroke(pc,cornL+vec2(-.012,-.014),vec2(-.29,-.03),vec2(-.35,-.09),cw*.6,aa)
    +stroke(pc,cornR+vec2(.012,.014),vec2(.3,-.03),vec2(.36,.03),cw*.6,aa)+stroke(pc,cornR+vec2(.01,-.014),vec2(.28,-.13),vec2(.31,-.22),cw*.6,aa);
  ink2=max(ink2,clamp(wr,0.,1.)*uLash*.85);
  // Seen close, the skin is a country: a lattice of fine creases, pores, a sheen, one small vein.
  vec3 wet=vec3(0.);
  if(uDetail>.01){
    vec2 w=p+.03*vec2(fbm(p*5.+1.),fbm(p*5.+9.));
    float f1=abs(fract((w.x*.55+w.y)*13.+fbm(w*3.)*1.6)-.5), f2=abs(fract((w.x-w.y*.35)*9.+fbm(w*2.+5.)*2.)-.5);
    float fine=smoothstep(.055,.0,f1)*smoothstep(.36,.72,vn(w*vec2(9.,5.)))+smoothstep(.04,.0,f2)*smoothstep(.55,.82,vn(w*7.+3.))*.8;
    ink2=max(ink2,clamp(fine,0.,1.)*.42*uDetail*smoothstep(.0,.25,dE));
    // little ladders across the big lines
    vec3 lf2=sdSide(pc,vec2(-.40,.10),vec2(-.15,-.12),vec2(-.11,-.57));
    float rung=smoothstep(.07,.0,abs(fract(lf2.y*23.+.3*vn(p*30.))-.5))*smoothstep(.03,.012,lf2.x)*smoothstep(.003,.007,lf2.x)*step(.4,h11(floor(lf2.y*23.+.3*vn(p*30.))));
    ink2=max(ink2,rung*.55*uDetail);
    // pores
    vec2 g=p/.034, gi=floor(g), gf=fract(g)-.5-.3*(vec2(h21(gi),h21(gi+7.3))-.5);
    float pore=smoothstep(U*2.2+aa,U*2.2-aa,length(gf)*.034)*step(.80,h21(gi+3.1));
    ink2=max(ink2,pore*.6*uDetail*smoothstep(.1,.35,dE));
    // a vein under the skin
    float vv=min(sdCurve(pc,vec2(.215,-.47),vec2(.125,-.34),vec2(.175,-.20)).x,sdCurve(pc,vec2(.15,-.335),vec2(.07,-.30),vec2(.045,-.22)).x);
    col=mix(col,lin(vec3(.70,.62,.92)),smoothstep(.0065,.001,vv+.003*vn(pc*40.))*.24*uDetail);
    // sheen: two pale shapes on the side the lamp is on
    float rag=(vn(eu*vec2(5.,11.))-.5)*.035;
    float w1=.05*smoothstep(-1.15,-.6,eu.x)*smoothstep(.35,-.2,eu.x), w2=.034*smoothstep(-.95,-.5,eu.x)*smoothstep(.0,-.3,eu.x);
    float shn=smoothstep(aaE,-aaE,abs(eu.y+1.20+.12*eu.x-.2*eu.x*eu.x)-w1-rag)*step(.012,w1)
             +smoothstep(aaE,-aaE,abs(eu.y-1.42-.12*eu.x+.22*eu.x*eu.x)-w2-rag)*step(.012,w2);
    col=mix(col,lin(vec3(1.,.93,.86)),clamp(shn,0.,1.)*.42*uDetail*(1.-sh));
    // blush marks under the lid, the way a cheek is drawn
    float hb=0.;
    for(float k=0.;k<7.;k++){
      float x=(k<4.?-.72+k*.13:.38+(k-4.)*.13), up0,lo0; lids(x,up0,lo0);
      vec2 A0=vec2(x,lo0-.34-.03*sin(k*2.1)), B0=A0+vec2(-.085,-.19);
      hb=max(hb,stroke(eu,A0,mix(A0,B0,.5)+vec2(.012,0.),B0,pxE*2.6,aaE));
    }
    col=mix(col,lin(vec3(.88,.16,.34)),hb*.7*uDetail*uLash*smoothstep(.2,.7,uEye.x));
    // beads of sweat
    if(uSweat>.001){
      vec2 Le=rt(LN,-ETILT);
      for(int i=0;i<7;i++){
        vec3 S=i==0?vec3(-.62,1.08,.04):(i==1?vec3(.22,1.22,.05):(i==2?vec3(.9,.84,.032):(i==3?vec3(-.98,-.62,.042):(i==4?vec3(-.25,-1.04,.055):(i==5?vec3(.6,-.97,.034):vec3(.05,1.58,.03))))));
        float r=S.z*smoothstep(float(i)/9.,float(i)/9.+.22,uSweat)*(1.+.05*sin(uSeed*2.+float(i)*2.));
        if(r<.004) continue;
        vec2 dq=(eu-S.xy)*vec2(1.,.88); float dd=length(dq)-r;
        if(dd>r) continue;
        float m=smoothstep(aaE,-aaE,dd);
        sh=max(sh,smoothstep(aaE,-aaE,length(dq+Le*r*.55)-r*.95)*(1.-m));
        wet.x=max(wet.x,m);
        wet.y=max(wet.y,m*smoothstep(-aaE,aaE,length(dq-Le*r*.38)-r*.93));
        wet.z=max(wet.z,max(smoothstep(aaE,-aaE,length(dq-Le*r*.42)-r*.24),smoothstep(aaE,-aaE,length(dq+Le*r*.52)-r*.11)*.8));
        ink2=max(ink2,smoothstep(pxE*1.3+aaE,pxE*1.3-aaE,abs(dd))*smoothstep(.0,.7,dot(normalize(dq),-Le))*.9);
      }
    }
  }

  // ---- the eye in the palm
  float up,lo,upU,loU; lids(e.x,up,lo); lids(eu.x,upU,loU);
  float upO,loO; lids0(e.x,upO,loO);
  float dU=up-e.y, dL=e.y-lo, dUo=upO-e.y, O=uEye.x*peelM(e.x), ax=max(1.-e.x*e.x,0.);
  float inX=smoothstep(1.+aaE,1.-aaE,abs(e.x));
  float opn=smoothstep(-aaE,aaE,min(dU,dL))*inX*smoothstep(.012,.05,O);
  if(abs(e.x)<1.8&&abs(e.y)<1.6){
    // A tight wet shine on the swollen lid, and its folds.
    float shut=1.-smoothstep(.05,.5,O), B=uEye2.y;
    float crU=mix(.17+.08*ax,(.50+.11*B)*pow(ax,.55)+.04,shut), bag=.12+.05*ax, xr=smoothstep(-1.,1.,e.x), tp=pow(ax,.6), form=uLash;
    float fU=smoothstep(-aaE,aaE,-dUo-crU+(.02+.075*xr)*tp)*smoothstep(aaE,-aaE,-dUo-crU)*step(abs(e.x),.97);
    float fL=smoothstep(-aaE,aaE,-dL-bag)*smoothstep(aaE,-aaE,-dL-bag-(.02+.085*xr)*tp)*step(abs(e.x),.97);
    sh=max(sh,max(fU,fL)*form);
    float tight=smoothstep(aaE,-aaE,abs(dUo+.075+.02*ax)-.022*smoothstep(-.8,-.35,e.x)*smoothstep(.15,-.25,e.x));
    col=mix(col,lin(vec3(1.,.95,.90)),tight*form*(1.-sh)*step(-.8,e.x)*step(e.x,.15)*smoothstep(.1,.5,O));
    vec2 bq=e-vec2(uEye2.x,.15);
    if(uLash>.5){
      // Shut: one pale mound from the lashes up to its fold, turning under toward the lash line;
      // on it the bump of the cornea, sliding about, with its own shadow and glint.
      float inL=smoothstep(aaE,-aaE,-dU-crU+.03)*smoothstep(-aaE,aaE,-dU)*step(abs(e.x),.99)*shut;
      col=mix(col,lin(vec3(1.,.85,.78)),inL*.45);
      col=mix(col,lin(vec3(1.,.50,.56)),inL*smoothstep(.3,.0,-dU)*.45);                    // flushed toward the lashes
      for(float k=1.;k<4.;k++) ink2=max(ink2,smoothstep(pxE*1.5+aaE,pxE*1.5-aaE,abs(-dU-crU*(.3+.2*k)-.02*sin(e.x*5.+k*2.)))*inL*smoothstep(.75,.3,abs(e.x-.25*k+.5))*.45);
      sh=max(sh,inL*smoothstep(aaE,-aaE,-dU-(.035+.11*smoothstep(-.7,.9,e.x))*tp));
      if(B>.01){
        float Rb=.26+.12*B; vec2 bs=(e-vec2(uEye2.x,seamY(uEye2.x)+.25+.03*B))*vec2(1.,1.12), Le=rt(LN,-ETILT);
        float db=length(bs)-Rb, inD=smoothstep(aaE,-aaE,db)*inL;
        float cres=inD*smoothstep(-aaE,aaE,length(bs-Le*(.07+.07*B))-Rb);
        sh=mix(sh,cres,inD*min(B*1.6,1.));
        col=mix(col,lin(vec3(1.,.90,.84)),inD*.42);
        col=mix(col,lin(vec3(1.,.96,.92)),smoothstep(aaE,-aaE,length((bs-Le*Rb*.47)*vec2(1.,1.5))-Rb*.2)*inL*min(B*1.4,1.));
        ink2=max(ink2,smoothstep(pxE*2.+aaE,pxE*2.-aaE,abs(db))*smoothstep(-.1,.7,dot(normalize(bs),-Le))*inL*min(B*1.5,1.)*.9);
      }
    } else if(B>.01){
      // From far: something small and round sliding along under the line.
      float Rb=.2+.08*B; vec2 bs=(e-vec2(uEye2.x,seamY(uEye2.x)+.06))*vec2(1.,1.22), Le=rt(LN,-ETILT);
      float db=length(bs)-Rb, k=min(B*2.,1.), inD=smoothstep(aaE,-aaE,db)*k;
      col=mix(col,lin(vec3(1.,.50,.56)),inD*.3);
      sh=max(sh,inD*smoothstep(-aaE,aaE,length(bs-Le*(.1+.05*B))-Rb));
      col=mix(col,lin(vec3(1.,.95,.90)),smoothstep(aaE,-aaE,length((bs-Le*Rb*.38)*vec2(1.,1.4))-Rb*.3)*k*.9);
    }
    float cU=smoothstep(pxE*2.4+aaE,pxE*2.4-aaE,abs(dUo+crU))*smoothstep(1.,.5,abs(e.x))*sqrt(tp);
    float cL=smoothstep(pxE*2.+aaE,pxE*2.-aaE,abs(dL+bag))*smoothstep(.9,.3,abs(e.x-.08))*sqrt(tp);
    ink2=max(ink2,max(cU,cL*.85)*form); col=mix(col,lin(vec3(.45,.10,.30)),cU*form*.6);
    // As it opens the skin round it gathers into folds and reddens.
    if(uWrk>.01){
      float wk=0.;
      for(float k=1.;k<4.;k++){
        float off=crU+.075*k+.018*sin(e.x*4.+k*1.7), tpr=clamp(1.-pow((e.x+.3-.2*k)/(.66-.13*k),2.),0.,1.);
        wk=max(wk,smoothstep(pxE*2.4*tpr+aaE,pxE*2.4*tpr-aaE,abs(-dUo-off))*step(.02,tpr)*(1.-.2*k));
      }
      for(float k=1.;k<3.;k++){
        float off=bag+.085*k+.014*sin(e.x*5.+k), tpr=clamp(1.-pow((e.x-.38+.3*k)/(.55-.13*k),2.),0.,1.);
        wk=max(wk,smoothstep(pxE*2.1*tpr+aaE,pxE*2.1*tpr-aaE,abs(-dL-off))*step(.02,tpr)*.8);
      }
      for(float k=-1.;k<=1.;k++){                                          // and rays out from the corner that tore last
        vec2 a0=vec2(1.06,seamY(1.)*0.+.01)+vec2(.0,.05*k), d0=normalize(vec2(1.,.55*k+.1));
        wk=max(wk,stroke(e,a0,a0+d0*.12+vec2(0.,.02*k),a0+d0*(.26-.05*abs(k)),pxE*2.6,aaE)*.9);
      }
      ink2=max(ink2,wk*min(uWrk,1.)*.85);
      col=mix(col,lin(vec3(1.,.36,.48)),clamp(uWrk,0.,1.)*.4*exp(-dE*dE/.05));
    }
    vec3 bc=ball(eu,upU,loU,upU-eu.y,eu.y-loU,aaE);
    col=mix(col,bc,opn); sh*=1.-opn; ink2*=1.-opn;
    if(uStr>0.&&uStr<.95){ vec3 st=strands(e,aaE,pxE);
      col=mix(col,lin(vec3(1.,.58,.67)),st.x*.94*opn); col=mix(col,lin(vec3(1.,.80,.84)),st.y*opn); col=mix(col,lin(vec3(.66,.14,.32)),st.z*opn*.9); }
    // The lid itself, when it comes down over the eye.
    if(uBlink>.01){
      float lidM=smoothstep(-aaE,aaE,dUo)*smoothstep(-aaE,aaE,-dU)*inX;
      col=mix(col,lin(vec3(1.,.84,.77)),lidM*.5);
      col=mix(col,lin(vec3(1.,.50,.56)),lidM*smoothstep(.4,.0,-dU)*.45);
      sh=max(sh,lidM*smoothstep(aaE,-aaE,-dU-(.03+.08*smoothstep(-.7,.9,e.x))*pow(ax,.6)));
      ink2=max(ink2,smoothstep(pxE*1.8+aaE,pxE*1.8-aaE,abs(dUo))*inX*smoothstep(-aaE,aaE,-dU-.03)*.55);
    }
    // The lid lines: a pink seam while it sleeps, heavy ink once it is open.
    vec3 seam=mix(mix(lin(vec3(.95,.38,.52)),lin(vec3(.52,.2,.34)),uLash),INK(),smoothstep(.05,.45,O));
    float wU=pxE*uLw*(3.+5.*pow(ax,.5))*mix(mix(.6,.95,uLash),1.,smoothstep(0.,.35,O));
    float lU=smoothstep(wU+aaE,wU-aaE,abs(dU+wU*.45))*smoothstep(1.1,.97,abs(e.x));
    float wL=pxE*uLw*(1.8+1.8*ax);
    float lL=smoothstep(wL+aaE,wL-aaE,abs(dL+wL*.4))*inX*smoothstep(.04,.2,O);
    col=mix(col,lin(vec3(.74,.3,.42)),lL); col=mix(col,seam,lU); sh*=1.-max(lU,lL)*.5;
    float ls=lashes(e,aaE,pxE)*uLash;
    col=mix(col,INK(),ls); sh*=1.-ls*.5;
    // One tear gathering on the lower lid.
    if(uTear>.01){
      float xd=.5,upd,lod; lids(xd,upd,lod);
      float r=.03+.085*uTear; vec2 Le=rt(LN,-ETILT), dq=eu-vec2(xd+.01,lod-r*.8);
      float dd=smin(length(dq*vec2(1.,.9))-r,length(eu-vec2(xd-.02,lod+.01))-r*.3,r*.9);
      float m=smoothstep(aaE,-aaE,dd);
      sh=max(sh,smoothstep(aaE,-aaE,length(dq+Le*r*.5)-r*.95)*(1.-m)*(1.-opn));
      sh*=1.-m; ink2*=1.-m*.8;
      wet.x=max(wet.x,m);
      wet.y=max(wet.y,m*smoothstep(-aaE,aaE,length(dq-Le*r*.36)-r*.95));
      wet.z=max(wet.z,max(smoothstep(aaE,-aaE,length(dq-Le*r*.42)-r*.23),smoothstep(aaE,-aaE,length(dq+Le*r*.5)-r*.1)*.8));
      ink2=max(ink2,smoothstep(pxE*1.5+aaE,pxE*1.5-aaE,abs(dd))*smoothstep(-.2,.6,dot(normalize(dq),-Le)));
    }
  }

  // A bead of the wet runs out from under the lower lid, into the line of fate and down it.
  if(uBead.y>.0005){
    float bu,bl; lids(.1,bu,bl);
    vec2 A0=fromEye(vec2(.1,bl-.035)), A1=vec2(.022,-.2), A2=vec2(.0,-.24), A3=vec2(.05,-.38), A4=vec2(.03,-.50);
    float u=uBead.x, u1=clamp(u,0.,1.), u2=clamp(u-1.,0.,1.);
    vec2 bp=u<1.?mix(mix(A0,A1,u1),mix(A1,A2,u1),u1):mix(mix(A2,A3,u2),mix(A3,A4,u2),u2);
    vec2 tgv=normalize(u<1.?mix(A1-A0,A2-A1,u1):mix(A3-A2,A4-A3,u2));
    vec2 d1=sdCurve(pc,A0,A1,A2), d2=sdCurve(pc,A2,A3,A4);
    float tw=U*6.5;
    float tr=max(smoothstep(tw+aa,tw-aa,d1.x)*step(d1.y,u1)*step(.001,d1.y),smoothstep(tw+aa,tw-aa,d2.x)*step(d2.y,u2)*step(.001,d2.y)*step(1.,u));
    float trl=tr; tr=max(smoothstep(U*1.4+aa,U*1.4-aa,d1.x-U*2.5)*step(d1.y,u1)*step(.001,d1.y),smoothstep(U*1.4+aa,U*1.4-aa,d2.x-U*2.5)*step(d2.y,u2)*step(.001,d2.y)*step(1.,u))*smoothstep(.35,.6,vn(pc*45.));
    col=mix(col,col*vec3(.94,.74,.82),trl*.7*(1.-opn));
    float r=uBead.y; vec2 dq=pc-bp;
    float dd=smin(length(dq)-r,length(dq+tgv*r*1.15)-r*.42,r*.8);
    float m=smoothstep(aa,-aa,dd)*(1.-opn);
    sh=max(sh,smoothstep(aa,-aa,length(dq+LN*r*.5)-r*.95)*(1.-m)*(1.-opn));
    sh*=1.-m; ink2*=1.-m*.8;
    wet.x=max(wet.x,m);
    wet.y=max(wet.y,m*smoothstep(-aa,aa,length(dq-LN*r*.36)-r*.95));
    wet.z=max(wet.z,max(m*max(smoothstep(aa,-aa,length(dq-LN*r*.42)-r*.23),smoothstep(aa,-aa,length(dq+LN*r*.5)-r*.1)*.8),tr*.55*(1.-opn)));
    ink2=max(ink2,smoothstep(U*1.5+aa,U*1.5-aa,abs(dd))*smoothstep(-.2,.6,dot(normalize(dq),-LN))*(1.-opn));
  }
  // ---- the cuff: a ribbed band over the wrist, the sleeve gathered under it
  vec2 cq=pb-vec2(.012,-.865)-uCuff; float sag=.05*(1.-cq.x*cq.x/.16);
  float dBand=sdBox(vec2(cq.x,cq.y+sag),vec2(.405,.15),.07);
  vec2 sq=pb-vec2(.0,-1.66)-uCuff*.55;
  float dSl=sdBox(vec2(sq.x,sq.y+sag*1.4),vec2(.52,.58),.16);
  float mSl=smoothstep(aa,-aa,dSl), mBand=smoothstep(aa,-aa,dBand), cuff=max(mSl,mBand);
  vec3 hood=lin(vec3(.97,.72,.18));
  float sC=clamp(mix(sq.x/.52,cq.x/.405,mBand),-1.,1.);
  float litC=(sC+.35*(cq.y+sag)*mBand)*-.55+sqrt(1.-sC*sC)*.56-.13*sin(pb.y*27.+pb.x*11.)*(1.-mBand)*smoothstep(-1.0,-1.25,pb.y);
  float shC=smoothstep(.31,.29,litC);
  shC=max(shC,(1.-mBand)*smoothstep(.07,.05,dBand+.02*sin(pb.x*22.)));          // the band's shadow on the sleeve
  shC=max(shC,mBand*smoothstep(-.10,-.115,cq.y+sag)*.0+mBand*smoothstep(aa,-aa,cq.y+sag+.108)*smoothstep(-.3,.1,sC));   // the roll of the band turns under
  float rib=smoothstep(U*1.6+aa,U*1.6-aa,abs(fract(cq.x/.052+.07*sin(cq.y*20.))-.5)*.052)*smoothstep(-.02,-.05,dBand);
  vec3 cc=mix(hood,lin(vec3(1.,.86,.40)),mBand*smoothstep(aa,-aa,abs(cq.y+sag-.085)-.022)*smoothstep(.1,-.2,sC)*.8);
  cc=mix(cc,lin(vec3(.74,.40,.16)),rib*mBand*.75);
  col=mix(col,cc,cuff); sh=mix(sh,shC,cuff); a=max(a,cuff);
  ink*=1.-cuff; ink2*=1.-cuff;
  float fd=stroke(pb,vec2(-.2,-1.04),vec2(-.27,-1.2),vec2(-.4,-1.38),U*uLw*4.,aa)+stroke(pb,vec2(.14,-1.05),vec2(.2,-1.2),vec2(.16,-1.4),U*uLw*3.5,aa)
    +stroke(pb,vec2(-.02,-1.06),vec2(-.04,-1.15),vec2(-.12,-1.25),U*uLw*3.,aa);
  ink=max(ink,clamp(fd,0.,1.)*(1.-mBand));
  ink=max(ink,smoothstep(U*uLw*5.+aa,U*uLw*5.-aa,abs(dSl))*(1.-mBand));
  ink=max(ink,smoothstep(U*uLw*5.+aa,U*uLw*5.-aa,abs(dBand)));
  // The shadow of her other finger, just before it touches.
  vec2 tq2=ps-uTip.zw-uTip.xy, tn=vec2(-uTipD.y,uTipD.x);
  float tsd=min(ucap(tq2,vec2(0.),uTipD*.62,.056,.095).x,ucap(tq2,uTipD*.72+tn*.2,uTipD*1.9+tn*.17,.3,.34).x);
  float soft=.05+uPress.z*.25;
  float csh=smoothstep(soft,-soft*.3,tsd)*uEye2.w*(1.-.5*uPress.z);

  // ---- digits, painted back to front
  float dAll=min(dP,min(dBand,dSl)), lw=U*uLw*5.5;
  for(int k=0;k<5;k++){
    int i=ORD[k];
    vec4 A=uD[3*i],B=uD[3*i+1],R=uD[3*i+2],E=uE[i];
    vec3 c1=C1[i],c2=C2[i],c3=C3[i]; if(i==0) c3.x=9.;
    float dD=min(c1.x,min(c2.x,c3.x)); dAll=min(dAll,dD);
    // What stands nearer us throws a shadow down and to the right.
    float s2=ucap(pb+LN*(.012+.2*max(E.z,0.)),A.zw,B.xy,R.y,R.z).x, s3=ucap(pb+LN*(.012+.2*max(E.w,0.)),B.xy,B.zw,R.z,R.w).x;
    float cast2=smoothstep(aa,-aa,s2), cast3=smoothstep(aa,-aa,s3);
    sh=max(sh,max(cast2,cast3)*(1.-cuff));
    float top=c3.x<0.?3.:(c2.x<0.?2.:1.);
    vec3 ct=top>2.5?c3:(top>1.5?c2:c1);
    vec2 dv=top>2.5?B.zw-B.xy:(top>1.5?B.xy-A.zw:A.zw-A.xy); dv/=max(length(dv),1e-4);
    float nl=dot(vec2(dv.y,-dv.x),LXY);
    float lit=ct.y*nl+sqrt(1.-ct.y*ct.y)*LZ;
    float thr=.31+(i==0?.04:0.)+.5*max(-(top>2.5?E.w:(top>1.5?E.z:E.z*.35)),0.), es=aa/R.y*.8;
    float own=smoothstep(thr+es,thr-es,lit);
    own=max(own,max(top<2.5?cast3*smoothstep(.02,.1,E.w-E.z+.02*E.y):0.,top<1.5?cast2*smoothstep(.03,.12,E.z):0.));
    float m=smoothstep(aa,-aa,dD);
    // Pink in the tips and the joints.
    float tipF=(top>2.5?smoothstep(.15,1.05,c3.z):(i==0&&top>1.5?smoothstep(.3,1.1,c2.z):0.))*.62;
    float jf=.3*exp(-dot(pb-A.zw,pb-A.zw)/(R.y*R.y*.8))+.26*exp(-dot(pb-B.xy,pb-B.xy)/(R.z*R.z*.8));
    vec3 dc=mix(SKIN(),BLUSH(),clamp(tipF+jf,0.,1.)*.8);
    vec2 hq=vec2((ct.y+.38)/.2,(ct.z-.6)/.26);
    dc=mix(dc,lin(vec3(1.,.90,.82)),smoothstep(1.+es*3.,1.-es*3.,dot(hq,hq))*(1.-own)*((i>0&&top>2.5)||(i==0&&top>1.5)?.7:0.));
    col=mix(col,dc,m*(top<1.5&&i>0?smoothstep(-.15,.4,c1.z):1.)); sh=mix(sh,own,m); ink*=1.-m; ink2*=1.-m; a=max(a,m);   // the root of a finger takes the palm's colour
    // Outline: heavy away from the light, fine toward it, lifted where the digit leaves the palm.
    vec3 cn=c1.x<c2.x&&c1.x<c3.x?c1:(c2.x<c3.x?c2:c3);
    vec2 dn=c1.x<c2.x&&c1.x<c3.x?A.zw-A.xy:(c2.x<c3.x?B.xy-A.zw:B.zw-B.xy); dn/=max(length(dn),1e-4);
    float wv=mix(1.5,.5,smoothstep(-.5,.5,cn.y*dot(vec2(dn.y,-dn.x),LXY)))*(.9+.25*vn(pb*23.+uSeed));
    float root=(c1.x<c2.x&&c1.x<c3.x)?smoothstep(.0,.13,c1.z*length(A.zw-A.xy)):1.;
    ink=max(ink,smoothstep(lw*wv+aa,lw*wv-aa,abs(dD))*root);
    float w2=lw*.9*E.x, w3=lw*.9*E.y;
    ink=max(ink,smoothstep(w2+aa,w2-aa,abs(c2.x))*step(c1.x,-w2)*step(0.,c3.x)*step(.02,E.x));
    ink=max(ink,smoothstep(w3+aa,w3-aa,abs(c3.x))*step(min(c1.x,c2.x),-w3)*step(.02,E.y));
    // Joint creases, fading as the finger folds over them.
    if(i>0){
      vec2 d1=normalize(A.zw-A.xy), d2=normalize(B.xy-A.zw);
      float cb=clamp(-E.w*2.6,0.,1.);                       // bent back, the creases arc the other way
      float cr=crease(pb,A.zw,d1,R.y,mix(.22+.5*E.x,-.38,cb),cw,aa)*(1.-E.x)*step(c3.x,9.)+crease(pb,A.zw+d1*R.y*.2,d1,R.y*.7,mix(.2,-.3,cb),cw*.6,aa)*(1.-E.x)*.7;
      cr+=crease(pb,B.xy,d2,R.z,mix(.22+.5*E.y,-.38,cb),cw*.9,aa)*(1.-E.y);
      ink2=max(ink2,clamp(cr,0.,1.)*m*step(0.,min(c3.x,top>1.5?1.:c2.x)+1.));
    } else {
      vec2 d1=normalize(A.zw-A.xy);
      ink2=max(ink2,crease(pb,A.zw,d1,R.y,.2,cw,aa)*m);
      ink2=max(ink2,crease(pb,A.xy+d1*.03,d1,R.x,.25,cw*.9,aa)*m*.8);
    }
  }

  // ---- tones, rim light, ink
  vec3 tint=mix(SHADE(),lin(vec3(.76,.40,.30))/lin(vec3(.97,.72,.18)),cuff);
  col*=mix(vec3(1.),tint,sh);
  col*=mix(vec3(1.),vec3(.74,.52,.80),csh*.8);
  col*=mix(vec3(.74,.72,.98),vec3(1.),uLamp);
  col+=lin(vec3(1.,.52,.10))*uGlow*exp(-dE*2.4)*.55*(1.-opn)*(1.-cuff);     // the iris lights the skin round it
  vec2 nA=grad(dAll,vP);
  float inside=smoothstep(aa,-aa,dAll);
  float rc=smoothstep(.15,.95,dot(nA,vec2(.96,.26))), ra=smoothstep(.35,1.,dot(nA,vec2(-.93,-.36)));
  float wob=smoothstep(.22,.62,vn(pb*4.3+uSeed*.3))*1.25;
  float rimC=smoothstep(-U*uLw*15.*rc*wob-aa,-U*uLw*15.*rc*wob+aa,dAll)*step(.02,rc)*inside;
  float rimA=smoothstep(-U*uLw*11.*ra*wob-aa,-U*uLw*11.*ra*wob+aa,dAll)*step(.02,ra)*inside;
  col=mix(col,lin(vec3(.45,.95,1.))*1.15,rimC);
  col=mix(col,lin(vec3(1.,.70,.22))*1.25,rimA*uLamp);
  col=mix(col,mix(ROSE(),lin(vec3(.50,.14,.36)),max(sh,big*uDetail*.8)),ink2*a);
  // Water standing on the skin: beads of sweat, the tear.
  col=mix(col,mix(col,vec3(1.),.2),wet.x);
  col=mix(col,col*vec3(.78,.50,.62),wet.y*.75);
  col=mix(col,vec3(1.45),wet.z);
  col*=mix(vec3(1.),vec3(.66,.70,.98),uDim*(1.-opn));
  col=mix(col,INK(),ink);
  float alpha=max(a,ink);
  gl_FragColor=vec4(col*alpha,alpha);
}`;

// Her right hand, seen from the back: the index out with its nail up, the
// other three folded beside it, the thumb tucked under, the same mustard cuff.
// Drawn in the hand's own frame: the index knuckle at 0, +x up the arm.
const fingerFrag=`
uniform vec2 uF[6]; uniform vec2 uRim,uRimA,uLt; uniform float uPx,uSeed,uBoil,uLamp;
varying vec2 vP;
${common}
const vec2 BH[7]=vec2[7](vec2(.0,-.09),vec2(.28,-.135),vec2(.62,-.08),vec2(.62,.40),vec2(.34,.515),vec2(.10,.56),vec2(.0,.50));
float sdBack(vec2 p){
  float d=dot(p-BH[0],p-BH[0]), s=1.;
  for(int i=0,j=6;i<7;j=i,i++){
    vec2 e=BH[j]-BH[i], w=p-BH[i], b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
    d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=BH[i].y,p.y<BH[j].y,e.x*w.y>e.y*w.x);
    if(all(c)||all(not(c))) s=-s;
  }
  return s*sqrt(d);
}
// The tone across a round limb, 1 in shadow.
float turnT(vec3 c,vec2 dv,vec2 L,float es){
  float lit=c.y*dot(vec2(dv.y,-dv.x),L)+sqrt(max(1.-c.y*c.y,0.))*.55;
  return smoothstep(.31+es,.31-es,lit);
}
void putL(float d,float own,vec3 base,float aa,inout vec3 col,inout float s,inout float ink,inout float ink2,inout float a){
  float m=smoothstep(aa,-aa,d); col=mix(col,base,m); s=mix(s,own,m); ink*=1.-m; ink2*=1.-m; a=max(a,m);
}
void main(){
  float aa=length(fwidth(vP))*.7+1e-5, U=uPx, lw=U*5.5;
  vec2 pp=vP+(vec2(vn(vP*6.+uSeed),vn(vP*6.+uSeed+37.))-.5)*uBoil;
  vec2 K=uF[3], ax=uF[4], up=vec2(-ax.y,ax.x);
  vec2 h=vec2(dot(pp-K,ax),dot(pp-K,up));
  vec2 I0=vec2(dot(uF[0]-K,ax),dot(uF[0]-K,up)), I1=vec2(dot(uF[1]-K,ax),dot(uF[1]-K,up)), I2=vec2(dot(uF[2]-K,ax),dot(uF[2]-K,up));
  vec2 L=vec2(dot(uLt,ax),dot(uLt,up)), Ln=normalize(L);
  vec2 Rc=vec2(dot(uRim,ax),dot(uRim,up)), Ra=vec2(dot(uRimA,ax),dot(uRimA,up));
  float nz=.9+.25*vn(pp*21.+uSeed);
  const vec2 K2=vec2(-.025,.195), K3=vec2(.0,.36), K4=vec2(.05,.495);
  vec3 col=vec3(0.); float s=0., ink=0., ink2=0., a=0.;
  #define NRM(d) (vec2(dot(grad(d,vP),ax),dot(grad(d,vP),up)))
  #define WGT(n) (lw*mix(1.5,.5,smoothstep(-.6,.6,dot(n,Ln)))*nz)

  // The index, and the shadow it throws on whatever lies beside it.
  vec3 c1=ucap(h,I0,I1,.060,.070), c2=ucap(h,I1,I2,.070,.081), c3=ucap(h,I2,vec2(0.),.081,.097);
  float dI=min(c1.x,min(c2.x,c3.x));
  dI=smin(dI,length(h-I2)-.087,.025); dI=smin(dI,length(h-I1)-.0745,.02);
  vec2 hs=h+Ln*.07;
  float castI=smoothstep(aa,-aa,min(ucap(hs,I1,I2,.070,.081).x,ucap(hs,I2,vec2(0.),.081,.097).x));

  // ---- thumb, tucked under: the ball of it, two joints, the nail turned half toward us
  const vec2 TB=vec2(.58,-.04), T0=vec2(.40,-.085), T1=vec2(.14,-.20), T2=vec2(-.075,-.17);
  vec3 t0=ucap(h,TB,T0,.125,.105), t1=ucap(h,T0,T1,.105,.088), t2=ucap(h,T1,T2,.088,.068);
  float dT=min(t1.x,t2.x); dT=smin(dT,t0.x,.03); dT=smin(dT,length(h-T1)-.093,.02);
  vec2 td=normalize(T2-T1), tn=vec2(-td.y,td.x);
  float sT=t2.x<t1.x?turnT(t2,td,L,aa/.08):turnT(t1.x<t0.x?t1:t0,normalize(T1-T0),L,aa/.09);
  sT=max(sT,castI);
  vec2 tq=vec2(dot(h-T2,td),dot(h-T2,tn));                              // along its last joint, across it
  vec3 tcol=mix(SKIN(),BLUSH(),clamp(.15+.6*smoothstep(-.14,.05,tq.x)*step(t2.x,t1.x)+.3*exp(-dot(h-T1,h-T1)/.008),0.,1.)*.8);
  putL(dT,sT,tcol,aa,col,s,ink,ink2,a);
  float mT=smoothstep(aa,-aa,dT);
  vec2 thq=(tq-vec2(-.04,.02)-vec2(dot(Ln,td),dot(Ln,tn))*.02)/vec2(.055,.018);
  col=mix(col,lin(vec3(1.,.90,.82)),smoothstep(1.2,.8,dot(thq,thq))*(1.-sT)*mT*.7);
  ink=max(ink,smoothstep(WGT(NRM(dT))+aa,WGT(NRM(dT))-aa,abs(dT)));
  ink2=max(ink2,clamp(crease(h,T1,normalize(T1-T0),.09,.3,U*2.8,aa)+crease(h,T1+td*.024,td,.085,.25,U*2.,aa)*.7+crease(h,T1-td*.022,-td,.09,.3,U*2.,aa)*.6
    +crease(h,T0,normalize(T0-TB),.105,.25,U*2.4,aa)*.7,0.,1.)*mT);
  { vec2 nq2=tq-vec2(-.035,-.032);                                       // its nail, on the side that lies against the index
    float dN2=sdBox(nq2,vec2(.054,.024),.02), mN2=smoothstep(aa,-aa,max(dN2,dT+.006));
    vec3 nc2=lin(vec3(1.,.66,.68));
    nc2=mix(nc2,lin(vec3(1.,.84,.83)),smoothstep(aa*2.,-aa*2.,length(nq2-vec2(-.078,0.))-.04));
    nc2=mix(nc2,lin(vec3(1.,.97,.95)),smoothstep(aa*2.,-aa*2.,.036-nq2.x+1.5*nq2.y*nq2.y));
    nc2=mix(nc2,vec3(1.35),smoothstep(.0045+aa,.0045-aa,sdSeg(nq2,vec2(-.025,-.008),vec2(.012,-.009))));
    col=mix(col,nc2,mN2); s*=1.-mN2*.75; ink2*=1.-mN2;
    ink2=max(ink2,smoothstep(U*2.2+aa,U*2.2-aa,abs(dN2))*step(dT,-.008)); }

  // ---- the back of the hand: a slab with four knuckles standing out of it
  float dB=sdBack(h)-.03;
  dB=smin(dB,length(h)-.102,.04); dB=smin(dB,length(h-K2)-.098,.04); dB=smin(dB,length(h-K3)-.088,.04); dB=smin(dB,length(h-K4)-.078,.04);
  vec2 nB=NRM(dB); float eB=smoothstep(-.13,0.,dB);
  float litB=.55+dot(nB,L)*eB*eB*1.2;
  float sB=smoothstep(.3+fwidth(litB)*.7,.3-fwidth(litB)*.7,litB);
  float kn=0.;
  for(int i=0;i<4;i++){
    vec2 Kc=i==0?vec2(0.):(i==1?K2:(i==2?K3:K4)); float r=i==0?.094:(i==1?.09:(i==2?.081:.072));
    sB=max(sB,smoothstep(aa,-aa,length(h-Kc)-r)*smoothstep(-aa,aa,length(h-Kc-Ln*.046)-r));
    if(i<3){ vec2 Kn=i==0?K2:(i==1?K3:K4), V=(Kc+Kn)*.5+vec2(.045,0.); if(i==1) sB=max(sB,smoothstep(aa,-aa,ucap(h,V,V+vec2(.17,(.2-V.y)*.2),.026,.001).x)); }
    kn+=exp(-dot(h-Kc,h-Kc)/.011);
  }
  sB=max(sB,castI);
  sB=max(sB,smoothstep(.535,.55,h.x));                                  // under the cuff
  vec3 bcol=mix(SKIN(),BLUSH(),clamp(.12+.5*kn,0.,1.)*.8);
  putL(dB,sB,bcol,aa,col,s,ink,ink2,a);
  ink=max(ink,smoothstep(WGT(nB)+aa,WGT(nB)-aa,abs(dB)));
  // Cords fanning back from the knuckles to the wrist, a vein between two of them, a shine on each knuckle.
  { float mB0=smoothstep(aa,-aa,dB);
    for(int i=0;i<4;i++){
      vec2 Kc=i==0?vec2(0.):(i==1?K2:(i==2?K3:K4)); float r=i==0?.094:(i==1?.09:(i==2?.081:.072));
      vec2 a0=Kc+vec2(.1,0.), c0=vec2(.56,.11+.065*float(i)), b0=mix(a0,c0,.5)+vec2(0.,.022*(1.5-float(i)));
      vec2 tl=pline(h,a0,b0,c0,U*2.5,.017,aa);
      ink2=max(ink2,tl.x*.5*mB0); s=max(s,tl.y*mB0);
      if(i>0){ vec2 kq=(h-Kc-Ln*r*.3)/vec2(r*.45,r*.3); col=mix(col,lin(vec3(1.,.90,.82)),smoothstep(1.2,.8,dot(kq,kq))*(1.-sB)*mB0*.55); }
    }
    float vv=min(sdCurve(h,vec2(.52,.33),vec2(.37,.265),vec2(.2,.285)).x,sdCurve(h,vec2(.37,.275),vec2(.31,.41),vec2(.17,.43)).x);
    col=mix(col,lin(vec3(.70,.62,.92)),smoothstep(.009,.002,vv+.003*vn(h*40.))*.24*mB0*(1.-sB)); }

  // ---- the three folded fingers, far one first: each runs out to its middle knuckle and turns under there
  for(int i=2;i>=0;i--){
    vec2 Kc=i==0?K2:(i==1?K3:K4), E=Kc+(i==0?vec2(-.15,-.012):(i==1?vec2(-.135,.0):vec2(-.11,.012)));
    float r0=i==0?.098:(i==1?.088:.078), r1=r0*.9;
    vec3 f=ucap(h,Kc,E+vec2(-.035,0.),r0,r1*.88);
    float yb=clamp((h.y-E.y)/r1,-1.,1.), xb=E.x-r1*.28-.032*(1.-yb*yb);
    float front=smoothstep(aa,-aa,h.x-xb);                                  // past the bend, the face of the knuckle
    float own=turnT(f,vec2(-1.,0.),L,aa/r0);
    if(i==0) own=max(own,castI);
    else { vec2 Kp=i==1?K2:K3, Ep=Kp+(i==1?vec2(-.185,-.012):vec2(-.17,.0)); float rp=i==1?.098:.088; own=max(own,smoothstep(aa,-aa,ucap(h+Ln*.035,Kp,Ep,rp,rp*.79).x)); }
    float pipf=exp(-dot(h-E,h-E)/(r1*r1*.9));
    vec3 fc=mix(SKIN(),BLUSH(),clamp(.2+.75*pipf+.35*exp(-dot(h-Kc,h-Kc)/.011),0.,1.)*.85);
    fc=mix(fc,lin(vec3(1.,.90,.82)),front*(1.-own)*.7*smoothstep(-.01,-.028,f.x));   // it faces the lamp
    putL(f.x,own,fc,aa,col,s,ink,ink2,a);
    float mF=smoothstep(aa,-aa,f.x);
    vec2 kq=(h-E-vec2(.05,0.)-Ln*r1*.22)/vec2(.036,.02);
    col=mix(col,lin(vec3(1.,.90,.82)),smoothstep(1.2,.8,dot(kq,kq))*(1.-own)*mF*.6);
    vec2 nf=NRM(f.x);
    ink=max(ink,smoothstep(WGT(nf)+aa,WGT(nf)-aa,abs(f.x))*smoothstep(.0,.07,f.z*length(E-Kc)));
    ink2=max(ink2,smoothstep(U*2.6+aa,U*2.6-aa,abs(h.x-xb))*smoothstep(1.,.5,abs(yb))*mF*.9);          // the bend
    ink2=max(ink2,crease(h,Kc+vec2(.012,0.),vec2(1.,0.),r0,.5,U*3.,aa)*smoothstep(aa,-aa,min(f.x,dB)));
    ink2=max(ink2,(crease(h,E+vec2(.022,0.),vec2(-1.,0.),r0,.3,U*2.3,aa)+crease(h,E+vec2(.05,0.),vec2(-1.,0.),r0*.8,.25,U*1.8,aa)*.7)*mF);
  }

  // ---- the index on top
  vec3 ct=c1.x<0.?c1:(c2.x<0.?c2:c3);
  vec2 dv=normalize(c1.x<0.?I1-I0:(c2.x<0.?I2-I1:-I2));
  float sI=turnT(ct,dv,L,aa/.075);
  float fj=.3*exp(-dot(h-I1,h-I1)/.006)+.42*exp(-dot(h-I2,h-I2)/.009)+.45*exp(-dot(h,h)/.014)+.5*smoothstep(.75,-.1,c1.z)*step(c1.x,0.);
  vec3 icol=mix(SKIN(),BLUSH(),clamp(fj,0.,1.)*.85);
  putL(dI,sI,icol,aa,col,s,ink,ink2,a);
  { float mI=smoothstep(aa,-aa,dI); vec2 kq=(h-Ln*.03)/vec2(.045,.03), kq2=(h-I2-Ln*.026)/vec2(.036,.022);
    col=mix(col,lin(vec3(1.,.90,.82)),max(smoothstep(1.2,.8,dot(kq,kq))*.5,smoothstep(1.2,.8,dot(kq2,kq2))*.55)*(1.-sI)*mI); }
  vec3 cn=c1.x<c2.x&&c1.x<c3.x?c1:(c2.x<c3.x?c2:c3);
  vec2 dn0=normalize(c1.x<c2.x&&c1.x<c3.x?I1-I0:(c2.x<c3.x?I2-I1:-I2));
  float wv=lw*mix(1.5,.5,smoothstep(-.5,.5,cn.y*dot(vec2(dn0.y,-dn0.x),Ln)))*nz;
  float rootI=(c3.x<c2.x&&c3.x<c1.x)?smoothstep(.0,.1,(1.-c3.z)*length(I2)):1.;
  ink=max(ink,smoothstep(wv+aa,wv-aa,abs(dI))*rootI);
  // Wrinkles over its knuckles.
  vec2 d2=normalize(I2-I1); float wr=0.;
  for(float k=-1.;k<=1.;k++){
    wr=max(wr,crease(h,I2+d2*k*.03,-d2*sign(k+.5),.081,.34,U*2.6,aa));
    wr=max(wr,crease(h,I1+d2*k*.021,-d2*sign(k+.5),.070,.3,U*2.1,aa)*.8*step(abs(k),.5+.5));
  }
  wr=max(wr,crease(h,vec2(-.015,0.),vec2(-1.,0.),.1,.5,U*3.,aa));
  ink2=max(ink2,wr*smoothstep(aa,-aa,dI));
  // The nail: short, pale pink, a white free edge, a pale moon at its root, one hard glint.
  vec2 dn=normalize(I1-I0), nq=vec2(dot(h-I0,dn),dot(h-I0,vec2(-dn.y,dn.x)));
  float nl=length(I1-I0)/.19;
  nq.x/=nl;
  float dN=sdBox(nq-vec2(.022,0.),vec2(.066,.043-.006*smoothstep(-.04,.08,nq.x)),.036);
  float mN=smoothstep(aa,-aa,dN);
  vec3 nc=lin(vec3(1.,.66,.68));
  nc=mix(nc,lin(vec3(1.,.84,.83)),smoothstep(aa*2.,-aa*2.,length(nq-vec2(.125,0.))-.058));
  nc=mix(nc,lin(vec3(1.,.97,.95)),smoothstep(aa*2.,-aa*2.,nq.x+.022+2.2*nq.y*nq.y));
  nc=mix(nc,vec3(1.35),smoothstep(.0055+aa,.0055-aa,sdSeg(nq,vec2(-.008,-.019),vec2(.04,-.021))));
  col=mix(col,nc,mN); s*=1.-mN*.75; ink2*=1.-mN;
  ink2=max(ink2,smoothstep(U*2.4+aa,U*2.4-aa,abs(dN))*step(dI,-.004)*smoothstep(-.05,-.02,nq.x));

  // ---- the cuff and the sleeve
  vec2 cq=h-vec2(.70,.16);
  float dBand=sdBox(cq,vec2(.135,.345),.06);
  float dSl=sdBox(h-vec2(2.3,.15+.03*sin(h.x*7.)),vec2(1.52,.41),.1);
  float mB=smoothstep(aa,-aa,dBand), mS=smoothstep(aa,-aa,dSl), cuff=max(mB,mS);
  float sC=cq.y/.345;
  float shC=smoothstep(.22-aa*3.,.22+aa*3.,sC+.12*sin(h.x*9.)*(1.-mB));
  shC=max(shC,(1.-mB)*smoothstep(.07,.05,dBand+.02*sin(h.y*22.)));
  shC=max(shC,mB*smoothstep(-aa,aa,cq.x-.095)*smoothstep(.2,-.2,sC));
  float rib=smoothstep(U*1.6+aa,U*1.6-aa,abs(fract(cq.y/.052+.07*sin(cq.x*20.))-.5)*.052)*smoothstep(-.02,-.05,dBand);
  vec3 hood=lin(vec3(.97,.72,.18));
  vec3 cc=mix(hood,lin(vec3(1.,.86,.40)),mB*smoothstep(aa,-aa,abs(cq.x+.07)-.022)*smoothstep(.1,-.3,sC)*.8);
  cc=mix(cc,lin(vec3(.74,.40,.16)),rib*mB*.75);
  col=mix(col,cc,cuff); s=mix(s,shC,cuff); a=max(a,cuff); ink*=1.-cuff; ink2*=1.-cuff;
  float fd=stroke(h,vec2(.88,.34),vec2(1.05,.40),vec2(1.3,.52),lw*.8,aa)+stroke(h,vec2(.89,.0),vec2(1.1,-.07),vec2(1.35,-.03),lw*.7,aa)+stroke(h,vec2(.9,.17),vec2(1.0,.19),vec2(1.15,.26),lw*.6,aa);
  ink=max(ink,clamp(fd,0.,1.)*(1.-mB)*mS);
  ink=max(ink,smoothstep(lw+aa,lw-aa,abs(dSl))*(1.-mB));
  ink=max(ink,smoothstep(lw+aa,lw-aa,abs(dBand)));

  // ---- tones, the two rims, ink
  float dAll=min(min(dI,dT),min(dB,min(dBand,dSl)));
  for(int i=0;i<3;i++){ vec2 Kc=i==0?K2:(i==1?K3:K4), E=Kc+(i==0?vec2(-.15,-.012):(i==1?vec2(-.135,.0):vec2(-.11,.012))); float r0=i==0?.098:(i==1?.088:.078); dAll=min(dAll,ucap(h,Kc,E+vec2(-.035,0.),r0,r0*.792).x); }
  vec3 tint=mix(SHADE(),lin(vec3(.76,.40,.30))/lin(vec3(.97,.72,.18)),cuff);
  col*=mix(vec3(1.),tint,s);
  col*=mix(vec3(.74,.72,.98),vec3(1.),uLamp);
  vec2 nA=NRM(dAll); float inside=smoothstep(aa,-aa,dAll);
  float rc=smoothstep(.15,.95,dot(nA,Rc)), ra=smoothstep(.35,1.,dot(nA,Ra));
  float wob=smoothstep(.22,.62,vn(pp*4.3+uSeed*.3))*1.25;
  float rimC=smoothstep(-U*15.*rc*wob-aa,-U*15.*rc*wob+aa,dAll)*step(.02,rc)*inside;
  float rimA=smoothstep(-U*11.*ra*wob-aa,-U*11.*ra*wob+aa,dAll)*step(.02,ra)*inside;
  // The window also catches the far edge of the index where it lies over the fist.
  vec2 nI=NRM(dI); float rci=smoothstep(.3,.95,dot(nI,Rc));
  rimC=max(rimC,smoothstep(-U*9.*rci*wob-aa,-U*9.*rci*wob+aa,dI)*step(.02,rci)*smoothstep(aa,-aa,dI)*.8*(c3.x<c2.x?smoothstep(.95,.7,c3.z):1.));
  col=mix(col,lin(vec3(.45,.95,1.))*1.15,rimC);
  col=mix(col,lin(vec3(1.,.70,.22))*1.25,rimA*uLamp);
  col=mix(col,mix(ROSE(),lin(vec3(.50,.14,.36)),s),ink2*a);
  col=mix(col,INK(),ink);
  float alpha=max(a,ink);
  gl_FragColor=vec4(col*alpha,alpha);
}`;

const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,k)=>a+(b-a)*k;
const ss=(a,b,x)=>{const k=cl((x-a)/(b-a));return k*k*(3-2*k);};
const back=(x,s=2.2)=>{x=cl(x)-1;return 1+x*x*((s+1)*x+s);};          // overshoots, then settles
const hit=(x,d)=>x<0?0:Math.exp(-x/d);                                // a blow that dies away
const ring=(x,f,d)=>x<0?0:Math.exp(-x/d)*Math.sin(x*f*6.2832);        // and one that rings
const hash=n=>{const s=Math.sin(n*127.1+.37)*43758.5453;return s-Math.floor(s);};
const wob=(x,seed=0)=>{const i=Math.floor(x),f=x-i,k=f*f*(3-2*f);return mix(hash(i+seed*17.3),hash(i+1+seed*17.3),k)*2-1;};
const DEG=Math.PI/180;

// The digits: where each leaves the palm, which way it points (degrees clockwise
// from up), how far it fans, its three bones and the radius at each joint.
const DG=[
  {b:[-.49,-.11],a:-34,L:[.285,.235,.004],r:[.128,.104,.082,.081]},
  {b:[-.295,.43],a:-6,sp:-7,cv:3,bn:1.5,L:[.36,.26,.225],r:[.105,.093,.083,.071]},
  {b:[-.065,.49],a:-1,sp:-1,cv:0,bn:.5,L:[.39,.285,.235],r:[.108,.095,.085,.073]},
  {b:[.16,.455],a:5,sp:6,cv:-3,bn:-1,L:[.365,.265,.225],r:[.102,.090,.080,.069]},
  {b:[.355,.35],a:13,sp:13,cv:-7,bn:-2.5,L:[.28,.2,.185],r:[.090,.079,.070,.061]},
];

const flat=(T,frag,uniforms,order)=>{
  const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,uniforms,
    transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}));
  m.renderOrder=order; m.frustumCulled=false; return m;
};

export async function build(ctx) {
  const root=new T.Group(), V2=()=>new T.Vector2(), V4=()=>new T.Vector4();
  // Plates are sized by their geometry so position.xy is the drawing's own units.
  const room=flat(T,roomFrag,{uT:{value:0},uDim:{value:0},uLamp:{value:1},uPar:{value:new T.Vector2()}},0); room.geometry=new T.PlaneGeometry(26,30); room.position.z=-9;
  const hu={uD:{value:Array.from({length:15},V4)},uE:{value:Array.from({length:5},V4)},
    uPx:{value:.001},uSeed:{value:0},uBoil:{value:0},uDetail:{value:0},uStr:{value:-1},uFlush:{value:0},uSwell:{value:0},
    uGlow:{value:0},uLash:{value:0},uLw:{value:1},uTw:{value:0},uSweat:{value:0},uTear:{value:0},uVein:{value:0},uTense:{value:0},uDim:{value:0},uLamp:{value:1},uCord:{value:0},uCordX:{value:0},uPeel:{value:1},uBlink:{value:0},uWrk:{value:0},uShakeR:{value:0},uBead:{value:V4()},uCuff:{value:V2()},uShake:{value:V2()},uEye:{value:V4()},uEye2:{value:V4()},
    uS1:{value:new T.Vector4(-.17,.085,.15,-.095)},uS2:{value:new T.Vector4(-.19,.092,.19,-.118)},uSk:{value:V4()},uTip:{value:V4()},uTipD:{value:V2()},uPress:{value:V4()}};
  const hand=flat(T,handFrag,hu,1); hand.geometry=new T.PlaneGeometry(4.4,5.4);
  const fu={uF:{value:Array.from({length:6},V2)},uRim:{value:V2()},uRimA:{value:V2()},uLt:{value:V2()},uLamp:{value:1},uPx:{value:.001},uSeed:{value:0},uBoil:{value:0}};
  const finger=flat(T,fingerFrag,fu,2); finger.geometry=new T.PlaneGeometry(6,6);
  finger.matrixAutoUpdate=false;
  root.add(room,hand,finger);
  const b=beats, S1=hu.uS1.value, S2=hu.uS2.value;
  const eyeW=new T.Vector3(), tipW=new T.Vector3(), X=new T.Vector3(), Y=new T.Vector3(), Z=new T.Vector3();

  // Bend the digits. curl 0 = flat, .45 = tips pointing at us; a curled bone is
  // drawn shorter and fatter because it is coming toward the eye.
  function pose(curl,splay,thumb,tense=0,s=0) {
    for(let i=0;i<5;i++){
      const g=DG[i]; let x=g.b[0],y=g.b[1],z=0; const P=[x,y], Zs=[0], bend=[0,0];
      if(i===0){
        let a=(g.a+thumb*26)*DEG;
        for(let k=0;k<3;k++){ x+=Math.sin(a)*g.L[k]; y+=Math.cos(a)*g.L[k]; P.push(x,y); Zs.push(.06*thumb*(k+1)); a+=(-9+40*thumb+tense*1.5*wob(s*29,40+k))*DEG; }
      } else {
        const c=curl[i-1], fl=[6+30*c,14+72*c,9+46*c]; let th=0, ia=(g.a+splay*g.sp+c*g.cv)*DEG;
        for(let k=0;k<3;k++){
          th+=fl[k]*DEG; let l=g.L[k]*Math.cos(th); if(Math.abs(l)<.03) l=l<0?-.03:.03;
          x+=Math.sin(ia)*l; y+=Math.cos(ia)*l; z+=g.L[k]*Math.sin(th); P.push(x,y); Zs.push(z);
          ia+=(g.bn*(1-1.6*tense)+tense*(k+1)*.6*wob(s*31,i*3+k+50))*DEG;      // strained, the tips flare back and tremble
        }
        bend[0]=ss(30,66,fl[1]); bend[1]=ss(24,50,fl[2]);
      }
      hu.uD.value[3*i].set(P[0],P[1],P[2],P[3]); hu.uD.value[3*i+1].set(P[4],P[5],P[6],P[7]);
      hu.uD.value[3*i+2].set(...g.r.map((r,k)=>r*(1+(Zs[k]<0?.42:.3)*Zs[k])));
      hu.uE.value[i].set(bend[0],bend[1],Zs[2],Zs[3]);
    }
  }

  return {root, update(t,shot,camera){
    const s=t-shot.t0, look=ctx.look, macro=s>=b.macroCut, wideAgain=ss(6.74,6.86,s);
    const tq=Math.floor(s*15+1e-4)/15;                         // the hand is animated on twos
    const fov=30, tanH=Math.tan(fov*DEG/2);

    // ---- her left hand: holds, flinches at each scratch, stiffens, then shakes
    const fl2=x=>Math.min(1.3,hit(x-1.52,.34)+.55*hit(x-1.67,.3)+.7*hit(x-1.83,.36));          // the second time she digs in three times, fast
    const f1=hit(tq-b.scratch1-.02,.22), f2=fl2(tq), tw=hit(tq-2.62,.6)*(tq>=2.62?1:0)+.9*hit(tq-3.05,.5)*(tq>=3.05?1:0);
    const dread=ss(1.7,3.4,tq), end=s>6.6?1:0;
    const curl=[0,1,2,3].map(i=>{
      const late=cl(tq-i*.02,0,99), g=[.8,.9,1.05,1.1][i];
      let c=.13+[0,.01,.05,.08][i]+.012*wob(tq*.8,i)+g*(.11*hit(late-b.scratch1-.02,.22)*(late>=b.scratch1+.02?1:0)+.125*fl2(late))+.028*Math.sin(tq*3.1-i*.7);
      c+=.07*dread+.16*tw*g+.03*g*(ss(.74,.84,late)*(1-ss(1.0,1.2,late))+ss(1.36,1.46,late)*(1-ss(1.96,2.12,late)));
      if(end) c=-.6-[0,.05,.02,.08][i]+.03*wob(s*21,i+4);
      return c;
    });
    const splay=end?1.45+.05*wob(s*17,14):.25*Math.sin(tq*.9)*.2-.5*f2-.3*f1+.9*tw+.3*dread;
    const thumb=end?-.17+.04*wob(s*19,9):.08+.45*f1+.6*f2+.3*tw+.1*dread;
    pose(curl,splay,thumb,end,s);
    const k1=ss(b.scratch1-.035,b.scratch1+.09,s), k2=ss(b.scratch2-.03,b.scratch2+.06,s);
    const drag=[.89,-.46];
    const rec=.042*ring(s-b.scratch1,3.2,.16)+.055*ring(s-b.scratch2,3,.2)+.035*ring(s-1.65,3.4,.14)+.05*ring(s-1.81,3,.2)+.014*(k1-ss(1.0,1.3,s))+.026*(k2-ss(2.0,2.5,s));
    const arrive=0;
    const trem=macro?0:.0035+.004*ss(1.6,3.2,s)+.004*tw;
    hand.position.set(drag[0]*rec+trem*wob(tq*11,1)-.01*f2+.03*arrive,drag[1]*rec+trem*wob(tq*13,2)+.012*Math.sin(s*1.1)-.13*arrive,0);
    hand.scale.setScalar(macro?1:1+.011*Math.sin(s*1.9+.4));                        // she breathes
    hand.rotation.z=-.085+.012*Math.sin(s*.7)+.03*rec/.05-.02*f2+trem*.8*wob(tq*9,3)+.07*arrive;
    hand.updateMatrixWorld(true);
    eyeW.set(0,-.03,0).applyMatrix4(hand.matrixWorld);

    // ---- the eye
    const o=s-b.opens;
    const quiver=macro?.07*Math.max(0,ring(s-b.twitch,9,.12))+.05*Math.max(0,ring(s-b.twitch-.22,11,.07)):0;
    let open=o<0?quiver:.3*ss(0,.1,o)+.5*ss(.1,.32,o)+(o>.3?.4*back((o-.3)/.13,2.4):0)-.2*ss(.44,.6,o);       // a slit, a slow widening against the wet, then it tears free
    // It comes unstuck from the inner corner; the outer one holds, then tears free.
    const peel=o<0?1:.3*ss(0,.1,o)+.32*ss(.1,.3,o)+(o>.3?.42*back((o-.3)/.12,1.6):0);
    // One slow blink once it has her, and after it the eye is calm.
    const blink=ss(6.84,6.96,s)*(1-ss(7.01,7.22,s)), calm=s>=6.98?1:0;
    open-=.17*calm;
    open+=.2*ss(b.lock-.01,b.lock+.04,s)+.1*back((s-b.pin)/.1)*(s>b.pin?1:0);
    // Gaze: rolled up out of sight, down into view, two looks round the room, then us.
    let gx=.12, gy=1.0;
    const roll=back((s-b.irisIn)/.15,1.6);
    gy=mix(1.0+.05*Math.sin(s*11)+.03*wob(s*14,3),-.02,roll); gx=mix(.12,.05,roll);
    const jump=(t0,x,y)=>{ if(s>=t0){ gx=x; gy=y; } };
    jump(b.dartL,-.62,.06); jump(b.dartL+.14,-.55,-.1); jump(b.dartL+.27,-.68,.02);
    jump(b.dartR,.64,.12); jump(b.dartR+.13,.52,-.12); jump(b.dartR+.26,.7,.05); jump(b.dartR+.4,.62,.2);
    jump(b.lock,0,0);
    if(s<b.lock){ gx+=.012*wob(s*30,5); gy+=.01*wob(s*30,6); }
    let pupil=.36+.05*Math.sin(s*5.)+.06*hit(s-b.dartL,.2)*(s>=b.dartL?1:0)+.06*hit(s-b.dartR,.2)*(s>=b.dartR?1:0);
    if(s>=b.lock) pupil=.5;
    if(s>=b.pin) pupil=mix(.5,.085,back((s-b.pin)/.1,1.2));
    if(calm) pupil=.27+.012*Math.sin(s*3.1);
    const kick=(s>=2.62?hit(s-2.62,.11):0)+(s>=3.05?hit(s-3.05,.15):0);
    // Before the cut, seen from far: it stirs once before she touches it, hides from the nail, then will not keep still.
    const WB=[[0,-.5],[.2,.05],[.34,.5],[1.12,.25],[1.2,-.55],[1.3,-.72],[2.0,.5],[2.14,-.1],[2.3,-.62],[2.46,.15],[2.62,.58],[2.8,-.35],[3.05,.34],[3.2,-.15],[3.32,-.4]];
    let bxW=WB[0][1]; for(let i=1;i<WB.length;i++) bxW=mix(bxW,WB[i][1],ss(WB[i][0],WB[i][0]+.06,s));
    const wbA=.7*ss(.16,.22,s)*(1-ss(.44,.56,s))+.8*ss(1.1,1.16,s)*(1-ss(1.3,1.38,s))+ss(1.98,2.12,s)*(.8+.1*Math.sin(s*29));
    // Under the shut lid the ball darts about like a dreaming eye, then stops at 3.9 and pushes out.
    const REM=[[3.4,-.4],[3.5,.42],[3.61,.3],[3.68,-.22],[3.76,.5],[3.83,-.34],[3.88,.04]];
    let bx=REM[0][1]; for(let i=1;i<REM.length;i++) bx=mix(bx,REM[i][1],ss(REM[i][0],REM[i][0]+.045,s));
    const pushOut=s>=b.twitch?back((s-b.twitch)/.17,2.6):0;
    const bulge=macro?(o<.06?(.62+.05*Math.sin(s*31)+.85*pushOut+.05*pushOut*Math.sin(s*47))*(1-ss(4.36,4.46,s)):0):Math.min(1.35,wbA+.5*kick);
    if(!macro) bx=bxW;
    const ph=(s-3.4)*2.1-Math.floor((s-3.4)*2.1), beat=macro?Math.exp(-ph/.2)*(1-Math.exp(-ph/.025))*(o<0?1:.35):0;
    hu.uEye.value.set(open,gx,gy,pupil); hu.uEye2.value.set(bx,bulge,0,0);
    hu.uStr.value=o; hu.uLash.value=macro?1:0;
    hu.uPeel.value=peel; hu.uBlink.value=blink;
    hu.uWrk.value=macro&&o>=0?ss(0,.2,o)*(.4+.6*hit(o-.2,.55))+.35*ss(b.lock,b.lock+.05,s)+.5*blink:0;
    // The bead: it swells under the lid, lets go, runs, sticks, runs.
    const BD=[[4.78,0],[4.98,.5],[5.06,.56],[5.22,1.0],[5.36,1.06],[5.62,1.4],[5.8,1.44],[6.1,1.56]];
    let bu=0; for(let i=1;i<BD.length;i++){ const k=cl((s-BD[i-1][0])/(BD[i][0]-BD[i-1][0])); bu=mix(bu,BD[i][1],Math.pow(k,1.7)); }
    hu.uBead.value.set(bu,macro?.016*ss(4.5,4.76,s)*(1-.25*ss(4.8,6,s)):0,0,0);
    hu.uTw.value=macro&&o<.1?.3*wob(tq*15,31)+.5*ring(s-b.twitch,9,.16):0;
    hu.uSweat.value=macro?.3+.7*ss(3.45,4.3,s):0;
    hu.uTear.value=ss(b.lock+.05,7.3,s)*(1+.03*Math.sin(s*33));
    hu.uVein.value=s>=b.pin?cl(back((s-b.pin)/.4,1.4),0,1.15)*(calm?.45:1):0;
    hu.uTense.value=wideAgain; hu.uDim.value=ss(6.76,7.05,s);
    hu.uCuff.value.set(end?.02*wob(s*17,12):0,end?.012*wob(s*15,13):0);
    hu.uGlow.value=macro?.1*ss(b.irisIn,b.irisIn+.3,s)+.3*ss(b.pin,b.pin+.12,s):0;
    const lampK=1-.8*ss(2.24,2.27,s)*(1-ss(2.33,2.37,s))-.4*ss(2.46,2.49,s)*(1-ss(2.52,2.56,s));          // the lamp flickers, once
    hu.uLamp.value=fu.uLamp.value=room.material.uniforms.uLamp.value=macro?1:lampK;
    const pulse=.5+.5*Math.sin(s*7.2);
    hu.uCord.value=macro?0:.45+.4*Math.sin(tq*3.1-1.2)+.6*f1+.6*f2; hu.uCordX.value=.006*Math.sin(tq*3.1-.4);
    hu.uFlush.value=.2+.07*pulse*(macro?0:1)+(o>=0?.3*hit(o,.5):0)+.3*k1+.4*k2+.2*ss(1.6,3.2,s)+(macro?.2+.16*beat+.15*pushOut:0);
    hu.uSwell.value=.1+.1*k1+.15*k2+.25*ss(2.2,3.4,s)+.5*tw*.3+(macro?.2+.3*ss(4.3,4.5,s)+.15*bulge+.09*beat:0);
    hu.uSk.value.set(k1,k2,ss(b.scratch1,b.scratch1+1.6,s),ss(b.scratch2,b.scratch2+1.6,s));
    const freeze=s>=b.lock&&s<b.pin;
    const shake=s>=b.pin?mix(.012,.036,wideAgain)*ss(b.pin,b.pin+.3,s):(macro&&!freeze?.0025:0);
    hu.uShake.value.set(shake*wob(s*23,7),shake*wob(s*19,8)); hu.uShakeR.value=s>=b.pin?mix(.006,.032,wideAgain)*wob(s*21,9):0;
    hu.uSeed.value=Math.floor(s*10+1e-4)*1.7; hu.uBoil.value=macro?.0022:.004;

    // ---- her right hand: in, hover, press, pull back, drag, hold, lift, press harder, drag, hold, away
    let tx,ty,lift,press=0;
    // The second pass: down, back, down, back, down. Each pull starts slow and ends dead.
    const ST=[[1.47,1.56,0,1],[1.56,1.65,1,.12],[1.65,1.73,.12,1.04],[1.73,1.81,1.04,.18],[1.81,1.88,.18,1.08]];
    let u2=0, up2=0, skU=0;
    for(const [a0,a1,v0,v1] of ST) if(s>=a0){ const k=cl((s-a0)/(a1-a0)), dn=v1>v0, e=dn?Math.pow(k,1.35)*(1+.08*Math.sin(k*3.1416)):ss(0,1,k);
      u2=mix(v0,v1,e); up2=dn||k>=1?0:k; skU=dn?e:(1-k)*(1-k); }
    const H1=[S1.x-.015,S1.y+.02], PHI=-46*DEG, P0=[H1[0]+Math.cos(PHI)*1.25,H1[1]+Math.sin(PHI)*1.25];
    if(s<.6){ const k=1-Math.pow(1-cl((s-.1)/.5),3); tx=mix(P0[0],H1[0],k); ty=mix(P0[1],H1[1],k); lift=mix(.55,.13,k); }
    else if(s<.72){ tx=H1[0]+.012*Math.sin((s-.6)*26); ty=H1[1]+.01*Math.cos((s-.6)*26); lift=.13-.02*Math.sin((s-.6)*26); }
    else if(s<b.scratch1-.035){ const k=ss(.72,.8,s), an=ss(.81,.865,s); tx=mix(H1[0],S1.x,k)-.03*an*drag[0]; ty=mix(H1[1],S1.y,k)-.03*an*drag[1]; lift=.13*(1-k); press=back((s-.73)/.09,2.2); }
    else if(s<1.08){ const k=k1+.07*ring(s-b.scratch1-.09,4,.06); tx=mix(S1.x-.03*drag[0],S1.z,k); ty=mix(S1.y-.03*drag[1],S1.w,k); lift=0; press=1; }
    else if(s<b.scratch2-.03){ const k=ss(1.08,1.34,s), an=ss(1.42,1.47,s), dn=ss(1.3,1.38,s); tx=mix(S1.z,S2.x,k)-.04*an*drag[0]; ty=mix(S1.w,S2.y,k)-.04*an*drag[1]; lift=.17*Math.sin(Math.PI*cl((s-1.08)/.3)); press=(1-ss(1.08,1.13,s))+1.3*back((s-1.34)/.08,2.2)*dn; }
    else if(s<1.98){ lift=0; press=1.4; tx=mix(S2.x-.04*drag[0],S2.z,u2); ty=mix(S2.y-.04*drag[1],S2.w,u2);
      if(up2>0){ lift=.05*Math.sin(Math.PI*up2); press=.5; }
      tx+=.005*wob(s*26,11)*ss(1.88,1.92,s); ty+=.004*wob(s*23,12)*ss(1.88,1.92,s); }
    else { const k=Math.pow(ss(2.02,2.64,s),1.6); tx=mix(S2.x-.04*drag[0],S2.z,u2)+Math.cos(PHI)*1.5*k; ty=mix(S2.y-.04*drag[1],S2.w,u2)+Math.sin(PHI)*1.5*k; lift=.12*ss(1.98,2.07,s)+.6*k; press=1.4*(1-ss(1.98,2.04,s)); }
    const fin=s>.1&&s<2.66;
    finger.visible=fin;
    // The skin under the nail goes with it, then lets go and rings.
    const skin=.024*(s<1.08?k1:Math.exp(-(s-1.08)/.06)*Math.cos((s-1.08)*42))+.036*(s<1.98?skU:Math.exp(-(s-1.98)/.07)*Math.cos((s-1.98)*38));
    hu.uPress.value.set(fin?press:0,skin,lift,0);
    hu.uTip.value.set(tx,ty,.016+.14*lift,-.01-.1*lift); hu.uEye2.value.w=fin?1-ss(.25,.9,lift):0;
    const kk=s<1.08?k1:cl(u2), phi=PHI-(5*kk*(s<1.98?1:0)-8*lift)*DEG, flex=cl(.25+.35*Math.min(press,1)+.3*kk*(s<1.98?1:0)-.6*lift);
    tipW.set(tx,ty,0).applyMatrix4(hand.matrixWorld); tipW.z=.06+.9*lift;
    X.set(Math.cos(phi),Math.sin(phi),.3).normalize(); hu.uTipD.value.set(Math.cos(phi),Math.sin(phi)); Y.set(-Math.sin(phi),Math.cos(phi),0); Z.crossVectors(X,Y).normalize(); Y.crossVectors(Z,X);
    finger.matrix.makeBasis(X,Y,Z).setPosition(tipW); finger.matrixWorldNeedsUpdate=true;
    // The index's bones in its own plate, tip at the origin: bending shows as the end joints shortening.
    { const F=fu.uF.value; let a=(-7-9*flex)*DEG, x=.058, y=0; F[0].set(x,y);
      const step=(l,da)=>{ x+=Math.cos(a)*l; y+=Math.sin(a)*l; a+=da*DEG; };
      step(.19*(1-.3*flex),4+6*flex); F[1].set(x,y); step(.2*(1-.14*flex),2+4*flex); F[2].set(x,y); step(.25,0); F[3].set(x,y);
      F[4].set(Math.cos(a),Math.sin(a));
      const W=(wx,wy,v)=>v.set(wx*X.x+wy*X.y,wx*Y.x+wy*Y.y);
      W(.96,.26,fu.uRim.value).normalize(); W(-.93,-.36,fu.uRimA.value).normalize(); W(-.66,.08,fu.uLt.value);
      fu.uSeed.value=hu.uSeed.value+3; fu.uBoil.value=.004; }

    // ---- camera: through her eyes. Breath, a slow push, a jolt per scratch; cut; punch in; fall back.
    const breath=[.035*Math.sin(s*1.3)+.02*Math.sin(s*.53+1),.03*Math.sin(s*1.05+.7)];
    let dist,cx,cy,rollZ,zb=0;
    if(!macro){
      const push=ss(0,3.4,s)*.55+Math.pow(cl(s/3.4),5)*.45;
      dist=mix(5.5,4.3,push); cx=mix(-.13,-.05,push); cy=mix(.07,.0,push);
      const j=.045*ring(s-b.scratch1,5,.11)+.06*ring(s-b.scratch2,5,.13)+.04*ring(s-1.65,5,.1)+.055*ring(s-1.81,5,.13)+.03*ring(s-2.62,7,.09)+.04*ring(s-3.05,7,.09);
      cx+=breath[0]+drag[0]*j; cy+=breath[1]+drag[1]*j; rollZ=.012*Math.sin(s*.9)+.25*j;
      const arc=mix(-.34,.3,ss(-.4,3.6,s));
      camera.position.set(cx*1.25+arc,cy*1.25+.1*Math.sin(s*.8+.5),dist); camera.lookAt(cx,cy,0);
    } else {
      const punch=s>=b.lock?back((s-b.lock)/.085,3.2):0;
      dist=mix(1.72,1.56,ss(3.4,6.2,s))+.07*ring(s-b.opens,3,.12)-.05*ring(s-b.twitch,6,.1)-.1*ss(b.twitch,b.opens,s)*(1-ss(b.opens,b.opens+.12,s));
      dist=mix(dist,1.38-.06*ss(b.pin,6.74,s),punch);
      dist=mix(dist,5.65+.5*ring(s-6.86,2.2,.12),back((s-6.74)/.13,1.3)*(s>6.74?1:0));
      rollZ=mix(mix(.3,.17,ss(3.4,6.2,s))+.03*ring(s-b.opens,3,.15),-.22,punch)*(1-wideAgain)-.02*wideAgain;
      const live=freeze?0:1-.6*punch;
      cx=eyeW.x+live*breath[0]*.25+mix(.0,-.04,wideAgain); cy=eyeW.y+live*breath[1]*.25+.02*(1-punch)*(1-wideAgain)+mix(0,.12,wideAgain);
      camera.position.set(cx+live*breath[0]*.4,cy+live*breath[1]*.4,dist); camera.lookAt(cx,cy,0);
      zb=.9*hit(s-b.lock,.035)*(s>=b.lock?1:0)+.7*hit(s-6.74,.05)*(s>6.74?1:0);
    }
    camera.fov=fov; camera.rotateZ(rollZ);
    const px=2*dist*tanH/1920;
    hu.uPx.value=px; fu.uPx.value=px*(dist-.5)/dist;
    hu.uDetail.value=ss(3.4,2.1,dist); hu.uLw.value=mix(1,1.25,hu.uDetail.value);
    room.material.uniforms.uT.value=s; room.material.uniforms.uDim.value=hu.uDim.value;
    room.material.uniforms.uPar.value.set(camera.position.x,camera.position.y);
    camera.updateMatrixWorld(true); camera.updateProjectionMatrix();
    if(macro){ X.copy(eyeW).project(camera); look.centre=[.5+.5*X.x,.5+.5*X.y]; } else look.centre=[.5,.5];   // the fx overlay aims its hit here
    look.bg=[.02,.01,.06]; look.ink=0; look.bloom=mix(.3,.5,hu.uDetail.value); look.zoomBlur=cl(zb); look.vignette=1.1;
    look.aberration=1+2*zb; look.warp=.08*hit(s-b.pin,.25)*(s>=b.pin?1:0);
  }};
}
