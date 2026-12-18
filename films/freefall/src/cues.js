// Director's track. Times are seconds, with the camera framing a width at z=0.
// The performers, the passing architecture and the multiplane backgrounds each
// have their own motion. A held beat can keep the wind and the world moving.
const {sin,cos,PI,exp,max,min,abs} = Math;
const tau = 2*PI;
export const clamp = a=>max(0,min(1,a));
const lerp = (a,b,k)=>a+(b-a)*k;
export const unit = (a,b,t)=>clamp((t-a)/(b-a));
export function ease(a,b,t) {const u=unit(a,b,t);return u*u*(3-2*u)}
export function pulse(t,at,length) {return 1-ease(0,length,abs(t-at))}
export const during=(t,a,b,r=.08)=>ease(a,a+r,t)*(1-ease(b-r,b,t));
function keys(t,...seq) {
  for(let i=2;i<seq.length;i+=2) if(t<seq[i]) return lerp(seq[i-1],seq[i+1],ease(seq[i-2],seq[i],t));
  return seq[seq.length-1];
}
function shake(t,at,duration=.35,f=64) {
  const d=t-at;
  return d<0?0:sin(f*d)*exp(-3*d/duration);
}
function eyelids(t,...list) {
  let shut=0;
  for(const time of list) shut=max(shut,during(t,time-.082,time+.095,.061));
  return shut;
}

export const cuts = [0,2.2,3.7,6,8.5,11.5,16.5,22,24.25,28,30.2,31.6,32.3,33.9,36,37.7,39,40.9,42.6,47.2,50,58,60];
export const bites = [24.65,24.95,25.20,25.45,25.70,25.95,26.20,26.48,26.90];

export function cues(t) {
  const S = (a,b)=>ease(a,b,t);
  const U = (a,b)=>unit(a,b,t);
  const H = (a,d)=>pulse(t,a,d);
  const B = (...ts)=>eyelids(t,...ts);
  const K = (...pts)=>keys(t,...pts);
  const P = (from,to,r)=>during(t,from,to,r);
  const bird={x:0,y:0,z:0,pitch:0,yaw:0,roll:0,stretch:1,scale:1,wind:.02,open:0,smile:.4,
    headZ:.025*sin(t*3),spread:0,flap:0,feet:0};
  const cat={x:0,y:0,z:0,pitch:0,yaw:0,roll:0,stretch:1,scale:1};
  const shot={
    t,bird,cat,showBird:true,showCat:false,w:4,x:0,y:0,pitch:0,yaw:0,roll:0,
    sky:'harbor',zoom:1.2,pan:0,tilt:0,spin:0,blur:.003,light:.55,
    gap:0,travel:0,draft:0,radial:0,ink:1,warmth:.6,flash:0
  };
  const cam=o=>Object.assign(shot,o);
  const pip=o=>Object.assign(bird,o);
  const kit=o=>{shot.showCat=true;Object.assign(cat,o)};
  const flutter=(rate=5,p=0)=>sin(rate*t*tau+p);
  const fall = (travel,gap,draft)=>cam({gap,travel,draft,sky:'sky',zoom:1.33,tilt:.085*cos(.125*travel),blur:.0034});

  if (t<2.2) {
    const down=S(1.31,1.61),breath=S(.07,.84)-S(1,1.33);
    cam({set:'ledge',w:2.53-.41*S(0,1.45)-.20*down,y:.15+.1*breath-.085*down,
      yaw:.03-.17*U(0,2.2),pitch:.045+.04*down,zoom:1.38,pan:.084-.084*U(0,2.2),tilt:-.082,
      blur:.0048,light:.98});
    pip({yaw:.22-.16*down,headX:-.22*breath+.42*down,headY:.06-.075*down,
      y:.09*breath-.048*down,stretch:1+.09*breath-.048*down,
      blink:max(1-S(.54,.69),B(1.24,1.91)),brow:.83-1.7*down,smile:.8-1.3*down,
      gazeY:.62*breath-.95*down,gazeX:.3-.34*down,
      pupil:1-.38*down,open:.13*breath+.18*H(.42,.129)+.23*H(1.86,.201)+.1*down,
      spread:.09+.2*breath,flap:-.6,wind:.19+.07*sin(7*t)});
  } else if(t<3.7) {
    // Subjective shot. The top of the parapet sits just under the lens.
    const d=U(2.2,3.7),scare=H(3.32,.14);
    cam({set:'toes',showBird:false,w:3.8,sky:'alley',pan:-.006,zoom:1.03+.57*(1-(1-d)**4)+.19*scare,
      spin:.073*sin(3*d)-.084*d,tilt:.04*S(2.2,2.96),blur:.00034,light:.25,
      radial:.78*(1-S(2.25,2.87))+.22*scare});
  } else if(t<6) {
    const run=P(4.19,4.9,.16),dt=max(0,t-5.02),push=S(4.86,5.22);
    const step=sin((t-4.2)*28),bounce=abs(step)*.065*run;
    const x=K(3.7,.37,4.04,-.92,4.17,-.92,4.87,.56)+dt*4.75;
    const h=1-.36*H(4.8,.22)+.17*H(5.085,.135)+.04*run*step;
    const y=h-1+bounce+5.15*dt-3.75*dt*dt+.014+.034*H(4.98,.21);
    cam({set:'ledge',w:4.5+.68*S(4.7,5.85),x:-.13+.38*S(4.32,4.98)+4.21*dt,
      y:-.16+.65*push-.18*dt,yaw:-.13+.22*push,pitch:.20-.31*push,
      roll:-.042*run+.065*push,pan:-.074+dt*.17,zoom:1.35,tilt:-.097+.21*push,blur:.0019});
    pip({x,y,stretch:h,roll:-.155*run+.074*push,pitch:.1+.14*run-.21*push,
      yaw:1.15-.46*push,headY:-.26+.13*push,headX:.18-.34*S(4,4.36)+.11*push,
      stride:step*(run+.55*P(3.7,4.1,.07)),feet:push*.86,spread:.12+.14*run+.79*push,
      flap:-.51+.72*push+.43*sin(11*dt),gazeX:.69,gazeY:-.42+.75*S(4,4.38),wind:.34-.24*push,
      blink:max(B(4.07,4.79),S(5.38,5.57)),brow:.87-.61*push,open:.28*push,
      smile:.18+.8*push});
  } else if(t<8.5) {
    const drift=U(6,8.5),eye=S(7.13,7.27),uh=S(7.49,7.62);
    const d=max(0,t-8.02),pop=H(8.01,.105);
    cam({w:4.96-.48*drift-1.22*S(7.13,7.62),sky:'sky',zoom:1.31-.16*drift,pan:.08-.15*drift,
      roll:.095-.14*drift,pitch:-.03+.1*uh,tilt:.1-.134*drift,blur:.0019,light:1.1});
    pip({x:-.35+.52*drift,y:.02+.22*sin(drift*PI)-22*d*d,stretch:1-.158*pop+.48*S(8.03,8.25),
      pitch:-.06+.23*uh,yaw:.47-.6*drift,roll:.17-.23*drift+.19*uh-.38*d,
      spread:1-.32*S(7.58,7.91),flap:.13+.18*sin((t-6)*3.17)+.78*S(7.92,8.21),
      feet:.79-.7*uh,wind:.06+.94*S(7.98,8.25),blink:1-eye,wink:1-S(7.38,7.49),
      headX:-.14+.08*eye+.36*uh,headY:.09-.19*eye,gazeY:-.32-.61*uh,
      brow:-.91*uh,pupil:1-.42*uh,smile:1-1.84*uh,open:.32-.32*eye+.34*uh+.55*S(8,8.2)});
  } else if(t<11.5) {
    const d=t-8.5,turn=S(9.58,10.66),panic=S(8.56,8.77);
    fall(1+13*d,1.14+.1*sin(4*d),.7);
    cam({w:K(8.5,4.4,8.88,2.58,9.43,2.7,9.86,5.26,10.52,4.52,11.5,4.01),
      roll:-.17*sin(3*d)-.34*sin(turn*PI),pan:.07*sin(3*d),pitch:.04*sin(4*d)});
    pip({x:.34*sin(4*d)*turn,y:1.41*(1-S(8.5,8.86))+.27*sin(d*6),
      pitch:.23*cos(5*d),yaw:.3*sin(5*d),roll:-.28+.37*sin(d*7)+tau*turn,
      stretch:1+.12*sin(d*13)+.18*panic-.16*S(9.36,9.87),spread:.81-.37*sin(PI*turn),
      flap:.88*flutter(5.15),asym:.32*cos(14*d),wind:1,feet:.4+.4*sin(17*t),stride:sin(21*t),
      brow:-.98,blink:B(9.34,9.51,10.09,10.76),open:.22+.76*panic-.57*S(10.34,10.74),
      smile:-1,gazeY:-.58+.75*H(9.13,.35)-.4*S(10.6,11),pupil:.6+.17*turn});
  } else if(t<16.5) {
    const d=t-11.5,catch0=H(12.83,.18),release=H(13.45,.15),hat=S(14.06,14.25);
    const game=S(14.6,15.07),off=S(15.99,16.27);
    fall(40+11*d-4.4*S(12.76,13.5),1.06+.13*game,.41-.32*hat);
    cam({w:4.72-2.13*game+.64*off,y:.37*game+.09*shake(t,12.7),roll:.067*sin(d*3.2)-.08*game,
      pan:.07*sin(t*2.7),flash:.16*H(13.45,.077)});
    pip({x:.12*sin(d*4)*(1-hat), y:.1*sin(d*5)-.25*catch0+.22*release-.13*H(14.17,.12)-7*max(0,t-16.15)**2,
      pitch:.09*sin(d*6),roll:.12*sin(d*4)+.2*shake(t,14.15,.7,33),yaw:.12*sin(3*d),
      stretch:1-.34*catch0+.31*release-.19*H(14.19,.14),wind:.94-.36*hat+.33*off,feet:.42+.21*cos(d*10),
      spread:.7-.23*game,flap:.45*flutter(3.4)*(1-hat)+.84*catch0-.28*hat+.89*off,
      gazeY:K(11.5,-.95,12.75,-.98,13.16,.85,13.7,-.93,14.1,-.95,14.32,.98,15.43,.99,15.64,.03,16,.1,16.12,1),
      headX:.04-.14*hat,blink:max(B(11.85,12.79,13.5,14.16,14.59,15.51,15.69),catch0),
      open:.35+.48*release-.27*game+.28*H(14.86,.19)+.41*off,brow:-.62+.72*game,smile:-.46+.96*game-1.1*off,pupil:.85+.14*hat});
  } else if(t<22) {
    const smash=S(18.61,18.87),look=P(19.29,20.33,.16),leave=S(20.4,20.64);
    const j=shake(t,18.64,.54),y=K(18.65,1.45,18.88,-.65,19.035,-.27,19.28,-.46,20.31,-.45,20.45,-.25)
      +max(0,18.65-t)*24-11.9*max(0,t-20.45)**1.3;
    cam({set:'wedding',w:K(16.5,6.51,18.22,5.25,18.7,6.55,19.43,5.54,20.32,5.06,20.96,6.65)+.3*j,
      y:K(16.5,.1,18.23,.38,19.15,-.22,20.33,-.27,21.45,-1.1)+j*.26,
      roll:.04*j-.04*shake(t,20.51),tilt:-.046,zoom:1.28,pan:.05-.018*(t-16.5),blur:.0041,
      flash:.5*H(18.67,.079)+.13*H(20.57,.065)});
    cam({showBird:t>18.34});
    pip({y,z:.38,stretch:1.28-.28*smash-.4*H(18.87,.112)+.22*H(20.7,.23),yaw:.04,
      roll:.13*(1-smash)+.12*shake(t,18.79),feet:.25,wind:1-.865*smash+.85*leave,
      spread:.39-.23*smash+.54*leave,flap:.9-.99*smash+.78*leave,blink:max(P(18.61,19.04,.08),B(19.69,20.16)),
      open:.82-.64*smash+.3*H(20.07,.15)+.64*leave,gazeY:.14-1.04*leave,brow:-.5,
      gazeX:look*K(19.24,-1,19.59,-1,19.74,1,20.05,1,20.14,0),
      headY:look*K(19.27,-.52,19.61,-.52,19.8,.49,20.05,.49,20.21,0),
      headX:.3*leave,smile:K(18.5,-1,19.27,-.29,19.87,-.19,20.06,1,20.34,-1)});
  } else if(t<24.25) {
    const d=t-23.9,go=S(23.19,23.84);
    cam({set:'deli',w:K(22,3.61,22.89,2.59,23.41,2.65,23.83,4.06,24.25,4.51),
      y:.52*go+.08*shake(t,23.9),pitch:.11-.08*go,yaw:-.135+.21*U(22,24.25),
      roll:-.096*go,zoom:1.52,pan:.05,tilt:-.085,blur:.007,showBird:t>23.26});
    pip({x:-.572+min(0,d)*5.07+max(0,d)*.81,y:1.612-min(0,d)*4.58-max(0,d)*1.75,
      z:-.103+.24*S(23.92,24.24),pitch:.67,yaw:1.22,roll:-.19,headX:.12,spread:.44,flap:.27,wind:.91,
      feet:1,gazeY:-.8,open:.16+.78*H(23.881,.186),brow:.49,smile:1});
  } else if(t<28) {
    const swallow=H(27.55,.178),puff=S(26.83,27.21),snack=max(...bites.map(b=>H(b-.058,.112)));
    const peck=max(...bites.map(b=>H(b,.098)));
    const d=t-24.25;
    fall(26+9.4*d,1.1+.18*puff,.27);
    cam({set:'deli',w:4.42-.29*S(24.3,26.67)-1.42*puff,y:-.06+.27*puff,roll:.06*sin(d*3.2)});
    pip({x:-.32+.31*puff+.075*sin(d*8),y:1-.09*peck-.92*puff+.097*swallow,
      pitch:.64-.78*puff+.15*peck,yaw:.91-.96*puff,roll:-.19+.24*puff,stretch:1+.087*snack-.15*swallow,
      headX:.13+.05*peck-.29*swallow,spread:.63-.27*puff,flap:.34*sin(12*t),wind:.96,
      feet:.7,gazeY:-.83+.98*puff,blink:max(B(25.31,26.22),P(26.85,27.65,.124)),
      open:.12+.87*snack+.16*swallow+.21*H(27.8,.123),smile:.83,brow:.49-.56*puff});
  } else if(t<30.2 || (t>=31.6 && t<32.3)) {
    const drop=t>=31.6, slip=S(29.32,29.5),d=max(0,t-31.84);
    const r=-.45*slip+.14*sin(t*6)+.19*shake(t,29.38,.6,24);
    const roll=r-.62*d;
    cam({set:'planter',showBird:false,w:drop?3.5+2.8*d:3.91-1.52*S(28,29.66),
      y:drop?-.83-5*d*d:-.52-.43*S(28,29.54),zoom:1.27,pan:.022*sin(t),tilt:-.052,
      roll:-.045*slip+.032*sin(t*2),gap:1.17,travel:14.66,blur:.0035});
    // Pivot around the last hooked paw.
    const grip=-.413*slip;
    kit({x:grip-grip*cos(roll)+.809*sin(roll),y:.045-grip*sin(roll)-.80*cos(roll)-21*d*d,
      z:-.19+.9*d,roll,yaw:.07*sin(t*6),reach:1-.32*S(31.85,32.26),letGo:slip,flail:.81,
      ears:-.66-.29*slip,headZ:-.38*r,headX:.25-.53*S(29.44,29.84),
      gazeY:K(28,-.85,28.48,.98,29.33,.92,29.78,-.88,31.59,.47,32.28,1),
      gazeX:.6*sin(t*5),open:.06+.68*H(28.93,.42)+.39*H(29.49,.17)+.87*S(31.79,31.95),
      pupil:1-.41*slip+.32*S(29.56,29.9),brow:-1,smile:-1,blink:B(28.42,29.38,29.91,31.82)});
  } else if(t<31.6) {
    const focus=S(30.91,31.14);
    fall(23+(t-30.2)*5.37,1.18,.14);
    cam({w:2.26-.65*focus,roll:.14-.28*focus,y:.287+.16*focus,pan:.05,zoom:1.28});
    pip({pitch:.18,yaw:.33,headX:.31-.13*focus,headZ:.19-.29*focus,
      blink:B(30.28,30.97),brow:-.93+1.93*focus,open:.5-.5*focus,gazeY:-.81,gazeX:.52,
      wind:.86,smile:-.8,pupil:.74+.12*focus,spread:.64-.52*focus,flap:.39,feet:.83,
      y:-2.08*U(31.4,31.63)**2,stretch:1+.2*H(31.52,.148)});
  } else if(t<33.9) {
    const d=t-32.3, dive=S(33.1,33.59);
    fall(19+13*d,1.13,.61);
    cam({w:5.41-.46*S(32.41,33.12),roll:-.14+.28*dive,tilt:.052-.13*d,zoom:1.67});
    pip({x:-.87+.59*dive,y:3.4-1.16*S(32.22,32.76)-2.41*dive,yaw:.94,pitch:.71+.52*dive,
      roll:-.27,stretch:1+.19*dive,wind:.26,spread:.68-.67*dive,
      flap:.86*flutter(3.1),feet:.97,gazeY:-.85,brow:.98,headX:.04,smile:-.51});
    kit({x:.68+.49*cos(3.74*d),y:-1.13-.84*sin(2.16*d)-.48*d,roll:.31+1.48*d,
      yaw:-.28,flail:1,reach:.41+.19*sin(t*9),open:.28+.67*H(32.83,.56),gazeY:1,ears:-.92,smile:-1,brow:-1});
  } else if(t<36) {
    // The chase: pass the kitten, level off, let her fall onto his back.
    const d=t-33.9,turn=S(34.53,35.21),hit=H(35.59,.142),caught=S(35.31,35.6);
    cam({w:5.12-1.11*turn+.35*hit,sky:'sky',zoom:1.33,tilt:.107-.21*U(33.9,36),
      roll:.32-.49*turn+.036*shake(t,35.53),draft:.84-.27*turn,light:1.12,flash:.2*hit});
    pip({x:K(33.9,-.81,34.58,-.98,35.27,.02,35.59,.18,36,.07),
      y:K(33.9,2.39,34.92,-1.44,35.44,-.51,35.61,-.79,36,-.39),
      pitch:1.01-.72*turn,yaw:.75-.38*turn,roll:-.54+.63*turn,stretch:1.12-.19*turn-.25*hit,
      spread:.06+.79*turn,flap:-.19+.45*sin(d*9)*turn+.63*hit,
      headX:-.66*turn,headY:-.17,gazeY:-.8+1.76*turn,pupil:.77,brow:.83-1.03*turn,blink:B(35.58),
      feet:1,wind:.2+.5*turn,open:.43*hit});
    kit({x:.78-.9*S(34.62,35.53),y:K(33.9,-1.67,34.91,1.87,35.22,1.57,35.6,.4,35.77,.89,36,.77),
      z:-.58*caught,roll:-3.21+3.07*S(33.9,35.38),flail:1-caught,reach:.48+.17*sin(t*11)*(1-caught),
      headX:.23,feet:.79,open:.45+.32*hit,blink:B(34.51,35.58),brow:-.81,gazeY:-.97,smile:-.6,ears:-.6});
  } else if(t<39) {
    const d=t-36, shout=S(37.67,37.82);
    fall(21+11*d,1.23,.32+.57*shout);
    cam({w:t<37.7?3.29-.38*d:2.17+1.25*S(37.92,38.73),roll:.09-.12*shout,y:.4-.22*shout});
    pip({x:.06,y:-.48+.078*sin(t*9),yaw:-.2+.23*shout,headZ:.23-.22*shout,
      pitch:.14+.34*shout,headX:K(36,-.27,36.3,-.41,37.09,-.4,37.34,.25,37.77,-.18),
      gazeY:1-1.93*S(37.12,37.28),gazeX:-.29+.41*shout,brow:-.91,pupil:.92-.34*shout,blink:B(36.24,37.25,38.52),
      open:K(36,.85,36.41,.12,37.4,.26,37.62,.04,37.8,1),wind:.91,feet:.92,
      smile:.47-1.4*shout,spread:.71,flap:.25+.63*flutter(5)*shout});
    kit({x:-.21+.18*shout,y:.743+.081*sin(t*9-.31),z:-.417,yaw:.14-.14*shout,headX:.29-.09*shout,
      gazeY:-1,pupil:1-.48*shout,blink:B(36.49,37.14),reach:.49,feet:.96,flail:.17*shout,smile:.82-1.76*shout,
      open:.16+.44*H(36.84,.211)+.82*shout,ears:.62-1.55*shout,brow:-.78*shout,tail:.32*sin(12*d)});
  } else if(t<40.9) {
    const d=U(39,40.9);
    cam({w:4.57+.78*d,sky:'alley',zoom:1.17+1.83*d*d,spin:-.27+.58*d,blur:.0005,
      radial:.25+.54*d,light:.25});
    pip({y:-.46+.77*d,yaw:PI-.17*sin(d*4),pitch:.52+.33*d,roll:.35-.61*d,feet:1,
      spread:.65-.51*d,flap:flutter(4.3)*.6,wind:.74,scale:.96-.37*d});
    kit({x:-.2+.34*d,y:.48+.34*d,z:.64,yaw:PI,pitch:.58,roll:.15-.42*d,
      scale:.96-.37*d,feet:1,reach:.47,ears:-.84});
  } else if(t<42.6) {
    const hush=S(41.4,41.87),boom=S(42.23,42.46);
    cam({w:K(40.9,2.79,41.48,1.74,42.2,1.49,42.54,4.68),y:.402-.19*boom,sky:'sky',
      zoom:1.52,blur:.009,light:.8,draft:.81-.71*hush+.52*boom,flash:.53*H(42.38,.096),
      radial:.49*boom,roll:.15-.205*hush});
    pip({pitch:.36-.18*boom,headX:-.2,spread:.05+.95*boom,flap:.51-.78*boom,wind:1-.74*boom,feet:1,
      blink:P(41.57,41.94,.122),pupil:.67+.11*hush,open:.66-.66*S(41.07,41.34),brow:-.65+1.64*hush,
      smile:-.88+.88*boom,gazeY:-.61+.73*hush,stretch:1-.19*boom});
    kit({y:1.16-.12*boom,z:-.49,feet:1,reach:.44,blink:1,brow:-1,ears:-1,smile:-1});
  } else if(t<47.2) {
    const d=t-42.6,h=U(42.6,43.05),rise=S(43.32,44.47),bank=S(44.5,45.38);
    const glide=S(44.12,44.86),up=S(46.38,47.28);
    cam({set:'flight',sky:'market',zoom:1.42-.21*rise+.09*bank,pan:.022*sin(d*2),
      w:lerp(5.6-.98*rise,4.34+.27*sin(3*d),glide),travel:d*9.7,
      tilt:-.035+.067*rise,light:.57,blur:.002,radial:.37*(1-rise),y:.44*glide,
      roll:.18*(1-h)+.07*shake(t,43.05)-glide*.126*cos(d*3),pitch:.14-.135*h+.045*rise-.015*glide});
    const y=lerp(4.52*(1-h)**2-.935+.94*rise+.12*sin(t*13)*rise,.05+.37*sin(d*4),glide)+5.16*up;
    const x=lerp(.38-.59*h+.38*rise,-.57*cos(d*3.04),glide);
    const roll=lerp(.24-.36*h+.21*rise,-.32*sin(d*3),glide);
    pip({x,y,roll,pitch:1.01-.55*h-.12*rise-.3*up,yaw:lerp(-.43+.5*rise,.38*sin(d*3.04),glide),
      headX:-.34+.08*rise,feet:1,wind:.065,spread:1,flap:.31-.71*H(43.13,.177)+.36*rise*flutter(2.3),
      stretch:.95-.21*H(43.09,.19),gazeY:.13,brow:1-.97*rise,smile:.18+.8*rise,
      open:.64*rise*(.6+.36*sin(5*d)),blink:B(43.04,44.19,45.46,46.4)});
    kit({x:x-.83*sin(roll)-.11*sin(d*3.04),y:y+1.14+.049*sin(t*12),roll:roll+.09*sin(t*9),z:-.53,
      pitch:.16,feet:1,reach:.53+.26*rise,ears:-.91+1.64*rise,
      blink:max(1-S(43.86,44.09),B(44.67,46.12)),open:.06+.64*rise,smile:-.72+1.7*rise,headZ:roll*.4});
  } else if(t<50) {
    const d=U(47.2,50),bank=sin(d*PI);
    cam({w:6.2-2.1*bank,zoom:1.37-.22*d,pan:-.125+.22*d,tilt:-.126+.17*d,
      roll:.12-.21*d,spin:-.08+.14*d,blur:.0013,light:.96});
    const x=-1.82+3.17*d,y=-1.08+1.26*bank+.34*d,roll=.12+.19*bank;
    pip({x,y,roll,yaw:1.21-.62*bank,pitch:.68-.26*bank,headX:-.49+.09*bank,headY:-.22,
      feet:1,spread:1,wind:.04,flap:.31*sin(11*t)+.18,blink:B(47.81,49.41),
      smile:1,open:.28+.46*H(47.61,.34),gazeY:.17});
    kit({x:x-.61,y:y+.94+.054*sin(t*11),z:-.42,pitch:.18,yaw:.62-.53*bank,roll:roll+.05,
      feet:1,reach:.84,blink:max(P(47.92,48.56,.12),B(49.19)),headZ:.1,
      open:.62,smile:1,ears:.88});
  } else if(t<58) {
    const land=S(50.31,50.95),hop=P(53.98,55.01,.23),leap=U(54.85,55.45),hit=H(55.52,.15);
    const settled=S(50.07,51.34),stop=S(55.36,55.48),falling=max(0,t-56.95);
    const proud=S(51.33,52.36)*(1-S(55.22,55.47));
    const drop=23*falling*falling;
    const back=S(52.96,53.97);
    cam({set:'balcony',w:5.29-.81*S(50.94,52.2)+.86*back-2.56*S(55.52,56.24)+2.33*S(56.81,57.43),
      x:-.41+.19*settled-1.24*S(55.14,56.09),
      y:.07-.21*settled+.34*stop-.13*hit+.14*back*(1-stop),zoom:1.33,pan:.092-.1*U(50,58),tilt:-.072-.03*proud,
      pitch:.083-.07*stop,yaw:.027-.06*proud,blur:.0032,light:.8,roll:.063*shake(t,55.48),flash:.24*hit});
    const bx=K(50,-3.38,50.71,-.54,51.69,-1.19,52.94,-1.25,54.44,-1.34,55.48,-1.39,56.77,-1.46)-.53*S(56.93,57.35);
    const by=K(50,.47,50.77,-.24,51.42,.21,52.26,.02,53.5,.18,55.4,.13,55.55,-.46,55.8,-.22)+
      .083*sin(t*10)*(1-stop)-drop;
    pip({x:bx,y:by,stretch:1-.28*hit+.08*proud+.39*S(56.96,57.22),
      yaw:K(50,.96,50.9,.76,51.8,.55,52.76,.14,54.65,.04,55.14,-.06,55.42,.15,56.18,0),
      pitch:.37-.33*settled+.07*stop,roll:.18-.27*settled+.15*hit+.07*stop-.51*falling,
      headX:K(50,.04,51.12,.31,51.64,.23,52.61,-.25,54.98,-.19,55.49,.07,55.86,-.26,56.32,0),
      headZ:-.105*proud-.035*stop,spread:.69+.071*proud-.25*stop,flap:.71*flutter(3.86)*(1-stop)+.26*stop+.66*S(56.94,57.16),
      feet:.96-.78*stop,wind:.05+.88*S(56.92,57.19),brow:.39*proud-.69*stop,
      open:.43*H(51.47,.27)+.29*H(52.94,.39)+.58*hit+.39*H(56.59,.126)+.81*S(57.07,57.24),
      smile:1-1.87*stop,pupil:.93-.27*stop,gazeX:.66*(1-S(52.04,52.37)),
      gazeY:K(50,-.28,51.4,-.62,52.55,.32,55.34,0,55.61,1,55.97,1,56.23,0),
      blink:max(B(50.89,51.74,55.52,56.42),P(52.33,55.28,.17))});
    const wiggle=hop*sin(33*t);
    const kittyX=lerp(bx-.56,1.026+.05*wiggle,land), kittyY=lerp(by+.97,-.675,land)+.44*sin(land*PI);
    const launch=S(54.85,55.45);
    kit({x:lerp(kittyX,bx+.045,launch),y:lerp(kittyY,by+1.19+.38*S(56.96,57.22),launch)+1.2*sin(leap*PI)-.12*hop-.14*hit-.11*H(51,.15),
      z:lerp(-.52,.08,land)-.5*launch,yaw:.4-.94*land+.47*launch,pitch:.15-.15*land+.1*launch,
      roll:.09*cos(t*5)*(1-stop)+.12*wiggle-.47*sin(leap*PI)-.45*falling,
      feet:1,reach:.52-.36*land+.65*sin(leap*PI)+.31*launch,stretch:1-.19*H(51,.15)-.22*hop+.12*sin(leap*PI)-.18*hit,
      headZ:.28*H(52.25,.57)-.21*H(53.91,.63),headX:-.18+.22*launch,
      brow:.21*hop,ears:.68-.61*hop,tail:.38*sin(t*8)*hop,open:.52*H(51.39,.35)+.39*hop+.58*sin(leap*PI)+.36*stop,
      smile:1,gazeX:-.42+.59*launch,gazeY:.43-.54*launch,blink:max(B(51,52.31,54.59,55.52),P(55.78,56.92,.12))});
  } else {
    cam({set:'title',showBird:false,w:4,sky:'sky',zoom:1.21-.082*(t-58),tilt:-.03,blur:.0011,
      spin:-.04+.028*(t-58),ink:0,light:.75,flash:.14*H(58.31,.079)});
  }
  // On landing her paws squash the unruly crest flat. Keep both faces readable.
  bird.crestFold=max(P(18.8,20.69,.12),P(35.43,50.94,.19),P(55.35,57.94,.11));
  return shot;
}
