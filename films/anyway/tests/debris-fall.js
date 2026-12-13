// debris fall timing probe: prints when each falling piece first touches down (shot E wants most of it down by ~14.3,
// the little house at T.landed = 14.4).   node render.mjs --test=debris-fall --t=14 --scale=0.1 --out=out/debris-fall
import * as THREE from 'three';
export const modules = ['debris'];
export const placeholders = ['ape', 'lizard'];

export async function setup(film) {
  const d = film.mods.debris;
  if (!d) { console.log('[test] no debris module'); return; }
  const P = new THREE.Vector3(), Q = new THREE.Quaternion();
  const ft = (h0, g, v0) => (Math.sqrt(v0 * v0 + 2 * g * h0) - v0) / g;
  const rows = [];
  for (const it of d.items) {
    d.pose(it, it.tf, P, Q);
    const h0 = Math.max(0.05, P.y - it.yLand), g = it.g ?? 20, v0 = it.v0 ?? 0, land = it.tf + ft(h0, g, v0);
    rows.push({ kind: it.kind, size: +Math.max(it.half.x, it.half.y, it.half.z).toFixed(1), tf: +it.tf.toFixed(2), h0: +h0.toFixed(1), g: +g.toFixed(0), v0: +v0.toFixed(1), land: +land.toFixed(2), x: +P.x.toFixed(0), z: +P.z.toFixed(0), house: it === d.house });
  }
  rows.sort((a, b) => a.land - b.land);
  for (const r of rows) console.log('[test] item ' + JSON.stringify(r));
  const late = rows.filter((r) => !r.house && r.land > 14.3);
  console.log(`[test] items: ${rows.length}, landing after 14.3 (not the little house): ${late.length}`);
  const hr = rows.find((r) => r.house); console.log('[test] little house touches down at ' + hr?.land);
  if (d.swarm && d.swarmPose) {
    const buckets = {}; let lateN = 0, lateSmall = 0;
    for (const p of d.swarm) {
      const o = d.swarmPose(p, p.tf), h0 = Math.max(0.05, o.y - o.yl), land = p.tf + ft(h0, p.g ?? 20, p.v0 ?? 0);
      const b = (Math.floor(land * 10) / 10).toFixed(1); buckets[b] = (buckets[b] ?? 0) + 1;
      if (land > 14.3) { lateN++; if (p.sc < 0.6) lateSmall++; }
    }
    console.log('[test] swarm landings by 0.1 s: ' + JSON.stringify(Object.fromEntries(Object.entries(buckets).sort())));
    console.log(`[test] swarm: ${d.swarm.length}, landing after 14.3: ${lateN} (small ${lateSmall})`);
    for (const t of [12.9, 13.0, 13.4, 13.9, 14.3, 14.6, 15.0]) {
      let hi = 0, hiSmall = 0; for (const p of d.swarm) { const o = d.swarmPose(p, t); if (o.y > 8) { hi++; if (p.sc < 0.6) hiSmall++; } }
      let hiI = 0; for (const it of d.items) { if (it === d.house) continue; d.pose(it, t, P, Q); if (P.y - it.yLand > 3) hiI++; }
      console.log(`[test] t=${t}: swarm above 8 m: ${hi} (small ${hiSmall}); items more than 3 m up (not the little house): ${hiI}`);
    }
  }
}

export function camera(t) { return { pos: [-37, 16, 116], look: [50, 52, -784], fov: 71 }; }