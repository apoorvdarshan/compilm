import * as T from 'three';
import {shots} from './story.js';
import {frameRenderer} from './kit/finish.js';

// Each shot file is built on its own. A file that throws is left out of the
// film (and named in the log) instead of taking the film down with it.
export function makeFilm(mods,overs={}) {
  const cuts=[...new Set([...shots.map(s=>s.t0),...Object.values(mods).flatMap(m=>m.cuts||[])])].sort((a,b)=>a-b);
  return {
    cuts, frameRenderer,
    async setup(scene,camera,job) {
      const hud=new T.Scene(), look={}, built={}, drawn={};
      Object.assign(scene.userData,{hud,look,skipped:[],hudCamera:new T.OrthographicCamera(-job.w/job.h,job.w/job.h,1,-1,-10,10)});
      const ctx=name=>({T,name,renderer:job.renderer,w:job.w,h:job.h,aspect:job.w/job.h,look,job});
      for(const [name,m] of Object.entries(mods)) {
        try { const b=await m.build(ctx(name)); b.root.visible=false; scene.add(b.root); built[name]=b; }
        catch(e) { if(job.strict) throw e; scene.userData.skipped.push(`${name}: ${e.message}`); }
      }
      for(const [name,m] of Object.entries(overs)) {
        try { const b=await m.build(ctx(name)); hud.add(b.root); drawn[name]=b; }
        catch(e) { if(job.strict) throw e; scene.userData.skipped.push(`${name}: ${e.message}`); }
      }
      return t=>{
        Object.assign(look,{bg:[0,0,0],ink:1,flash:0,bloom:1,aberration:1,vignette:1,grain:1,exposure:1,
          tint:[1,1,1],invert:0,zoomBlur:0,centre:[.5,.5],warp:0,split:0,posterize:0});
        const s=shots.findLast(s=>t>=s.t0)??shots[0];
        const shot={...s,u:t-s.t0,dur:s.t1-s.t0};
        for(const name in built) built[name].root.visible=name===s.mod;
        camera.up.set(0,1,0);
        built[s.mod]?.update(t,shot,camera);
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        for(const name in drawn) drawn[name].update(t,shot,look);
      };
    },
  };
}
