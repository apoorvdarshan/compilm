// A second animation pass in screen space. These drawings are exposed on whole
// frames, after the shutter, so the little ink marks stay crisp at the fast hits.
import {clamp, ease} from './cues.js';

const {PI,sin,cos,sqrt}=Math;
const ink='#3c2944', lemon='#ffdc45', paper='#fff9db';
const flare=new Path2D('M0 -1 C.057 -.27 .24 -.12 .74 0 C.16 .083 .079 .27 0 1 C-.098 .27 -.16 .083 -.74 0 C-.27 -.11 -.11 -.31 0 -1Z');
const flick=new Path2D('M0 0 Q31 -11 76 -12 Q87 -3 83 11 Q54 12 0 0Z');
const bead=new Path2D('M0 0 C24 -14 58 -26 68 -6 C80 22 52 28 0 0Z');
const halfHeart=new Path2D('M0 -28 C-27 -81 -94 -37 -57 9 Q-41 32 0 61 L-9 22 L7 4 L-8 -6Z');
const wholeHeart=new Path2D('M0 -28 C-27 -81 -94 -37 -57 9 Q-41 32 0 61 Q41 32 57 9 C94 -37 27 -81 0 -28Z');

export function accents(){
  const cel=document.createElement('canvas');
  const c=cel.getContext('2d',{alpha:false});
  let live, source;
  function start() {
    if(live)return;
    if(cel.width!==source.width||cel.height!==source.height){
      cel.width=source.width; cel.height=source.height;
    }
    c.resetTransform();
    c.drawImage(source,0,0);
    c.scale(cel.width/1080,cel.height/1920);
    c.lineJoin=c.lineCap='round';
    live=true;
  }
  function celAt(x,y,a,w,h,draw){
    start();
    c.save();
    c.translate(x,y); c.rotate(a); c.scale(w,h);
    draw();
    c.restore();
  }
  function paint(p,color,stroke=ink,width=4) {
    if(stroke){c.lineWidth=width; c.strokeStyle=stroke; c.stroke(p)}
    c.fillStyle=color; c.fill(p);
  }
  function motif(x,y,scale,angle){
    celAt(x,y,angle,scale,scale,()=>{
      paint(flare,lemon,ink,.119);
      c.scale(.57,.83);paint(flare,paper,null);
    });
  }
  function gleam(t,x,y,r,lift=0){
    if(t<=0||t>=.41)return;
    const f=t/.41;
    motif(x+10*f,y-lift*f,r*sin(f*PI)**2,f*.49-.22);
  }
  function ticks(t,x,y,heading,size=1,color=lemon){
    if(t<=0||t>=.31)return;
    for(const i of [-1,0,1]){
      const u=clamp((t-.02*(i+1))/.265);
      if(u<=0||u>=1)continue;
      const s=sin(PI*u)**.54*size*(i?.75:1);
      const a=heading+.49*i-.1*u, d=size*(13+70*u);
      celAt(x+d*cos(a),y+d*sin(a),a,s,s,()=>paint(flick,color));
    }
  }
  function sweat(t,x,y,angle){
    if(t<=0||t>=.45)return;
    for(let j=0;j<2;j++){
      const u=clamp((t-.074*j)/.37);
      if(u<=0||u>=1)continue;
      const s=sin(u*PI)**.56*(j?.57:.99);
      const a=angle+.71*j,d=14+(j?108:141)*u;
      celAt(x+d*cos(a),y+d*sin(a)+85*u*u,a+.36*u,s,s,()=>{
        paint(bead,'#83e9ff','#354273',4);
        c.beginPath();c.ellipse(53,-8,9,4,0,0,2*PI);c.fillStyle='#fff';c.fill();
      });
    }
  }
  function heart(t,x,y,r,breaks=false){
    if(t<=0||t>=1)return;
    const pop=ease(0,.22,t)+.16*sin(clamp((t-.09)/.24)*PI);
    const part=breaks?ease(.69,1,t):0;
    const s=r*pop*(1-ease(breaks?.85:.61,1,t));
    if(s<=0)return;
    celAt(x+17*sin(4*t),y-162*t+95*part*part,-.14+.22*t,s,s,()=>{
      if(!part)paint(wholeHeart,'#ff4261',ink,6);
      for (const side of [-1,1]){
        c.save();
        c.translate(side*part*72,0);
        c.rotate(side*part*.85);
        c.scale(-side,1);
        if(part>0)paint(halfHeart,'#ff4261',ink,6);
        if(side===-1){
          c.beginPath();c.ellipse(-40,-24,13,7,-.75,0,2*PI);
          c.fillStyle='#ffcbba';c.fill();
        }
        c.restore();
      }
    });
  }
  function puff(t,x,y,scale){
    if(t<=0||t>=.33)return;
    const u=t/.33;
    for(let i=0;i<5;i++){
      const s=scale*sqrt(sin(PI*u))*(i===1?1:.67);
      const a=i*1.93;
      celAt(x-(108+19*i)*u*scale+32*cos(a)*u,y-(31+17*i)*u*scale+21*sin(a)*u,
        -.44*u,s,s,()=>{
          c.globalAlpha=1-u**3;
          c.beginPath();c.ellipse(0,0,32-i*2,24-i*2,0,0,PI*2);
          c.fillStyle=paper;c.fill();
        });
    }
  }
  function gust(t,x,y,wide){
    if(t<=0||t>=.43)return;
    const f=t/.43;
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      const u=clamp(f-.069*i),r=wide*(.61+.6*u);
      if(!u)continue;
      celAt(x,y+i*23+117*u,0,r*sign,r,()=>{
        c.globalAlpha=.91*sin(PI*u)**.62;
        c.strokeStyle=paper;c.lineWidth=(9-i*2)*sin(PI*u);
        c.beginPath();
        c.ellipse(0,0,492,70,0,-1.1+u*1.93,-.15+u*1.5);
        c.stroke();
      });
    }
  }
  return (t,canvas)=>{
    live=false; source=canvas;
    sweat(t-1.54,218,604,-2.67);
    puff(t-4.38,335,1198,.54);
    puff(t-4.58,437,1170,.51);
    puff(t-5.03,551,1213,1.17);
    gleam(t-6.04,720,596,48,51);
    gleam(t-6.26,275,724,32,37);
    gleam(t-6.38,767,544,22,36);
    gleam(t-6.57,663,1184,44,36);
    ticks(t-7.52,710,629,-.76,1.18);
    ticks(t-14.13,349,687,-2.88,.66,paper);
    gleam(t-14.89,745,653,41);
    gleam(t-15.03,804,585,27);
    heart((t-17.42)/1.1,494,754,.78,true);
    ticks(t-18.21,494,611,-1.4,.59);
    sweat(t-19.31,436,821,-1.86);
    gleam(t-20,680,928,32,36);
    ticks(t-29.34,747,566,-.09,.78);
    ticks(t-30.28,802,660,-.83,1.08);
    for(const s of [-1,1]){
      ticks(t-35.51,550+s*195,932,s<0?-2.9:-.37,.72,paper);
      ticks(t-55.43,402+s*156,883,s<0?-2.87:-.34,.76);
    }
    gust(t-43.03,481,1374,.89);
    gleam(t-47.36,795,1215,35);
    gleam(t-47.51,894,1164,21);
    gleam(t-48.33,710,1267,39);
    gleam(t-48.45,637,1309,22);
    heart((t-51.18)/.97,805,830,.63);
    gleam(t-52.79,495,697,44);
    gleam(t-52.91,555,626,25);
    return live?cel:null;
  };
}
