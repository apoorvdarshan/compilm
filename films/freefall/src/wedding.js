import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './paint.js'

const {sin,cos,PI,exp}=Math, tau=PI*2
const cream='#fff6d9', pearl='#fffdf5', rose='#f86577', red='#d82044', cherry='#ae153b',
  gold='#ffb439', honey='#e47a26', green='#127b68', mint='#65ba72', ink='#201731',
  coat='#33304e', lilac='#b3abdf', coral='#ff8065'
const sphere=new T.SphereGeometry(1,18,12), bead=new T.SphereGeometry(1,10,7)
const cylinder=new T.CylinderGeometry(1,1,1,48), cube=new T.BoxGeometry()
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const pulse=(t,a,w)=>exp(-(((t-a)/w)**2))
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
function item(p,geo,c,x,y,z,a=1,b=1,d=1){
  const m=new T.Mesh(geo,paint(c));m.position.set(x,y,z);m.scale.set(a,b,d);p.add(m);return m
}
const ball=(p,c,x,y,z,a,b=a,d=a)=>item(p,a<.135?bead:sphere,c,x,y,z,a,b,d)
const disk=(p,c,x,y,z,r,h)=>item(p,cylinder,c,x,y,z,r,h,r)
function line(p,c,r,...pts){
  const path=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)))
  return item(p,new T.TubeGeometry(path,Math.max(8,pts.length*2),r,7,false),c,0,0,0)
}
// Bake stationary details per paint into the coordinate space of their moving parent.
function bake(p){
  const batches=new Map()
  for(const m of [...p.children]){
    if(!m.isMesh)continue
    m.updateMatrix()
    if(!batches.has(m.material))batches.set(m.material,[])
    batches.get(m.material).push(m.geometry.clone().applyMatrix4(m.matrix))
    p.remove(m)
  }
  for(const [mat,geos] of batches)p.add(new T.Mesh(mergeGeometries(geos),mat))
}
function flower(p,x,y,z,r,c){
  for(let i=0;i<6;i++){
    const a=i*tau/6+x
    ball(p,c,x+sin(a)*r*.56,y+cos(a)*r*.56,z,r*.4,r*.57,r*.36).rotation.z=-a
  }
  ball(p,gold,x,y,z+r*.24,r*.4)
}
function terrace(root){
  const g=group(root,0,0,-2.1)
  for(const s of [-1,1]){
    for(let j=0;j<2;j++){
      disk(g,j?gold:cream,s*(3.22+j*.13),-.98,0,j?.045:.115,3.7)
    }
    for(let i=0;i<6;i++)disk(g,i%2?cream:gold,s*3.22,-2.6+i*.11,0,.29-i*.024,.12)
  }
  const arch=(u,r=3.22)=>[r*sin(u),.85+r*cos(u),0]
  for(let j=0;j<2;j++)line(g,j?gold:cream,j?.045:.115,
    ...Array.from({length:51},(_,i)=>arch(PI*(i/50-.5),3.22+j*.13)))
  for(let i=-47;i<=47;i++){
    const a=i*.032,[x,y]=arch(a,3.22+.12*sin(i*4))
    for(let j of [-1,1]){
      ball(g,j>0?mint:green,x+j*.15*sin(a),y+j*.15*cos(a),.06,.136,.35,.1).rotation.z=-a+j*.87
    }
    if(i%2===0)flower(g,x,y,.24,.19+.09*cos(i*2),[rose,cream,red,coral,pearl][Math.abs(i/2)%5])
  }
  for(const s of [-1,1]){
    for(let row=0;row<2;row++){
      const point=u=>[s*(.04+4.7*u),4.06-1.42*u-(.8+row*.45)*sin(PI*u),-.16-row*.45]
      line(g,gold,.017,...Array.from({length:21},(_,i)=>point(i/20)))
      for(let i=1;i<16;i++){
        const [x,y,z]=point(i/16)
        ball(g,cream,x,y,z,.045)
        if(row && i%2){
          ball(g,gold,x,y-.065,z,.049,.076,.05)
          ball(g,'#fff8ae',x,y-.18,z,.096,.136,.096)
        }
      }
    }
    for(const j of [-1,1]){
      ball(g,red,s*3.15+j*.19,.72,.18,.18,.34,.14).rotation.z=-j
      line(g,rose,.086,[s*3.15,.65,.17],[s*3.15+j*.18,.12,.19],[s*3.15+j*.13,-.45,.18],[s*3.12+j*.24,-.77,.17])
    }
    flower(g,s*3.15,.68,.34,.27,cream)
  }
  flower(g,0,4.06,.46,.4,red)
  // The balcony projects from the rear, leaving the entire drop clear in front.
  for(let i=-7;i<=7;i++){
    const x=.72*i
    disk(g,cream,x,-1.99,.18,.084,1.43)
    ball(g,'#ffd18c',x,-1.92,.18,.16,.38,.16)
    for(let j of [-1,1])disk(g,gold,x,-1.92+j*.37,.18,.15,.079)
  }
  for(const [y,h,d,c] of [[-1.21,.15,.4,cream],[-1.33,.09,.37,honey],[-2.81,.32,3.8,'#ffcd8c'],[-3.04,.14,3.78,cream],[-3.23,.25,3.47,'#df8066']])
    item(g,cube,c,0,y,0,12,h,d)
  for(let i=-6;i<=6;i++){
    const x=i*1.45
    line(g,red,.078,[x-.725,-3.08,1.92],[x,-3.52,1.92],[x+.725,-3.08,1.92])
    flower(g,x+.725,-3.07,1.96,.18,pearl)
  }
  bake(g)
}
function berry(p,x,y,z,r){
  ball(p,red,x,y,z,r,r*.97,r)
  ball(p,'#ff9b98',x-r*.32,y+r*.38,z+r*.82,r*.19,r*.12,r*.095)
  line(p,green,r*.082,[x,y+r*.8,z],[x+r*.21,y+r*1.53,z],[x+r*.74,y+r*1.92,z])
  ball(p,mint,x+r*.64,y+r*1.57,z,r*.57,r*.21,r*.15).rotation.z=.39
}
function cakeHalf(root,s){
  const base=group(root,0,-2.2,0)
  function half(g,c,y,r,h,b=r){
    item(g,new T.CylinderGeometry(r,b,h,40,1,false,s<0?-PI:0,PI),c,0,y,0)
    item(g,cube,c,s*.005,y,0,.01,h,b*1.99)
  }
  half(base,cream,-.15,1.55,.13)
  half(base,gold,-.068,1.62,.074)
  half(base,pearl,-.012,1.54,.055)
  half(base,'#e54a66',-.56,1.49,.73,1.64)
  for(let i=0;i<12;i++){
    const a=(i+.5)*PI/12
    ball(base,i%2?rose:'#ff8693',s*1.55*sin(a),-.64,1.55*cos(a),.235,.59,.165).rotation.y=s*a
    ball(base,cream,s*1.55*sin(a),-.31,1.55*cos(a),.24,.31,.19).rotation.y=s*a
    ball(base,gold,s*1.58*sin(a),-.59,1.58*cos(a),.066,.108,.066)
  }
  bake(base)
  // Buried until impact, the torn sponge and buttercream cradle Pip.
  const crater=group(base)
  half(crater,'#f5ac59',.41,.62,.86,.58)
  half(crater,cherry,.55,.643,.085)
  half(crater,cream,.81,.685,.32)
  for(let i=0;i<8;i++){
    const x=.115*i
    ball(crater,pearl,s*x,1.015+.164*x*x,.917,.175,.147+.056*sin(i*3+s),.239)
    ball(crater,cream,s*x,.913,1.02,.106,.175+.083*cos(i*4+s),.105)
    ball(crater,i%3?cream:rose,s*x,.34+.082*sin(i*3),.622,.115,.061,.079)
  }
  for(let i=0;i<6;i++)ball(crater,cream,s*(.55+i*.037),1.087+i*.087,.698,.148-i*.013,.13,.129)
  berry(crater,s*.482,1.174,.971,.108)
  bake(crater)
  const layers=[]
  let floor=0
  for(const [k,[r,h,n]] of [[1.35,.93,9],[.99,.81,7],[.638,.66,5]].entries()){
    const g=group(base,0,floor,0)
    half(g,cream,h/2,r,h)
    half(g,'#ffc592',.136,r+.014,.09)
    half(g,gold,.193,r+.019,.024)
    half(g,pearl,h-.077,r+.041,.154)
    const point=(a,radius,y)=>[s*radius*sin(a),y,radius*cos(a)]
    for(let i=0;i<n;i++){
      const a=(i+.5)*PI/n
      const len=r*PI/n
      ball(g,pearl,...point(a,r,h-.116),len*.55,.18+.06*sin(i*7+k),.07).rotation.y=s*a
      if(i%2===0)berry(g,...point(a,r-.119,h+.09),.108)
      else ball(g,'#463965',...point(a,r-.117,h+.082),.093)
      if(k<2){
        line(g,'#f59a82',.022,...Array.from({length:7},(_,j)=>point((i+j/6)*PI/n,r+.035,h-.25-.149*sin(PI*j/6))))
        ball(g,red,...point(i*PI/n,r+.031,h-.247),.049,.069,.048)
      }
      for(let j=0;j<3;j++){
        const b=(i+(j+.5)/3)*PI/n
        ball(g,pearl,...point(b,r,.069),.096,.082,.084)
        ball(g,pearl,...point(b,r,h-.008),.102,.076,.095)
      }
    }
    if(k===2)flower(g,s*.138,h+.078,.2,.157,rose)
    bake(g);layers.push({g,floor,r});floor+=h
  }
  return {s,base,crater,layers}
}

function newlywed(root,s){
  const bride=s===-1
  const feather=bride?'#efe2ff':'#686797', chest=bride?pearl:'#40a8a6'
  const feet=group(root,1.86*s,-2.65,-.56)
  ball(feet,'#d68264',0,.008,.03,.596,.015,.379)
  for(let j of [-1,1]){
    const x=.26*j
    disk(feet,honey,x,.23,0,.068,.43)
    for(let k=-1;k<=1;k++)ball(feet,coral,x+.1*k,.063,.19,.074,.065,.223).rotation.y=.45*k
  }
  bake(feet)
  const body=group(feet,0,.24,0)
  const neck=group(body,0,1.67,0)
  ball(neck,feather,0,.383,0,.508,.848,.484)
  ball(neck,chest,0,.274,.117,.493,.781,.45)
  if(!bride)for(let i=-1;i<=1;i++)
    ball(neck,'#70caba',i*.136,.327+.047*Math.abs(i),.56-.017*Math.abs(i),.071,.105,.029).rotation.z=-i*.35
  bake(neck)
  ball(body,bride?cream:coat,0,.91,0,.82,1.08,.7)
  ball(body,feather,0,1.66,-.022,.614,.973,.582)
  ball(body,chest,0,1.57,.182,.576,.787,.515)
  ball(body,pearl,0,1.13,.43,.421,.754,.31)
  for(let j of [-1,1]){
    if(!bride){
      ball(body,'#514366',j*.347,1.114,.592,.113,.616,.084).rotation.z=-j*.38
      ball(body,red,j*.166,1.604,.741,.217,.131,.111).rotation.z=j*.32
      ball(body,gold,0,1.011+j*.158,.753,.06)
    }else for(let i=0;i<7;i++){
      const a=i*.203
      ball(body,cream,j*.6*sin(a),1.451-.21*cos(a),.722*cos(a),.076)
    }
  }
  if(bride){
    flower(body,0,1.204,.803,.166,rose)
    for(let j=-5;j<=5;j++)ball(body,pearl,j*.157,.327,.53*cos(j*.31),.175,.36,.19).rotation.z=-j*.107
  }else{
    ball(body,cherry,0,1.6,.82,.102)
    flower(body,s*.47,1.338,.706,.158,coral)
  }
  bake(body)
  const wings=[-1,1].map(j=>{
    const w=group(body,j*.57,1.44,.248)
    ball(w,bride?lilac:coat,j*.076,-.459,0,.273,.626,.312)
    for(let i=-1;i<=1;i++)ball(w,bride?feather:'#514366',.082*j,-.77-i*.064,i*.18,.189,.43,.153)
    bake(w);return w
  })
  const head=group(body,0,2.54,0)
  ball(head,feather,0,0,0,.715,.749,.68)
  ball(head,bride?pearl:'#8582ae',0,-.182,.241,.649,.507,.511)
  if(bride){
    for(let j=-4;j<=4;j++){
      const x=j*.176
      ball(head,j%2?cream:pearl,x,-.2,-.496,.205,1.01-.04*cos(j*2),.189).rotation.z=x*.26
      flower(head,x*.88,.56-.28*x*x,.35-.12*x*x,.148,j%2?rose:cream)
    }
    for(let i=0;i<14;i++)ball(head,cream,-.698+.019*i,.502-i*.122,-.347,.043)
    for(let j=-1;j<=1;j++)ball(head,pearl,j*.668,-.318,.082,.101)
  }else{
    const hat=group(head,0,.55,0)
    disk(hat,ink,0,.06,0,.816,.108)
    item(hat,new T.CylinderGeometry(.607,.498,.78,42),coat,0,.478,0)
    disk(hat,ink,0,.881,0,.642,.092)
    disk(hat,red,0,.244,0,.54,.204)
    disk(hat,gold,0,.15,0,.545,.035)
    flower(hat,s*.424,.267,.362,.139,cream)
    bake(hat);head.userData.hat=hat
    const dollop=group(hat,0,.901,.133)
    ball(dollop,pearl,0,0,0,.452,.145,.483)
    for(let i=-1;i<=1;i++)ball(dollop,cream,i*.128,-.077,.462,.091,i?.123:.223,.097)
    berry(dollop,-.031,.181,.18,.163)
    bake(dollop);head.userData.dollop=dollop
  }
  for(let j of [-1,1]){
    ball(head,bride?'#ff9f9c':'#bd789a',j*.454,-.209,.592,.171,.085,.056).rotation.y=j*.51
    ball(head,cream,j*.066,-.128,.75,.089,.064,.067)
  }
  bake(head)
  const jaw=group(head,0,-.232,.673)
  ball(jaw,honey,0,-.057,.134,.172,.079,.245)
  ball(jaw,cherry,0,-.009,.141,.151,.044,.213)
  ball(jaw,rose,0,.01,.207,.098,.034,.123);bake(jaw)
  ball(head,gold,0,-.194,.807,.19,.103,.277)
  const eyes=[-1,1].map(j=>{
    const socket=group(head,j*.31,.082,.603)
    socket.rotation.y=j*.293
    const eye=group(socket)
    ball(eye,pearl,0,0,0,.259,.301,.185)
    const pupil=group(eye,0,0,.17)
    ball(pupil,ink,0,0,0,.145,.183,.065)
    ball(pupil,pearl,-.04,.072,.057,.045)
    ball(pupil,cream,.051,-.05,.059,.019)
    bake(pupil)
    const lid=group(socket)
    line(lid,ink,.02,[-.228,0,.09],[0,-.061,.187],[.228,0,.09])
    if(bride)for(let i=0;i<3;i++)line(lid,ink,.014,[j*(.131+.043*i),-.03,.137],[j*(.189+.061*i),-.097+i*.044,.144])
    bake(lid)
    const brow=group(socket)
    line(brow,ink,bride?.018:.034,[-.151,0,0],[0,.05,.031],[.15,0,0])
    return {j,socket,eye,pupil,lid,brow}
  })
  const splat=group(head,-s*.397,-.235,.691)
  ball(splat,cream,0,0,0,.31,.14,.135)
  for(let i=-2;i<=2;i++)ball(splat,pearl,i*.098,-.068,.031,.079,.156+.172*cos(i*5+s)**2,.088)
  berry(splat,0,.07,.045,.122)
  bake(splat)
  return t=>{
    const u=t-18.65,kiss=ease(16.6,18.46,t)*(1-ease(0,.135,u))
    const shock=ease(.024,.187,u),jump=pulse(u,.194,.129),fall=ease(20.47,20.94,t)
    const shake=shock*(.045*exp(-Math.max(0,u)*1.8)+.012)*sin(52*u+s)
    const glance=ease(18.27,18.51,t)*(bride?0:1)
    body.rotation.z=s*(.067+.152*kiss-.104*jump-.05*shock+.08*fall)+shake
    body.scale.y=1+.014*sin(5*t+s)-.06*pulse(u,.051,.048)+.088*jump-.054*fall
    neck.scale.y=1+.595*kiss
    head.position.x=-s*(.06+.077*kiss)
    head.position.y=2.728+.695*kiss-.134*fall
    head.rotation.y=-s*(.76+.394*kiss-.51*shock+.23*fall)+shake
    head.rotation.x=-.11-.26*kiss-.24*glance*(1-shock)-.19*jump+.25*shock+.365*fall
    head.rotation.z=-s*(.08+.23*kiss+.155*jump)+shake*2
    if(!bride){
      const hat=head.userData.hat
      hat.position.y=.55+.73*pulse(u,.316,.161)+.127*pulse(u,.642,.067)+.08*shock
      hat.rotation.z=-.124-.342*shock+.661*jump
      const dollop=head.userData.dollop
      dollop.visible=u>.38
      dollop.scale.setScalar(ease(.38,.444,u)+.185*pulse(u,.47,.064))
    }
    wings.forEach((w,i)=>{w.rotation.z=(i*2-1)*(.199+.193*kiss+1.23*jump+.463*shock+shake*4);w.rotation.x=-.36-.48*kiss})
    jaw.rotation.x=.04+shock*(.751+.192*sin(24*u)*exp(-u)+.158*fall)+shake
    splat.visible=u>.122
    splat.scale.set(1+.4*jump,1+.157*shock*sin(32*u)*exp(-Math.max(0,u)*2)+.31*fall,1)
    for(const {j,socket,eye,pupil,lid,brow} of eyes){
      const shut=ease(17.24,17.62,t)*(1-glance)*(1-shock)
      const blink=Math.max(shut,pulse(u,.085,.055),pulse(u,bride?.887:1.197,.055),pulse(u,1.947,.047))
      socket.position.z=.603-(j===-s?.268*ease(.25,.59,kiss):0)
      eye.scale.set(1+.171*shock,(1+.212*shock+.194*jump)*Math.max(.015,1-blink),1+.512*shock)
      eye.position.z=.104*jump
      eye.visible=blink<.68;lid.visible=!eye.visible
      pupil.scale.setScalar(1-.46*shock)
      pupil.position.z=.17+.083*shock
      pupil.position.x=-j*.043-s*(.068*shock+.032*(1-shock))+.012*sin(u*38)*shock
      pupil.position.y=.095*glance*(1-shock)-.021*shock-.06*fall
      brow.position.set(0,.324+.062*shock+.056*jump-.174*blink,.012)
      brow.rotation.z=-j*(.132+.31*shock)+shake
    }
  }
}

export default class Wedding{
  constructor(){
    this.root=new T.Group()
    terrace(this.root)
    this.couple=[-1,1].map(s=>newlywed(this.root,s))
    this.cake=[-1,1].map(s=>cakeHalf(this.root,s))
    let seed=131
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    this.bits=Array.from({length:109},(_,i)=>{
      const g=group(this.root),r=.034+random()**2*.123,s=i%2?1:-1
      if(i%9===0){berry(g,0,0,0,.124);bake(g)}
      else ball(g,[cream,pearl,cream,gold,rose,cream,'#483b6f'][i%7],0,0,0,r,r*(1+random()),r)
      return {g,s,late:i>=76,delay:random()*.138,x:random()*.52,y:random()*.56,z:random()*1.31,v:1.62+random()*6,h:2+random()*8,w:random()*14-7}
    })
    this.pose(16.5)
  }
  pose(t){
    const u=t-18.65,split=ease(0,.34,u),punch=ease(20.45,20.74,t)
    for(const act of this.couple)act(t)
    for(const {s,base,crater,layers} of this.cake){
      crater.visible=u>.089
      crater.scale.y=.68+.32*split+.14*pulse(u,.283,.091)
      base.position.x=s*1.32*punch
      base.position.y=-2.2-.27*punch-.18*pulse(u,.202,.102)
      base.rotation.z=-s*.212*punch
      layers.forEach(({g,floor},i)=>{
        const hit=ease(.026*(2-i),.304,u),bounce=pulse(u,.372,.106)
        g.position.x=s*((.34+.231*i)*hit+.099*bounce)
        g.position.y=floor*(1-.438*split)-(.174*i)*split+.126*bounce
        g.rotation.z=-s*(.124+.146*i)*(hit+.251*bounce)
        g.scale.y=1-.19*pulse(u,.121,.073)-(.21+i*.092)*hit+.09*bounce
        g.scale.x=1+.089*pulse(u,.127,.089)
      })
    }
    for(const {g,s,late,delay,x,y,z,v,h,w} of this.bits){
      const a=(late?t-20.49:u)-delay
      g.visible=a>=0&&a<1.58
      if(!g.visible)continue
      g.position.set(s*(x+v*a),(late?-1.94:.41)-y+(late?h*.45:h)*a-9*a*a,z+.13+a*.46)
      g.rotation.set(a*w,0,-s*(.49+a*w))
      g.scale.setScalar(1-ease(1.13,1.58,a))
    }
  }
}
