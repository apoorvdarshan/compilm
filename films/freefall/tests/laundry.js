import * as THREE from 'three';
import Laundry from '../src/laundry.js';
import Pip from '../src/pip.js';

export function setup(scene,camera) {
  const load=new Laundry();
  const pip=new Pip();
  scene.add(load.root,pip.root); pip.root.add(load.hat);
  return t=>{
    const k=THREE.MathUtils.smoothstep(t,14.5,15.1);
    camera.position.z=(4.7-1.8*k)*3.1;
    pip.pose(t,{spread:.43,wind:.65,feet:.5,gazeY:t>14.1 ? .95 : -.68});
    load.pose(t);
  };
}
