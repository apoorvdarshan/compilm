import Title from '../src/title.js';

export function setup(scene,camera) {
  camera.position.z=4*3.1;
  const card=new Title();
  scene.add(card.root);
  return t=>card.pose(t);
}
