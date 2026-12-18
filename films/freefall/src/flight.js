import * as T from 'three'
import {paint} from './paint.js'

const pi=Math.PI, Y=-1.8
const cream='#fff1bd', pine='#195960', rope='#713d43', brass='#ec9744'

function canvasMap(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  return map
}

// A staggered limestone sett pavement. Paint the narrow sun-facing bevel and
// the irregular flecks into the mip chain so the joints settle down at speed.
function paving(r){
  const map=canvasMap(1536,3072,c=>{
    c.fillStyle='#d49770'; c.fillRect(0,0,1536,3072)
    for(let row=0;row<64;row++){
      const y=row*48
      let x=(row%2)*46
      for(let i=0;i<16;i++){
        const w=i===15?1536+(row%2)*46-x:96+r(-14,14)
        for(const dx of [0,-1536]){
          c.save(); c.translate(x+dx,y)
          c.beginPath()
          c.moveTo(8,2); c.lineTo(w-10,r(1,4)); c.quadraticCurveTo(w-2,1,w-2,10)
          c.lineTo(w-2,38); c.quadraticCurveTo(w-3,46,w-10,46)
          c.lineTo(9,46); c.quadraticCurveTo(1,46,2,36); c.lineTo(2,9); c.closePath()
          c.fillStyle=`hsl(${r(28,37)},78%,${r(75,84)}%)`; c.fill()
          c.clip()
          c.fillStyle='#fff6cc99'; c.fillRect(0,0,w*.84,5); c.fillRect(0,0,5,34)
          c.fillStyle='#b069512e'; c.fillRect(12,42,w,6)
          for(let j=0;j<12;j++){
            c.fillStyle=j%2?'#bf6d5029':'#fff9cf50'
            c.fillRect(r(0,w),r(0,48),r(1,12),r(1,4))
          }
          c.restore()
        }
        x+=w
      }
    }
  })
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Overlapping little washes, projected across both the road and the stock.
function canopy(r){
  return canvasMap(768,1536,c=>{
    c.fillStyle='black'; c.fillRect(0,0,768,1536)
    for(let i=0;i<88;i++){
      const x=384+(i%2?1:-1)*r(65,270), y=r(0,1536)
      for(let j=0;j<70;j++){
        const a=x+r(-70,70), b=y+r(-108,108)
        c.fillStyle=`rgba(255,255,255,${r(.2,.68)})`
        for(const dy of [-1536,0,1536]){
          c.beginPath(); c.ellipse(a,b+dy,r(4,20),r(3,10),r(-1,1),0,2*pi); c.fill()
        }
      }
    }
  })
}

function finish(material,leaves,road=null,flags=false){
  const m=material.clone(),compile=material.onBeforeCompile
  m.customProgramCacheKey=()=>`riviera-${!!road}-${flags}`
  m.transparent=true
  m.depthWrite=!!road
  m.forceSinglePass=true
  m.onBeforeCompile=s=>{
    compile.call(material,s)
    s.uniforms.leaves={value:leaves}
    if(road)s.uniforms.contacts={value:road}
    s.vertexShader='varying vec3 street;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ${road||flags?'street=position;':'street=(instanceMatrix*vec4(position,1.)).xyz;'}
    `)
    s.fragmentShader='varying vec3 street; uniform sampler2D leaves,contacts;\n'+s.fragmentShader.replace('#include <tonemapping_fragment>',`
      float d=1./gl_FragCoord.w;
      vec2 p=street.xz+vec2(.52,-.35)*(street.y+1.8);
      float shade=texture2D(leaves,p/vec2(10.,20.)+.5).r;
      float border=smoothstep(1.15,3.4,abs(street.x));
      gl_FragColor.rgb*=mix(vec3(1.),vec3(.47,.53,.78),min(1.,shade*.78${road?'+border*.58':''}));
      ${road?'gl_FragColor.rgb*=mix(vec3(1.),vec3(.46,.38,.57),texture2D(contacts,vec2(street.x/12.+.5,(66.-street.z)/120.)).r);':''}
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.79,.57),.77*smoothstep(19.,61.,d));
      gl_FragColor.a*=1.-smoothstep(${road?'35.,54.':'32.,47.'},d);
      if(gl_FragColor.a<.002)discard;
      #include <tonemapping_fragment>
    `)
  }
  return m
}

export default class Flight {
  constructor(){
    this.root=new T.Group()
    const set=this.set=new T.Group()
    this.root.add(set)
    let seed=193
    const r=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const pick=a=>a[Math.floor(r(0,a.length))]
    const leaves=canopy(r), tiles=paving(r)
    const roadGeo=new T.PlaneGeometry(12,120).rotateX(-pi/2).translate(0,Y,6)
    tiles.repeat.set(1,5)
    let shade
    const contacts=canvasMap(512,4096,c=>{
      c.fillStyle='black'; c.fillRect(0,0,512,4096)
      c.scale(512/12,4096/120); c.translate(6,54)
      shade=(x,z,w,h)=>{
        c.save(); c.translate(x,z); c.scale(w,h)
        const wash=c.createRadialGradient(0,0,.36,0,0,1)
        wash.addColorStop(0,'#fff'); wash.addColorStop(1,'#fff0')
        c.fillStyle=wash; c.fillRect(-1,-1,2,2); c.restore()
      }
    })
    const road=new T.Mesh(roadGeo,finish(paint('#ffffff',{map:tiles,unlit:true}),leaves,contacts))
    road.renderOrder=-30
    set.add(road)

    const box=new T.BoxGeometry(), ball=new T.SphereGeometry(1,10,7)
    const bud=new T.SphereGeometry(1,7,4), trunk=new T.CylinderGeometry(.75,1,1,9)
    const tub=new T.CylinderGeometry(1,.74,1,14), ring=new T.TorusGeometry(1,.058,5,24)
    const tire=new T.TorusGeometry(1,.085,6,28)
    const panel=new T.CylinderGeometry(.07,1.59,.61,3,1,true,0,pi/7)
    const groups=new Map(), obj=new T.Object3D(), up=new T.Vector3(0,1,0)
    function put(g,c,x,y,z,w,h,l,rx=0,ry=0,rz=0){
      obj.position.set(x,y,z); obj.scale.set(w,h,l)
      if(rx.isQuaternion)obj.quaternion.copy(rx)
      else obj.rotation.set(rx,ry,rz)
      obj.updateMatrix()
      if(!groups.has(g))groups.set(g,[])
      groups.get(g).push([obj.matrix.clone(),c])
    }
    function rod(c,a,b,w){
      const v=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
      put(trunk,c,...a.map((p,i)=>(p+b[i])/2),w,v.length(),w,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
    }
    const leaf=(x,y,z,size,c=pick(['#468946','#83b838','#b4ce48','#327458']))=>
      put(bud,c,x,y,z,size*.43,size,size*.29,r(-1,1),r(-1,1),r(-1.4,1.4))
    function pot(x,y,z,a,flowers){
      if(y===Y)shade(x,z,a*1.62,a*1.55)
      put(tub,'#df6940',x,y+a*.53,z,a,a*1.06,a)
      put(tub,'#ff9957',x,y+a,z,a*1.1,a*.22,a*1.1)
      put(ball,'#763843',x,y+a*1.08,z,a,.03,a)
      const hue=pick(['#ff4962','#ffbd24','#ff6b88','#fff0cb'])
      for(let j=0;j<19;j++){
        const u=x+a*r(-.72,.72), v=z+a*r(-.8,.8), h=y+a*r(1.5,2.5)
        leaf(u,h-a*.37,v,a*.69)
        if(flowers){
          put(bud,hue,u,h,v,a*.32,a*.34,a*.31)
          put(bud,'#ffda5d',u,h+.045,v+a*.21,a*.15,a*.14,a*.15)
        }
      }
    }
    function tree(s,z){
      const x=s*4.06
      pot(x,Y,z,.61,false)
      rod('#915335',[x,Y,z],[x-s*.22,2.68,z+.2],.16)
      for(let j=0;j<6;j++){
        const u=x+r(-.5,.5), v=z+r(-1,1), h=r(2.2,3.65)
        rod('#8c4c33',[x-s*.15,.55,z],[u,h,v],.085)
        put(ball,pick(['#468541','#649e39','#a2bf36']),u,h,v,.84,.95,1)
        for(let k=0;k<25;k++){
          const a=r(0,2*pi), b=r(-.86,.86), f=Math.sqrt(1-b*b)
          const X=u+.79*Math.cos(a)*f,Z=v+Math.sin(a)*f
          leaf(X,h+b,Z,.24)
          if(k%5===0)put(ball,'#ff9020',X,h+b-.11,Z,.117,.13,.12)
        }
      }
    }
    function bike(s,z){
      const x=s*2.55, c='#169a9b'
      for(const a of [-.68,.68]){
        shade(x,z+a,.17,.45)
        put(tire,'#3e3542',x,Y+.47,z+a,.44,.44,.44,0,pi/2)
        put(ring,cream,x,Y+.47,z+a,.395,.395,.395,0,pi/2)
        for(let j=0;j<6;j++)put(box,'#a88e73',x,Y+.47,z+a,.014,.8,.013,j*pi/6)
      }
      const line=(a,b,col=c,w=.042)=>rod(col,[x-s*.05,Y+a[1],z+a[0]],[x-s*.05,Y+b[1],z+b[0]],w)
      const A=[-.68,.47],B=[-.14,.41],C=[-.31,1.02],D=[.44,1.02]
      line(A,B); line(A,C); line(B,C); line(B,D); line(C,D); line([.68,.47],[.35,1.32])
      line([.35,1.32],[.14,1.32],rope)
      put(ball,rope,x,Y+1.07,z-.32,.14,.068,.21)
      pot(x+s*.14,Y+.95,z+.69,.228,true)
    }
    function basket(x,y,z,kind){
      const col=['#ffda21','#f44421','#ff9721','#99bd2e'][kind]
      put(tub,'#c87937',x,y+.135,z,.406,.27,.406)
      for(let i=0;i<4;i++){
        const a=.338+.024*i
        put(ring,i%2?'#ffbb56':'#8c4931',x,y+.07+.064*i,z,a,a,a,pi/2)
      }
      for(let j=0;j<13;j++){
        const a=j*2.399, d=.095*Math.sqrt(j)
        const u=x+d*Math.cos(a), v=z+d*Math.sin(a), h=y+.46-d*.49+r(-.026,.026)
        put(ball,col,u,h,v,.105,kind?.106:.139,.108,r(-1,1),0,r(-1,1))
        if(j%3===0)leaf(u,h+.1,v,.085)
      }
    }
    function stand(s,z,flowers,cart){
      const x=s*3.52,h=r(.96,1.82), red=pick(['#eb4332','#d62d37','#f14b32','#179f94'])
      for(let j=-2;j<=2;j++)shade(x,z+.74*j,1.39,1.11)
      if(cart){
        // A freestanding barrow, with sun-bleached canvas parasol.
        rod(rope,[s*3.98,Y,z],[s*3.98,h+.45,z],.065)
        for(let j=0;j<14;j++){
          const a=j*pi/7
          put(panel,j%2?cream:'#ff962a',s*3.98,h,z,1,1,1,0,a)
        }
        put(ball,brass,s*3.98,h+.33,z,.12,.19,.12)
        for(const a of [-1.14,1.14]){
          put(tire,rope,s*2.596,Y+.49,z+a,.45,.45,.45,0,pi/2)
          for(let j=0;j<5;j++)put(box,brass,s*2.6,Y+.49,z+a,.055,.91,.054,j*pi/5)
          put(ball,pine,s*2.54,Y+.49,z+a,.08,.099,.099)
        }
      }else awning(s,z,h,red,flowers)
      put(box,'#773f37',x,Y+.51,z,1.43,1.02,3.63)
      for(let j=0;j<5;j++){
        put(box,j%2?'#ca773c':'#de8e43',s*2.79,Y+.12+j*.195,z,.094,.17,3.71)
        put(box,'#ce783e',x,Y+.12+j*.195,z+1.835,1.43,.17,.068)
      }
      for(let j=-1;j<=1;j++)put(box,'#984932',s*2.72,Y+.54,z+j*1.73,.08,1.08,.144)
      put(box,'#ffbf69',x,Y+1.05,z,1.62,.115,3.84)
      for(let i=0;i<4;i++){
        const v=z+(i-1.5)*.921
        for(let j=0;j<2;j++){
          const u=s*(2.99+j*.82)
          if(j)put(box,'#b96432',u,Y+1.24,v,.82,.26,.91)
          if(flowers)pot(u,Y+1.11+j*.26,v,.356,true)
          else basket(u,Y+1.11+j*.26,v,(i+j)%4)
        }
      }
      if(!cart)pot(s*2.96,Y,z+2.25,.38,true)
    }
    function awning(s,z,h,red,flowers){
      // Recessed bay, shutters, brass crossbar and a striped scalloped shade.
      put(box,pick(['#e99965','#ffcd81','#ffb06b']),s*5.03,.35,z,.48,4.3,4.7)
      put(box,pine,s*4.74,-.25,z,.17,3.1,3.76)
      for(const k of [-1,1]){
        const v=z+k*1.93
        put(box,rope,s*2.79,(Y+h)/2,v,.106,h-Y,.106)
        put(ball,brass,s*2.79,h+.064,v,.104,.15,.104)
        rod(brass,[s*2.77,h,v],[s*4.81,h+.68,v],.05)
        for(let j=0;j<10;j++)put(box,'#2e8681',s*4.57,j*.19-.85,v-k*.24,.14,.15,.69,0,0,s*.23)
      }
      put(box,rope,s*2.79,h,z,.09,.1,4.18)
      for(let j=0;j<12;j++){
        const c=j%2?cream:red,v=z+(j-5.5)*.36
        put(box,c,s*3.71,h+.315,v,2.26,.068,.36,0,0,s*.31)
        put(box,c,s*2.638,h-.126,v,.076,.228,.36)
        put(ball,c,s*2.638,h-.218,v,.049,.161,.18)
      }
      // Enamel shop medallions, alternating a lemon and a life buoy.
      const u=s*2.896,v=z+2.09
      put(box,rope,s*3.33,h+.69,v,1.48,.071,.074)
      rod(rope,[s*4.02,h+.69,v],[s*4.02,h,z+1.89],.048)
      if(flowers){
        put(tire,'#f44d3c',u,h+.32,v,.36,.36,1.26)
        for(let j=0;j<4;j++)put(box,cream,u+.36*Math.cos(j*pi/2),h+.32+.36*Math.sin(j*pi/2),v,.107,.139,.11)
      }else{
        put(ball,pine,u,h+.31,v,.383,.383,.065)
        put(ring,brass,u,h+.31,v+.045,.361,.361,.36)
        put(ball,'#ffdb21',u,h+.289,v+.074,.146,.226,.043,0,0,-.76)
        put(ball,'#a3d442',u-.075,h+.478,v+.088,.127,.051,.029,0,0,-.46)
      }
    }
    for(const s of [-1,1]){
      let i=0
      for(let z=-31+(s===1?3:0);z<52;z+=r(6.9,8.7),i++){
        const n=i+(s>0?2:0)
        stand(s,z,n%3===1,n%4===1)
        if(n%3===2)bike(s,z+3.95)
        else tree(s,z+4.12)
        if(n%3===0)continue
        const x=s*2.565,v=z-2.59
        shade(x,v,.36,.36)
        put(trunk,pine,x,Y+.35,v,.126,.7,.126)
        put(ball,pine,x,Y+.71,v,.141,.146,.141)
        put(tub,brass,x,Y+.594,v,.124,.069,.124)
        put(tub,pine,x,Y+.08,v,.195,.16,.195)
      }
    }
    const points=[],colors=[]
    for(const s of [-1,1]){
      for(let z=-25;z<51;z+=9){
        for(let j=0;j<9;j++){
          const a=j/9,b=(j+1)/9
          const point=u=>[s*(2.63+1.82*u),3.72-.74*Math.sin(pi*u),z+u*7]
          rod(rope,point(a),point(b),.016)
          if(!j)rod(rope,point(0),[s*4.9,4.22,z-1.4],.019)
          const p=point((a+b)/2); p[1]-=r(.45,.74)
          points.push(...point(a),...point(b),...p)
          const c=new T.Color(pick(['#ff5940','#fff5b7','#ffb927','#22bab3']))
          for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b)
        }
      }
    }
    // The opaque matte has already drawn. Resolve only the nearest market
    // surface per pixel before fading it into the illustration, so overlapping
    // fruit and leaves never build up a solid silhouette at the horizon.
    const mat=finish(paint('#ffffff',{shade:.87,rim:.16,side:T.DoubleSide}),leaves)
    const depth=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,colorWrite:false})
    depth.forceSinglePass=true
    depth.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        if(1./gl_FragCoord.w>47.)discard;
        #include <opaque_fragment>
      `)
    }
    this.blocks=[]
    for(const [g,items] of groups){
      const blocks=new Map()
      for(const item of items){
        const z=Math.floor(item[0].elements[14]/11)*11
        if(!blocks.has(z))blocks.set(z,[])
        blocks.get(z).push(item)
      }
      for(const [z,batch] of blocks){
        const mesh=new T.InstancedMesh(g,mat,batch.length)
        batch.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m); mesh.setColorAt(i,new T.Color(c))})
        const mask=new T.InstancedMesh(g,depth,0)
        mask.instanceMatrix=mesh.instanceMatrix; mask.count=batch.length
        mask.renderOrder=-29; mesh.renderOrder=-28
        this.blocks.push({z,mesh,mask})
        set.add(mask,mesh)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    this.flags=geo.attributes.position
    this.rest=points
    const flags=new T.Mesh(geo,finish(paint('#ffffff',{vertexColors:true,unlit:true,side:T.DoubleSide}),leaves,false,true))
    flags.renderOrder=-27
    set.add(flags)
    this.pose(0)
  }
  pose(t,travel=0){
    this.set.position.z=-travel
    for(const {z,mesh,mask} of this.blocks){
      mesh.visible=mask.visible=z-travel<19 && z-travel> -46
    }
    const a=this.flags.array
    for(let i=6;i<a.length;i+=9){
      const phase=this.rest[i+2]*2+t*6
      a[i]=this.rest[i]+.16*Math.sin(phase)
      a[i+1]=this.rest[i+1]+.074*Math.cos(phase*2)
    }
    this.flags.needsUpdate=true
  }
}
