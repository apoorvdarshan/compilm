import Flight from '../src/flight.js'

export function setup(scene,camera){
  const flight=new Flight()
  camera.position.z=15.5
  scene.add(flight.root)
  return t=>flight.pose(t,45*Math.min(1,Math.max(0,(t-42.6)/4.65)))
}
