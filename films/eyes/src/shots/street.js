import * as T from 'three';
import {rig,pal} from '../kit/toon.js';
import {crowd,eye} from '../kit/eye.js';
import {girl} from '../kit/girl.js';
import {rng} from '../kit/scatter.js';
import {lib} from '../kit/glsl.js';
import {beats} from '../story.js';

// STREET 20.8–26.8. She sprints down a narrow back street after rain and the
// city opens its eyes just ahead of her. The street runs down -z, the road is
// y=0, the house fronts stand at x = ±2.75 and further out.
//   node render.mjs --shot=street --t=20.8,21.4,22.1,22.7,23.0,23.6,24.0,24.72,25.0,25.2,25.3,25.5,25.9,26.3,26.6,26.77 --scale=.5 --samples=2 --sheet --cols=8 --out=out/street/a
//
// The set is four instanced draws (boxes, tubes, balls, flat cards) painted by
// two shaders, a sky ball and the road. The road is a real mirror: update()
// draws the street once more from under the ground into a small target and the
// road shader smears that picture with its own wetness.

// Shared by every shader here: haze toward the far end, and the coloured light
// the signs throw on whatever is near them (it changes along the street).
const env = `
uniform float uT,uHazeK; uniform vec3 uHaze;
${lib}
float cover(float d,float w){return smoothstep(w,-w,d);}
vec3 wash(vec3 p){
  float k=p.z*.1, a=vn(vec2(k,3.7+step(0.,p.x)*5.)), b=vn(vec2(k*1.6+9.,1.+step(0.,p.x)*8.));
  vec3 c=mix(lin(vec3(1.,.08,.5)),lin(vec3(.05,.8,1.)),smoothstep(.38,.62,a));
  c=mix(c,lin(vec3(1.,.55,.12)),smoothstep(.62,.8,b)*.85);
  float pool=.45+.85*smoothstep(.25,.75,vn(vec2(p.z*.45+p.x*.3,p.y*.4+7.)));
  return c*pool*exp(-max(p.y-3.,0.)/5.)*(.35+.65*smoothstep(-.5,2.,p.y));
}
vec3 hazed(vec3 c,vec3 emit,vec3 W){
  float f=1.-exp(-distance(W,cameraPosition)*uHazeK); f*=mix(1.,.45,smoothstep(9.,36.,W.y));
  return mix(c,uHaze,f)+emit*(1.-f*.6);
}`;

const solidVS = `
attribute vec4 aC,aK; varying vec3 vW,vN,vL,vLN,vS; varying vec4 vC,vK;
void main(){
  mat4 m=modelMatrix*instanceMatrix; vS=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));
  vec4 w=m*vec4(position,1.); vW=w.xyz; vL=position; vLN=normal; vN=normalize(mat3(m)*(normal/(vS*vS))); vC=aC; vK=aK;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
// kind: 0 house front · 1 plain · 2 ribbed panel · 3 fan grille · 4 stripes · 5 light · 6 glass · 7 hazard band
const solidFS = `
${env}
uniform vec3 uAmb,uMoon;
varying vec3 vW,vN,vL,vLN,vS; varying vec4 vC,vK;
void main(){
  vec3 N=normalize(vN), col=vC.rgb, emit=vec3(0.), A=abs(vLN); float seed=vC.a, k=vK.x;
  if(k<.5){
    bool xf=abs(N.x)>.5; float u=xf?vW.z:vW.x, v=vW.y, H=vS.y;
    vec2 tg=vec2(u,v)/mix(vec2(.7,.35),vec2(1.8,.9),step(.5,h11(seed*2.3))); tg.x+=.5*floor(tg.y);
    vec2 tf=abs(fract(tg)-.5); float fw=fwidth(tg.x)+fwidth(tg.y);
    col*=1.-.34*smoothstep(.43,.49,max(tf.x,tf.y))*(1.-smoothstep(.12,.45,fw));
    col*=1.+.3*(h21(floor(tg)+seed*91.)-.5)*(1.-smoothstep(.2,.7,fw));
    float vf=v-3.3, fy=mod(vf,3.), up=step(0.,vf);
    col*=mix(.5,1.2,fbm(vec2(u*.8+seed*7.,v*.16)));
    col*=1.-.5*up*smoothstep(1.6,.1,fy)*smoothstep(.35,.7,fbm(vec2(u*2.6+seed*3.,v*.35)));
    col=mix(col,col*2.1+.003,up*smoothstep(.2,.15,abs(fy-.12))*.8);
    col*=mix(.5,1.,smoothstep(0.,.7,v));
    vec2 pg=vec2(u/.8+seed*3.,v/1.1-.3), pi=floor(pg), pf=fract(pg)-.5; float ph=h21(pi+seed*17.);
    float bill=cover(sdBox(pf-(vec2(h21(pi*1.7),h21(pi*2.3))-.5)*.2,vec2(.3,.36),0.),.02)*step(.62,ph)*step(v,3.1)*step(.4,v);
    col=mix(col,lin(hue(ph*7.)*.5+vec3(.3,.25,.35))*(.5+.5*step(.15,abs(pf.y+.1)))*.5,bill*.8);
    float pb=abs(fract(u/2.6+seed*3.)-.5);                                    // pilasters, a painted dado, a darker top
    col*=1.-.4*up*smoothstep(.07,.05,pb); col=mix(col,col*1.55,up*smoothstep(.025,.0,abs(pb-.09)));
    col=mix(col,col*vec3(.55,.72,1.1),up*step(fy,1.05)*.8*step(.45,h11(seed*4.7)));
    col*=mix(1.,.5,smoothstep(3.,H,v)*.85);
    col=mix(col,col*2.,smoothstep(H-.42,H-.38,v));
    if(xf&&v<3.25&&vK.y<62.5){ // the shops: shutters, lit windows, doorways
      float n=vK.z, lu=(vL.z+.5)*n, ci=min(floor(lu),n-1.), ty=mod(floor(vK.y/pow(4.,ci)+.01),4.), bw=vS.z/n;
      vec2 b=vec2((lu-ci-.5)*bw,v);
      float op=cover(sdBox(b-vec2(0.,1.4),vec2(bw*.5-.35,1.4),0.),.02);
      if(ty<.5){
        vec3 sc=mix(lin(vec3(.36,.38,.72)),mix(lin(vec3(.2,.62,.68)),lin(vec3(.66,.34,.62)),step(.5,h11(seed*3.+ci))),step(.4,h11(seed*7.+ci*2.1)));
        sc*=(.22+.5*smoothstep(.1,.7,abs(fract(v/.14)-.5)*2.))*(.65+.6*fbm(vec2(b.x*1.2+seed*5.,v*.5)));
        col=mix(col,sc,op); col=mix(col,col*.35,cover(abs(v-2.9)-.08,.02)*step(abs(b.x),bw*.5-.3));
      } else if(ty<1.5){
        vec3 lc=mix(lin(vec3(1.,.6,.18)),mix(lin(vec3(.25,.9,1.)),lin(vec3(1.,.28,.6)),step(.5,h11(seed*9.+ci))),step(.55,h11(seed*5.+ci*1.3)));
        float gl=cover(sdBox(b-vec2(0.,1.5),vec2(bw*.5-.55,1.1),0.),.02), fy2=fract(v/.6+.25), id=floor(b.x*3.2+seed*9.)+floor(v/.6+.25)*7.;
        float item=step(fy2,.14+.55*h11(id))*step(.3,h11(id*1.3+seed)), dk=max(max(item*.85,step(fy2,.1)),cover(abs(abs(b.x)-.55)-.035,.01));
        col=mix(col,col*.45,op); col=mix(col,vec3(0.),gl);
        emit=mix(lc*(.9+1.1*smoothstep(.3,2.7,v)),lc*.1,dk)*gl;
      } else if(ty<2.5){
        float dr=cover(sdBox(b-vec2(0.,1.15),vec2(.6,1.15),0.),.02);
        col=mix(col,lin(vec3(.09,.05,.2))*(.6+.8*step(.5,fract(v/.22))*step(v,.66)),dr);
      }
    }
  } else if(k<1.5){
  } else if(k<2.5){
    float q=vS.z>vS.x?vL.z*vS.z:vL.x*vS.x; col*=.55+.75*step(abs(fract(q/.16)-.5),.2); col=mix(col,col*1.9,step(.42,abs(vL.y)));
  } else if(k<3.5){
    vec2 q=vS.x>vS.z?(A.z>.5?vL.xy*vS.xy:vec2(9.,vL.y*vS.y)):(A.x>.5?vL.zy*vS.zy:vec2(9.,vL.y*vS.y)); float fr=vS.y*.4, r=length(q-vec2(-.13,0.));
    col*=.75+.3*step(.5,fract(q.y/.05))*step(fr-.1,q.x);
    col=mix(col,col*.3,step(r,fr)*step(.45,fract(atan(q.y,q.x+.13)*1.6+r*4.))); col=mix(col,col*.2,cover(abs(r-fr-.01)-.02,.01));
  } else if(k<4.5){
    float q=vS.z>vS.x?vL.z*vS.z:vL.x*vS.x; col=mix(col,lin(vec3(.95,.9,.82)),step(.5,fract(q/max(vK.y,.1))));
  } else if(k<5.5){
    float on=1.-.8*smoothstep(vK.z-.15,vK.z+.2,uT);
    float rib=vK.y>.5?(.7+.3*step(.3,abs(fract(vL.y*9.)-.5)*2.))*smoothstep(.5,.4,abs(vL.y))*(.55+.7*smoothstep(-.5,.5,vL.y)):1.;
    emit=col*rib*on; col*=.04;
  } else if(k<6.5){
    col=lin(vec3(.05,.08,.24))+lin(vec3(.4,.7,1.))*.16*smoothstep(.05,0.,abs(fract((vL.x+vL.y)*.9+.2)-.5)-.06);
  } else col=mix(col,lin(vec3(.07,.05,.14)),step(.5,fract(vL.y*vS.y/.4+atan(vL.z,vL.x)/6.2832)));
  float up=smoothstep(.25,.7,N.y), cam=smoothstep(.3,.9,N.z);
  vec3 ws=wash(vW);
  if(k<.5) ws*=.5+.75*smoothstep(.3,.7,vn(vec2((abs(N.x)>.5?vW.z:vW.x)*.33+seed*9.,vW.y*.3)));   // the signs' light lies in patches on a house front
  vec3 cw=min(col,vec3(.26));
  vec3 c=col*(uAmb*(1.+.35*cam)+uMoon*(.12+up*1.7))+ws*(cw*3.6+dot(cw,vec3(.33))*1.8+.004)*(.5+.5*(1.-up));
  if(k<.5) c+=col*uMoon*1.3*smoothstep(3.2,.2,vW.y);   // light off the wet road
  gl_FragColor=vec4(hazed(c,emit,vW),1.);
}`;

const cardVS = `
attribute vec4 aC,aK; varying vec2 vQ,vH; varying vec4 vC,vK; varying vec3 vW;
void main(){
  mat4 m=modelMatrix*instanceMatrix; vec2 s=vec2(length(m[0].xyz),length(m[1].xyz));
  vec4 w=m*vec4(position,1.); vW=w.xyz; vQ=position.xy*s; vH=s*.5; vC=aC; vK=aK;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
// kind: 0 window · 1 halo · 2 round sign · 3 sign panel · 4 neon tube · 5 signal lamp · 6 vending front ·
//       7 headlight · 8 steam · 9 splash ring · 10 splash drops · 11 water film · 12 fan grille · 13 the far tower's face ·
//       14 a manhole that opens like a lens iris · 15 drawn water thrown up from a shoe.   aK = kind, a, the time an eye opens here, b
const cardFS = `
${env}
uniform vec4 uBig; // the far tower: how open, how far the seam has run
varying vec2 vQ,vH; varying vec4 vC,vK; varying vec3 vW;
// Shapes for the signs. Nothing here is a letter.
float glyph(vec2 p,float id){
  float k=floor(h11(id)*6.);
  if(k<1.) return length(p)-.52;
  if(k<2.) return abs(length(p)-.46)-.12;
  if(k<3.) return abs(p.x)+abs(p.y)-.6;
  if(k<4.) return min(sdSeg(p,vec2(-.45,-.5),vec2(-.05,.5)),sdSeg(p,vec2(.05,-.5),vec2(.45,.5)))-.12;
  if(k<5.) return min(min(length(p-vec2(-.48,0.)),length(p)),length(p-vec2(.48,0.)))-.17;
  return max(length(p)-.55,p.y-.05);
}
void main(){
  vec2 q=vQ,h=vH; vec3 L=vC.rgb, rgb=vec3(0.); float a=0., seed=vC.a, kind=vK.x, w=length(fwidth(q))*.7+1e-4;
  float eyed=smoothstep(vK.z-.15,vK.z+.2,uT);
  if(kind<.5){
    vec2 g=h/1.5, u=q/g; float d=sdBox(q,g,0.), fr=cover(d,w), gl=cover(d+.06,w), st=mod(vK.w,10.), lit=vK.y;
    vec3 room=L*mix(.45,1.2,smoothstep(-1.,.8,u.y))*(1.-.3*smoothstep(.4,1.,abs(u.x)));
    if(st<.5){ float op=.2+.55*h11(seed*3.3), cu=smoothstep(op,op+.05,abs(u.x)+.05*sin(u.y*5.+seed*9.));
      room=mix(room,L*.42*(.75+.35*sin(q.x*42.)),cu*.85); }
    else if(st<1.5){ float e=mix(.55,-.5,h11(seed*5.1)); room=mix(room,L*.5*(.7+.4*step(.5,fract(q.y/.07))),step(e,u.y)); }
    else if(st<2.5){ vec2 c=abs(fract(u*vec2(1.5,1.)+.5)-.5)*g/vec2(1.5,1.);
      room=L*(.85+.25*vn(u*2.+seed)); room=mix(room,L*.2,cover(min(c.x,c.y)-.018,w)); }
    else if(st<3.5){ float id=floor(u.x*3.+seed*5.), top=-.95+.75*h11(id+seed*17.)*step(.35,h11(id*1.7+seed));
      room=mix(room,L*.12,cover(u.y-top,.03)); }
    else { float id=floor(u.x*2.5+seed*3.), fx=fract(u.x*2.5+seed*3.)-.5, len=.9-1.3*h11(id+seed*9.);
      room=mix(room,L*.3,cover(max(abs(fx)-.36,len-u.y),.03)); }
    room*=1.+.4*(vn(vec2(uT*3.,seed*31.))-.5)*step(.8,h11(seed*77.));
    vec3 dk=lin(vec3(.06,.09,.26))*(.5+.8*smoothstep(-1.,1.,u.y))+lin(vec3(.3,.6,.95))*.3*cover(abs(fract(u.x*.5+u.y*.35+seed)-.5)-.07,.02);
    vec3 glass=mix(dk,room,lit);
    glass=mix(glass,L*.05+lin(vec3(.22,.02,.18))*.3,eyed*.92);
    // the curtains are drawn across, then part the way the lids behind them part
    vec2 cu=vK.w>9.5?u.yx:u; float shut=smoothstep(vK.z-.85,vK.z-.42,uT), gap=max(1.15*(1.-shut),eyed*.94*pow(max(1.-cu.y*cu.y,0.),.6));
    glass=mix(glass,L*(.52+.17*sin(cu.x*38.+seed*9.))*(1.-.5*smoothstep(.12,0.,abs(cu.x)-gap)),smoothstep(gap,gap+.05,abs(cu.x)));
    vec3 fc=lin(vec3(.34,.33,.62))*(.5+wash(vW)*5.);
    rgb=mix(fc,glass,gl); rgb=mix(rgb,fc*.7,gl*cover(abs(q.x)-.022,w)*step(.5,h11(seed*13.)));
    rgb=mix(rgb,fc*1.7,fr*step(q.y,-g.y+.045));
    a=fr; rgb*=fr; rgb+=L*.09*lit*(1.-eyed*.8)*exp(-max(d,0.)*4.5)*(1.-fr);
  } else if(kind<1.5){
    float r=length(q/h); rgb=L*pow(max(1.-r,0.),2.4)*(vK.w>.5?eyed:1.-.5*eyed);
  } else if(kind<2.5){
    float Rr=min(h.x,h.y)*.94, r=length(q), dsc=cover(r-Rr,w), m=vK.w>.5?vK.w-1.:floor(h11(seed*7.)*3.), sy;
    float pre=smoothstep(vK.z-.62,vK.z-.08,uT), ca=cos(pre*pre*5.), sa=sin(pre*pre*5.); vec2 qs=mat2(ca,-sa,sa,ca)*q;
    if(m<1.) sy=min(abs(r-Rr*mix(.5,.74,pre))-Rr*.07,r-Rr*.2);
    else if(m<2.) sy=abs(abs(qs.x)+abs(qs.y)-Rr*.5)-Rr*.08;
    else { float an=atan(qs.y,qs.x)/6.2832*6.; vec2 pd=r*vec2(cos((fract(an)-.5)*1.0472),sin((fract(an)-.5)*1.0472))-vec2(Rr*.5,0.); sy=min(length(pd)-Rr*.1,r-Rr*.14); }
    sy=mix(sy,min(abs(r-Rr*.4)-Rr*.07,r-Rr*.16),smoothstep(.4,1.,pre));
    vec3 face=mix(L*.3,L*.05,eyed)*(.7+.5*smoothstep(Rr,0.,r));
    if(vK.y>.5){ face=mix(lin(vec3(.75,.3,.7)),lin(vec3(.25,.6,.9)),smoothstep(-Rr,Rr,q.y))*(.5+.3*vn(q*3.))*(1.-.8*eyed); sy=1.; }
    rgb=mix(face,L*1.7+.25,cover(sy,w)*(1.-eyed));
    rgb=mix(rgb,L*1.9+.3,cover(abs(r-Rr*.9)-Rr*.05,w));
    a=dsc; rgb*=dsc; rgb+=L*.3*exp(-max(r-Rr,0.)/Rr*5.)*(1.-dsc);
  } else if(kind<3.5){
    float d=sdBox(q,h*.96,.05), pan=cover(d,w), n=max(vK.w,1.); bool vert=h.y>h.x;
    float al=(vert?q.y/h.y:q.x/h.x)*.5+.5, cs=(vert?h.y:h.x)*2./n, hs=min(cs,2.*(vert?h.x:h.y))*.5;
    vec2 p=vec2(vert?q.x:q.y,(fract(al*n)-.5)*cs)/hs; if(!vert) p=p.yx;
    float pre=smoothstep(vK.z-.62,vK.z-.08,uT), ca=cos(pre*pre*4.), sa=sin(pre*pre*4.);
    float gm=cover(mix(glyph(mat2(ca,-sa,sa,ca)*p,floor(al*n)+seed*37.),min(abs(length(p)-.42)-.1,length(p)-.14),smoothstep(.4,1.,pre)),w/hs), inv=vK.y;
    vec3 bg=mix(L*.14,L*.95,inv)*(.75+.4*al), fg=mix(L*1.9+.35,L*.06,inv);
    bg=mix(bg,L*.05,eyed*.9);
    rgb=mix(bg,fg,gm*(1.-eyed));
    rgb=mix(rgb,L*1.6+.2,cover(abs(d+.045)-.014,w));
    a=pan; rgb*=pan; rgb+=L*.22*exp(-max(d,0.)*5.)*(1.-pan);
  } else if(kind<4.5){
    float m=floor(h11(seed*1.7)*4.), d;
    if(m<1.) d=abs(sdBox(q,h*.72,.1));
    else if(m<2.) d=abs(length(q)-min(h.x,h.y)*.7);
    else if(m<3.){ vec2 p=q; p.y=mod(p.y+h.y,h.y*.5)-h.y*.25; d=max(abs(abs(p.x)*.7-p.y-h.x*.1)*.8,abs(q.x)-h.x*.7); }
    else d=max(abs(q.y-h.y*.5*(abs(fract(q.x/h.x+.25)-.5)*4.-1.))*.6,abs(q.x)-h.x*.8);
    float sp=uT*5., slot=floor(sp), fl=1.-.45*smoothstep(0.,.3,fract(sp))*smoothstep(1.,.7,fract(sp))*step(.6,h11(slot+seed*5.))*step(mod(slot,3.),.5)*step(.55,h11(seed*9.));
    rgb=((L*2.+.5)*cover(d-.02,w)+L*.55*exp(-d*16.))*fl*smoothstep(1.,.75,max(abs(q.x)/h.x,abs(q.y)/h.y));
  } else if(kind<5.5){
    float Rr=min(h.x,h.y), r=length(q)/Rr, on=vK.y*(1.-eyed), lens=cover(r-.78,w/Rr);
    vec3 lc=L*mix(.12,2.6,on)*(.6+.4*step(.5,fract(r*5.)));
    float hood=cover(max(abs(r-.9)-.1,-q.y/Rr-.05),w/Rr);
    rgb=lc*lens; a=lens; rgb=mix(rgb,lin(vec3(.05,.05,.13)),hood); a=max(a,hood);
    rgb+=L*.5*on*exp(-max(r-.78,0.)*3.)*(1.-a);
  } else if(kind<6.5){
    vec2 u=q/h; float pan=cover(sdBox(q,h*.98,.03),w);
    vec3 c=lin(vec3(.2,.45,.9))*.5;
    if(abs(u.x)<.86&&u.y>-.1&&u.y<.9){
      vec2 g=vec2((u.x/.86*.5+.5)*5.,(u.y+.1)*3.), f=fract(g)-.5, id=floor(g);
      c=lin(vec3(.85,.97,1.))*1.5;
      c=mix(c,lin(hue(h21(id+seed*9.))*.85+.15)*.9,cover(sdBox(f-vec2(0.,.12),vec2(.2,.25),.1),.03));
      c=mix(c,lin(vec3(.04,.08,.3)),step(f.y,-.25));
      float btn=cover(length((f-vec2(0.,-.37))*vec2(1.,1.7))-.11,.03);
      c=mix(c,mix(lin(vec3(.2,.9,1.)),lin(vec3(1.,.2,.35)),step(.7,h21(id*3.+seed)))*2.4*(1.-eyed),btn);
    } else {
      c=mix(c,lin(vec3(.03,.05,.2)),cover(sdBox(u-vec2(0.,-.68),vec2(.6,.14),0.),.02));
      c=mix(c,lin(vec3(1.,.8,.3))*2.,cover(sdBox(u-vec2(.6,-.3),vec2(.12,.05),0.),.02));
    }
    rgb=c*pan; a=pan;
  } else if(kind<7.5){
    float Rr=min(h.x,h.y), r=length(q)/Rr, dsc=cover(r-1.,w/Rr);
    vec3 c=mix(lin(vec3(.08,.1,.28)),lin(vec3(.4,.6,.85)),smoothstep(-.6,.8,q.y/Rr))*(.7+.5*step(.5,fract(q.x/Rr*4.)));
    c+=L*vK.y*(1.6-r); c=mix(c,lin(vec3(.78,.84,1.)),cover(abs(r-.92)-.07,w/Rr));
    c=mix(c,c*.12,eyed*step(r,.85));
    rgb=c*dsc; a=dsc;
  } else if(kind<8.5){
    float r=length(q/h), n=fbm(q*1.3+seed*9.+vec2(0.,-uT*.35));
    float al=smoothstep(.95,.25,r+(n-.5)*1.1); al=al*.6+.4*smoothstep(.4,.5,al);
    a=al*vK.y*.6; rgb=(L*(.55+.7*n)+wash(vW)*1.6)*a;
  } else if(kind<9.5){
    float r=length(q/h)+.12*(vn(q*9.+seed*5.)-.5), ag=vK.y, ring=cover(abs(r-(.2+.7*ag))-.045*(1.-ag),.03)*(1.-ag)*(1.-ag)*step(0.,ag)*step(ag,1.);
    rgb=L*ring*.45; a=ring*.15;
  } else if(kind>14.5){
    // Drawn water: a fan of tongues thrown up from a shoe. It leaps, hangs for the hold, then drops.
    float ag=vK.y, sh=1e3;
    if(ag>0.&&ag<1.){
      float grow=1.-pow(1.-min(ag/.13,1.),3.), fall=smoothstep(.42,1.,ag); vec2 o=vec2(0.,-h.y*(1.+.9*fall*fall));
      for(int i=0;i<9;i++){
        float fi=float(i), an=(fi-4.)*.3+(h11(fi+seed*7.)-.5)*.22, len=h.y*(1.05+.85*h11(fi*3.+seed))*grow+1e-3, wd=h.x*.075*(1.-.55*fall)*(.7+.6*h11(fi*5.+seed));
        vec2 dd=vec2(sin(an),cos(an)), l=q-o; float u=dot(l,dd), v=dot(l,vec2(dd.y,-dd.x))-sin(an)*.4*u*u/len, tt=clamp(u/len,0.,1.);
        sh=min(sh,max(abs(v)-wd*pow(sin(3.14159*tt),.7)*(1.15-.5*tt),max(-u,u-len)));
        sh=min(sh,length(vec2(u-len*(1.14+.3*fall),v))-wd*.55);
      }
    }
    float edge=cover(sh,w), fill=cover(sh+.024,w), go=1.-.7*smoothstep(.85,1.,ag);
    vec3 wc=mix(lin(vec3(.2,.62,.95))*.55,lin(vec3(.7,.95,1.))*.8,step(.012,-sh-.05+.06*sin(q.x*9.+q.y*5.)))+wash(vW)*.6;
    a=edge*go*.92; rgb=mix(lin(vec3(.03,.06,.3)),wc,fill)*a;
  } else if(kind>13.5){
    // A manhole cover that opens like the iris of a lens: seven blades turn and draw back.
    float Rr=min(h.x,h.y), r=length(q)/Rr, pw=w/Rr, op=smoothstep(vK.z-.6,vK.z+.3,uT), ap=.03+.69*op;
    float sect=6.2832/7., an=atan(q.y,q.x)+op*1.9, poly=r*cos(mod(an,sect)-sect*.5)-ap;
    float arm=cover(abs(fract(an/sect+(r-ap)*1.4)-.5)*sect*r-.016,pw)*step(0.,poly);
    vec3 mc=lin(vec3(.2,.22,.42))*(.55+.5*step(.5,fract(r*8.)))*(.5+wash(vW)*5.);
    mc=mix(mc,mc*.25,arm); mc=mix(mc,lin(vec3(.5,.55,.85))*(.5+wash(vW)*4.),cover(abs(r-.93)-.05,pw));
    mc+=lin(vec3(1.,.5,.75))*.6*exp(-max(poly,0.)*14.)*op;
    a=cover(-poly,pw)*cover(r-1.,pw); rgb=mc*a;
  } else if(kind>12.5){
    // A wall of windows that parts like lids: everything above the seam is pushed up, everything below pushed down.
    float aE=6.8, O=uBig.x*(1.-vK.y), run=uBig.y*(1.-vK.y); vec2 e=(q-vec2(0.,5.))/aE; float m=max(1.-e.x*e.x,0.);
    float yu=O*.66*pow(m,.62), yl=-O*.42*pow(m,.8);
    float y0=e.y>0.?(e.y-yu)/(1.-yu/1.25):(e.y>-1.4?(e.y-yl)/(1.+yl/1.4):e.y), dE=e.y>0.?e.y-yu:yl-e.y;
    vec2 p=vec2(e.x,y0)*aE, gp=vec2(p.x/2.+.5,(p.y+.4)/3.), id=floor(gp), f=(fract(gp)-.5)*vec2(2.,3.);
    id+=vK.y*floor(seed*90.); float wn=cover(sdBox(f,vec2(.68,.9),0.),.05), lit=step(.42+.12*vK.y,h21(id+7.3)), hh=h21(id*1.7+3.1);
    vec3 wallc=L*lin(vec3(.3,.21,.55))*(.6+.7*fbm(p*.35+3.))*(1.+.6*smoothstep(1.3,1.42,abs(f.y)));
    vec3 wl=mix(lin(vec3(1.,.7,.28)),mix(lin(vec3(.3,.9,1.)),lin(vec3(1.,.35,.65)),step(.5,hh)),step(.62,hh))*(.9+.9*smoothstep(-.9,.9,f.y));
    wl*=1.-.65*step(f.y,-.5+1.1*h21(id*3.3))*step(.5,h21(id*5.1));
    vec3 c=mix(wallc,mix(lin(vec3(.05,.07,.22)),wl*(1.-.5*min(O,1.)),lit),wn);
    c=mix(c,wallc*.5,wn*cover(abs(f.x)-.035,.02));
    float reach=smoothstep(run*1.25+.02,run*1.25-.2,abs(e.x))*step(.001,run);
    c=mix(c,lin(vec3(.03,0.,.05)),cover(dE-.012-.006*m,.005)*reach);
    c+=(lin(vec3(1.,.12,.5))*(1.6*exp(-max(dE,0.)*9.)+.45*exp(-max(dE,0.)*2.4)*min(O,1.))+lin(vec3(1.,.8,.9))*1.5*exp(-max(dE,0.)*40.)*(1.-min(O*3.,1.)))*reach;
    if(dE<0.) c=lin(vec3(.2,.01,.08));
    a=cover(sdBox(q,h,0.),w); rgb=c*a;
  } else if(kind>11.5){
    float Rr=min(h.x,h.y), r=length(q)/Rr, an=atan(q.y,q.x)/6.2832, pw=w/Rr;
    float g=max(cover(abs(fract(r*3.)-.5)-.07,pw*3.),cover(abs(fract(an*6.)-.5)*r*1.05-.035,pw))*step(r,1.);
    g=max(max(g,cover(abs(r-.96)-.06,pw)),cover(r-.13,pw));
    a=g; rgb=lin(vec3(.3,.34,.62))*(.45+wash(vW)*4.)*g;
  } else if(kind>10.5){
    float r=length(q/h)+.2*(vn(vW.xz*2.3+seed*7.)-.5), in_=cover(r-.95,.04), rip=sin((length(q)-uT*.3)*20.)*.5+.5;
    a=in_*.5; rgb=lin(vec3(.06,.07,.34))*a+lin(vec3(.5,.8,1.))*in_*(.045*rip+.1*cover(abs(r-.9)-.03,.03));
    float pre=smoothstep(vK.z-.55,vK.z+.08,uT), rn=length(q/h), rk=mix(1.,.3,pre);
    rgb+=lin(vec3(.7,.95,1.))*.9*sin(3.14159*pre)*in_*max(max(cover(abs(rn-rk)-.04,.03),cover(abs(rn-rk*.6)-.035,.03)),cover(abs(rn-rk*1.5)-.03,.03)*step(rn,.9));
  } else {
    float ag=vK.y, s=0.;
    if(ag>0.&&ag<1.) for(int i=0;i<12;i++){
      float fi=float(i), an=(h11(fi+seed*7.)-.5)*2.4, sp=.5+.8*h11(fi*3.+seed);
      vec2 p=vec2(sin(an)*sp*h.x*ag,-h.y+cos(an)*sp*2.3*h.y*ag-2.*h.y*ag*ag);
      s=max(s,cover(length((q-p)*vec2(1.,.55))-.01-.032*h.x*(1.-ag*.7)*h11(fi*5.+seed),w));
    }
    rgb=L*s; a=s*.7*(1.-ag*.5);
  }
  float f=1.-exp(-distance(vW,cameraPosition)*uHazeK);
  rgb=mix(rgb,uHaze*a,f*.75);
  if(a<.002&&dot(rgb,vec3(1.))<.002) discard;
  gl_FragColor=vec4(rgb,a);
}`;

const NP=14;
const roadFS = `
${env}
uniform sampler2D uRefl; uniform mat4 uReflM; uniform vec4 uPud[${NP}];
varying vec3 vW;
void main(){
  vec2 p=vW.xz; vec3 V=cameraPosition-vW; float d=length(V); V/=d;
  // standing water: along the gutters, in low spots, and where the eyes will be
  float low=vn(p*.42+3.1)*.62+vn(p*1.5+11.)*.38+.1*smoothstep(1.3,2.3,abs(p.x));
  float pud=smoothstep(.6,.64,low)*step(abs(p.x),2.45), drop=0.; vec2 push=vec2(0.);
  for(int i=0;i<${NP};i++){
    vec2 q=(p-uPud[i].xy)/uPud[i].zw; float e=length(q)+.22*(vn(p*2.3+float(i)*7.)-.5);
    pud=max(pud,smoothstep(1.,.93,e));
    float ag=fract(uT*.55+float(i)*.37), rr=length(p-uPud[i].xy-vec2(.2,.3)), rg=sin((rr-ag*1.1)*26.)*exp(-abs(rr-ag*1.1)*5.)*(1.-ag);
    push+=normalize(p-uPud[i].xy+1e-3)*rg; drop+=abs(rg);
  }
  float gr=vn(p*38.)*.5+vn(p*11.)*.5, wear=smoothstep(.3,.62,fbm(p*2.7));
  vec3 asph=lin(vec3(.1,.09,.2))*(.55+.9*gr)*mix(.7,1.15,vn(p*.7+5.));
  float paint=cover(abs(abs(p.x)-2.02)-.055,.01)*wear;
  paint=max(paint,step(abs(p.x),1.9)*step(abs(p.y+39.6),1.3)*step(.5,fract(p.x/.9+.25))*smoothstep(.2,.5,fbm(p*3.3)));
  paint=max(paint,step(abs(p.x),1.9)*cover(abs(p.y+37.6)-.2,.01)*wear);
  paint=max(paint,step(abs(p.x),6.)*step(abs(p.y+68.),1.6)*step(.5,fract(p.x/.9))*.8);
  float mh=length(p-vec2(.95,-26.7)), lid=cover(mh-1.05,.01);
  vec3 base=mix(asph,lin(vec3(.6,.62,.8))*(.5+.5*wear),paint*.85);
  base=mix(base,lin(vec3(.13,.12,.22))*(.6+.6*step(.5,fract(mh*9.))+.5*step(.5,fract(atan(p.y+26.7,p.x-.95)*2.5))),lid);
  base*=mix(1.,.45,smoothstep(2.35,2.5,abs(p.x))*step(-64.,p.y));
  base=base*(vec3(.5,.5,1.)+wash(vec3(p.x,1.2,p.y))*5.)+wash(vec3(p.x,1.2,p.y))*.006;
  // the mirror
  vec4 c=uReflM*vec4(vW,1.); vec2 uv=c.xy/c.w*.5+.5;
  float fade=1./(1.+d*.22), rough=mix(1.,.05,pud)*(1.+paint);
  vec2 n1=vec2(vn(p*9.)-.5,vn(p*9.+41.)-.5), n2=vec2(vn(p*2.1+13.)-.5,vn(p*2.1+57.)-.5);
  vec2 off=(n1*.016+n2*.022)*fade*rough*vec2(.6,1.7)+push*.012*pud*fade;
  float streak=.06*rough+.002, j=h21(gl_FragCoord.xy);
  vec3 r=vec3(0.);
  for(int i=0;i<7;i++){ float s=(float(i)+j)/7.-.5; r+=min(texture2D(uRefl,uv+off+vec2(0.,s*streak)).rgb,vec3(5.)); }
  r/=7.;
  float F=mix(.06,1.,pow(1.-max(V.y,0.),4.)), wet=mix(.62,1.,pud)*(1.-.45*paint);
  vec3 col=base*(1.-F*wet*.85)+r*F*wet*vec3(.86,.9,1.);
  col+=lin(vec3(.35,.6,1.))*.05*pud*(1.-pud)*4.+lin(vec3(.6,.8,1.))*.03*drop*pud;
  gl_FragColor=vec4(hazed(col,vec3(0.),vW),1.);
}`;

const skyFS = `
${env}
uniform vec3 uMoonDir; varying vec3 vDir;
void main(){
  vec3 d=normalize(vDir);
  vec3 c=mix(lin(vec3(.8,.24,.74)),lin(vec3(.2,.24,.8)),smoothstep(-.02,.3,d.y));
  c=mix(c,lin(vec3(.07,.1,.46)),smoothstep(.25,.85,d.y));
  float ang=acos(clamp(dot(d,uMoonDir),-1.,1.)), R=.047;
  vec2 q=d.xz/(d.y+.3)*vec2(.7,2.6)+vec2(uT*.006,0.); float f=fbm(q*1.1)+.2*vn(q*4.);
  float body=smoothstep(.63,.65,f), lip=smoothstep(.74,.76,f), glow=exp(-ang*4.5);
  vec2 sg=d.xy/(d.z-1.2)*150.; float star=step(.985,h21(floor(sg)))*smoothstep(.22,.08,length(fract(sg)-.5))*(1.-body);
  c+=vec3(.7,.9,1.)*star*.7;
  c+=lin(vec3(.4,.8,1.))*(glow*.16+exp(-ang*13.)*.3);
  c=mix(c,mix(lin(vec3(.3,.2,.66)),lin(vec3(.35,.6,1.)),glow),body*.8);
  c=mix(c,mix(lin(vec3(.5,.3,.82)),lin(vec3(.75,.95,1.)),glow),lip*.85);
  vec3 up=normalize(cross(cross(uMoonDir,vec3(0.,1.,0.)),uMoonDir)), rt=cross(up,uMoonDir);
  vec2 m=vec2(dot(d,rt),dot(d,up))/R;
  vec3 moon=lin(vec3(.8,.97,1.))*1.25*(1.-.16*smoothstep(.45,.6,vn(m*1.6+4.))-.1*smoothstep(.5,.62,vn(m*3.7+9.)));
  c=mix(c,moon,smoothstep(R+.0015,R-.0015,ang)*(1.-.35*body));
  gl_FragColor=vec4(c,1.);
}`;

export async function build(ctx) {
  const root=new T.Group(), R=rng(2046), rr=(a,b)=>a+(b-a)*R(), pick=a=>a[Math.floor(R()*a.length)];
  const V=(x,y,z)=>new T.Vector3(x,y,z), UP=V(0,1,0), PI=Math.PI;
  const C=(h,k=1)=>(h.isColor?h.clone():new T.Color(h).convertSRGBToLinear()).multiplyScalar(k);
  const clamp01=x=>Math.min(1,Math.max(0,x)), sm=(a,b,x)=>{const k=clamp01((x-a)/(b-a));return k*k*(3-2*k);};

  // ---- the clock of the run: where she is, and how far ahead of her the eyes are opening
  // One cycle of her sprint covers STRIDE of ground, so her phase is read off the distance run and her feet hold the road.
  const t0=20.8, tL=beats.streetLock, tS=tL-.4, STRIDE=1.73, SPEED=2.5*STRIDE, Z0=-13.02, TB=24.6;
  const zRun=t=>{ const u=Math.min((t-tS)/(tL-tS),1); return Z0+(t<tS?-SPEED*(t-t0):-SPEED*(tS-t0)-SPEED*(tL-tS)*(u-.375*u*u)); };
  const whenAt=z=>{ let a=t0,b=tL; for(let i=0;i<24;i++){const m=(a+b)/2; if(zRun(m)>z) a=m; else b=m;} return b; }; // when she is at z
  const phase=t=>.44+(Z0-zRun(Math.min(t,tS+.06)))/STRIDE; // her left foot lands as the brake begins, and stays planted
  const front=t=>zRun(t)-6-42*clamp01((t-beats.streetWave)/(beats.streetWaveEnd-beats.streetWave))**3;
  const openAt=(z,y=0)=>{
    let a=beats.streetWave, b=beats.streetWaveEnd;
    if(z>=front(a)) return a;
    for(let i=0;i<24;i++){const m=(a+b)/2; if(front(m)>z) a=m; else b=m;}
    return Math.min(b+Math.max(y-5,0)*.006,beats.streetWaveEnd);
  };

  const U={uT:{value:0},uHaze:{value:C(0x8a2f86)},uHazeK:{value:.017},uAmb:{value:new T.Color(.5,.5,1.05)},uMoon:{value:new T.Color(.2,.45,.62)},uBig:{value:new T.Vector4()}};

  // ---- instance lists
  let base=null;
  const boxes=[],cyls=[],orbs=[],cards=[],eyes=[],films=[];
  const mat=(x,y,z,sx,sy,sz,ry=0,rx=0,rz=0)=>{
    const m=new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz));
    return base?m.premultiply(base):m;
  };
  const put=(L,m,c,k=1,p=[0,0,0])=>L.push({m,c:C(c),k,p,seed:R()});
  const box=(x,y,z,w,h,d,c,k,o={})=>put(boxes,mat(x,y,z,w,h,d,o.ry,o.rx,o.rz),c,k,o.p);
  const cyl=(x,y,z,dia,len,c,k,o={})=>put(cyls,mat(x,y,z,dia,len,o.d2??dia,o.ry,o.rx,o.rz),c,k,o.p);
  const orb=(x,y,z,w,h,d,c,k,o={})=>put(orbs,mat(x,y,z,w,h,d,o.ry,o.rx,o.rz),c,k,o.p);
  const card=(x,y,z,w,h,c,k,o={})=>put(cards,mat(x,y,z,w,h,1,o.ry,o.rx,o.rz),c,k,o.p);
  const seg=(a,b,dia,c)=>{
    const d=b.clone().sub(a), m=new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(UP,d.clone().normalize()),V(dia,d.length(),dia));
    put(cyls,base?m.premultiply(base):m,c,1);
  };
  const WIRE=0x15103a, DARK=0x1c1746;
  const wire=(a,b,sag,dia=.03,n=8)=>{ let p=a; for(let i=1;i<=n;i++){ const t=i/n, q=a.clone().lerp(b,t); q.y-=sag*4*t*(1-t); seg(p,q,dia,WIRE); p=q; } };
  // A group: parts given in its own space. f gets a function turning a local point into a world one.
  const grp=(x,z,ry,f)=>{ base=new T.Matrix4().compose(V(x,0,z),new T.Quaternion().setFromEuler(new T.Euler(0,ry,0)),V(1,1,1)); const b=base; f(p=>p.applyMatrix4(b),V(0,0,1).transformDirection(b)); base=null; };

  // ---- eyes. w is the width between the corners; h stretches it (walls and puddles are seen edge-on, so their eyes are drawn long).
  const HUES=[.0,.96,.08,.52,.83,.33,.58,.14,.45,.9];
  const eyeAdd=(p,n,w,{h=w,roll=0,open,hue,glow,kind,pupil,rest,lock}={})=>{
    const Z=n.clone().normalize(), X=new T.Vector3().crossVectors(UP,Z); if(X.lengthSq()<1e-4) X.set(1,0,0); X.normalize();
    const Y=new T.Vector3().crossVectors(Z,X), k=R();
    const m=new T.Matrix4().makeBasis(X,Y,Z).multiply(new T.Matrix4().makeRotationZ(roll)).scale(V(w,h,1)).setPosition(p.x+Z.x*.03,p.y+Z.y*.03,p.z+Z.z*.03);
    eyes.push({matrix:m,open:open??openAt(p.z,p.y)+R()*.1,lock:lock??tL+R()*.05,seed:R()*60,hue:hue??(pick(HUES)+(R()-.5)*.04),
      kind:kind??(k<.12?1:k<.2?2:k<.26?3:k<.29?4:k<.32?5:k<.35?7:0),pupil:pupil??(.34+.14*R()),glow:glow??(.5+.9*R()),rest:rest??(.82+.28*R())});
  };
  const FAR=-19.5; // nothing opens nearer the start than this: the wave begins ahead of her

  // ---- houses
  const WALLS=[0x3b3478,0x4a3a8c,0x2f3f7d,0x503a80,0x35506e,0x5b3a70,0x6a4a86,0x2d4a8a,0x7a4a7c];
  const LIT=[0xffb347,0xffb347,0xffd9a0,0xff9a3c,0x55e6ff,0xff5fa8,0x7dffcf,0xb79bff];
  const NEON=[0xff2d95,0xff2d95,0x2de2ff,0x2de2ff,0xff9d2e,0xb04dff,0x3dffb0,0xff4d5a];
  const AWN=[0xc2185b,0x0fa3b1,0xffb347,0xd61f3c,0x6a4ad0];
  const blade=(s,x0,y,z,col,k,sc=1,at,kd)=>{
    const op=at??(z<FAR?openAt(z,y):1e9);
    if(k<.45){ // a tall panel of shapes
      const sw=rr(.75,1.05)*sc, n=sc<1?2:2+Math.floor(R()*3), sh=sw*1.08*n, x=x0-s*(.3+sw/2);
      box(x,y,z,sw+.1,sh+.1,.16,DARK); box(x0-s*.15,y+sh/2-.25,z,.34,.07,.07,DARK); box(x0-s*.15,y-sh/2+.25,z,.34,.07,.07,DARK);
      card(x,y,z+.09,sw,sh,C(col,1.1),3,{p:[R()<.35?1:0,op,n]});
      if(z<FAR) for(let j=0;j<n;j++) eyeAdd(V(x,y+sh/2-(j+.5)*sh/n,z+.09),V(0,0,1),sw*.84,{open:op+j*.05+R()*.05});
    } else if(k<.8){ // a round one
      const r=rr(.5,.85)*sc, x=x0-s*(.25+r);
      cyl(x,y,z,2*r+.12,.16,DARK,1,{rx:PI/2}); box(x0-s*.14,y,z,.34,.08,.08,DARK);
      card(x,y,z+.09,2*r,2*r,C(col,1.1),2,{p:[0,op,0]});
      if(z<FAR) eyeAdd(V(x,y,z+.09),V(0,0,1),r*1.55,{open:op,kind:kd});
    } else { // bare tubes on a frame
      const sw=rr(.8,1.2)*sc, sh=rr(1.2,2.6)*sc, x=x0-s*(.3+sw/2);
      box(x,y+sh/2,z,sw,.05,.05,DARK); box(x,y-sh/2,z,sw,.05,.05,DARK); box(x0-s*.15,y,z,.3,.06,.06,DARK);
      card(x,y,z+.03,sw*1.3,sh*1.25,C(col,1),4);
    }
    card(x0-s*.04,y,z,4.2*sc,4.2*sc,C(col,.3),1,{ry:-s*PI/2}); // its light on the wall
  };
  const building=(s,x0,z1,w,h,dp)=>{
    const zc=z1-w/2, wallC=pick(WALLS), n=Math.max(1,Math.min(3,Math.round(w/3))), bw=w/n;
    const types=[...Array(n)].map(()=>{const k=R();return k<.42?0:k<.8?1:2;});
    box(x0+s*dp/2,h/2,zc,dp,h,w,wallC,0,{p:[types.reduce((a,t,i)=>a+t*4**i,0),n,0]});
    box(x0+s*dp/2,h+.1,zc,dp+.26,.22,w+.12,C(wallC,1.6));
    // windows, in the regular grid a real block has
    const ww=rr(1.6,2.4), wh=rr(1.75,2.1), nF=Math.floor((h-3.9)/3), nc=Math.max(1,Math.round(w/(ww+1.1))), mood=pick(LIT);
    box(x0-s*.15,3.24,zc,.36,.12,w,C(wallC,1.4));
    for(let f=1;f<=nF;f++) box(x0-s*.09,3.3+3*f,zc,.2,.14,w,C(wallC,1.5));
    for(let f=0;f<nF;f++) for(let c=0;c<nc;c++){
      const y=3.4+3*f+1.6, z=z1-(c+.5)*w/nc, lit=R()<.6, col=R()<.6?mood:pick(LIT), op=lit&&z<FAR&&f<2?openAt(z,y)+R()*.12:1e9;
      card(x0-s*.03,y,z,ww*1.5,wh*1.5,C(col,lit?rr(1.1,2):1),0,{ry:-s*PI/2,p:[lit?1:0,op,Math.floor(R()*5)]});
      if(op<1e8) eyeAdd(V(x0-s*.03,y,z),V(-s,0,0),wh*.98,{h:ww*1.72,roll:PI/2,open:op,kind:0});
      box(x0-s*.15,y+wh/2+.13,z,.32,.08,ww+.3,C(wallC,1.7)); box(x0-s*.09,y-wh/2-.08,z,.2,.07,ww+.2,C(wallC,1.5));
      if(!lit&&R()<.5){ // a balcony with washing
        box(x0-s*.5,y-wh/2-.3,z,1,.1,ww+.9,C(wallC,1.5)); box(x0-s*.98,y-wh/2+.2,z,.05,.9,ww+.9,pick([0x6a78c8,0x8a5ab0,0x4a9ab0]),2);
        if(R()<.7) for(let i=0;i<3;i++) box(x0-s*1.06,y-wh/2+.1-rr(0,.15),z+(i-1)*.55+rr(-.1,.1),.03,rr(.4,.75),.42,pick([0xff5fa8,0x55e6ff,0xf3ead8,0xffb347,0x7dffcf]));
      }
      if(R()<.26&&c<nc-1&&f<2){ // a big condenser on a bracket, its fan toward us
        const az=z-ww/2-.5, ay=y-.2, ax=x0-s*.9, fop=az<FAR?openAt(az,ay)+R()*.12:1e9;
        box(ax,ay,az,1.56,1.04,.4,0xa9b4e0,3); box(x0-s*.5,ay-.57,az,1,.06,.34,DARK); box(x0-s*.5,ay+.2,az-.1,1,.05,.05,DARK);
        if(az<FAR){ eyeAdd(V(ax-.13,ay,az+.2),V(0,0,1),.84,{h:1.26,open:fop,glow:1.2});
          films.push({m:mat(ax-.13,ay,az+.24,.94,.94,1),c:C(0xffffff),k:12,p:[0,0,0],seed:R()}); }
      }
      if(!lit&&R()<.3) box(x0-s*.07,y,z,.1,wh,ww,pick([0x7a80c0,0x5aa0b0,0xa070b0]),2); // a shutter pulled down
    }
    for(let i=0,np=1+Math.floor(R()*2);i<np;i++) cyl(x0-s*.08,h/2,z1-(i?w-rr(.15,.4):rr(.15,.4)),.11,h,C(wallC,.6));
    // fins, conduits and meter boxes: things that stand out from the wall and catch the light
    box(x0-s*.17,(h+3.3)/2,z1-w+.12,.36,h-3.3,.2,C(wallC,1.4));
    if(w>5.2) box(x0-s*.13,(h+3.3)/2,zc+rr(-.4,.4),.28,h-3.3,.16,C(wallC,1.3));
    for(let i=0;i<2;i++) box(x0-s*.05,rr(4,h-.8),zc,.07,.07,w*rr(.5,.95),C(wallC,.5));
    if(R()<.7){ const mz=z1-rr(.6,w-.6), my=rr(3.7,4.6); box(x0-s*.12,my,mz,.22,.5,.4,0x9aa4d8,2); cyl(x0-s*.1,my-1.2,mz,.05,1.9,C(wallC,.5)); }
    // the shop floor
    types.forEach((ty,i)=>{
      const z=zc-w/2+(i+.5)*bw, col=pick(NEON);
      if(ty===0&&z<FAR&&R()<.75) eyeAdd(V(x0-s*.02,1.42,z),V(-s,0,0),bw-1,{h:(bw-1)*1.45});
      if(ty===1){
        if(R()<.6) box(x0-s*.56,2.98,z,1.2,.07,bw*.86,pick(AWN),4,{rz:s*.36,p:[.42,0,0]});
        else { box(x0-s*.12,3.5,z,.22,.66,bw*.82,DARK); card(x0-s*.24,3.5,z,bw*.8,.6,C(col,1.1),3,{ry:-s*PI/2,p:[R()<.5?1:0,1e9,Math.max(2,Math.round(bw*.8/.62))]}); }
      }
      if(ty===2){ const gop=z<FAR?openAt(z,2.7)+R()*.1:1e9; // a globe lamp over the door
        orb(x0-s*.36,2.72,z,.38,.38,.38,C(0xffc060,2),5,{p:[0,gop,0]}); box(x0-s*.1,2.95,z,.3,.05,.05,DARK); card(x0-s*.36,2.72,z+.02,1.9,1.9,C(0xffb347,.36),1,{p:[0,gop,0]});
        if(z<FAR) eyeAdd(V(x0-s*.36,2.72,z+.2),V(0,0,1),.34,{h:.42,open:gop,glow:1.2}); }
      if(R()<.55) box(x0-s*.07,3.3,z,.06,.06,bw*.9,C(col,1.8),5,{p:[0,1e9,0]}); // a tube of light along the shop top
      if(R()<.5) blade(s,x0,rr(2.75,3.1),z+rr(-.8,.8),pick(NEON),R()*.8,.5);
      if(R()<.6){ const mz=z+bw/2-rr(.1,.3); box(x0-s*.09,rr(1.3,1.9),mz,.17,.5,.36,0x9aa4d8); box(x0-s*.05,3.4,mz,.05,3.6,.05,C(wallC,.5)); }
    });
    for(let i=0,ns=R()<.9?1+Math.floor(R()*2.4):0;i<ns;i++) blade(s,x0,rr(3.7,Math.min(h-1.6,9.5)),z1-rr(.7,w-.7),pick(NEON),R());
    if(R()<.3) box(x0-s*.06,rr(4,h*.6),z1-.05,.07,rr(3,6),.07,C(pick(NEON),1.7),5,{p:[0,1e9,0]}); // a tube up the corner
    // the roof against the sky: tanks, aerials, a hoarding
    if(h>8&&R()<.5){ const tx=x0+s*rr(1.2,2.6), tz=zc+rr(-1,1); cyl(tx,h+1.55,tz,1.5,1.4,0x4a5a9a,2); cyl(tx,h+2.3,tz,1.6,.12,0x6a78c8);
      [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>cyl(tx+a*.5,h+.5,tz+b*.5,.07,.9,DARK)); }
    if(R()<.65){ const ax=x0+s*rr(.3,1.6), az=zc+rr(-w/3,w/3), ah=rr(2,4.5); cyl(ax,h+ah/2,az,.05,ah,WIRE);
      [.55,.75,.92].forEach(k=>box(ax,h+ah*k,az,rr(.6,1.3),.03,.03,WIRE)); }
    if(h>8&&R()<.28){ const bx=x0+s*.9, by=h+1.9, bz=zc, col=pick(NEON), op=bz<FAR?openAt(bz,by):1e9;
      box(bx,by,bz,3.3,1.9,.14,DARK,1,{ry:-s*.35}); [-1.2,1.2].forEach(k=>cyl(bx+k,h+.5,bz-.2,.06,1.1,DARK));
      card(bx-s*.03,by,bz+.09,3.1,1.7,C(col,1.1),3,{ry:-s*.35,p:[R()<.5?1:0,op,4]});
      if(bz<FAR) eyeAdd(V(bx-s*.03,by,bz+.1),V(-s*.34,0,.94),2.4,{open:op}); }
    return {x0,zc,w,h};
  };
  blade(-1,-2.7,3.35,-22.6,0x2de2ff,.6,1.15,beats.streetWave,4);
  // Where a house stands forward of its neighbour, the strip of end wall faces us: a tall sign there, and a tall eye.
  const gable=(s,x0,px,z,h)=>{
    const dw=Math.min(Math.abs(px)-Math.abs(x0),1), len=Math.min(h-4.3,rr(3.2,4.8)), xc=s*(Math.abs(x0)+dw/2+.02), yc=3.8+len/2+rr(0,Math.max(h-4.6-len,0)*.5);
    const op=openAt(z,yc)+R()*.1;
    card(xc,yc,z+.03,dw*.92,len*1.08,C(pick(NEON),1.1),3,{p:[0,op,Math.max(2,Math.round(len/dw))]});
    eyeAdd(V(xc,yc,z+.05),V(0,0,1),len,{h:dw*.86/.54,roll:PI/2,open:op,kind:0,glow:1.1});
  };
  const endwall=(s,x0,z,h,ph)=>{
    const ax=Math.abs(x0), y0=Math.max(ph+.8,4.4), rows=Math.floor((h-1.2-y0)/2.6)+1, mood=pick(LIT);
    box(s*(ax+2.6),y0-.12,z+.06,4.8,.14,.14,0x7060b8); cyl(s*(ax+.35),(h+y0)/2,z+.1,.12,h-y0,0x2a2460);
    for(let r=0;r<rows;r++) for(let c=0;c<2;c++){
      const x=s*(ax+1.5+c*2.35), y=y0+.95+r*2.6, lit=R()<.8, op=lit?openAt(z,y)+R()*.15:1e9;
      card(x,y,z+.04,1.9*1.5,1.25*1.5,C(R()<.6?mood:pick(LIT),lit?rr(1.2,2):1),0,{p:[lit?1:0,op,Math.floor(R()*5)+10]});
      box(x,y-.72,z+.1,2.1,.08,.2,0x7060b8);
      if(lit) eyeAdd(V(x,y,z+.06),V(0,0,1),1.84,{h:2.05,open:op});
    }
  };
  for(const s of [-1,1]){
    let z=-4, px=null, ph=null;
    while(z>-64){
      const w=Math.max(Math.min(rr(4.2,8),z+64),3.4), low=z-w<-46, h=low?rr(6.4,7.4):rr(8.5,15.5)*(R()<.22?1.4:1), x0=s*(2.75+rr(0,.9));
      building(s,x0,z,w,h,rr(6,9));
      if(px!==null&&Math.abs(px)-Math.abs(x0)>.3&&z<FAR+2) gable(s,x0,px,z,h);
      if(ph!==null&&h-ph>2.6&&z<FAR+2) endwall(s,x0,z,h,ph);
      px=x0; ph=h; z-=w+(R()<.14?rr(.5,1):0);
    }
    box(s*3.25,.05,-25.5,1.7,.1,77,0x4a4a86); // the footway
  }

  // ---- the far end: a tower that faces straight down the street, and the city behind it
  // Its whole face is a pair of lids: one card paints the windows and pulls them apart, the eye sits in the gap.
  box(0,13.5,-81,16,27,14,0x40307e,0,{p:[63,1,0]}); box(0,27.1,-81,16.3,.3,14.2,0x7060b8);
  card(0,13.5,-73.96,16,27,C(0xffffff),13); card(0,18.5,-73.5,46,36,C(0xff2d95,.42),1,{p:[0,TB+.12,1]});
  const big=eye('thing'); big.position.set(0,18.5,-73.9); big.scale.set(13.6,13.6,1); big.renderOrder=21; root.add(big);
  big.set({seed:7.3,hue:.95,kind:6,glow:.7,wet:1,open:0,exist:0});
  [[-13.5,21,11,0xe0c8ff],[13.5,17,11,0xc8d8ff],[-25,25,12,0xd8c0f0],[25,30,12,0xc0c8ff]].forEach(([x,h,w,tint])=>{
    box(x,h/2,-80,w,h,12,pick(WALLS),0,{p:[63,1,0]}); box(x,h+.12,-80,w+.3,.3,12.2,0x7060b8);
    card(x,h/2,-73.96,w,h,C(tint),13,{p:[1,0,0]});
  });
  for(let i=0;i<7;i++){ // the skyline, with a red lamp on every top
    const x=rr(-30,30), h=Math.abs(x)<13?rr(28,38):rr(36,62), w=rr(7,12), z=rr(-135,-100);
    box(x,h/2,z,w,h,w,pick(WALLS),0,{p:[63,1,0]}); orb(x,h+.6,z+w/2,.9,.9,.9,C(0xff3048,2.5),5,{p:[0,1e9,0]});
    for(let f=1;f<Math.floor(h/3.4);f++) for(let c=0;c<4;c++) if(R()<.4){
      const wx=x-w/2+(c+.5)*w/4, y=3.4*f+2, op=Math.min(24.3+R()*.2,24.5);
      card(wx,y,z+w/2+.03,2.1,1.8,C(pick(LIT),1.6),0,{p:[1,op,Math.floor(R()*5)]}); eyeAdd(V(wx,y,z+w/2+.05),V(0,0,1),1.5,{open:op});
    }
  }

  // ---- poles, wires, the transformer
  const pole=(s,z,trans,lamp=true)=>{
    const x=s*2.42;
    cyl(x,4.75,z,.26,9.5,0x5a5f9a); cyl(x,.8,z,.3,1.1,0xf2c230,7);
    [8.9,8.2].forEach((y,i)=>{ box(x,y,z,1.9-i*.4,.09,.09,0x3a4078); [-1,0,1].forEach(k=>cyl(x+k*(.8-i*.18),y+.12,z,.09,.16,0xcfd6ff)); });
    if(trans){ box(x-s*.08,6.55,z,.95,.08,.8,DARK); [-.32,.32].forEach(dz=>{ cyl(x-s*.12,7.05,z+dz,.52,.86,0x7a86c8); cyl(x-s*.12,7.54,z+dz,.2,.14,0xcfd6ff); cyl(x-s*.12,6.95,z+dz,.56,.07,0x39406e); }); }
    if(lamp){ box(x-s*.75,5.6,z,1.5,.06,.06,DARK); box(x-s*1.5,5.5,z,.6,.1,.26,C(0xbfe6ff,2.6),5,{p:[0,1e9,0]});
      card(x-s*1.5,5.42,z+.03,2.6,2.6,C(0x9fdcff,.5),1); }
  };
  const poles=[[1,-9],[-1,-20],[1,-30.6],[1,-50],[1,-66]];
  poles.forEach(([s,z],i)=>pole(s,z,i===1||i===2,i<2));
  for(let i=0;i<poles.length-1;i++){
    const [sa,za]=poles[i],[sb,zb]=poles[i+1], xa=sa*2.42, xb=sb*2.42;
    [-1,0,1].forEach(k=>wire(V(xa+k*.8,9.05,za),V(xb+k*.8,9.05,zb),rr(.35,.75)));
    [-1,1].forEach(k=>wire(V(xa+k*.55,8.35,za),V(xb+k*.55,8.35,zb),rr(.4,.85)));
    wire(V(xa,7.3,za),V(xb,7.3,zb),rr(.5,.9),.065); wire(V(xa,6.75,za),V(xb,6.75,zb),rr(.6,1),.045);
  }
  poles.forEach(([s,z])=>{ for(let i=0;i<7;i++){ const q=z<-40?s:R()<.5?-1:1; wire(V(s*2.42,rr(6.5,8.9),z),V(q*rr(2.8,3.4),rr(4,10),z+rr(-11,11)),rr(.2,.6),.024); } });
  for(let i=0;i<14;i++){ const z=rr(-44,-6); wire(V(-rr(2.8,3.3),rr(4.5,11),z+rr(-2,2)),V(rr(2.8,3.3),rr(4.5,11),z+rr(-2,2)),rr(.2,.7),.022); }
  // Two wires and the gap between them: an eye the width of the street.
  [[-24,7.4,.5,7],[-30.5,8,.52,5]].forEach(([z,y,hu,kd])=>{
    wire(V(-3,y,z),V(3,y,z),.06,.035,12); wire(V(-3,y,z),V(3,y,z),1.5,.035,12);
    eyeAdd(V(0,y-.74,z),V(0,-.12,1),3.9,{h:2.6,hue:hu,glow:.9,rest:.95,kind:kd,pupil:.46});
  });

  // ---- lanterns
  const lantern=(x,y,z,col,size=.46)=>{
    const op=z<FAR?openAt(z,y)+R()*.08:1e9;
    orb(x,y,z,size,size*1.14,size,C(col,1.5),5,{p:[1,op,0]});
    cyl(x,y+size*.6,z,size*.36,.06,DARK); cyl(x,y-size*.6,z,size*.32,.06,DARK); box(x,y-size*.92,z,.025,.26,.025,0xffc060);
    card(x,y,z+.05,size*3.6,size*3.6,C(col,.32),1,{p:[0,op,0]});
    if(z<FAR) eyeAdd(V(x,y,z+size*.5),V(0,0,1),size*.9,{open:op,glow:1.2,lock:op+.35});
  };
  [[-21.6,4.3,5,[0xff4a2a,0xff7a2a]],[-27.5,4.5,6,[0xff3d6b,0xff5a2a]],[-56,5.2,5,[0xff4a2a,0xffa02a]]].forEach(([z,y,n,cols])=>{
    wire(V(-3,y+.55,z),V(3,y+.55,z),.8,.028,10);
    for(let i=0;i<n;i++){ const t=(i+.5)/n; lantern(-3+6*t,y+.55-.8*4*t*(1-t)-.44,z,cols[i%2]); }
  });
  [[-2.32,-23.5],[2.3,-44]].forEach(([x,z])=>[2.15,2.72,3.29].forEach(y=>lantern(x,y,z,0xff3d3d,.42)));

  // ---- two big signs close beside her path; the camera glances at each as it opens, and each follows her past
  [[-1,-25.5,22.65,0x3dffb0,7,.36,3],[1,-29.5,23.45,0xff9d2e,3,.08,2]].forEach(([s,z,at,col,kd,hu,mark])=>{
    const r=1.2, x=s*1.95, y=3.55, ry=-s*.55, n=V(Math.sin(ry),0,Math.cos(ry));
    cyl(x-n.x*.1,y,z-n.z*.1,2*r+.18,.18,DARK,1,{rx:PI/2,ry}); [-.5,.5].forEach(k=>box(s*2.7,y+k*r,z-.45,1.5,.09,.09,DARK));
    card(x,y,z,2*r,2*r,C(col,1.15),2,{ry,p:[0,at,mark]}); card(x,y,z+.02,5.6,5.6,C(col,.3),1,{ry});
    eyeAdd(V(x+n.x*.03,y,z+n.z*.03),n,2*r*.8,{open:at,kind:kd,hue:hu,glow:1.4,rest:1.05,lock:at+.45,pupil:.44});
  });
  // A manhole cover that opens like the iris of a lens, with an eye under it.
  { const mx=.95, mz=-26.7, op=whenAt(mz+.9); // it opens as she draws level, a few steps ahead of the lens
    eyeAdd(V(mx,-.02,mz),UP,1.3,{h:2.6,open:op+.05,kind:1,hue:.12,glow:1.4,rest:1.05});
    films.push({m:mat(mx,.05,mz,2,2,1,0,-PI/2),c:C(0xffffff),k:14,p:[0,op,0],seed:R()}); }

  // ---- things on the street
  const vending=(x,z,ry,col)=>grp(x,z,ry,(wp,n)=>{
    box(0,.93,0,1.02,1.86,.72,col); box(0,1.9,0,1.08,.08,.78,C(col,.6)); box(0,.05,0,1.06,.1,.76,DARK);
    card(0,.98,.365,.94,1.72,C(0xcfeaff,.62),6,{p:[0,1e9,0]}); card(0,1,.42,3,3.2,C(0x7fd0ff,.16),1);
  });
  vending(2.3,-25.2,-.7,0xd6304a); vending(-2.3,-40.5,.75,0x1e6fd6);
  // A scooter, three-quarters toward us.
  grp(1.78,-35.2,-.62,(wp,n)=>{
    const body=0x0d86a8, trim=0xf3ead8, tyre=0x120e2a;
    [.66,-.62].forEach(z=>{ cyl(0,.26,z,.52,.14,tyre,1,{rz:PI/2}); cyl(0,.26,z,.24,.16,0x8a90c0,1,{rz:PI/2}); });
    orb(0,.5,.66,.2,.2,.62,body);                                           // front mudguard
    cyl(0,.72,.56,.07,.8,0x8a90c0,1,{rx:-.3});                              // fork
    box(0,.8,.4,.4,.74,.06,body,1,{rx:-.24}); box(0,.8,.435,.07,.6,.03,trim,1,{rx:-.24});  // leg shield
    box(0,.32,-.02,.38,.08,.7,C(body,.55));                                 // foot board
    orb(0,1.2,.3,.34,.24,.3,body); cyl(0,1.22,.24,.05,.86,DARK,1,{rz:PI/2});   // head and bars
    [-1,1].forEach(k=>{ orb(k*.43,1.22,.24,.09,.09,.16,tyre); cyl(k*.37,1.42,.24,.022,.36,DARK,1,{rz:-k*.25}); orb(k*.42,1.62,.25,.2,.13,.04,0x9fb0e8); });
    orb(0,.66,-.48,.44,.5,.96,body); orb(0,.94,-.38,.38,.14,.8,0x8a1f5a);  // tail and seat
    box(0,1.12,-.9,.4,.34,.38,trim); box(0,.62,-1.0,.2,.12,.03,0xff3048);   // top box, tail lamp
    const op=openAt(-35.2,1);
    card(0,1.2,.455,.22,.22,C(0xfff0c0,1),7,{p:[.25,op,0]}); eyeAdd(wp(V(0,1.2,.465)),n,.185,{open:op,hue:.12,glow:1.4});
  });
  // A small van, parked hard against the left wall, nose toward us.
  grp(-1.42,-38.6,.05,(wp,n)=>{
    const body=0x5a6ee0, trim=0xc9d2ff;
    box(0,.66,0,1.46,.76,3.2,body); box(0,.98,0,1.48,.1,3.22,trim); box(0,1.4,-.2,1.4,.74,2.6,body); box(0,1.8,-.2,1.3,.06,2.4,trim);
    box(0,1.4,1.12,1.26,.52,.05,0,6,{rx:-.2}); box(0,.34,1.6,1.5,.2,.14,0x23204e); box(0,.7,1.61,.5,.16,.03,0x23204e);
    box(0,.46,1.62,.36,.14,.02,trim);
    [-1,1].forEach(k=>{ [1.05,-1.05].forEach(z=>cyl(k*.66,.3,z,.6,.2,0x120e2a,1,{rz:PI/2})); orb(k*.82,1.22,.95,.1,.16,.2,body);
      const op=openAt(-37,1)+(k>0?.06:0);
      card(k*.47,.72,1.61,.34,.34,C(0xfff0c0,1),7,{p:[.25,op,0]}); eyeAdd(wp(V(k*.47,.72,1.62)),n,.29,{open:op,hue:.1,glow:1.4}); });
    box(0,1.9,-.3,1.1,.05,1.6,DARK); box(-.3,2.0,-.3,.3,.18,1.2,0xffb347);
  });
  // The signal over the crossing: three lamps in a row.
  cyl(2.62,3.1,-37.5,.18,6.2,0x5a5f9a); cyl(2.62,.8,-37.5,.22,1.1,0xf2c230,7);
  box(2.02,5.3,-37.5,1.7,.7,.28,0x23204e); box(2.02,5.7,-37.46,1.8,.06,.4,0x23204e);
  [[1.5,0x3dffb0,0,.42],[2.02,0xffb347,0,.1],[2.54,0xff3048,1,.0]].forEach(([x,col,on,hu])=>{
    const op=openAt(-37.5,3)+(x-1.5)*.07;
    card(x,5.3,-37.34,.5,.5,C(col,1),5,{p:[on,op,0]}); eyeAdd(V(x,5.3,-37.33),V(0,0,1),.42,{open:op,hue:hu,glow:1.5,rest:1});
  });
  // A round road mirror on an orange post.
  cyl(-2.12,1.45,-37,.07,2.9,0xff7a1a); cyl(-1.95,2.95,-37,.98,.08,0xff7a1a,1,{rx:PI/2,ry:.3});
  card(-1.95,2.95,-36.95,.9,.9,C(0xff8a2a,1),2,{ry:.3,p:[1,openAt(-37,3),0]}); eyeAdd(V(-1.95,2.95,-36.93),V(.3,0,.95),.72,{open:openAt(-37,3),hue:.07,glow:1});
  // Plants, crates, vents.
  for(let i=0;i<18;i++){ const s=R()<.5?-1:1, z=rr(-62,-2), x=s*rr(2.5,2.68);
    cyl(x,.2,z,.3,.4,0xb0506a); for(let j=0;j<5;j++) orb(x+rr(-.16,.16),.5+j*.13,z+rr(-.16,.16),rr(.22,.36),rr(.2,.3),rr(.22,.36),pick([0x1f8a7a,0x35b890,0x2a6ab0,0x60d0a0]));
    if(R()<.5) for(let j=0;j<3;j++) orb(x+rr(-.2,.2),rr(.6,1.05),z+.18,.07,.07,.07,C(0xff5fa8,1.6),5,{p:[0,1e9,0]}); }
  for(let i=0;i<9;i++){ const s=R()<.5?-1:1, z=rr(-60,-4), x=s*2.55, c=pick([0xffc23a,0xe2493a,0x2a9ad0]);
    for(let j=0;j<1+Math.floor(R()*3);j++) box(x,.23+j*.27,z+rr(-.03,.03),.32,.25,.46,C(c,.6),2); }
  const vents=[V(-2.6,.7,-28.5),V(2.62,2.9,-38.2)];
  vents.forEach((v,i)=>{ const s=Math.sign(v.x); box(v.x+s*.06,v.y,v.z,.3,.5,.6,0x8a94c8,3); cyl(v.x-s*.2,v.y+.1,v.z,.22,.4,0x6a74a8,1,{rz:PI/2}); });

  // ---- puddles with something in them
  // The first six lie on her line and open as she steps over them; the rest open with the wave.
  const puddles=[[-.35,-21.4,1],[.4,-23.6,1],[-.3,-25.9,1],[.35,-27.9,1],[-.4,-29.4,1],[.3,-30.7,1],[-1.45,-24.4],[-1.25,-32.3],[1.15,-33.4],[-1.05,-34.6],[.25,-36.6],[1.3,-38.3],[-.5,-43],[1.,-47]]
    .map(([x,z,step],i)=>{ const w=rr(.55,.8)*(i===10?1.3:1), op=step?whenAt(z+.35)-.05:openAt(z)+R()*.1;
      eyeAdd(V(x,-.02,z),UP,w*1.15,{h:w*2.3,glow:1.2,rest:1,open:op}); films.push({m:mat(x,.03,z,w*2,w*2.6,1,0,-PI/2),c:C(0xffffff),k:11,p:[0,op,0],seed:R()}); return new T.Vector4(x,z,w*.9,w*1.35); });

  // ---- make the draws
  const solid=new T.ShaderMaterial({vertexShader:solidVS,fragmentShader:solidFS,uniforms:U});
  const cardM=new T.ShaderMaterial({vertexShader:cardVS,fragmentShader:cardFS,uniforms:U,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
  const inst=(geo,L,m,order=0)=>{
    const mesh=new T.InstancedMesh(geo,m,L.length), a=new Float32Array(L.length*4), b=new Float32Array(L.length*4);
    L.forEach((e,i)=>{ mesh.setMatrixAt(i,e.m); a.set([e.c.r,e.c.g,e.c.b,e.seed],i*4); b.set([e.k,...e.p],i*4); });
    geo.setAttribute('aC',new T.InstancedBufferAttribute(a,4)); geo.setAttribute('aK',new T.InstancedBufferAttribute(b,4));
    mesh.frustumCulled=false; mesh.renderOrder=order; root.add(mesh); return mesh;
  };
  const zOf=m=>m.elements[14];
  cards.sort((a,b)=>zOf(a.m)-zOf(b.m)); // far ones first, so the near glow lies over them
  inst(new T.BoxGeometry(1,1,1),boxes,solid); inst(new T.CylinderGeometry(.5,.5,1,12),cyls,solid); inst(new T.SphereGeometry(.5,18,12),orbs,solid);
  inst(new T.PlaneGeometry(1,1),cards,cardM,10);
  const ec=crowd(eyes,'thing'); root.add(ec);
  inst(new T.PlaneGeometry(1,1),films,cardM,22);

  // Steam and splashes: a few cards moved every frame.
  const ND=28, dynG=new T.PlaneGeometry(1,1), dynA=new Float32Array(ND*4), dynB=new Float32Array(ND*4);
  dynG.setAttribute('aC',new T.InstancedBufferAttribute(dynA,4)); dynG.setAttribute('aK',new T.InstancedBufferAttribute(dynB,4));
  const dyn=new T.InstancedMesh(dynG,cardM,ND); dyn.frustumCulled=false; dyn.renderOrder=25; root.add(dyn);
  const dm=new T.Matrix4(), dq=new T.Quaternion(), flat=new T.Quaternion().setFromEuler(new T.Euler(-PI/2,0,0)), noQ=new T.Quaternion();
  const setDyn=(i,pos,q,sx,sy,col,kind,a)=>{ dm.compose(pos,q,V(sx,sy,1)); dyn.setMatrixAt(i,dm); dynA.set([col.r,col.g,col.b,i*.37+.11],i*4); dynB.set([kind,a,1e9,0],i*4); };

  const rt=new T.WebGLRenderTarget(Math.max(2,ctx.w>>1),Math.max(2,ctx.h>>1),{type:T.HalfFloatType});
  const road=new T.Mesh(new T.PlaneGeometry(120,260),new T.ShaderMaterial({fragmentShader:roadFS,
    vertexShader:`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    uniforms:{...U,uRefl:{value:rt.texture},uReflM:{value:new T.Matrix4()},uPud:{value:puddles}}}));
  road.rotation.x=-PI/2; road.position.z=-70; root.add(road);
  const moonDir=V(-.03,.78,-1).normalize();
  const sky=new T.Mesh(new T.SphereGeometry(350,24,16),new T.ShaderMaterial({fragmentShader:skyFS,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    uniforms:{...U,uMoonDir:{value:moonDir}}}));
  sky.renderOrder=-5; sky.frustumCulled=false; root.add(sky);

  const rg=rig(), g=girl(rg); root.add(g.root);
  const head=V(), F=V(), Up=V(), P=V(), vcam=new T.PerspectiveCamera();
  const steamC=C(0xd9b8ff,.5), splashC=C(0xbfe6ff,1);

  return {root, update(t,shot,camera) {
    const zg=zRun(t), ph=phase(t), after=Math.max(t-tL,0), stop=t>=tL, s=Math.max(t-tS,0), TK=tL-tS, a2=Math.max(after-.2,0);
    const skid=sm(0,.12,s)*(stop?0:1), cyc=Math.sin(ph*2*PI), hit=sm(TK-.07,TK,s);
    // her: the sprint, then the brake. She turns a little side-on as her left foot slides; at 25.2 she is dead still in the
    // braced pose for six frames, hair and hood thrown forward; only then do they swing back and her arms come down.
    const br=sm(0,TK*.9,s); g.root.position.set(0,-.02*br,zg); const ease=1-.8*sm(25.45,26.1,t); g.root.rotation.set(.11*br*ease,.72*br,-.09*br*ease,'YXZ'); // she comes upright after the hold; her feet stay put
    const carry=-.4*sm(.02,.3,s)-.9*hit+1.3*(1-Math.exp(-a2*5)*Math.cos(a2*8.5));
    g.pose(t,{run:stop?undefined:ph, stop:clamp01(s/.3)*(1-.3*sm(25.9,26.7,t)),
      arms:.1+.62*sm(.04,TK,s)*(1-.7*sm(.62,1.3,s)), lean:sm(.05,TK,s)*(1-.75*sm(.62,1.2,s)),
      crouch:.6*sm(.05,TK,s)*(1-.7*sm(.62,1.2,s)), fist:s>0?.85-.75*sm(0,.2,s):undefined,
      wind:(.2+.1*Math.sin(t*3.3))*(1-sm(0,.1,s))+carry, sway:.3*Math.sin(t*2.1+1)*Math.exp(-s*3),
      tremble:.8*sm(tL+.25,tL+.6,t), look:.3*sm(tS+.1,tL,t)+.62*sm(25.95,26.75,t), tilt:.07*sm(26,26.7,t)+.1*br,
      turn:-.35*br+.4*Math.exp(-a2*5)*Math.sin(a2*9), lids:1.2, pupil:.2});
    g.head.getWorldPosition(head);
    rg.key(V(.1,.8,-.6),0x9fd8ff,.6); rg.ambient(0x40308f,.95); rg.rim(stop?pal.pink:pal.cyan,1); rg.haze(0x8a2f86,.017);
    rg.point(0,V(-2.2,2.6,zg-2),pal.pink,7,1.5*(.65+.35*Math.sin(zg*.5)));
    rg.point(1,V(2.2,2.8,zg-3.5),pal.cyan,7,1.3*(.65+.35*Math.cos(zg*.37)));
    rg.point(2,V(0,3.6,zg-6),pal.amber,9,.7);

    // camera: low behind her, bouncing with her steps, glancing at the two big signs as they open. It closes in through
    // the brake and is still from 25.2 (a full figure, low, under the tower's eye); then it creeps to her shoulder and tips up.
    const bumpf=u=>u>0&&u<1?Math.sin(PI*u)**2:0, glance=-bumpf((t-22.4)/1)+bumpf((t-23.25)/1), bob=stop?0:1-.7*sm(0,.15,s), creep=sm(25.42,26.95,t);
    const D=2.3+.75*sm(20.8,21.7,t)-.6*sm(tS+.03,tL,t)+(stop?.05*(1-Math.exp(-after*8)):0)-1.3*creep;
    const cx=.07*Math.sin(ph*PI)*bob-.35*glance+.24*creep;
    const cy=.5+.075*Math.abs(Math.sin(ph*2*PI+.8))*bob+.4*sm(tS,tL,t)+.28*creep;
    const kUp=clamp01((t-25.9)/.9), roll=stop?-.04*Math.exp(-after*2.2)-.02:.03+.03*cyc*bob-.05*glance;
    const ty=3.3+.3*Math.sin(ph*4*PI+1.2)*bob+.5*Math.abs(glance)+1.9*sm(TB-.1,TB+.22,t)-1.6*sm(tL-.1,tL,t)+.3*sm(25.42,26,t)+4*kUp*kUp*(1.5-.5*kUp);
    camera.fov=84-17*sm(TB-.1,TB+.2,t)-3*sm(tL-.1,tL,t)+2*creep;
    camera.position.set(cx,cy,zg+D); camera.up.set(Math.sin(roll),Math.cos(roll),0);
    camera.lookAt(3.7*glance-.2*creep,ty,zg+D-17);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    // eyes
    U.uT.value=t; ec.u.uT.value=t; ec.u.uTarget.value.copy(head);
    ec.u.uConstrict.value=sm(tL,tL+.07,t); ec.u.uWide.value=stop?.3+.7*Math.exp(-after*2):0; ec.u.uGain.value=1+.25*sm(tL,tL+.1,t);
    ec.u.uVeins.value=1+.8*sm(tL,tL+.1,t);
    // the far tower: a seam runs across its face, then the face parts; it is looking at her from the first
    const bo=(t-TB)/.32, seam=sm(TB-.2,TB-.02,t);
    const O=(bo<=0?0:bo<1?1-(1-bo)**3:1+.2*Math.exp(-2.6*(bo-1)))*(1.02+(stop?.16*Math.exp(-after*1.6):0));
    U.uBig.value.set(O,seam,0,0);
    P.copy(head).sub(big.position).normalize();
    big.set({open:O,exist:seam,gx:Math.atan2(P.x,P.z)+(stop?.01*Math.sin(t*61):0),gy:Math.min(.5,Math.atan2(P.y,Math.hypot(P.x,P.z))+.8*(1-sm(TB+.08,TB+.42,t))),
      pupil:.44-.22*sm(tL,tL+.07,t),veins:1.2+1.3*sm(tL,tL+.12,t)});

    // steam from two vents
    let n=0;
    vents.forEach((v,k)=>{ for(let i=0;i<7;i++){ const f=(t*.36+i/7+k*.41)%1, s=-Math.sign(v.x);
      P.set(v.x+s*(.25+.9*f*f),v.y+.2+2.9*f**.8,v.z+.28*Math.sin(i*2.1+t*.7)*f); setDyn(n++,P,noQ,.6+1.9*f,(.6+1.9*f)*1.15,steamC,8,Math.sin(PI*f)**.7); } });
    // her feet in the wet: a ring and a crown of drops at each landing, and a sheet of spray in the skid
    const n0=Math.floor(ph*2);
    for(let j=0;j<3;j++){ const k=n0-j, tk=t0+(k/2-.44)*STRIDE/SPEED, ag=(t-tk)/.42, ok=tk>t0-.3&&ag>=0&&ag<1;
      P.set(k%2?-.06:.06,.012,zRun(tk)-.2); setDyn(n++,P,flat,.9,.9,splashC,9,ok?ag:-1);
      P.y=.3; setDyn(n++,P,noQ,.7,.6,splashC,10,ok?ag:-1); }
    // the brake: water thrown forward from the sliding foot, twice, and a wide ring
    [[.03,.7,2.2,1.1],[.16,.6,1.7,.8]].forEach(([d,len,sx,sy])=>{ const a=(t-tS-d)/len; P.set(-.1,sy*.5,zg-.42); setDyn(n++,P,noQ,sx,sy,splashC,10,a>0&&a<1?a:-1); });
    const sk=(t-tS)/.75; P.set(-.08,.012,zg-.3); setDyn(n++,P,flat,3.2,3.2,splashC,9,sk>0&&sk<1?sk:-1);
    // the stop: water leaps from both shoes in drawn tongues, hangs through the hold, and drops
    const fa=(t-tL+.07)/.8;
    P.set(-.3,.42,zg-.36); setDyn(n++,P,noQ,1.7,.84,splashC,15,fa>0&&fa<1?fa:-1);
    P.set(.3,.26,zg+.1); setDyn(n++,P,noQ,1,.52,splashC,15,fa>.02&&fa<1?fa-.02:-1);
    for(;n<ND;n++) setDyn(n,P,noQ,.01,.01,splashC,9,-1);
    dyn.instanceMatrix.needsUpdate=true; dynG.attributes.aC.needsUpdate=true; dynG.attributes.aK.needsUpdate=true;

    // the mirror picture: the same street from under the road
    sky.position.copy(camera.position);
    F.set(0,0,-1).applyQuaternion(camera.quaternion); Up.set(0,1,0).applyQuaternion(camera.quaternion);
    vcam.fov=camera.fov; vcam.aspect=ctx.aspect; vcam.near=.05; vcam.far=400; vcam.updateProjectionMatrix();
    vcam.position.set(camera.position.x,-camera.position.y,camera.position.z); vcam.up.set(Up.x,-Up.y,Up.z);
    vcam.lookAt(vcam.position.x+F.x,vcam.position.y-F.y,vcam.position.z+F.z); vcam.updateMatrixWorld();
    road.material.uniforms.uReflM.value.multiplyMatrices(vcam.projectionMatrix,vcam.matrixWorldInverse);
    const r=ctx.renderer, old=r.getRenderTarget();
    road.visible=false; r.setRenderTarget(rt); r.setClearColor(0x000000,1); r.clear(); r.render(root,vcam); r.setRenderTarget(old); road.visible=true;

    // speed in the picture: streaks toward the far end while she runs, a snap at the stop
    P.set(camera.position.x,camera.position.y,camera.position.z-300).project(camera);
    const L=ctx.look;
    L.centre=[Math.min(.8,Math.max(.2,P.x*.5+.5)),Math.min(.8,Math.max(.2,P.y*.5+.5))];
    L.zoomBlur=stop?0:(.07+.02*cyc)*(1-sm(0,.1,s))+.04*skid+.4*sm(tL-.075,tL-.035,t);
    L.warp=stop?-.08*Math.exp(-after*30):.1*(1-sm(0,.3,s)); L.split=stop?.3*Math.exp(-after*30):.12*sm(tL-.075,tL-.035,t);
    L.bg=[.02,.01,.06]; L.bloom=1.1; L.ink=.9;
  }};
}
