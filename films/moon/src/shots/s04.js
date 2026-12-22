// s04, frames 205-240: the frog on top of the sleeping moon. It stares. One slow blink. Croak.
export async function build(K) {
  const { fr, CUES, SHOTS } = K.story, [A, B] = SHOTS.s04, a = A - 6, b = B + 6, S = K.scene();
  K.setGlobals({ dusk: 0.25, glow: 0.1 });                                   // the hero's light, see s03
  // the moon first and alone, so its top can be measured by ray at every breath
  const moon = await K.asset('moon', {}, { location: [0, 9, 1.7], rotation: [0, 75 * Math.PI / 180, 0] });
  if (!moon.standin) { try { moon.face(a, { lidL: 1, lidR: 1, mouth: 0.15, smile: 0.1, puff: 0.3, brow: 0, blush: 0.6 }); } catch (e) { K.problems.push('s04 face: ' + e.message); } }
  const walk = (o, fn) => { fn(o); for (const c of o.children) walk(c, fn); };   // the moon's far-shot ink line is a fat band this close
  walk(moon.root, o => { for (const m of o.modifiers || []) if (m.type === 'SOLIDIFY') m.thickness *= 0.28; });
  // same snore clock as s01/s03 (in for 1.2 s, out for 1.4 s, every 2.6 s): the moon fills up under the frog and sinks after the croak
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, breath = f => { const u = ((((f - 1) / 24 - 0.4) % 2.6) + 2.6) % 2.6; return u < 1.2 ? sm(u / 1.2) : 1 - sm((u - 1.2) / 1.4 * 1.05); };
  const mz = []; for (let f = a; f <= b; f += 3) mz.push([f, [0, 9, 1.7 + 0.07 * breath(f)]]); K.key(moon.root, 'location', mz);
  const FX = 0.0, FY = 8.55;                                                  // a little to the camera side of the crown
  const topAt = f => { S.frame_set(f); K.bpy.context.view_layer.update(); const dg = K.bpy.context.evaluated_depsgraph_get(); let z = 9;
    for (let i = 0; i < 12; i++) { const h = S.ray_cast(dg, K.Vector([FX, FY, z]), K.Vector([0, 0, -1])); if (!h[0]) break; const p = h[1]; if (p.z < 4.95 && p.z > 4.2) return p.z; z = p.z - 0.01; } return 1.7 + Math.sqrt(9 - 0.2) + 0.07 * breath(f); };
  const tops = []; for (let f = a; f <= b; f += 4) tops.push([f, topAt(f)]); const z0 = tops.reduce((s, r) => s + r[1], 0) / tops.length;
  const slope = K.empty('s04_slope');
  // drawn shadow: the frog's own outline, stretched towards us down the slope (the real one was a vague patch, so the frog casts none)
  { S.frame_set(a); K.bpy.context.view_layer.update(); const dg = K.bpy.context.evaluated_depsgraph_get(), V = [], F = [], NU = 24, NV = 30, LEN = 0.6;
    const drop = (x, y) => { let z = 9; for (let i = 0; i < 12; i++) { const q = S.ray_cast(dg, K.Vector([x, y, z]), K.Vector([0, 0, -1])); if (!q[0]) break; if (q[1].z < 4.95 && q[1].z > 3) return q[1].z; z = q[1].z - 0.01; } return 1.7 + Math.sqrt(9 - x * x - (y - 9) ** 2); };
    const W = [[0, 0.33], [0.12, 0.33], [0.24, 0.3], [0.36, 0.265], [0.55, 0.235], [0.72, 0.215], [0.8, 0.205]], half = v => { let i = 0; while (i < W.length - 2 && v > W[i + 1][0]) i++; const t = (v - W[i][0]) / (W[i + 1][0] - W[i][0]); return W[i][1] + (W[i + 1][1] - W[i][1]) * t; };
    // far edge: two eye bumps; near edge tucks under the belly
    const end = x => 0.8 + 0.2 * Math.max(0, 1 - ((Math.abs(x) - 0.112) / 0.09) ** 2) ** 0.5 * (Math.abs(Math.abs(x) - 0.112) < 0.09 ? 1 : 0);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, v0 = j / NV, x0 = u * half(v0 * 0.8), v = v0 * end(x0), x = FX + x0 - 0.16 * v, y = FY - 0.02 - LEN * v; V.push([x, y, drop(x, y) + 0.006]); if (i && j) { const n = NU + 1, k = j * n + i; F.push([k - n - 1, k - 1, k, k - n]); } }
    // two small craters on the slope below it, in the moon's own crater colours and light (its real ones are wider than this frame)
    const disc = (cx, cy, rad, lift) => { const v = [[cx, cy, drop(cx, cy) + lift]], f = [], SG = 40, RG = 5; for (let q = 1; q <= RG; q++) for (let i = 0; i < SG; i++) { const g = 2 * Math.PI * i / SG, x = cx + rad * q / RG * Math.cos(g), y = cy + rad * q / RG * Math.sin(g); v.push([x, y, drop(x, y) + lift]); if (q === 1) f.push([0, 1 + i, 1 + (i + 1) % SG]); else { const o = 1 + (q - 2) * SG, n = o + SG, i2 = (i + 1) % SG; f.push([o + i, n + i, n + i2, o + i2]); } } return [v, f]; };
    const pits = [[0.25, 7.96, 0.115], [-0.255, 7.73, 0.06]].map(([x, y, q]) => [disc(x, y, q, 0.004), disc(x + 0.13 * q, y + 0.1 * q, q * 0.82, 0.006)]);
    const pit = [['#F9C98B', '#E99F82'], ['#FFE3A6', '#F9BA8C']].map((c, i) => K.toon(c, { name: 's04_pit' + i, soft: 0.17, at: 0.34, rim: 0, nightTint: 0.1 }));
    pits.forEach((two, n) => two.forEach(([v, f], i) => { const o = K.mesh(`s04_pit${n}_${i}`, v, f, pit[i], slope); o.visible_shadow = false; }));
    const sh = K.mesh('s04_shadow', V, F, K.glowMat('#DE8696', 1, 's04_shadow'), slope, false); sh.visible_shadow = false; K.key(slope, 'location', tops.map(([f, z]) => [f, [0, 0, z - tops[0][1]]])); }
  const frog = await K.asset('frog', {}, {});
  walk(frog.root, o => { o.visible_shadow = false; });   // the drawn one is enough
  K.key(frog.root, 'location', tops.map(([f, z]) => [f, [FX, FY, z - 0.012]])); frog.root.rotation_euler = [0.1, 0, 0.1];
  if (!frog.standin) { const bl = fr(CUES.frog_blink), cr = fr(CUES.croak);
    frog.idle(a, cr - 4); frog.look(a, 0, 0); frog.blink(bl - 3, 9); frog.croak(cr); }
  const sky = await K.asset('sky', { set: 'paddy' }, {});
  if (sky.standin) { K.sun({ energy: 3, dir: [-0.5, 0.7, -0.5] }); K.sun({ energy: 1.5, dir: [0.6, -0.7, -0.3], color: '#FF9A6A' }); }
  // hero light from s03, moved from its moon (y 18, 1.4 x) to ours: sun behind, the near side falls from peach into rose
  if (sky.front) { sky.front.data.driver_remove('energy'); sky.front.data.energy = 0.14; }
  const amb = Array.from(S.world.node_tree.nodes).find(n => n.bl_idname === 'ShaderNodeBackground'); if (amb) amb.inputs.get('Strength').default_value = 0.55;
  const lampOn = (name, loc, energy, color, roots, size = 0.7) => { const l = K.lamp(name, loc, { energy, color, size }); l.data.use_shadow = false; l.data.specular_factor = 0; const g = K.D.collections.new(name + '_on'); roots.forEach(q => walk(q, o => g.objects.link(o))); l.light_linking.receiver_collection = g; };
  lampOn('s04_form', [5.8, 14.9, 6.8], 2000, '#FFC45A', [moon.root, slope]); lampOn('s04_gold', [-1.0, 17.1, 5.3], 35700, '#FFA41E', [moon.root, slope]);
  lampOn('s04_lilac', [-3.0, 2.6, 4.2], 7500, '#2000FF', [moon.root, slope]);          // s03 has it low on the left; here it must reach the crown's near slope
  // form is weaker and gold lower than in s03: we look along the crown, which both would flood to cream; gold may only graze the crest
  await K.asset('distance', { set: 'paddy' }, {});
  // drifting seed fluff, always moving
  const h = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); }, fluff = K.glowMat('#FFF1C9', 0.95, 's04_fluff');
  for (let i = 0; i < 9; i++) { const x = (h(i + 40) - 0.5) * 1.3, y = 8.95 + 1.2 * h(i), z = z0 + 1.1 * h(i + 80), o = K.sphere('s04_f' + i, 0.0025 + 0.002 * h(i + 20), fluff, null, 10, 6), rows = [];
    for (let f = a; f <= b; f += 8) { const t = (f - A) / 24; rows.push([f, [x + 0.22 * t + 0.04 * Math.sin(t * 3 + i), y, z + 0.1 * t + 0.03 * Math.sin(t * 4 + i * 2)]]); } K.key(o, 'location', rows); }
  // a red dragonfly parks on its eye; the frog could not care less; the croak fires it off
  const bl = fr(CUES.frog_blink), c = fr(CUES.croak), zAt = f => { const k = tops.findIndex(r => r[0] >= f), q = tops[k < 0 ? tops.length - 1 : k], w = tops[Math.max(k - 1, 0)] || q; return q[0] === w[0] ? q[1] : w[1] + (q[1] - w[1]) * (f - w[0]) / (q[0] - w[0]); };
  const fly = dragonfly(K), P = [-0.125, -0.055, 0.452], off = [[a, [0.85, 0.3, 0.95]], [A, [0.36, 0.12, 0.82]], [A + 4, [0.13, 0.0, 0.70]], [A + 7, [0.02, -0.03, 0.72]], [A + 10, [-0.1, -0.05, 0.56]], [A + 12, P], [bl - 1, P], [bl + 1, [P[0], P[1], P[2] - 0.008]], [c - 3, P], [c, [P[0], P[1], P[2] - 0.03]], [c + 2, [-0.16, -0.1, 0.66]], [c + 5, [-0.24, -0.16, 0.92]], [c + 9, [-0.5, -0.2, 1.12]], [b, [-0.95, -0.2, 1.35]]];
  K.key(fly.root, 'location', off.map(([f, p]) => [f, [FX + p[0], FY + p[1], zAt(f) - 0.012 + p[2]]]));
  const lit = [frog.root, fly.root]; lampOn('s04_frog', [2.1, 5.85, z0 + 1.4], 560, '#FFE0A0', lit); lampOn('s04_frogEdge', [0.9, 10.1, z0 + 1.25], 1600, '#FFAE3A', lit); walk(fly.root, o => { o.visible_shadow = false; });
  const rot = (f, x, y, z) => [f, [x, y, z]]; K.key(fly.root, 'rotation_euler', [rot(a, 0.5, 0.1, 3.5), rot(A + 6, 0.6, -0.1, 3.6), rot(A + 10, 0.55, 0.35, 5.7), rot(A + 12, 0.5, 0.42, 5.8), rot(c - 1, 0.5, 0.36, 5.75), rot(c + 3, 0.9, -1.6, 4.4), rot(c + 7, 0.4, -5.4, 3.6), rot(b, 0.6, -6.1, 3.5)]);
  for (let f = a, i = 0; f <= b; f += (f >= A + 12 && f < c - 1) ? 5 : 1, i++) fly.flap(f, (f >= A + 12 && f < c - 1) ? (i % 2 ? 0.1 : 0.42) : [0.75, 0.1, -0.35, 0.2][i % 4]);
  // low, level, patient: a quick settle in, then a creep, then a kick back when the sac pops out
  const T = z => [0, 8.55, z0 + z]; K.cameraMove([[a, [0.12, 5.1, z0 + 0.1], T(0.42), 50], [A + 11, [0.05, 5.8, z0 + 0.07], T(0.39), 50], [c - 1, [0.0, 6.08, z0 + 0.06], T(0.37), 50], [c + 3, [0.0, 5.86, z0 + 0.06], T(0.365), 50], [b, [0.0, 5.96, z0 + 0.06], T(0.37), 50]]);
  S.frame_set(A);
}

// Small red dragonfly, head towards +X, origin under the thorax.
function dragonfly(K) {
  const root = K.empty('s04_fly'), red = K.toon(['#FF5A45', '#B02A62'], { name: 's04_red', rim: 0.2 }), inkM = K.glowMat(K.PAL.ink[0], 1, 'frogink'), wingM = K.toon(['#FFFFFF', '#CFE6FF'], { name: 's04_wing', rim: 0, at: 0.12, glow: 0.05 });
  const part = (n, r, sc, loc, m) => { const o = K.sphere('s04_' + n, r, m, root, 20, 12, sc); o.location = loc; K.ink(o, 0.0028); return o; };
  part('thorax', 0.016, [1.35, 1, 1], [0, 0, 0.018], red); part('head', 0.0125, [0.9, 1.25, 1], [0.03, 0, 0.02], red); for (const s of [-1, 1]) part('eye' + s, 0.0085, [1, 1, 1], [0.034, s * 0.0105, 0.025], inkM);
  for (let i = 0; i < 6; i++) part('tail' + i, 0.0098 - 0.0007 * i, [1.55, 1, 1], [-0.03 - 0.0225 * i, 0, 0.02 + 0.0012 * i * i * 0.6], red);
  const wings = []; for (const s of [-1, 1]) for (const k of [0, 1]) { const e = K.empty(`s04_w${s}${k}`, root); e.location = [k ? -0.008 : 0.01, s * 0.006, 0.03]; const L = 0.1 - 0.008 * k, W = 0.0145 + 0.003 * k, yaw = (k ? -0.32 : 0.12), pts = [];
    for (let i = 0; i < 28; i++) { const q = 2 * Math.PI * i / 28, u = (1 - Math.cos(q)) / 2, x = W * Math.sin(q) * (0.45 + 0.75 * u), y = L * u; pts.push([x * Math.cos(yaw) + y * Math.sin(yaw), s * (y * Math.cos(yaw) - x * Math.sin(yaw)), 0]); }
    K.mesh(`s04_wm${s}${k}`, pts, [pts.map((_, i) => i)], wingM, e, false); K.tube(`s04_wo${s}${k}`, pts, 0.0016, inkM, e, true); wings.push([e, s, k]); }
  const rows = wings.map(() => []); return { root, flap(f, a) { wings.forEach(([e, s, k], i) => { rows[i].push([f, [s * (k ? a * 0.8 : a), 0, 0]]); K.key(e, 'rotation_euler', rows[i], 'LINEAR'); }); } };
}
