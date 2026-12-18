import * as T from 'three';
import {paint} from './paint.js';
import {ease,pulse} from './cues.js';

const {sin,cos,PI,max}=Math, tau=PI*2;
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}
const sphere=new T.SphereGeometry(1,24,16);
function oval(parent,c,x,y,z,a,b,d) {
  const g=new T.Mesh(sphere,paint(c));
  parent.add(g);g.position.set(x,y,z);g.scale.set(a,b,d);
  return g;
}
function cube(parent,c,x,y,z,a,b,d) {
  const g=new T.Mesh(new T.BoxGeometry(a,b,d),paint(c));
  parent.add(g);g.position.set(x,y,z);
  return g;
}
function line(parent,c,r,...pts) {
  const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
  parent.add(new T.Mesh(new T.TubeGeometry(path,16,r,7),paint(c)));
}

function feetPOV(scene,pip) {
  const root=group(scene);
  // Borrow the real toes and their webbing. Look straight down over the edge.
  const feet=[-1,1].map(i=>{
    const leg=pip.anchors[i<0?'footL':'footR'].parent.parent.clone();
    const g=group(root,i*.61,-2.71,.17);
    g.add(leg);leg.position.set(0,.245,0);
    g.rotation.set(PI/2,PI,0);
    g.scale.setScalar(2.34);
    oval(g,'#839edf',0,.32,-.404,.202,.22,.35);
    oval(root,'#cf9065',i*.61,-2.77,.017,.37,.47,.013);
    return g;
  });
  cube(root,'#ffefc8',0,-3.99,-.3,7,3.08,.6);
  cube(root,'#ffc982',0,-2.435,-.4,7,.04,.69);
  cube(root,'#fff6d9',0,-2.46,.002,7,.054,.017);
  for(let j=-2;j<=2;j++)cube(root,'#d69b6a',j*1.32,-3.55,.003,.014,2.16,.009);
  for(let j=0;j<46;j++){
    const x=1.94*sin(39*j),y=-2.54-.88*cos(31*j)**2;
    oval(root,j%2?'#fff6d9':'#f7d6aa',x,y,.01,.021+.016*sin(15*j),.008,.002);
  }
  return ({set,t})=>{
    root.visible=set==='toes';
    if(!root.visible)return;
    root.rotation.z=.032*cos(7*t)-.017;
    root.position.y=.11-.37*ease(2.22,2.79,t)-.045*pulse(t,3.33,.09);
    for(let j=0;j<2;j++){
      const f=feet[j];
      f.rotation.z=(1-2*j)*(.115+.065*sin(31*t)+.17*pulse(t,3.3,.12));
      f.position.x=(2*j-1)*.61+.024*sin(t*39+j*4);
      f.position.y=-2.71+.05*sin(22*t+2*j)+.1*pulse(t,3.28+j*.05,.09);
    }
  };
}

// Soft elliptical pools use the actual world position, clipped to each support.
function contact(scene) {
  const u={left:{value:0},right:{value:0},farZ:{value:0},opacity:{value:1},wings:{value:0}};
  const m=new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;varying vec2 ground;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      p=uv*2.-1.;ground=w.xz;gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader:`varying vec2 p;varying vec2 ground;
    uniform float left,right,farZ,opacity,wings;
    void main(){
      if(ground.x<left||ground.x>right||ground.y>farZ)discard;
      vec2 a=p*vec2(1.+1.6*wings,1.);
      float s=1.-smoothstep(.13,1.,dot(a,a));
      s=max(s,.74*wings*(1.-smoothstep(.24,1.,dot(p*vec2(1.,2.4),p*vec2(1.,2.4)))));
      gl_FragColor=vec4(.092,.042,.165,s*opacity);
      #include <colorspace_fragment>
    }`
  });
  const o=new T.Mesh(new T.PlaneGeometry(2,2),m);
  o.rotation.x=-PI/2;
  scene.add(o);
  return (a,y=-1,left=-99,right=99,z=.75,size=.83,wings=0)=>{
    o.visible=!!a;
    if(!a)return;
    const alt=max(0,a.y-y-(size>.6?.93:.56));
    u.left.value=left;u.right.value=right;u.farZ.value=z;u.wings.value=wings;
    u.opacity.value=(.48+wings*.22)/(1+alt*.78);
    const rad=size*(1+.12*alt);
    o.scale.set(rad*(1+1.6*wings),rad*.79,1);
    o.position.set(a.x+size*.29+.32*alt,y+.009,a.z-.12-.18*alt+.47*wings);
  };
}

function sundae(pip) {
  const g=group(pip.head,.125,.556,.02);
  const cream='#fff6dc';
  oval(g,cream,0,.014,0,.316,.114,.275);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    oval(g,i%2?cream:'#fffef5',.251*cos(a),-.012,.212*sin(a),.097,.076+.07*cos(i*7)**4,.115);
  }
  oval(g,cream,-.04,.089,.015,.208,.134,.196);
  oval(g,'#e9263e',.016,.241,.024,.136,.142,.139);
  oval(g,'#fff8b1',-.018,.29,.143,.033,.036,.015);
  line(g,'#3a5524',.011,[.032,.36,0],[.043,.445,.034],[.116,.528,.01]);
  oval(g,'#5ba038',.153,.523,.022,.074,.024,.038).rotation.z=.49;
  return ({t})=>{
    g.visible=t>18.82&&t<21.53;
    if(!g.visible)return;
    const age=max(0,t-20.58);
    g.scale.setScalar(ease(18.82,18.95,t)+.22*pulse(t,19.02,.125));
    g.position.set(.125-.58*age,.556+8*age*age,.02);
    g.rotation.z=-.135+.155*sin(17*t)+age*8;
  };
}

function feather() {
  const g=new T.Group();
  const spine=u=>.078*u*u-.029*u;
  for(const sign of [-1,1]){
    const p=[],index=[];
    for(let i=0;i<36;i++){
      const u=i/35;
      const barb=sign*.13*max(0,sin(PI*u))**.66*(1+.27*u);
      const notch=((i===19||i===28)&&sign===1)||(i===14&&sign===-1);
      p.push(spine(u),u-.5,.045*sin(PI*u),
        spine(u)+(notch?.42:1)*barb,u-.5+.036*sin(u*PI),.012*sin(PI*u));
      const j=i*2;
      if(i)index.push(j-2,j-1,j,j,j-1,j+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(index);
    geo.computeVertexNormals();
    g.add(new T.Mesh(geo,paint(sign>0?'#617acc':'#b9cdf6',{side:T.DoubleSide,shade:.56})));
  }
  line(g,'#fff5d0',.009,[0,-.685,.002],[0,-.33,.034],[.004,-.014,.045],[.043,.41,.018]);
  return g;
}

function looseFeathers(scene) {
  const prototype=feather();
  const records=[
    [5.05,6,.31,.09,.34,-1.27,.24,1.31,4.1,.44],
    [8.13,8.5,.28,.14,.21,.79,.68,2.57,-1.94,.41],
    [8.19,8.5,-.4,-.16,.14,-1.03,.85,-.85,4.58,.32],
    [10,11.5,-.49,-.03,-1.1,-1.24,4,.62,4.88,.43],
    [13.4,14.5,.58,.08,.06,1.22,4,.4,-5.48,.39],
    [35.57,36,-.39,-.5,.2,-2.03,3.4,.74,4.49,.44],
    [55.46,56.76,-.69,-.05,.46,1.16,-1.2,.72,-4.2,.3],
    [57.055,58,-.91,.16,.31,-.68,-1.94,-1.32,3.8,.61],
    [58,60,-1.12,2.89,.3,1.06,-2.97,.92,-1.78,.64]
  ].map(([start,end,x,y,z,vx,vy,angle,rate,scale])=>{
    const obj=prototype.clone();scene.add(obj);
    return {obj,start,end,x,y,z,vx,vy,angle,rate,scale};
  });
  return ({t})=>{
    for(const {obj,start,end,x,y,z,vx,vy,angle,rate,scale} of records){
      obj.visible=t>=start&&t<end;
      if(!obj.visible)continue;
      const d=t-start;
      obj.position.set(x+vx*d+.18*sin(d*8),y+vy*d+.29*sin(d*5),z);
      obj.scale.setScalar(scale*ease(0,.07,d));
      obj.rotation.set(.33*sin(7*d),.52*sin(3*d),angle+rate*d+.58*sin(6*d));
    }
  };
}

function strewnLeaves(scene) {
  const g=group(scene);
  let seed=1071;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const palette=['#69a331','#ffbf25','#ff6421','#afcf27','#f45d75','#e99516','#438954'];
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,-.54,-.15,-.16,0,.13,.21,
    .58,-.15,-.18,-.39,.54,-.06,.39,.54,-.06,.13,1.13,.15],3));
  geo.setIndex([0,2,1,0,3,2,1,2,4,4,2,6,2,5,6,2,3,5]);
  geo.computeVertexNormals();
  const folk=Array.from({length:112},(_,i)=>{
    const leaf=new T.Mesh(geo,paint(palette[i%palette.length],{side:T.DoubleSide}));
    g.add(leaf);
    const sign=i%2?1:-1, release=43+(i<75?rand()*.35:rand()*3.14);
    return {leaf,sign,release,x:rand()*2.2-.12,y:rand()*6+2,z:rand()*3.7+.5,
      w:rand()*19,r:.058+rand()*.107,throwX:rand()*2.15};
  });
  return ({t,set})=>{
    g.visible=set==='flight';if(!g.visible)return;
    for(const {leaf,sign,release,x,y,z,w,r,throwX} of folk){
      const d=t-release,h=max(0,d);
      leaf.visible=d>-.83&&d<1.51;
      if(!leaf.visible)continue;
      leaf.position.set(sign*(x+throwX*h+.42*sin(w*h)), -1.764+max(0,h*(y-5*h)),z-d*8);
      leaf.rotation.set(PI/2+w*h,w+h*12,w*.34+8*h);
      leaf.scale.setScalar(r*(1-ease(.84,1.5,d))*ease(-.83,-.49,d));
    }
  };
}

export function effects(scene,pip) {
  const layers=[feetPOV(scene,pip),sundae(pip),looseFeathers(scene),strewnLeaves(scene)];
  const shade=contact(scene),catShade=contact(scene);
  const pad=[contact(scene),contact(scene)],pos=new T.Vector3();
  return shot=>{
    const {set,t,bird,cat}=shot;
    for(const layer of layers)layer(shot);
    const onRoof=set==='ledge'&&t<5.56;
    if(onRoof)shade(bird,-1,-99,.85);
    else if(set==='flight')shade(bird,-1.8,-99,99,99,1.05,.92);
    else if(set==='balcony')shade(bird,-1.28,-.515);
    else shade(null);
    catShade(set==='balcony'&&t<55.31?cat:null,-1.28,-.515,99,.75,.47);
    for(let j=0;j<2;j++){
      if(onRoof&&t<5.16){
        pip.anchors[j?'footR':'footL'].getWorldPosition(pos);
        pad[j](pos,-1,-99,.85,.75,.225);
      }else pad[j](null);
    }
  };
}
