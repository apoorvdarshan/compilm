import * as T from 'three';
import {paint} from '../src/paint.js';
export {frameRenderer} from '../src/finish.js';

export function setup(scene) {
  const pearl = new T.Mesh(new T.TorusKnotGeometry(.78,.25,180,48),paint('#54bbee'));
  scene.add(pearl);
  return t=>{ pearl.rotation.set(.2,t,.3); };
}
