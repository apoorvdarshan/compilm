// s02 (97..168): she putters past a moon asleep in a rice field and leaves. One empty beat. Squeak. The scooter comes back in tail
// first, her behind it, pushing. She sees the moon and lets go; the scooter rolls on without her. She stares.
import { stage, evening, lampOn, snore, lerp, smooth } from './s01.js';
const A = 91, Z = 174;                          // six frames either side of the cut
const PASS = 119, BRAKE = 138, LET = 158;       // CUES.ride_by, CUES.brake, and the frame she lets go (CUES.back_in 152 = she shows up)
// Must match the first frame of s03 (positions, road drop, look). Light levels come from evening() in s01.js, shared by s01-s03.
const S03 = { drop: 0.35, scooter: [-0.82, -0.55], heading: 0.07, tilt: 0.06, steer: 0.3, girl: [1.3, 0.1], turn: 1.745, look: 0.05 };
const ROAD = 0.5 - S03.drop, V = 6.2;           // road top, riding speed m/s
const REACH = 1.02, STEP = 3, STRIDE = 0.51;    // she pushes with both hands on the headlight, short quick steps
const REL = S03.girl[0] - REACH, ROLL = 2 * (REL - S03.scooter[0]) / (STRIDE / STEP); // where she lets go; frames it takes to roll out
const hash = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// Scooter origin along the road; it jumps from "gone" to "coming back" while nobody can see it.
function roadX(f) {
  if (f < 142) return 0.2 + V * (f - PASS) / 24;
  if (f <= LET) { const u = (LET - f) / STEP, k = Math.floor(u); return REL + STRIDE * (k + lerp(u - k, smooth(u - k), 0.35)); }
  const u = Math.min(1, (f - LET) / ROLL); return lerp(REL, S03.scooter[0], 1 - (1 - u) ** 2);
}

export async function build(K) {
  const { D } = K;
  const st = await stage(K, A, Z, { frogScale: 1.5, bubble: 'manual' }), { frog } = st; evening(K, st); // same field, moon, snore and frog as s01 and s03
  if (frog.look) for (const [f, y] of [[A, -0.5], [108, -0.5], [128, 0.5], [146, 0.5], [156, 0.35], [Z, 0.3]]) frog.look(f, y, 0);
  for (const n of ['pd_road', 'pd_marks', 'pd_ground', 'pd_flora', 'pd_pebbles', 'pd_bits', 'waterBank']) { const o = D.objects.get(n); if (o) o.location.z -= S03.drop; }
  { const fl = D.objects.get('pd_flora'); if (fl) fl.location.x -= 0.35; }
  // drool bubble: small and below the mouth. Starts at s01's size, ends at s03's, so neither cut jumps
  if (st.moon.bubble) for (let f = A; f <= Z; f += 3) st.moon.bubble(f, 0.3 + lerp(0.24, 0.12, smooth((f - 97) / 71)) * (1 - snore(f).fill));
  { const g = D.objects.get('moon_bubble_grp'); if (g) g.location.x += 0.26; }

  // ---- girl and scooter
  const scooter = await K.asset('scooter'), girl = await K.asset('girl');
  const S = [], G = [], SR = [], GR = [], PI = Math.PI;
  for (let f = A; f <= Z; f++) {
    const x = roadX(f), ride = f < 142, push = !ride && f <= LET, r = smooth((f - LET) / ROLL);
    const bump = ride ? 0.016 * Math.sin(f * 2.1) + 0.01 * Math.sin(f * 3.7) : 0, bob = push ? 0.03 * Math.abs(Math.sin(PI * (LET - f) / STEP)) : 0;
    S.push([f, [x, ride ? -0.3 : push ? -0.33 : lerp(-0.33, S03.scooter[1], r), ROAD + bump]]);
    SR.push([f, [0, 0, ride ? 0 : push ? 0.2 * smooth((f - 142) / 14) + 0.025 * Math.sin(f * 1.05) : lerp(0.2, S03.heading, r)]]);
    const jolt = f > LET && f < LET + 4 ? 0.05 * Math.sin(PI * (f - LET) / 4) : 0, step = smooth((f - 162) / 4);
    G.push([f, ride ? [x, -0.3, ROAD + bump * 1.6] : push ? [x + REACH, -0.21, ROAD + bob] : [S03.girl[0], lerp(-0.21, S03.girl[1], step), ROAD + jolt]]);
    GR.push([f, ride ? [0, 0, 0] : [0, push ? 0.13 : 0.13 * (1 - smooth((f - LET) / 3)), lerp(PI, S03.turn, smooth((f - 160) / 6))]]);
    scooter.roll?.(f, x, 'LINEAR');
  }
  K.key(scooter.root, 'location', S, 'LINEAR'); K.key(scooter.root, 'rotation_euler', SR, 'LINEAR'); K.key(girl.root, 'location', G, 'LINEAR'); K.key(girl.root, 'rotation_euler', GR, 'LINEAR');
  for (const [f, v] of [[A, 0.7], [139, 0.7], [142, 0], [Z, 0]]) scooter.light?.(f, v);
  for (const [f, t, s] of [[A, 0, 0], [141, 0, 0], [LET, 0.02, 0.05], [Z - 6, S03.tilt, S03.steer], [Z, S03.tilt, S03.steer]]) { scooter.tilt?.(f, t); scooter.steer?.(f, s); }
  scooter.putter?.(A, 141);
  if (girl.pose) {
    girl.pose(A, 'ride', 0); girl.pose(PASS, 'ride', 0.15); girl.pose(141, 'ride', 0.6);
    const J = girl.joints, hands = f => { // both hands flat on the headlight, over whatever the walk pose does with the arms
      if (J) for (const [s, y] of [['L', 1], ['R', -1]]) { const h = [0.43, y * 0.12, 0.88], e = [0.23, y * 0.21, 0.74], d = K.Vector([1, 0, 0.7]).to_track_quat('X', 'Z'), q = [d.w, d.x, d.y, d.z];
        const at = (ob, path, i) => ob.animation_data.action.fcurve_ensure_for_datablock(ob, path, { index: i }), palm = J['palm' + s];
        const sign = q.reduce((t, v, i) => t + v * at(palm, 'rotation_quaternion', i).evaluate(f), 0) < 0 ? -1 : 1;
        h.forEach((v, i) => at(J['hand' + s], 'location', i).keyframe_points.insert(f, v)); e.forEach((v, i) => at(J['elbow' + s], 'location', i).keyframe_points.insert(f, v)); q.forEach((v, i) => at(palm, 'rotation_quaternion', i).keyframe_points.insert(f, v * sign)); }
    };
    for (let i = 5, f = LET - 15; i >= 0; i--, f += STEP) { const a = i % 2 === 1;
      if (i < 5) { girl.pose(f - STEP / 2, a ? 'passB' : 'passA', 1.4); hands(f - STEP / 2); }
      girl.pose(f, a ? 'walkA' : 'walkB', i ? 1.45 : 0.5); hands(f); }
    girl.pose(LET + 3, 'stand', 0.9); hands(LET + 3);   // arms still out: she has not noticed that it rolled off
    girl.pose(164, 'walkA', 0.7); girl.pose(167, 'stand', 1); girl.pose(Z, 'stand', 1);
  }
  if (girl.look) // eyes on the road; half a glance just as she leaves ("wait..."); pushes head down; then the head comes round first
    for (const [f, y, p] of [[A, 0, 0], [121, 0, 0], [126, 1.1, 0.08], [141, 1.1, 0.08], [143, 0, -0.1], [LET - 1, 0, -0.1], [LET + 1, 0.12, -0.12], [LET + 4, -1.3, 0.15], [162, -1.25, 0.15], [167, S03.look, 0.08], [Z, S03.look, 0.03]]) girl.look(f, y, p);
  if (girl.face) {
    for (let f = LET - 15; f <= LET; f += STEP / 2) girl.face(f, { mouth: 'flat', eyes: 'dot', brow: -0.9 });
    for (const f of [LET + 3, 164, 167, Z]) girl.face(f, { mouth: 'o', eyes: 'dot', brow: 1 });
  }

  // ---- her own lamps from s03, following her and the scooter along the road
  for (const [name, off, e, c, who, path] of [['s02_kick', [2.1, -4.7, 2.55], 300, '#FFD0B0', [girl.root, scooter.root], G], ['s02_edge', [0.8, 2.2, 2.45], 6400, '#FFAE3A', [girl.root], G], ['s02_edgeS', [0.52, 2.55, 2.25], 1500, '#FFAE3A', [scooter.root], S]])
    K.key(lampOn(K, name, [0, 0, 0], e, c, who), 'location', path.map(([f, p]) => [f, [p[0] + off[0], p[1] + off[1], ROAD + off[2]]]), 'LINEAR');

  // ---- dust: flat cream puffs, no ink, that overlap, grow and thin out. Object colour alpha = how solid a puff is.
  const cream = ['#FFF4DE', '#FFE6CC'].map((c, i) => { const m = D.materials.new('s02_dust' + i); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear();
    const n = t => nt.nodes.new(t), e = n('ShaderNodeEmission'), t = n('ShaderNodeBsdfTransparent'), x = n('ShaderNodeMixShader'), o = n('ShaderNodeObjectInfo'), out = n('ShaderNodeOutputMaterial'); e.inputs.get('Color').default_value = K.hex(c);
    nt.links.new(o.outputs.get('Alpha'), x.inputs[0]); nt.links.new(t.outputs.get('BSDF'), x.inputs[1]); nt.links.new(e.outputs.get('Emission'), x.inputs[2]); nt.links.new(x.outputs.get('Shader'), out.inputs.get('Surface')); return m; });
  let n = 0;
  const puff = (f0, f1, at) => { // at(f) -> [x, y, z, radius, alpha]; a wobbly disc that faces the camera
    const id = n++, v = Array.from({ length: 40 }, (_, k) => { const a = k * Math.PI / 20, r = 1 + 0.012 * Math.cos(5 * a + id * 1.7) + 0.03 * Math.cos(3 * a + id); return [r * Math.cos(a), 0, 0.92 * r * Math.sin(a)]; });
    const ob = K.mesh('s02_puff' + id, v, [v.map((_, k) => k)], cream[id % 2], null, false), L = [], C = [], Q = []; ob.visible_shadow = false;
    for (let f = f0; f <= f1; f++) { const [x, y, z, r, al] = at(f); L.push([f, [x, y - 0.004 * id, z]]); C.push([f, [r, r, r]]); Q.push([f, [1, 1, 1, al]]); }
    K.key(ob, 'location', L, 'LINEAR'); K.key(ob, 'scale', C, 'LINEAR'); K.key(ob, 'color', Q, 'LINEAR'); K.key(ob, 'hide_render', [[f0 - 1, 1], [f0, 0], [f1, 1]], 'CONSTANT');
  };
  for (let i = 0; i < 4; i++) puff(98, 136, f => { // four of them, always overlapping, streaming back from the exhaust
    const c = (f + i * 3) / 12, u = c - Math.floor(c), h = hash(Math.floor(c) * 4 + i); return [roadX(f) - 0.93 - 0.72 * u, -0.4, ROAD + 0.17 + (0.2 + 0.12 * h) * u, 0.07 + 0.15 * u, 0.95 * (1 - u) ** 0.8]; });
  for (const [d, life, x, y, z, r] of [[-1, 17, 1.75, 0.3, 0.34, 0.4], [-1, 14, 1.4, -0.35, 0.2, 0.28], [0, 18, 1.95, -0.6, 0.26, 0.42], [0, 13, 1.12, -0.1, 0.15, 0.2], [1, 16, 1.6, -0.2, 0.58, 0.3], [2, 12, 0.92, -0.45, 0.12, 0.14]])
    puff(BRAKE + d, BRAKE + d + life, f => { const u = (f - BRAKE - d) / life, e = 1 - (1 - u) ** 4; return [lerp(2.4, x, e), y, ROAD + lerp(0.1, z, e), r * (0.35 + 0.75 * e), 0.95 * (1 - smooth((u - 0.25) / 0.75))]; });

  // ---- camera: tries to follow her, loses her, stays with the moon, then pushes in on the stare while the scooter rolls out left
  const cam = (f, x, y, z, tx, tz, lens) => [f, [x, y, z], [tx, 9, tz], lens];
  const c = K.cameraMove([
    cam(A, -1.9, -5.6, 1.95, -1.5, 1.03, 40), cam(106, -1.0, -5.6, 1.95, -0.75, 1.03, 40), cam(PASS, 0.15, -5.6, 1.95, 0.3, 1.03, 40), cam(129, 0.72, -5.6, 1.95, 0.76, 1.03, 40),
    cam(BRAKE, 0.68, -5.6, 1.95, 0.64, 1.03, 40), cam(152, 0.56, -5.56, 1.94, 0.54, 1.03, 40), cam(LET + 1, 0.6, -5.5, 1.93, 0.58, 1.03, 40.3),
    cam(162, 0.66, -5.4, 1.91, 0.64, 1.02, 40.8), cam(170, 0.92, -4.8, 1.83, 0.86, 0.98, 44), cam(Z, 0.94, -4.75, 1.82, 0.88, 0.97, 44.2),
  ]);
  // Opens wide (the cut from s01 must not look like a jump): small moon right of centre, open road on the left. Closes with her ride;
  // from f120 on every value is the move above, untouched.
  const WIDE = f => ({ location: [-1.32 + 0.024 * (f - 97), -7, 2.6], rotation_euler: [Math.PI / 2 + 0.136, 0, 0], lens: 26 }), rows = { location: [], rotation_euler: [], lens: [] };
  const fc = (id, path, i) => i === undefined ? id.animation_data.action.fcurve_ensure_for_datablock(id, path) : id.animation_data.action.fcurve_ensure_for_datablock(id, path, { index: i });
  for (let f = A; f <= Z; f++) { const w = 1 - smooth((f - 97) / 23), o = WIDE(f);
    for (const path of ['location', 'rotation_euler']) rows[path].push([f, [0, 1, 2].map(i => lerp(fc(c, path, i).evaluate(f), o[path][i], w))]);
    rows.lens.push([f, lerp(fc(c.data, 'lens').evaluate(f), o.lens, w)]); }
  K.key(c, 'location', rows.location, 'LINEAR'); K.key(c, 'rotation_euler', rows.rotation_euler, 'LINEAR'); K.key(c.data, 'lens', rows.lens, 'LINEAR');
  st.mirror?.();                                // the reflected moon and frog follow the real ones (notes/water.md)
}
