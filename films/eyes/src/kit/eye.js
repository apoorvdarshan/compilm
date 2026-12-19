import * as T from 'three';
import {lib} from './glsl.js';

// One eye is one quad. The fragment shader cuts the almond opening, traces a
// ball behind it, turns the iris toward the gaze, and inks the lids. A crowd is
// a single instanced draw: each eye works out when to open, where to look and
// when to blink from the film clock in the vertex shader.
//
// The quad spans ±2 "eye units"; the corners of the eye sit at x = ±1, so the
// eye is one world unit wide at scale 1. +x is the outer corner of a 'girl'
// eye; mirror it with scale.x = -1 for the other one (the highlights stay on
// the same side of the screen, and +gx then looks screen-left). Premultiplied.
//
//   eye(style).set({open,gx,gy,pupil,exist,seed,hue,kind,glow})
//     open   0 shut … 1 resting … ~1.25 wide.   gx, gy  gaze in radians (+x right, +y up).
//     pupil  radius as a share of the iris (.42 calm, .2 a pin).   exist  0–1 fades the whole eye in.
//     kind   0 round · 1 slit · 2 goat · 3 double · 4 keyhole · 5 star · 6 an eye for a pupil · 7 three pupils
//     Optional, all safe to leave out:
//     veins  multiplies the style's veins (1). 2 is bloodshot to the iris, 3 is angry and red.
//     tear   0–1 a tear welling along the lower lid and beading over it (0).
//     wet    0–1 wet shine on the lid margins, and the strands that stretch between the
//            lids of a 'thing' while open is under about .55 (1). 0 turns both off.
//   crowd(list,style): list of {matrix,open,lock,seed,hue,kind,pupil,glow,rest}; mesh.u holds
//     uT, uTarget, uWide, uConstrict, uShut, uSync, uGain, and the optional uVeins (1), uTear (0),
//     uWet (1). In a crowd the strands show only while an eye opens for the first time.
//   styles.NAME = {shape:[upper lid, lower lid, tilt, lash weight], look:[iris radius, veins,
//     sore rim, crease], ink, rim, and optionally shade (0–1 soft skin shadow drawn round a
//     lashed eye, girl .16) and strands (0/1, thing 1)}. A lash weight above .5 draws the
//     heroine eye: lash band, wing, flicks, layered iris.
// Detail fades with size on screen: under about 25 pixels wide an eye is a flat
// white, a disc, a dot and one highlight; fibres, veins and strands need 100 or more.
const vertex = `
attribute vec4 aA; // open time, lock time, seed, hue
attribute vec4 aB; // pupil kind, pupil size, glow, resting openness
uniform float uT, uWide, uConstrict, uShut, uSync, uWet, uStrand;
uniform vec3 uTarget;
uniform vec4 uM;   // manual: openness, gaze x, gaze y, pupil
uniform vec4 uN;   // manual: seed, hue, kind, glow
uniform vec4 uShape;
uniform float uExist;
varying vec2 vQ, vE; varying vec4 vS, vK;
${lib}
void main(){
  #ifdef USE_INSTANCING
    mat4 m=modelMatrix*instanceMatrix;
  #else
    mat4 m=modelMatrix;
  #endif
  #ifdef CROWD
    float seed=aA.z;
    float x=(uT-aA.x)/.26;
    float o=x<0.?0.:1.-pow(1.-min(x,1.),3.);
    o*=1.+.22*exp(-2.6*max(x-1.,0.))*step(1.,x);
    // A dry little blink now and then; uSync makes the whole wall blink once.
    float period=2.2+3.4*h11(seed*3.1);
    float ph=fract((uT+seed*19.)/period)*period;
    float blink=smoothstep(.0,.05,ph)*(1.-smoothstep(.05,.16,ph));
    blink*=step(aA.y+.6,uT)*step(.35,h11(seed*7.7+floor((uT+seed*19.)/period)));
    o*=aB.w*(1.-.94*max(blink,uSync));
    o=mix(o,o*1.22,uWide)*(1.-uShut);
    vec3 c=(m*vec4(0.,0.,0.,1.)).xyz;
    vec3 X=normalize((m*vec4(1.,0.,0.,0.)).xyz),Y=normalize((m*vec4(0.,1.,0.,0.)).xyz),Z=normalize((m*vec4(0.,0.,1.,0.)).xyz);
    vec3 d=normalize(uTarget-c);
    vec3 l=vec3(dot(d,X),dot(d,Y),max(dot(d,Z),.08));
    vec2 aim=vec2(atan(l.x,l.z),atan(l.y,length(l.xz)));
    aim=clamp(aim,vec2(-.72,-.46),vec2(.72,.5));
    // Before it finds her, an eye searches in jumps.
    float k=floor(uT*2.6+seed*5.);
    vec2 roam=(vec2(h11(k+seed*13.),h11(k*1.7+seed*29.))-.5)*vec2(1.25,.7);
    float lock=smoothstep(aA.y,aA.y+.09,uT);
    vec2 g=mix(roam,aim,lock)+.012*vec2(sin(uT*61.+seed*40.),cos(uT*53.+seed*31.))*lock;
    float pupil=mix(aB.y,aB.y*.48,max(uConstrict,lock*.35));
    vS=vec4(o,g,pupil);
    vK=vec4(seed,aA.w,aB.x,aB.z);
    vE=vec2(smoothstep(aA.x-.55,aA.x-.12,uT),uWet*uStrand*step(0.,x)*(1.-smoothstep(.9,1.7,x)));
  #else
    vS=uM; vK=uN; vE=vec2(uExist,uWet*uStrand);
  #endif
  // Draw no more of the quad than this eye can fill; an eye that is not there yet draws nothing.
  vec2 ext=vec2(1.);
  if(vK.w<=0.) ext=vec2(.9,min(1.,(max(vS.x,0.)*max(uShape.x,uShape.y)+.62+abs(uShape.z))*.5));
  vec3 p=vec3(position.xy*ext,position.z);
  vQ=p.xy*2.;
  gl_Position=vE.x<.003?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*(m*vec4(p,1.));
}`;

const fragment = `
uniform vec4 uShape;   // upper lid height, lower lid height, tilt, lash weight
uniform vec4 uLook;    // iris radius, veins, sore rim, crease
uniform vec3 uInk, uRim;
uniform float uGain, uVeins, uTear, uWet, uShade;
varying vec2 vQ, vE; varying vec4 vS, vK;
${lib}
// Coverage of a shape from its signed distance, and of a thin line, one pixel wide at the edge.
float cov(float d,float p){return clamp(.5-d/p,0.,1.);}
float ln(float d,float w,float p){return min(clamp(.5+(w-d)/p,0.,1.),2.*w/p);}
float lidY(float x,float A,float p,float s,float t){float a=max(1.-x*x,0.);return A*pow(a,p)-s*a+t*x;}
// A curved, tapering spike: a lash, a wing, a fold at the corner. Negative inside.
float thorn(vec2 p,vec2 b,float ang,float L,float w,float k,float e){
  vec2 d=vec2(cos(ang),sin(ang)),l=p-b; float u=dot(l,d),v=dot(l,vec2(-d.y,d.x))-k*u*u,t=clamp(u/L,0.,1.);
  return max(abs(v)-w*(1.-pow(t,e)),max(-u-w,u-L));
}
// How far outside a lid a point is, from its drop to the lid and its sideways reach to it.
float beyond(float dV,float y,float A,float p,float xx){
  float xc=sqrt(max(1.-pow(clamp(y/A,0.,1.),1./p),0.));
  float d=sdSeg(vec2(xx,y),vec2(min(xc,xx),y),xx<1.?vec2(xx,y-dV):vec2(1.,0.));
  return xx<1.?mix(d,dV,smoothstep(.7,1.,y/A)):d;
}
float sdVesica(vec2 p,float r,float d){p=abs(p);float b=sqrt(max(r*r-d*d,0.));
  return (p.y-b)*d>p.x*b?length(p-vec2(0.,b)):length(p-vec2(-d,0.))-r;}
float sdStar4(vec2 p,float r){
  const vec2 acs=vec2(.70711,.70711),ecs=vec2(.25882,.96593);
  float bn=mod(atan(p.x,p.y),1.5708)-.7854; p=length(p)*vec2(cos(bn),abs(sin(bn)));
  p-=r*acs; p+=ecs*clamp(-dot(p,ecs),0.,r*acs.y/ecs.y);
  return length(p)*sign(p.x);
}
void main(){
  if(vE.x<.003) discard;
  vec2 q=vQ; float O=vS.x, seed=vK.x, glow=vK.w, P=vS.w, kd=vK.z;
  float px=max(length(dFdx(q)),length(dFdy(q)))+1e-5;        // one pixel, in eye units
  float fine=smoothstep(.03,.008,px), mid=smoothstep(.1,.035,px);
  bool girl=uShape.w>.5;
  float flip=dFdx(q.x)*dFdy(q.y)-dFdx(q.y)*dFdy(q.x)<0.?-1.:1.;   // mirrored (scale.x = -1): keep the light on its side
  vec3 C=lin(mix(vec3(.5),hue(vK.y),.9));
  // The lids. The middle parts first; the corners stay stuck until it is well open.
  float Oc=clamp(O,0.,1.), seal=1.-smoothstep(0.,.55,O);
  float x=clamp(q.x,-1.,1.), ax=max(1.-x*x,0.), axs=ax+.004;
  float sg=.07*(1.-Oc), pu=.62+1.1*seal, pl=.8+1.1*seal, A=O*uShape.x, B=O*uShape.y;
  float up=lidY(x,A,pu,sg,uShape.z)+uShape.z*(q.x-x), lo=lidY(x,-B,pl,sg,uShape.z)+uShape.z*(q.x-x);
  float dU=up-q.y, dL=q.y-lo;
  float sU=-2.*x*(A*pu*pow(axs,pu-1.)-sg)+uShape.z, sL=-2.*x*(-B*pl*pow(axs,pl-1.)-sg)+uShape.z;
  float pU=dU*inversesqrt(1.+sU*sU), pL=dL*inversesqrt(1.+sL*sL);  // distances square to each lid
  float inX=cov(abs(q.x)-1.,px);
  float inside=cov(-min(pU,pL),px)*inX*smoothstep(.015,.05,O);
  float outD=max(max(-dU,-dL),0.)+max(abs(q.x)-1.,0.)*1.5;
  float yt=q.y-uShape.z*q.x+sg*ax;
  float oU=dU<0.?beyond(-dU,yt,max(A,1e-3),pu,abs(q.x)):0., oL=dL<0.?beyond(-dL,-yt,max(B,1e-3),pl,abs(q.x)):0.;
  vec3 rgb=vec3(0.); float alpha=0.;

  if(outD<(girl?1.1:.66)){
  // The ball.
  float cy=.12*(O*(uShape.x-uShape.y)-.14*(1.-Oc));
  vec2 e=(q-vec2(0.,cy))/1.2; float ee=dot(e,e);
  vec3 n=vec3(e,sqrt(max(1.-ee,0.)));
  vec3 G=vec3(sin(vS.y)*cos(vS.z),sin(vS.z),cos(vS.y)*cos(vS.z));
  float cosT=dot(n,G), sinI=uLook.x/1.2;
  vec3 Tn=normalize(cross(vec3(0.,1.,0.),G)), Bn=cross(G,Tn);
  vec2 a=vec2(dot(n,Tn),dot(n,Bn))/sinI;
  float r=length(a)+step(cosT,0.)*9.;
  float aw=px/(1.2*sinI)*(1.+length(G.xy)*sqrt(ee)/max(n.z,.2));
  // The iris is a shallow bowl under the cornea: deeper layers lag behind as it turns.
  vec2 par=.13*vec2(Tn.z,Bn.z)/max(G.z,.35);
  vec2 ap=a-par, af=a-par*.5*smoothstep(1.,.3,r);
  float rf=length(af); vec2 dir=af/max(rf,1e-3);

  // White of the eye: lid shadow (one hard step, one soft), roundness, veins, pink corners.
  float lidShade=smoothstep(.0,.34*max(O,.35),dU);
  float shW=(girl?.09+.06*ax:.05+.045*ax)*(.5+.5*Oc);
  float shad=cov(shW-pU,px*1.5);
  vec3 scl=lin(vec3(.96,.94,.9))*mix(1.,.88,fine);
  scl*=mix(vec3(.5,.46,.7),vec3(1.),lidShade)*mix(.6,1.,n.z);
  scl*=mix(vec3(.84,.76,.86),vec3(1.),smoothstep(.0,.22,min(pU,pL)));
  float V=uLook.y*uVeins;
  if(V>.01&&px<.07){
    float th=atan(e.y,abs(e.x)), rho=sqrt(ee), side=sign(e.x)*7.3+seed*9.;
    float lim=mix(.66,.1,clamp(V*.5,0.,1.));                    // how far in they have grown
    float wob=vn(vec2(rho*5.,th*2.+side))-.5;
    float reach=smoothstep(lim,lim+.3,rho+.12*wob)*smoothstep(.15,.5,abs(e.x));
    float f=px*7./max(rho,.3);
    float v1=abs(vn(vec2(th*8.+side+wob*1.6,rho*1.5+side))-.5);
    float v2=abs(vn(vec2(th*19.+side*2.+wob*3.4,rho*3.1-side))-.5);
    float vein=ln(v1,.008+.022*reach,f*1.6)*reach;
    vein=max(vein,ln(v2,.006+.016*reach,f*3.8)*reach*smoothstep(lim+.1,lim+.5,rho)*fine*clamp(V,0.,1.));
    scl=mix(scl,lin(vec3(.86,.12,.16)),vein*min(.75*V,.9)*mid*smoothstep(.07,.04,px));
    scl=mix(scl,lin(vec3(.95,.42,.45)),clamp(V-1.2,0.,1.6)*.3*smoothstep(.25,1.,rho));
  }
  scl=mix(scl,lin(vec3(.95,.5,.52)),smoothstep(.72,1.02,abs(q.x))*.7);
  if(!girl){ // the wet pink bead in the inner corner
    float car=cov(length((q-vec2(-1.,uShape.z*-1.+.0))*vec2(1.,1.5))-.13*Oc,px)*mid;
    scl=mix(scl,lin(vec3(.93,.4,.46)),car*.9);
    scl=mix(scl,vec3(1.3),cov(length(q-vec2(-.92,.025-uShape.z))-.016,px)*car*fine);
  }

  // Pupil, as a signed distance in iris radii.
  float dP;
  if(kd<.5) dP=length(ap)-P;
  else if(kd<1.5){ float hh=.3+.67*P, hw=max(P*(.16+.5*P),.035), rr=.5*(hh*hh/hw+hw); dP=sdVesica(ap,rr,rr-hw); }
  else if(kd<2.5) dP=sdBox(ap,vec2(P/.66,P/3.1),min(P*.26,.13));
  else if(kd<3.5) dP=min(length(ap-vec2(-.3,.05)),length(ap-vec2(.3,-.05)))-P*.62;
  else if(kd<4.5){ vec2 k=ap-vec2(0.,P*.35); float t=clamp(-k.y/(P*1.45),0.,1.);
    dP=min(length(k)-P*.62,max(abs(k.x)-P*mix(.2,.52,t),max(k.y,-k.y-P*1.45))); }
  else if(kd<5.5) dP=sdStar4(ap,P*1.75)-P*.06;
  else if(kd<6.5) dP=sdVesica(ap.yx,P*1.6,P*.82);
  else dP=min(length(ap-vec2(0.,.34)),min(length(ap-vec2(-.3,-.17)),length(ap-vec2(.3,-.17))))-P*.5;
  float pupil=cov(dP,aw);

  // Fibres: noise read round a circle, so it has no seam. They stretch as the pupil shrinks.
  float f1=.5,f2=.5,f3=.5, s=clamp((rf-P)/max(1.-P,.1),0.,1.), fa=aw*1.6/max(rf,.12);
  if(mid>0.){
    f1=mix(.5,vn(dir*3.3+seed*3.1+rf*.8),clamp(1.4-fa*3.,0.,1.));
    f2=mix(.5,vn(dir*6.5+seed+vec2(rf*.5,-rf*.3)),clamp(1.4-fa*6.,0.,1.));
    f3=mix(.5,vn(dir*13.+seed*1.7+rf*.4),clamp(1.4-fa*12.,0.,1.));
  }
  float fib=.55*f1+.45*f2;
  float burst=smoothstep(-.008-fa*2.,.008+fa*2.,f1-.24-1.55*s)*mid;        // bright tongues out of the collar
  // dark spikes in from the rim: twenty-two regular teeth, each its own length
  float tri=mix(.5,abs(fract(atan(af.y,af.x)*3.50141+seed)-.5)*2.,clamp(1.5-aw*12.,0.,1.));
  float teeth=smoothstep(-aw*2.5,aw*2.5,r-.95+(.08+.3*f2)*tri*sqrt(tri));
  vec3 ic, C2=lin(mix(vec3(.5),hue(vK.y+.03),.9));
  if(!girl){
    ic=C*mix(.34,1.2,fib);
    ic=mix(ic,C*1.7+vec3(.1,.08,.02),smoothstep(.8,.3,rf)*.45);
    ic=mix(ic,C2*2.3+vec3(.22,.17,.07),burst*.55);
    // fine fibres, drawn as hard radial strokes: dark ones, and a few bright
    ic*=1.-.5*ln(abs(f3-.5),.07,fa*13.+1e-4)*smoothstep(.0,.25,s)*fine;
    ic+=C*.7*ln(abs(f2-.62),.03,fa*6.5+1e-4)*smoothstep(.95,.5,r)*fine;
    ic*=mix(1.,.2,max(teeth*.85,smoothstep(.86,.97,r)));
    ic*=mix(.36,1.,smoothstep(.62,-.15,a.y));
    ic+=C*.9*smoothstep(-.1,-.85,a.y)*smoothstep(1.,.55,r);
    // Light through the cornea pools as a crescent on the side away from the highlight.
    float cres=cov(r-.87,aw)*cov(.965-length(a-vec2(-.25*flip,.26)),aw);
    ic=mix(ic,C2*2.5+vec3(.3,.24,.12),cres*.62);
    ic*=1.-.5*smoothstep(.2,.0,dP)*(1.-pupil);                           // the darker collar
    ic=mix(ic,C2*2.4+vec3(.2),ln(abs(r-.905),.013,aw)*smoothstep(.1,-.5,a.y)*.55*mid);   // rim light inside the lower edge
  } else {
    vec3 lite=C*1.9+vec3(.16,.12,.05), deep=C*.26+lin(vec3(.2,.03,.3));
    ic=mix(lite,C*.95,smoothstep(-.8,-.05,a.y));
    ic=mix(ic,deep,smoothstep(-.05,.85,a.y)*.82);
    ic*=mix(.8,1.14,mix(fib,f3,.35));
    ic=mix(ic,lite,burst*.3*smoothstep(.5,-.2,a.y));
    float cres=cov(r-.87,aw)*cov(.95-length(a-vec2(.03,.36)),aw);         // the bright lower crescent
    ic=mix(ic,C*2.5+vec3(.34,.3,.16),cres*.62);
    ic=mix(ic,ic*.6+lin(vec3(.62,.8,1.))*.75,cov(abs(r-.7)-.075,aw)*smoothstep(.72,.86,dot(a/max(r,.01),vec2(.72*flip,.69)))*.5);  // a cool sky reflex
    ic*=1.-.3*ln(abs(dP-.13),.02,aw)*mid;                                // a ring round the pupil
    ic*=1.-.45*smoothstep(.12,.0,dP)*(1.-pupil);
    float spark=min(length(a-vec2(-.4,-.58)),min(length(a-vec2(-.1,-.74)),length(a-vec2(.24,-.68))));
    ic=mix(ic,vec3(1.3),cov(spark-.03,aw)*mid*.9);
    float lw=mix(.05,.12,smoothstep(-1.,1.,a.y));                        // inked rim, heavier on top
    ic=mix(ic,uInk+C*.05,max(cov(1.-lw-r,aw),teeth*.5)*.92);
  }
  vec3 pc=lin(vec3(.04,.012,.07))+C*.07*smoothstep(.4,-1.,ap.y/max(P,.05))*mid;
  if(kd>5.5&&kd<6.5){ // an eye for a pupil, and it looks about further than its owner does
    vec2 ia=ap-vS.yz*P*.55; float ir=length(ia);
    pc=mix(lin(vec3(.96,.94,.9))*mix(.55,1.,smoothstep(.0,P*.5,-dP)),lin(mix(vec3(.5),hue(vK.y+.5),.9))*1.2,cov(ir-P*.5,aw));
    pc=mix(pc,lin(vec3(.04,.012,.07)),cov(ir-P*.2,aw));
    pc=mix(pc,uInk,cov(dP+.035,aw)*-1.+1.);
  }
  ic=mix(ic,pc,pupil);
  float iris=cov(r-1.,aw);
  vec3 col=mix(scl,ic*mix(vec3(.55,.5,.8),vec3(1.),lidShade*.6+.4),iris);
  col+=C*glow*iris*(1.-pupil)*mix(.25,1.,fib);
  col*=mix(girl?vec3(.5,.43,.7):vec3(.62,.58,.84),vec3(1.),shad);

  float wetK=uWet*mid;
  // Hard highlights that stay put while the iris slides under them.
  vec2 ctr=G.xy*1.2+vec2(0.,cy);
  float hs=uLook.x*max(1.,1.3*px/(.2*uLook.x));
  vec2 hq=q-ctr; hq.x*=flip; vec2 h1=hq-vec2(-.34,.36)*uLook.x; h1=vec2(h1.x*.94+h1.y*.34,h1.y*.94-h1.x*.34)/(vec2(.31,.2)*hs);
  float hw1=px/(.2*hs);
  float hl=cov(length(h1)-1.,hw1);
  hl=max(hl,cov(length(hq-vec2(.36,-.4)*uLook.x)-.12*hs,px)*mid);
  hl=max(hl,cov(length(hq-vec2(-.6,.1)*uLook.x)-.055*hs,px)*mid);
  if(girl) hl=max(hl,cov(length((hq-vec2(.16,-.56)*uLook.x)/vec2(1.7,1.))-.05*hs,px)*mid);
  col=mix(col,vec3(1.45,1.42,1.38),hl*smoothstep(.0,.08,dU));

  if(!girl&&wetK>0.){
    float ang=atan(e.y,-e.x*flip), arc=abs(length(e)-.6)-.016*smoothstep(.0,.2,ang-.3)*smoothstep(.0,.25,1.05-ang);
    col=mix(col,vec3(1.3),cov(arc,px/1.2)*.55*wetK*(1.-iris)*step(.3,ang)*step(ang,1.05));
  }
  // Lid margins: the dark underside of the upper lid, the wet pink shelf of the lower one, a tear line.
  float wet=wetK;
  col=mix(col,lin(vec3(.5,.16,.26)),cov(pU-.022,px)*.7*mid*(girl?.5:1.));
  col=mix(col,lin(vec3(1.,.66,.66)),smoothstep(.055,.0,dL)*.85*(girl?.55:1.));
  float dash=smoothstep(.36,.56,vn(vec2(q.x*5.+seed*3.,1.7)));
  col=mix(col,vec3(1.4),ln(abs(pL-.046),.004+.006*dash,px)*dash*wet*(girl?.6:.9)*smoothstep(1.,.8,abs(q.x)));
  // Wet strands that stretch between the lids as they part, thin, and let go.
  if(vE.y>0.&&O>.02&&O<.62&&px<.04){
    float h=max(up-lo,1e-3), ty=abs(2.*(q.y-lo)/h-1.), st=0.;
    for(int i=0;i<7;i++){
      float fi=float(i), sx=(h11(seed*1.7+fi*3.3)-.5)*1.3, br=.2+.3*h11(seed+fi*5.1);
      float back=smoothstep(br,br+.1,O);
      float w=(.016+.03*h11(fi+seed*3.7))*(.18+.82*pow(ty,2.2))*mix(1.,.4,smoothstep(br*.4,br,O));
      float lean=(h11(seed*2.3+fi)-.5)*.12*(q.y-lo)/h;
      st=max(st,ln(abs(q.x-sx-lean),w,px)*smoothstep(back-.04,back+.04,ty+1e-3)*step(back,.99));
    }
    col=mix(col,lin(vec3(1.,.74,.78))*mix(1.,1.5,smoothstep(.6,1.,st)),st*.9*min(vE.y,1.)*smoothstep(.04,.02,px));
  }
  // A tear: a swollen bright line of water standing on the lower lid.
  float tear=uTear;
  if(tear>.01){
    float tb=tear*(.035+.085*exp(-pow((q.x-.25)/.5,2.)))*smoothstep(1.,.75,abs(q.x));
    float tin=cov(pL-tb,px);
    col=mix(col,col*1.05+vec3(.05,.07,.1),tin*.6);
    col*=1.-.25*ln(abs(pL-tb-.012),.006,px);
    col=mix(col,vec3(1.45),ln(abs(pL-tb),.007+.006*tear,px)*.95*smoothstep(.95,.6,abs(q.x)));
    col=mix(col,vec3(1.45),cov(length((q-vec2(.3,lidY(.3,-B,pl,sg,uShape.z)+tb*.55))/vec2(2.2,1.))-.022*tear,px)*tin);
  }
  rgb=col*inside; alpha=inside;

  // The lids, outside the opening.
  float outP=max(oU,oL);
  if(uLook.z>0.){ // sore, puffy flesh round the opening, and the closed lid as a swelling
    float upR=lidY(x,uShape.x,.62,0.,uShape.z), loR=lidY(x,-uShape.y,.8,0.,uShape.z);
    float cover=smoothstep(.0,.1,upR-q.y)*smoothstep(.0,.06,q.y-loR)*inX*(1.-inside);
    float dome=clamp((q.y-up)/max(upR-up,.02),0.,1.);
    float flesh=smoothstep(.12,.045,outP)*(1.-inside);
    float rim=max(exp(-outD/.13)*.62,max(flesh*.8,cover*.3))*(1.-inside)*uLook.z;
    vec3 rc=mix(uRim,uRim*2.+vec3(.06,.012,.03),flesh*smoothstep(.11,.03,outP));
    rgb=rgb*(1.-rim)+rc*rim; alpha=alpha*(1.-rim)+rim;
    // two folds across the lid as it comes down, wet light on its swell, and a glint riding its edge
    float span=max(upR-up,.02), fold=max(ln(abs(dome-.42-.1*ax),.02,px/span),ln(abs(dome-.74-.06*ax),.014,px/span)*.7);
    float fk=fold*cover*smoothstep(.75,.3,Oc)*smoothstep(.95,.5,abs(q.x))*step(up,q.y)*.4*mid*uLook.z;
    rgb=mix(rgb,uInk,fk); alpha=mix(alpha,1.,fk);
    rgb+=(uRim*1.5+vec3(.1,.08,.1))*cover*smoothstep(.2,.5,dome)*smoothstep(.95,.5,dome)*ax*(1.-Oc)*.5*uLook.z*step(up,q.y);
    rgb+=vec3(.5,.42,.46)*ln(abs(oU-.062),.012,px)*smoothstep(.2,.6,vn(vec2(q.x*5.+seed,3.)))*smoothstep(.9,.5,abs(q.x))*wet*uLook.z*smoothstep(.2,.6,O);
  }
  float line=0., soft=0.; vec3 inkc=uInk;
  if(!girl){
    float taper=smoothstep(1.03,.7,abs(q.x));
    float wU=max(.024+.03*ax,.55*px)*(1.-.25*(1.-Oc))*taper, wL=max(.014+.01*ax,.45*px)*taper*(1.-.6*(1.-Oc));
    line=max(ln(abs(pU+wU*.55),wU,px),ln(abs(pL+wL*.4),wL,px))*cov(abs(q.x)-1.03,px);
    // folds running out of both corners, the crease over the lid and a faint bag under it
    float cx=sign(q.x);
    line=max(line,cov(thorn(vec2(abs(q.x),q.y),vec2(.97,uShape.z*cx-.004),-.3,.13,.014,1.2,1.3),px)*mid);
    soft=ln(abs(dU+.19+.05*ax),.012*smoothstep(.95,.3,abs(q.x)),px)*smoothstep(.3,.7,O)*uLook.w*.5;
    soft=max(soft,ln(abs(dL+.13+.05*ax),.009*smoothstep(.7,.2,abs(q.x)),px)*smoothstep(.3,.7,O)*uLook.w*.3*mid);
  } else {
    // Heavy upper lash band, thickest past the middle, running out into a wing.
    float lash=uShape.w, shut=1.-Oc;
    float tk=(.028+.1*smoothstep(-1.05,.6,q.x))*lash*smoothstep(-1.01,-.7,q.x)*mix(1.,.5,smoothstep(.72,1.,q.x))*(1.+.45*shut);
    tk=max(tk,.6*px);
    float band=dU<0.?cov(oU-tk,px):cov(pU-.014,px)*inX;
    float yb=lidY(.7,A,pu,sg,uShape.z), tb=(.028+.1)*lash*(1.+.45*shut);
    float d=thorn(q,vec2(.7,yb+tb*.4),-.77*Oc-.25*shut,.76,tb*.6,.52,2.4);
    // flicks off the top of the band
    for(int i=0;i<5;i++){
      float fi=float(i), lx=.2+.185*fi, ly=lidY(lx,A,pu,sg,uShape.z)+(.028+.1*smoothstep(-1.05,.6,lx))*lash*.6;
      d=min(d,thorn(q,vec2(lx,ly),.75-.15*fi-.55*shut,.14+.03*fi,.045,1.2,1.));
    }
    for(int i=0;i<3;i++){ // and three small ones under the outer corner
      float fi=float(i), lx=.5+.17*fi, ly=lidY(lx,-B,pl,sg,uShape.z);
      d=min(d,thorn(q,vec2(lx,ly+.006),-.95+.2*fi+.3*shut,.06+.02*fi,.016,1.5,1.));
    }
    float wL=max(.012+.012*smoothstep(-.3,1.,q.x),.4*px);
    line=max(max(band,cov(d,px)),ln(abs(pL+wL*.4),wL,px)*inX*smoothstep(-.45,.35,q.x));
    inkc=mix(uInk,lin(vec3(.42,.1,.12)),smoothstep(.35,1.,-q.x)*.6+smoothstep(1.15,1.6,q.x)*.5);   // warm ends
    soft=ln(abs(oU-tk-.1-.05*ax),.015*smoothstep(-.95,-.4,q.x)*smoothstep(.8,.3,q.x),px)*step(dU,0.)*smoothstep(.3,.7,O)*uLook.w*.6;
    // a little skin shadow over and under the eye, on whatever is behind
    float sh=uShade*(1.-inside)*max(smoothstep(.34,.0,oU-tk)*step(dU,0.),.6*smoothstep(.14,.0,oL)*step(dL,0.))*smoothstep(1.5,.9,abs(q.x));
    rgb=rgb*(1.-sh)+lin(vec3(.62,.3,.42))*sh; alpha=alpha*(1.-sh)+sh;
    if(tear>.6){ // the tear beads over the lid
      float gr=smoothstep(.6,1.,tear);
      vec2 bq=(q-vec2(.3,lidY(.3,-B,pl,sg,uShape.z)-.085*gr))/vec2(.085,.105);
      float bl=length(bq), bw=px/.085, bead=cov(bl-gr,bw);
      float edge=ln(abs(bl-gr+.07),.07,bw)*bead;
      float a1=bead*.4+edge*(.35+.4*smoothstep(.3,-.8,bq.y));
      rgb=rgb*(1.-a1)+mix(vec3(.8,.9,1.)*.9,lin(vec3(.45,.36,.62)),edge)*a1; alpha=alpha*(1.-a1)+a1;
      float sp=max(cov(length((bq-vec2(-.3,.25)*gr)/vec2(1.,1.5))-.2*gr,bw),cov(length(bq-vec2(.32,-.42)*gr)-.1*gr,bw))*bead;
      rgb=mix(rgb,vec3(1.4),sp); alpha=max(alpha,sp);
    }
  }
  rgb=mix(rgb,uInk*.9,soft); alpha=mix(alpha,1.,soft);
  rgb=mix(rgb,inkc,line); alpha=mix(alpha,1.,line);
  }
  // Light spilling out of a lit iris.
  rgb+=C*glow*.5*exp(-length(q*vec2(.85,1.25))*2.1)*smoothstep(.1,.8,O)*smoothstep(2.,1.5,max(abs(q.x),abs(q.y)));
  rgb*=vE.x*uGain; alpha*=vE.x;
  if(alpha<.003&&dot(rgb,vec3(1.))<.003) discard;
  gl_FragColor=vec4(rgb,alpha);
}`;

const quad = new T.PlaneGeometry(2,2);
export const styles = {
  // The ones that open in things.
  thing:{shape:[.66,.42,0,0], look:[.5,1,1,1], ink:0x1a0714, rim:0x7a1230, strands:1},
  // Hers.
  girl:{shape:[.86,.5,.035,1], look:[.66,.12,0,1], ink:0x120818, rim:0x000000, shade:.16},
};

function material(style,defines) {
  const s=styles[style];
  const lin=h=>new T.Color(h).convertSRGBToLinear();
  return new T.ShaderMaterial({
    vertexShader:vertex, fragmentShader:fragment, defines,
    uniforms:{
      uT:{value:0}, uWide:{value:0}, uConstrict:{value:0}, uShut:{value:0}, uSync:{value:0},
      uTarget:{value:new T.Vector3()}, uGain:{value:1},
      uVeins:{value:1}, uTear:{value:0}, uWet:{value:1}, uShade:{value:s.shade??0}, uStrand:{value:s.strands??0},
      uM:{value:new T.Vector4(1,0,0,.4)}, uN:{value:new T.Vector4(0,.05,0,0)}, uExist:{value:1},
      uShape:{value:new T.Vector4(...s.shape)}, uLook:{value:new T.Vector4(...s.look)},
      uInk:{value:lin(s.ink)}, uRim:{value:lin(s.rim)},
    },
    transparent:true, depthWrite:false, premultipliedAlpha:true,
    blending:T.CustomBlending, blendEquation:T.AddEquation, blendSrc:T.OneFactor, blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.OneFactor, blendDstAlpha:T.OneMinusSrcAlphaFactor,
  });
}

// A single directed eye. set({open,gx,gy,pupil,exist,seed,hue,kind,glow} and optionally {veins,tear,wet}).
export function eye(style='thing') {
  const mesh=new T.Mesh(quad,material(style,{}));
  mesh.renderOrder=20;
  const u=mesh.material.uniforms;
  mesh.set=p=>{
    if(p.open!==undefined)u.uM.value.x=p.open;
    if(p.gx!==undefined)u.uM.value.y=p.gx;
    if(p.gy!==undefined)u.uM.value.z=p.gy;
    if(p.pupil!==undefined)u.uM.value.w=p.pupil;
    if(p.seed!==undefined)u.uN.value.x=p.seed;
    if(p.hue!==undefined)u.uN.value.y=p.hue;
    if(p.kind!==undefined)u.uN.value.z=p.kind;
    if(p.glow!==undefined)u.uN.value.w=p.glow;
    if(p.exist!==undefined)u.uExist.value=p.exist;
    if(p.veins!==undefined)u.uVeins.value=p.veins;
    if(p.tear!==undefined)u.uTear.value=p.tear;
    if(p.wet!==undefined)u.uWet.value=p.wet;
    return mesh;
  };
  return mesh;
}

// A crowd. `list` holds {matrix, open, lock, seed, hue, kind, pupil, glow, rest}.
export function crowd(list,style='thing') {
  const mesh=new T.InstancedMesh(quad,material(style,{CROWD:1}),list.length);
  const a=new Float32Array(list.length*4), b=new Float32Array(list.length*4);
  list.forEach((e,i)=>{
    mesh.setMatrixAt(i,e.matrix);
    a.set([e.open,e.lock,e.seed,e.hue],i*4);
    b.set([e.kind??0,e.pupil??.42,e.glow??0,e.rest??1],i*4);
  });
  mesh.geometry=quad.clone();
  mesh.geometry.setAttribute('aA',new T.InstancedBufferAttribute(a,4));
  mesh.geometry.setAttribute('aB',new T.InstancedBufferAttribute(b,4));
  mesh.frustumCulled=false;
  mesh.renderOrder=20;
  mesh.u=mesh.material.uniforms;
  return mesh;
}
