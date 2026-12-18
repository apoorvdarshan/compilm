import { ledge, balcony, planter } from '../src/terrace.js'

export function setup(scene,camera) {
  const sets=[ledge(),balcony(),planter()]
  scene.add(...sets)
  return t=>{
    const shot=Math.floor(t)%6, i=shot%3
    const [x,y,z,dx,dy]=[
      [-.84,.14,12.7,2.2,3.3],[.58,.08,13,-1.9,2.8],[0,.09,11.2,0,.6],
      [-.13,.07,7.7,1.2,3.7],[1.92,.66,7.1,-1.3,1.7],[0,.61,6.1,.38,-.81]
    ][shot]
    camera.position.set(x+dx,y+dy,z)
    camera.lookAt(x,y,0)
    sets.forEach((set,j)=>{set.visible=i===j})
    sets[i].userData.update(t)
  }
}
