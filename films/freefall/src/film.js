import * as T from 'three';
import Pip from './pip.js';
import Kitten from './kitten.js';
import Laundry from './laundry.js';
import Wedding from './wedding.js';
import Deli from './deli.js';
import Flight from './flight.js';
import Facades from './facades.js';
import Title from './title.js';
import {ledge,balcony,planter} from './terrace.js';
import {cues} from './cues.js';
import {harborLight} from './harbor.js';
import {effects} from './effects.js';
import {accents} from './accents.js';
export {frameRenderer} from './finish.js';

function pose(actor,visible,t,p) {
  const g=actor.root;
  g.visible=visible;
  if(!visible)return;
  const {x,y,z,pitch,yaw,roll,scale,stretch}=p;
  g.position.set(x,y,z);
  g.rotation.set(pitch,yaw,roll,'ZYX');
  const s=scale/Math.sqrt(stretch);
  g.scale.set(s,scale*stretch,s);
  actor.pose(t,p);
}

export async function setup(scene,camera) {
  const sky=await harborLight(scene);
  const pip=new Pip(), kitten=new Kitten();
  const laundry=new Laundry(), wedding=new Wedding(), deli=new Deli();
  const facades=new Facades(), flight=new Flight(),title=new Title();
  const terraces={ledge:ledge(),balcony:balcony(),planter:planter()};
  terraces.ledge.position.y=-1;
  terraces.balcony.position.y=-1.28;
  terraces.balcony.position.x=.335;
  scene.add(...Object.values(terraces));
  for(const actor of [pip,kitten,laundry,wedding,deli,facades,flight,title])scene.add(actor.root);
  pip.root.add(laundry.hat);
  const fx=effects(scene,pip,kitten);
  const eye=new T.Vector3(),bite=new T.Vector3(),tip=new T.Vector3();
  const distPerWidth=.5/camera.aspect/Math.tan(T.MathUtils.degToRad(camera.fov*.5));
  const info=scene.userData;
  info.cel=accents();
  return t=>{
    const shot=cues(t);
    const {set,w,x,y,pitch,yaw,roll,travel,gap,showBird,showCat,bird,cat}=shot;
    const dist=distPerWidth*w;
    camera.rotation.set(-pitch,yaw,roll,'YXZ');
    camera.position.copy(eye.set(0,0,dist).applyQuaternion(camera.quaternion));
    camera.position.x+=x;
    camera.position.y+=y;
    info.focus=dist;info.flash=shot.flash;info.warmth=shot.warmth;info.ink=shot.ink;
    sky(shot);
    pose(pip,showBird,t,bird);
    pose(kitten,showCat,t,cat);
    for(const name in terraces){
      const terrace=terraces[name];
      terrace.visible=name===set;
      if(terrace.visible)terrace.userData.update(t);
    }
    facades.root.visible=gap>0;
    if(gap)facades.pose(t,w,travel,gap);
    laundry.pose(t);
    wedding.root.visible=set==='wedding';
    if(wedding.root.visible)wedding.pose(t);
    if(showBird&&set==='deli'){
      pip.anchors.beak.getWorldPosition(bite);
      pip.anchors.lowerBeak.getWorldPosition(tip);
      bite.lerp(tip,.47);
    }
    deli.pose(t,bite);
    flight.root.visible=set==='flight';
    if(flight.root.visible)flight.pose(t,travel);
    title.pose(t);
    fx(shot);
  };
}
