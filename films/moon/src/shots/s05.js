// s05, frames 241-312. A: from behind her, three prods with a very long bamboo pole, the cheek wobbles like jelly.
// Cut at 293. B: flat wide, she honks twice. Birds leave, the pole falls over. The moon sleeps on.
const CUT = 293, F0 = 235, F1 = 318;
const PROD = [255, 270, 284], HONK = [296, 303];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const curve = rows => f => { if (f <= rows[0][0]) return rows[0][1]; for (let i = 1; i < rows.length; i++) if (f <= rows[i][0]) { const [a, va] = rows[i - 1], [b, vb] = rows[i]; const t = ease((f - a) / (b - a)); return Array.isArray(va) ? mix3(va, vb, t) : lerp(va, vb, t); } return rows[rows.length - 1][1]; };
// The film's one snore clock (same maths as s01): lungs 0..1.
const fill = f => { const u = ((((f - 1) / 24 - 0.4) % 2.6) + 2.6) % 2.6; return u < 1.2 ? ease(u / 1.2) : 1 - ease((u - 1.2) / 1.4 * 1.05); };
const jelly = (f, at, amp, decay = 0.13, w = 1.15) => f < at ? 0 : amp * Math.exp(-(f - at) * decay) * Math.cos((f - at) * w);

// Distance of the pole tip from the resting cheek, metres; negative pushes the cheek in.
const gap = curve([[235, 0.5], [242, 0.4], [249, 0.62], [254, 0.05], [257, -0.38], [259, -0.3], [261, 0.1], [264, 0.45], [267, 0.5], [270, -0.08], [272, -0.72], [274, -0.6], [276, 0.1], [279, 0.7], [281, 0.75], [284, -0.15], [286, -1.15], [289, -1.25], [291, 0.1], [294, 0.6]]);
const RELEASE = [[260, 0.36], [275, 0.66], [290, 1.15]];
const dent = f => { let d = Math.max(0, -gap(f)); for (const [at, a] of RELEASE) if (f >= at) d += jelly(f, at, -a * 0.75); return d; };
const wide = f => { let d = 0.25 * Math.max(0, -gap(f - 2)); for (const [at, a] of RELEASE) if (f >= at + 2) d += jelly(f, at + 2, a * 0.28, 0.09, 0.85); return d; };

// The pole, shared with s06. rest = where it ends up on frame 312: lying across the road, tip at the water's edge.
export const POLE = { L: 6.9, sag: -0.06, rest: { base: [-1.9, -3.85, 0.6], tip: [-1.2, 3.0, 0.6] } };
export const poleTurn = (K, base, tip) => { const q = K.Vector(tip.map((v, i) => v - base[i])).to_track_quat('X', 'Z'); return [q.w, q.x, q.y, q.z]; };
export function restingPole(K) { const { base, tip } = POLE.rest, pole = bamboo(K); pole.location = base; pole.rotation_quaternion = poleTurn(K, base, tip); pole.data.shape_keys.key_blocks.get('bow').value = POLE.sag; return pole; }
export function bamboo(K) {
  const N = 57, SG = 10, vs = [], bow = [], fs_ = [], grip = 0.9, L = POLE.L;
  for (let i = 0; i < N; i++) { const x = L * i / (N - 1), node = i % 7 === 0 ? 1.28 : 1, r = lerp(0.062, 0.036, i / (N - 1)) * node; const b = x > grip ? Math.sin(Math.PI * (x - grip) / (L - grip)) : -(grip - x) * Math.PI / (L - grip);
    for (let j = 0; j < SG; j++) { const a = 2 * Math.PI * j / SG; vs.push([x, r * Math.cos(a), r * Math.sin(a)]); bow.push(x, r * Math.cos(a), r * Math.sin(a) + 0.62 * b); } }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < SG; j++) fs_.push([i * SG + j, (i + 1) * SG + j, (i + 1) * SG + (j + 1) % SG, i * SG + (j + 1) % SG]);
  fs_.push(Array.from({ length: SG }, (_, j) => j)); fs_.push(Array.from({ length: SG }, (_, j) => (N - 1) * SG + SG - 1 - j));
  // three leaves nobody bothered to cut off, near the tip
  for (const [x, s, dz] of [[5.6, 1, 0.5], [5.62, -1, 0.35], [6.35, 1, 0.42]]) { const o = vs.length, w = 0.075, b = 0.62 * Math.sin(Math.PI * (x - grip) / (L - grip));
    const lf = [[x, 0, 0], [x - 0.22, s * 0.16 - w * 0, dz * 0.55 + w], [x - 0.62, s * 0.3, dz * 0.62], [x - 0.3, s * 0.18, dz * 0.4 - w]]; for (const p of lf) { vs.push(p); bow.push(p[0], p[1], p[2] + b); } fs_.push([o, o + 1, o + 2, o + 3]); }
  const pole = K.mesh('s05_pole', vs, fs_, K.toon(['#DDF260', '#8DBF3C'], { name: 's05_bamboo', rim: 0.2, nightTint: 0.2 })); pole.rotation_mode = 'QUATERNION';
  pole.shape_key_add({ name: 'Basis' }); const kb = pole.shape_key_add({ name: 'bow' }); kb.data.foreach_set('co', bow); kb.slider_min = -1; kb.slider_max = 1; K.ink(pole, 0.016);
  return pole;
}

export async function build(K) {
  const { D, Vector } = K, sc = K.scene();
  const call = (o, fn, ...a) => { if (o && typeof o[fn] === 'function') { try { o[fn](...a); } catch (e) { K.problems.push(`s05 ${fn}: ${String(e.message || e).slice(0, 160)}`); } } };
  K.setGlobals({ dusk: 0.25, glow: 0.1 }); // the hero frame's light, see s03
  const frames = []; for (let f = F0; f <= F1; f++) frames.push(f);

  // ---- moon -------------------------------------------------------------------------------------------------------
  const M = [0, 9, 1.7], TILT = 75 * Math.PI / 180;
  const moon = await K.asset('moon', { asleep: true, bubble: 'manual', breathe: true }, { location: M, rotation: [0, TILT, 0] });
  const nudge = f => 0.06 * dent(f) + 0.10 * wide(f), rock = f => 0.05 * fill(f) - 0.035 * wide(f) - 0.012 * dent(f), breath = f => 0.16 * fill(f);
  K.key(moon.root, 'location', frames.map(f => [f, [M[0], M[1] + nudge(f), M[2] + breath(f)]]), 'LINEAR');
  K.key(moon.root, 'rotation_euler', frames.map(f => [f, [0, TILT + rock(f), 0]]), 'LINEAR');
  // contact: the upper cheek, in the moon's own axes (its up is world +X, its left cheek is on top)
  const cl = [-1.62, -2.32, -0.92], cn = Math.hypot(...cl), CL = cl.map(v => v / cn * 3.03), NL = cl.map(v => v / cn);
  const toWorld = (p, f) => { const a = TILT + rock(f), c = Math.cos(a), s = Math.sin(a); return [M[0] + p[0] * c + p[2] * s, M[1] + nudge(f) + p[1], M[2] + breath(f) - p[0] * s + p[2] * c]; };
  // The jelly: two Warp modifiers on every piece of the moon (body, blush, lids move together), one sharp, one broad and late.
  const warp = (name, rad, amt, CL_ = CL, NL_ = NL) => { const CL = CL_, NL = NL_; const a = K.empty(name + '_from', moon.root), b = K.empty(name + '_to', moon.root); a.location = CL; b.location = CL;
    K.key(b, 'location', frames.map(f => [f, CL.map((v, i) => v - NL[i] * amt(f))]), 'LINEAR'); return { name, rad, a, b }; };
  // a third one squeezes the flesh out at the rim of the moon, so the wobble also shows in the silhouette
  const bl = [-0.79, -0.21, -0.57], bn = Math.hypot(...bl), BN = bl.map(v => v / bn), BL = BN.map(v => v * 3);
  const warps = [warp('dent', 1.45, dent), warp('sag', 3.1, wide), warp('bulge', 2.0, f => -0.5 * dent(f - 1), BL, BN)];
  bpyUpdate(K);
  const pieces = []; const walk = o => { for (const c of o.children) { if (['MESH', 'CURVE'].includes(c.type)) pieces.push(c); walk(c); } }; walk(moon.root);
  for (const ob of pieces) { const s = ob.matrix_world.to_scale(), k = (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3 || 1; if (/halo|glow/i.test(ob.name)) continue;
    const mods = Array.from(ob.modifiers), hug = mods.findIndex(x => x.type === 'SHRINKWRAP'), shell = mods.findIndex(x => x.type === 'SOLIDIFY'), stop = hug >= 0 ? hug : shell; let slot = stop;
    for (const w of warps) { const m = ob.modifiers.new('s05_' + w.name, 'WARP'); m.object_from = w.a; m.object_to = w.b; m.falloff_type = 'SMOOTH'; m.falloff_radius = w.rad / k; m.strength = 1;
      if (slot >= 0) ob.modifiers.move(ob.modifiers.length - 1, slot++); } }
  for (const f of frames) if ((f - F0) % 2 === 0) { const d = dent(f), w = f < CUT && gap(f) < 0 ? clamp(d) : 0; call(moon, 'face', f, { lidL: 1, lidR: 1, mouth: clamp(0.1 + 0.34 * fill(f) + 0.45 * w + 0.12 * Math.max(0, -d), 0, 0.9), smile: 0.15 - 0.5 * w, puff: 0.15, brow: -0.25 * w, blush: 0.8 });
    call(moon, 'bubble', f, (0.3 + 0.24 * (1 - fill(f))) * (1 - 0.45 * w)); }
  { const g = D.objects.get('moon_bubble_grp'); if (g) g.location.x += 0.26; }   // as in s01-s03: hangs below the mouth, never over it

  // the drawn part of the dent: a soft shadow and an ink crescent that hug the pushed-in skin
  if (moon.body) { const qn = Vector(NL).to_track_quat('Z', 'Y').to_euler(), hug = (ob, lift, k) => { ob.location = CL.map((v, i) => v + NL[i] * 1.6); ob.rotation_euler = qn; const s = ob.modifiers.new('hug', 'SHRINKWRAP'); s.target = moon.body; s.wrap_method = 'PROJECT'; s.wrap_mode = 'ABOVE_SURFACE'; s.use_project_x = false; s.use_project_y = false; s.use_project_z = true; s.use_negative_direction = true; s.use_positive_direction = false; s.offset = lift;
      K.key(ob, 'scale', frames.map(f => { const a = Math.max(0.001, clamp(Math.max(0, dent(f) - 0.12) * 1.05) ** 0.6 * k * (f < CUT + 3 ? 1 : 0)); return [f, [a, a, 1]]; }), 'LINEAR'); ob.visible_shadow = false; };
    const S = 40, disc = [[0, 0, 0]], df = []; for (let q = 1; q <= 6; q++) for (let j = 0; j < S; j++) { const a = 2 * Math.PI * j / S; disc.push([q / 6 * Math.cos(a), q / 6 * Math.sin(a), 0]); }
    for (let j = 0; j < S; j++) { const k = (j + 1) % S; df.push([0, 1 + j, 1 + k]); for (let q = 0; q < 5; q++) df.push([1 + q * S + j, 1 + (q + 1) * S + j, 1 + (q + 1) * S + k, 1 + q * S + k]); }
    hug(K.mesh('s05_dimple', disc, df, K.glowMat('#F39A84', 1, 's05_dimple'), moon.root), 0.024, 0.62);
    hug(K.mesh('s05_dimple2', disc, df, K.glowMat('#DE7A7C', 1, 's05_dimple2'), moon.root), 0.032, 0.34);
    const qm = Vector(NL).to_track_quat('Z', 'Y').to_matrix(), w0 = [-0.85, 0, 0.35], c0 = Math.cos(TILT), s0 = Math.sin(TILT), lw = [w0[0] * c0 - w0[2] * s0, 0, w0[0] * s0 + w0[2] * c0], on = k => lw.reduce((s, v, i) => s + v * qm[i][k], 0), mid = Math.atan2(on(1), on(0));
    for (const [i, span, R, thick] of [[0, 2.5, 1, 0.095], [1, 1.35, 1.32, 0.06]]) { const a0 = mid - span / 2; const v = [], q = []; for (let j = 0; j <= 30; j++) { const u = j / 30, a = a0 + span * u, w = thick * Math.sin(Math.PI * u) ** 0.7 + 0.004; for (const d of [-w, w]) v.push([(R + d) * Math.cos(a), (R + d) * Math.sin(a), 0]); if (j) q.push([2 * j - 2, 2 * j - 1, 2 * j + 1, 2 * j]); }
      hug(K.mesh('s05_crease' + i, v, q, K.glowMat('#8A4470', 1, 's05_crease'), moon.root), 0.04, 0.78); } }

  // ---- girl, first pass alone so her hands can be sampled cheaply ------------------------------------------------------
  const girl = await K.asset('girl');
  const BASE = [-1.7, 0.6, 0.5], tip0 = toWorld(CL, 241), yaw = Math.atan2(tip0[1] - BASE[1], tip0[0] - BASE[0]);
  const push = f => clamp((0.6 - gap(f)) / 1.75);            // 0 pulled back .. 1 leaning in with everything she has
  const step = curve([[235, -0.1], [249, -0.2], [255, 0.12], [258, 0.18], [264, -0.12], [267, -0.14], [272, 0.34], [274, 0.32], [280, -0.3], [286, 0.62], [289, 0.68], [292, -0.35]]);
  const SEAT = [0.2, 0.3, 0.5], HORN = [SEAT[0] - 0.22, SEAT[1] - 0.45, 0.5], TURN = curve([[293, 1], [304, 1], [307, 0], [318, 0]]);  // scooter; where she stands to reach its horn
  const gp = f => f < CUT ? [BASE[0] + Math.cos(yaw) * step(f), BASE[1] + Math.sin(yaw) * step(f), BASE[2] + 0.05 * Math.abs(Math.sin((f - 280) * 0.6)) * (f > 280 && f < 286 ? 1 : 0)] : HORN;
  K.key(girl.root, 'location', frames.map(f => [f, gp(f)]), 'LINEAR');
  K.key(girl.root, 'rotation_euler', frames.map(f => [f, [0, 0, f < CUT ? yaw : lerp(-0.25, 0.28, TURN(f))]]), 'LINEAR');
  for (let f = F0; f < CUT; f += 3) call(girl, 'pose', f, 'prod', push(f));
  call(girl, 'pose', CUT - 1, 'prod', push(CUT - 1));
  for (const [f, a] of [[CUT, 0], [295, 0.05], [297, 1], [300, 0.5], [302, 0.05], [304, 1], [307, 0.3], [312, 0.12], [318, 0.12]]) call(girl, 'pose', f, 'honk', a);
  for (const [f, y, p] of [[235, 0, 0.15], [284, 0, 0.1], [292, 0, 0.1], [293, 0.75, 0.3], [304, 0.7, 0.3], [307, -1.2, 0], [318, -1.28, -0.03]]) call(girl, 'look', f, y, p);

  // ---- bamboo pole ----------------------------------------------------------------------------------------------------
  const { L } = POLE, HAND = []; const sock = girl.sockets && girl.sockets.handR;
  for (const f of frames) { if (f >= CUT) break; if (sock) { sc.frame_set(f); const t = sock.matrix_world.translation; HAND.push([t.x, t.y, t.z]); } else { const g = gp(f); HAND.push([g[0] + 0.3 * Math.cos(yaw) + 0.18, g[1] + 0.3 * Math.sin(yaw), g[2] + 0.72]); } }
  const pole = bamboo(K);
  const bend = f => { if (f >= CUT) return POLE.sag; let b = 0.75 * Math.max(0, -gap(f)) - 0.12 - 0.06 * Math.sin(f * 0.9); for (const [at, a] of RELEASE) b += jelly(f, at, -a * 0.45, 0.16, 1.3); return clamp(b, -1, 1); };
  K.key(pole.data.shape_keys, 'key_blocks["bow"].value', frames.map(f => [f, bend(f)]), 'LINEAR');
  // B: left leaning on the cheek; the second honk is the last straw and it slides off and clatters down across the road
  const LEAN = [-1.95, 0.4, 0.56], fall = f => clamp((f - 303) / 7) ** 1.8; const restTip = toWorld(CL, 300);
  const locs = [], rots = [];
  for (const f of frames) { let tip, base;
    if (f < CUT) { const g = gap(f), n = toWorld(CL, f), c = toWorld([0, 0, 0], f), d = n.map((v, i) => (v - c[i]) / 3.03), h = HAND[f - F0]; tip = n.map((v, i) => v + d[i] * Math.max(g, -dent(f))); const len = Math.hypot(...tip.map((v, i) => v - h[i])) || 1, u = tip.map((v, i) => (v - h[i]) / len); base = tip.map((v, i) => v - u[i] * L); }
    else { const t = fall(f), rattle = f < 303 ? 0.03 * Math.sin(f * 2.2) * Math.exp(-Math.max(0, f - 296) * 0.3) * (f >= 296 ? 1 : 0) : 0; base = mix3(LEAN, POLE.rest.base, t); tip = mix3([restTip[0] - 0.1, restTip[1], restTip[2] + 0.1 + rattle], POLE.rest.tip, t); if (f === 311) tip[2] += 0.22; }
    locs.push([f, base]); rots.push([f, poleTurn(K, base, tip)]); }
  for (let i = 1; i < rots.length; i++) { const a = rots[i - 1][1], b = rots[i][1]; if (a.reduce((s, v, k) => s + v * b[k], 0) < 0) rots[i][1] = b.map(v => -v); }
  K.key(pole, 'location', locs, 'LINEAR'); K.key(pole, 'rotation_quaternion', rots, 'LINEAR');

  // ---- scooter, frog, field ---------------------------------------------------------------------------------------------
  const scooter = await K.asset('scooter', {}, { location: SEAT });
  for (const f of frames) if (f % 2 === 0) { const h = HONK.reduce((s, a) => s + (f >= a ? Math.exp(-(f - a) * 0.4) * Math.sin((f - a) * 1.6) : 0), 0); call(scooter, 'tilt', f, 0.05 * h); }
  for (const h of HONK) call(scooter, 'honk', h); call(scooter, 'light', F0, 0.4); call(scooter, 'roll', F0, 0);
  const frog = await K.asset('frog');
  K.key(frog.root, 'location', frames.map(f => [f, [M[0] + 0.75 + 2.86 * rock(f), M[1] + nudge(f) - 0.55, M[2] + 2.86 + breath(f) + 0.1 * wide(f - 1) + PROD.reduce((s, a, i) => { const t = (f - a - 2) / (5 + i); return s + (t > 0 && t < 1 ? (0.12 + 0.13 * i) * 4 * t * (1 - t) : 0); }, 0)]]), 'LINEAR');
  frog.root.rotation_euler = [0.08, 0.12, -38 * Math.PI / 180]; frog.root.scale = [1.5, 1.5, 1.5]; call(frog, 'blink', 306);
  const set = await K.asset('paddy_set', { shot: 's05' });
  if (set.standin) await field(K);
  await light(K, set, { moon, girl, scooter, frog, pole, frames, CUT, M, girlAt: [BASE, HORN], seat: SEAT });

  // ---- comic marks ------------------------------------------------------------------------------------------------------
  const strokes = (name, at, dir, up, n, spread, r0, r1, w, color, pops) => { // flat tapered strokes fanned around dir, with a plum outline just behind
    const root = K.empty(name); root.location = at; const d = Vector(dir).normalized(), u = Vector(up).normalized();
    for (const [tag, fat, back, mat] of [['', 0, 0, K.glowMat(color, 1.0, name + '_c')], ['_o', 0.024, 0.03, K.glowMat('#5A2F5E', 1, 'moon_line')]]) { const v = [], fa = [];
      for (let i = 0; i < n; i++) { const a = n > 1 ? (i / (n - 1) - 0.5) * spread : 0, e = d.mul(Math.cos(a)).add(u.mul(Math.sin(a))), s = d.mul(-Math.sin(a)).add(u.mul(Math.cos(a))), o = v.length, top = r1 * (i % 2 ? 0.82 : 1);
        for (const [q, k] of [[r0 - fat, 0.35], [lerp(r0, top, 0.75), 1], [top + fat, 0.55]]) for (const g of [1, -1]) { const p = e.mul(q).add(s.mul(g * (k * w + fat))).toArray(); v.push([p[0], p[1] + back, p[2]]); } fa.push([o, o + 1, o + 3, o + 2], [o + 2, o + 3, o + 5, o + 4]); }
      K.mesh(name + '_m' + tag, v, fa, mat, root, false).visible_shadow = false; }
    const rows = [[F0, [0.001, 0.001, 0.001]]]; for (const [f, s] of pops) rows.push([f - 1, [0.001, 0.001, 0.001]], [f + 1, [s, s, s]], [f + 3, [s * 1.18, s * 1.18, s * 1.18]], [f + 5, [0.001, 0.001, 0.001]]); K.key(root, 'scale', rows, 'LINEAR'); return root; };
  strokes('s05_honk', [SEAT[0] + 0.42, SEAT[1] - 0.3, 1.52], [0.8, 0, 0.6], [-0.6, 0, 0.8], 5, 1.7, 0.3, 0.78, 0.062, '#FFFDF2', [[HONK[0], 0.85], [HONK[1], 1.15]]);

  // prods 2 and 3 land: strokes round the dent; kept off the mouth
  const eye = [-0.8, -5.35, 3.98], front = (p, m) => { const d = p.map((v, i) => eye[i] - v), l = Math.hypot(...d); return p.map((v, i) => v + d[i] / l * m); };
  const hit = strokes('s05_hit', [0, 0, 0], [-0.62, 0, 0.78], [0.78, 0, 0.62], 5, 2.2, 0.85, 1.32, 0.06, '#FFFFFF', [[PROD[1], 0.75], [PROD[2] + 1, 1.05]]);
  K.key(hit, 'location', frames.map(f => { const n = toWorld(CL, f), c = toWorld([0, 0, 0], f), g = -dent(f); return [f, front(n.map((v, i) => v + (v - c[i]) / 3.03 * g), 1.3 + dent(f))]; }), 'LINEAR');

  // Birds: everything in the valley reacts to the horn except the moon.
  const bm = K.toon(['#FFFFFF', '#E9D3F7'], { name: 's05_bird', rim: 0, glow: 0.05, nightTint: 0 });
  for (let i = 0; i < 7; i++) { const h = k => { const x = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, side = i % 2 ? 1 : -1, r = K.empty(`s05_bird${i}`), S = 0.8 + 0.3 * h(1);
    K.sphere(`s05_birdb${i}`, 0.2, bm, r, 12, 8, [1.7, 0.75, 0.75]); const wings = [1, -1].map(s => { const w = K.mesh(`s05_birdw${i}${s}`, [[0.18, 0, 0], [-0.16, 0, 0], [-0.2, s * 0.5, 0.05], [-0.02, s * 0.85, 0], [0.16, s * 0.42, 0.05]], [[0, 1, 2, 3, 4]], bm, r, false); return [w, s]; });
    for (const [w, s] of wings) K.key(w, 'rotation_euler', frames.map(f => [f, [s * (0.25 + 0.95 * Math.sin((f + i * 1.7) * 1.55)), 0, 0]]), 'LINEAR');
    const go = 296 + Math.floor(h(2) * 3), x0 = side * (3.0 + 1.3 * h(3)), y0 = 11 + 5 * h(4), vx = side * (0.03 + 0.06 * h(5)), vz = 0.4 + 0.16 * h(6);
    K.key(r, 'location', frames.map(f => { const t = Math.max(0, f - go); return [f, [x0 + vx * t, y0 + 0.05 * t, -0.9 + vz * t + 0.07 * Math.sin(f * 1.55 + i)]]; }), 'LINEAR'); r.rotation_euler = [0, -0.5, side > 0 ? 0.3 : Math.PI - 0.3]; r.scale = [S, S, S]; }

  // ---- camera, baked per frame so the cut stays a cut ---------------------------------------------------------------------
  const rows = frames.map(f => { if (f < CUT) { const t = ease((f - 238) / 58), hit = PROD.reduce((s, a, i) => s + jelly(f, a + 1, 0.02 + 0.022 * i, 0.4, 2.1), 0); return [f, [lerp(-0.75, -0.85, t), lerp(-5.6, -5.1, t), lerp(4.1, 3.85, t)], [lerp(-0.5, -0.55, t), 6, lerp(1.35, 1.4, t) + hit * 3], lerp(31, 32, t)]; }
    const t = (f - CUT) / 25; return [f, [0.15, -12 + 0.6 * t, 5.2 - 0.12 * t], [0.0, 5, 1.85], 48]; });
  K.cameraMove(rows, 'LINEAR');
  if (set.water?.mirror) { try { set.water.mirror([moon, frog]); } catch (e) { K.problems.push('mirror: ' + e.message); } }
}
// The hero frame's light (s03), carried over: sky key and ambient low, so the side facing us falls into peach and rose; gold rim lamps
// behind the moon. Offsets are s03's, shrunk by its 1.4 moon and tipped by this shot's steeper camera, so the rim lands the same way.
async function light(K, set, o) {
  const { D } = K, sky = set.sky, S = 1.4, TIP = -0.165, M = o.M;
  if (sky?.front) { sky.front.data.driver_remove('energy'); sky.front.data.energy = 0.14; }
  const amb = Array.from(K.scene().world.node_tree.nodes).find(n => n.bl_idname === 'ShaderNodeBackground'); if (amb) amb.inputs.get('Strength').default_value = 0.55;
  const lampAt = (name, loc, energy, color, roots) => { const l = K.lamp(name, Array.isArray(loc[0]) ? loc[0] : loc, { energy, color, size: 1 }); l.data.use_shadow = false; l.data.specular_factor = 0;
    if (Array.isArray(loc[0])) K.key(l, 'location', o.frames.map(f => [f, loc[f < o.CUT ? 0 : 1]]), 'LINEAR');
    const c = D.collections.new(name + '_on'), walk = q => { c.objects.link(q); for (const k of q.children) walk(k); }; roots.forEach(walk); l.light_linking.receiver_collection = c; return l; };
  const big = ([x, y, z]) => { const a = [(x + 0.1) / S, (y - 18) / S, (z - 3.1) / S], c = Math.cos(TIP), s = Math.sin(TIP); return [M[0] + a[0], M[1] + a[1] * c - a[2] * s, M[2] + a[1] * s + a[2] * c]; }, E = e => e / (S * S);
  const mo = [o.moon.root], her = [o.girl.root, o.scooter.root, o.pole], fr = [o.frog.root], add = (p, d) => p.map((v, i) => v + d[i]), mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  lampAt('s05_form', big([8, 26.3, 10.2]), E(13000), '#FFC45A', mo); lampAt('s05_gold', big([-1.5, 29.3, 9.8]), E(70000), '#FFA41E', mo); lampAt('s05_lilac', big([-9, 8, -5]), E(12500), '#2000FF', mo);
  lampAt('s05_kick', o.girlAt.map(g => add(mid(g, o.seat), [3.16, -4.4, 2.55])), 300, '#FFD0B0', her); lampAt('s05_edge', o.girlAt.map(g => add(g, [0.8, 2.2, 2.45])), 6400, '#FFAE3A', [o.girl.root]); lampAt('s05_edgeS', add(o.seat, [0.52, 2.55, 2.25]), 1500, '#FFAE3A', [o.scooter.root]);
  const F = add(M, [0.75, -0.55, 2.86]); lampAt('s05_frog', add(F, [2.85, -3.6, 2.3]), 1250, '#FFE0A0', fr); lampAt('s05_frogEdge', add(F, [0.95, 2.8, 2.1]), 3600, '#FFAE3A', fr);
}
function bpyUpdate(K) { K.bpy.context.view_layer.update(); }
// Only while paddy_set is missing: road, water, sky so the blocking can be judged.
async function field(K) {
  const road = K.box('s05_road', 80, 3.2, 0.5, K.toon('road'), null, 0.05); road.location = [0, 0, 0.25];
  const w = await K.asset('water', { set: 'paddy' }); if (w.standin) K.mesh('s05_water', [[-60, 1.6, 0], [60, 1.6, 0], [60, 90, 0], [-60, 90, 0]], [[0, 1, 2, 3]], K.toon(['#FFB08F', '#8F7BD0'], { name: 's05_w', rim: 0 }));
  const s = await K.asset('sky', { set: 'paddy' }); if (s.standin) K.sun({ energy: 3.2, dir: [-0.4, 0.75, -0.5] });
}
