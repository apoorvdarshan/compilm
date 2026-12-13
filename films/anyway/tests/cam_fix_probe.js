// probe for the camera fix: logs tree positions near the lane, ape joints and flight, lizard head path
import * as THREE from 'three';
import { state } from '../src/story.js';
export const modules = ['street', 'ape', 'lizard', 'debris'];
const f1 = (v) => v ? [v.x, v.y, v.z].map((a) => a.toFixed(1)).join(',') : 'null';
export async function setup(film) {
  const st = film.mods.street;
  if (st?.foliage) {
    const trees = st.foliage.filter((p) => (p.kind === 'broadleaf' || p.kind === 'pine') && p.z > 200 && p.z < 320 && p.x > -30 && p.x < 10);
    console.log('[test] probe trees ' + trees.map((p) => p.kind[0] + '(' + p.x.toFixed(1) + ',' + p.z.toFixed(1) + ' h' + p.height.toFixed(1) + ')').join(' '));
  }
  const ape = film.ctx.get('ape');
  const saved = film.S;
  for (const t of [2.15, 2.5, 3.3, 3.85]) {
    const S = state(t); film.S = S; ape.update(t, S);
    const j = (n) => f1(ape.joint(n, new THREE.Vector3()));
    console.log('[test] probe ape t=' + t + ' head ' + j('head') + ' eyeL ' + j('eyeL') + ' eyeR ' + j('eyeR') + ' mouth ' + j('mouth') + ' chest ' + j('chest') + ' crystal ' + j('crystal') + ' shL ' + j('shoulderL') + ' shR ' + j('shoulderR') + ' hair ' + j('hairTop'));
  }
  let fl = '';
  for (let t = 12.6; t <= 15.31; t += 0.15) { const S = state(t); film.S = S; ape.update(t, S); fl += ' t' + t.toFixed(2) + ':' + f1(ape.joint('chest', new THREE.Vector3())); }
  console.log('[test] probe apeflight' + fl);
  const liz = film.ctx.get('lizard');
  let lp = '';
  film.ctx.camera.position.set(70, 50, 125);
  for (let t = 16.0; t <= 19.41; t += 0.2) { const S = state(t); film.S = S; liz.update(t, S); lp += ' t' + t.toFixed(1) + ':' + f1(liz.joint('head', new THREE.Vector3())) + '/c' + f1(liz.joint('chest', new THREE.Vector3())); }
  console.log('[test] probe lizhead' + lp);
  const deb = film.mods.debris;
  if (deb) console.log('[test] probe debris keys ' + Object.keys(deb).slice(0, 40).join(','));
  film.S = saved;
}
export function camera(t, S, film) { return { pos: [-10, 1.6, 285], look: [0, 40, 30], fov: 40 }; }
