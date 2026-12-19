import * as T from 'three';

// Where the eyes go. Everything here runs once, in build(), from a seeded
// generator, so every worker lays out the same eyes.
export function rng(seed=1) {
  let s=(seed*2654435761)>>>0||1;
  return ()=>{ s^=s<<13; s>>>=0; s^=s>>17; s^=s<<5; s>>>=0; return s/4294967296; };
}

// The matrix for one eye: centre, the way it faces, its width in world units,
// roll in radians about the facing direction.
const X=new T.Vector3(), Y=new T.Vector3(), Z=new T.Vector3(), UP=new T.Vector3(0,1,0);
export function place(pos,normal,size,roll=0) {
  Z.copy(normal).normalize();
  X.crossVectors(UP,Z); if(X.lengthSq()<1e-4) X.set(1,0,0); X.normalize();
  Y.crossVectors(Z,X);
  const m=new T.Matrix4().makeBasis(X,Y,Z);
  m.multiply(new T.Matrix4().makeRotationZ(roll)).scale(new T.Vector3(size,size,size));
  return m.setPosition(pos.x+Z.x*.004,pos.y+Z.y*.004,pos.z+Z.z*.004);
}

// Scatter eyes over a flat rectangle without letting them overlap.
//   surface {origin, u, v, normal}: centre, half-width vector, half-height vector, facing.
//   size [smallest, largest] width; small ones are far more common.
//   avoid [{at:Vector3, r}] keeps clear of world points (a window, her shadow).
// Returns [{matrix,pos,normal,size,surface}], biggest first.
export function onRect(surface,{count=200,size=[.06,.3],rnd=rng(1),gap=1.1,roll=.5,sideways=.08,margin=.04,avoid=[],power=2.2}={}) {
  const out=[], hu=surface.u.length(), hv=surface.v.length();
  const sizes=Array.from({length:count},()=>size[0]+(size[1]-size[0])*rnd()**power).sort((a,b)=>b-a);
  for(const s of sizes) {
    for(let tries=0;tries<40;tries++) {
      const a=(rnd()*2-1)*(1-margin-s*.5/hu), b=(rnd()*2-1)*(1-margin-s*.35/hv);
      const pos=surface.origin.clone().addScaledVector(surface.u,a).addScaledVector(surface.v,b);
      if(out.some(o=>o.pos.distanceTo(pos)<(o.size+s)*.5*gap)) continue;
      if(avoid.some(o=>o.at.distanceTo(pos)<o.r+s*.5)) continue;
      const r=(rnd()-.5)*2*roll+(rnd()<sideways?Math.PI/2:0);
      out.push({matrix:place(pos,surface.normal,s,r),pos,normal:surface.normal.clone(),size:s,surface});
      break;
    }
  }
  return out;
}

// Turn placements into the list crowd() wants. The eyes open as a wave moving
// out from `origin` at `speed` units a second, starting at t0, and all find
// her at `lock` (pass a function of the placement for something else).
const HUES=[.0,.96,.08,.52,.83,.33,.58];
export function wave(placements,{origin,t0=0,speed=2,jitter=.2,lock=1e9,rnd=rng(2),hues=HUES,glow=[.4,1.3],odd=.3}={}) {
  return placements.map((p,i)=>{
    const k=rnd();
    return {matrix:p.matrix,
      open:t0+(origin?p.pos.distanceTo(origin)/speed:0)+rnd()*jitter,
      lock:typeof lock==='function'?lock(p,i):lock+rnd()*.06,
      seed:rnd()*60, hue:hues[Math.floor(rnd()*hues.length)]+(rnd()-.5)*.04,
      kind:k<odd*.5?1:k<odd*.8?2:k<odd?3:0, // round, slit, goat, double
      pupil:.34+.14*rnd(), glow:glow[0]+(glow[1]-glow[0])*rnd(), rest:.78+.3*rnd()};
  });
}
