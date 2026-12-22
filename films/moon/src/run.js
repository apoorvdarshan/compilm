const P = params, T0 = Date.now(), T = []; const lap = n => T.push(`${n} ${((Date.now() - T0) / 1000).toFixed(1)}`); await ba.session.reset({ width: 1080, height: 1920, fps: 24 });
const { K } = await import('./kit.js'); Object.assign((await import('./picks.js')).PICKS, P.picks || {}); K.setup(); lap('setup'); const images = [];
const shoot = async (path, extra = {}) => { const r = await ba.render.frame({ path, percentage: P.pct, samples: P.samples, ...extra }); lap('frame'); images.push({ path, luma: Math.round((r.stats?.mean_luma ?? 0) * (r.stats?.mean_luma > 1.01 ? 1 : 255)) }); };
let range = null;
if (P.kind === 'asset') {
  K.studio(); const r = await K.asset(P.name, P.opts); lap('built'); T.push('[' + ((await import('./kit.js')).timings || []).map(x => x.join(' ')).join(', ') + ']'); K.scene().frame_set(P.frame); bpy.context.view_layer.update();
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const walk = o => { if (['MESH', 'CURVE'].includes(o.type) && !o.hide_render) for (const c of o.bound_box) { const w = o.matrix_world.matmul(K.Vector(Array.from(c))); [w.x, w.y, w.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); } for (const c of o.children) walk(c); }; walk(r.root);
  const c = lo.map((v, i) => (v + hi[i]) / 2), R = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, d = R * P.lens / 36 * 1.5 * P.dist * 1.35;
  const dirs = { front: [0, -1], back: [0, 1], side: [1, 0], left: [-1, 0], q: [0.6, -0.8], qb: [-0.6, 0.8] };
  for (const v of P.views) { const [x, y] = dirs[v] || dirs.q; K.camera([c[0] + x * d, c[1] + y * d, c[2] + d * 0.25 * P.z * 2], c, P.lens); bpy.context.view_layer.update(); await shoot(`${P.look}/${P.stamp}_${v}.png`, { height: 1080 }); }
} else {
  const m = await import(`./shots/${P.name}.js`); await m.build(K); lap('built'); T.push('[' + ((await import('./kit.js')).timings || []).map(x => x.join(' ')).join(', ') + ']'); range = K.story.SHOTS[P.name].slice(0, 2);
  if (P.kind === 'shot') for (const f of P.frames || [range[0], Math.round((range[0] + range[1]) / 2), range[1]]) { K.scene().frame_set(f); await shoot(`${P.look}/${P.stamp}_f${f}.png`, { frame: f }); }
}
return { images, range, problems: K.problems, laps: T };
