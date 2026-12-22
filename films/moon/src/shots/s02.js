// s02 (97..168): she putters past a moon asleep in a rice field and leaves. One empty beat. Squeak. The scooter comes back in tail
// first, her behind it, pushing. She sees the moon and lets go; the scooter rolls on without her. She stares.
import { stage, lerp, smooth } from './s01.js';
const A = 91, Z = 174;                          // six frames either side of the cut
const PASS = 119, BRAKE = 138, LET = 158;       // CUES.ride_by, CUES.brake, and the frame she lets go (CUES.back_in 152 = she shows up)
// Must match the first frame of s03 (positions, road drop, dusk, glow, light levels): see S03 below and notes/s03.md.
const S03 = { dusk: 0.25, glow: 0.1, front: 0.14, ambient: 0.55, drop: 0.35, scooter: [-0.82, -0.55], heading: 0.07, tilt: 0.06, steer: 0.3, girl: [1.3, 0.1], turn: 1.745, look: 0.2 };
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
  K.setGlobals({ dusk: S03.dusk, glow: S03.glow });
  const st = await stage(K, A, Z), { frog, moon } = st; // same field, moon, snore and frog as s01 and s03
  if (frog.look) for (const [f, y] of [[A, -0.5], [108, -0.5], [128, 0.5], [146, 0.5], [156, 0.35], [Z, 0.3]]) frog.look(f, y, 0);
  for (const n of ['pd_road', 'pd_marks', 'pd_ground', 'pd_flora', 'pd_pebbles', 'pd_bits', 'waterBank']) { const o = D.objects.get(n); if (o) o.location.z -= S03.drop; }
  { const fl = D.objects.get('pd_flora'); if (fl) fl.location.x -= 0.35; }
  { const g = D.objects.get('moon_bubble_grp'); if (g) g.location.x += 0.2; }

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
    for (const [f, y, p] of [[A, 0, 0], [121, 0, 0], [126, 1.1, 0.08], [141, 1.1, 0.08], [143, 0, -0.1], [LET - 1, 0, -0.1], [LET + 1, 0.12, -0.12], [LET + 4, -1.3, 0.15], [162, -1.25, 0.15], [167, S03.look, 0.1], [Z, S03.look, 0.02]]) girl.look(f, y, p);
  if (girl.face) {
    for (let f = LET - 15; f <= LET; f += STEP / 2) girl.face(f, { mouth: 'flat', eyes: 'dot', brow: -0.9 });
    for (const f of [LET + 3, 164, 167, Z]) girl.face(f, { mouth: 'o', eyes: 'dot', brow: 1 });
  }

  // ---- light: s03's levels and its lamps, moved to this moon (s03 has it at (-0.1, 18, 3.1), 1.4 times bigger) and following her
  const sky = st.paddy.sky; if (sky?.front) { sky.front.data.driver_remove('energy'); sky.front.data.energy = S03.front; }
  const amb = Array.from(K.scene().world.node_tree.nodes).find(n => n.bl_idname === 'ShaderNodeBackground'); if (amb) amb.inputs.get('Strength').default_value = S03.ambient;
  const lampAt = (name, loc, energy, color, roots) => { const l = K.lamp(name, loc, { energy, color, size: 1 }); l.data.use_shadow = false; l.data.specular_factor = 0;
    const c = D.collections.new(name + '_on'), walk = o => { c.objects.link(o); for (const k of o.children) walk(k); }; roots.forEach(walk); l.light_linking.receiver_collection = c; return l; };
  const big = ([x, y, z]) => [(x + 0.1) / 1.4, 9 + (y - 18) / 1.4, 1.7 + (z - 3.1) / 1.4], E = e => e / 1.96, M = [moon.root], fr = [frog.root];
  lampAt('s02_form', big([8, 26.3, 10.2]), E(13000), '#FFC45A', M); lampAt('s02_gold', big([-1.5, 29.3, 9.8]), E(70000), '#FFA41E', M); lampAt('s02_lilac', big([-9, 8, -5]), E(12500), '#2000FF', M);
  lampAt('s02_frog', big([4.2, 16.4, 9.4]), E(1100), '#FFD27A', fr); lampAt('s02_frogEdge', big([2.2, 19.6, 9.4]), E(2600), '#FFAE3A', fr);
  for (const [name, off, e, c, who, path] of [['s02_kick', [2.1, -4.7, 2.55], 300, '#FFD0B0', [girl.root, scooter.root], G], ['s02_edge', [0.8, 2.2, 2.45], 3200, '#FFAE3A', [girl.root], G], ['s02_edgeS', [0.52, 2.55, 2.25], 1500, '#FFAE3A', [scooter.root], S]])
    K.key(lampAt(name, [0, 0, 0], e, c, who), 'location', path.map(([f, p]) => [f, [p[0] + off[0], p[1] + off[1], ROAD + off[2]]]), 'LINEAR');

  // ---- dust: exhaust putts behind her, then the brake cloud rolling in from off screen. Each puff is one lumpy little cloud.
  const dust = K.toon(['#FFF3DC', '#F2B4B4'], { name: 's02_dust', rim: 0, soft: 0.08 }); let n = 0;
  const puff = (f0, life, from, to, r, w = 0.03) => {
    const id = n++, v = [], f = [], NA = 14, NB = 9; // a big middle lobe and five round it, flat at the bottom
    for (let q = 0; q < 6; q++) { const a = q * 1.2566 + hash(id * 7 + q), R = q ? 0.42 + 0.2 * hash(id * 11 + q) : 0.68, c = q ? [0.66 * Math.cos(a), 0.3 * Math.sin(a * 2.3), 0.4 * Math.sin(a) + 0.08] : [0, 0, 0.12], o = v.length;
      for (let i = 0; i <= NB; i++) for (let k = 0; k < NA; k++) { const t = Math.PI * Math.min(NB - 0.02, Math.max(0.02, i)) / NB, b = 2 * Math.PI * k / NA; v.push([c[0] + R * Math.sin(t) * Math.cos(b), c[1] + R * Math.sin(t) * Math.sin(b), Math.max(-0.42, c[2] + R * Math.cos(t))]); }
      for (let i = 0; i < NB; i++) for (let k = 0; k < NA; k++) f.push([o + i * NA + k, o + (i + 1) * NA + k, o + (i + 1) * NA + (k + 1) % NA, o + i * NA + (k + 1) % NA]); }
    const ob = K.mesh('s02_puff' + id, v, f, dust), s = [], l = [], rot = []; K.ink(ob, w / r * 0.5); ob.visible_shadow = false;
    for (let k = 0; k <= 10; k++) { const u = k / 10, q = r * Math.max(0.02, u < 0.3 ? 1.12 * smooth(u / 0.3) : 1.12 * (1 - smooth((u - 0.3) / 0.7) ** 1.4)); s.push([f0 + life * u, [q, q, q * 0.9]]); l.push([f0 + life * u, lerp(from, to, 1 - (1 - u) ** 2.2)]); rot.push([f0 + life * u, [0, -0.5 * u, 0]]); }
    K.key(ob, 'scale', s, 'LINEAR'); K.key(ob, 'location', l, 'LINEAR'); K.key(ob, 'rotation_euler', rot, 'LINEAR'); K.key(ob, 'hide_render', [[f0 - 1, 1], [f0, 0], [f0 + life, 1]], 'CONSTANT');
  };
  for (let f = 104; f <= 131; f += 4) { const x = roadX(f) - 0.98, h = hash(n); puff(f, 17 + 5 * h, [x, -0.1, ROAD + 0.2], [x + 0.1 * h, -0.15 - 0.2 * h, ROAD + 0.42 + 0.25 * h], 0.13 + 0.06 * h, 0.022); }
  for (const [d, life, x, y, z, r] of [[0, 19, 1.95, 0.35, 0.3, 0.34], [1, 17, 1.62, -0.25, 0.16, 0.24], [2, 20, 2.1, -0.45, 0.2, 0.36], [3, 16, 1.3, 0.1, 0.13, 0.17], [4, 18, 1.8, 0.0, 0.55, 0.26], [6, 15, 1.05, -0.35, 0.1, 0.12]]) puff(BRAKE + d, life, [2.9, y, ROAD + 0.12], [x, y, ROAD + z], r);

  // ---- camera: tries to follow her, loses her, stays with the moon, then pushes in on the stare while the scooter rolls out left
  const cam = (f, x, y, z, tx, tz, lens) => [f, [x, y, z], [tx, 9, tz], lens];
  K.cameraMove([
    cam(A, -1.9, -5.6, 1.95, -1.5, 1.03, 40), cam(106, -1.0, -5.6, 1.95, -0.75, 1.03, 40), cam(PASS, 0.15, -5.6, 1.95, 0.3, 1.03, 40), cam(129, 0.72, -5.6, 1.95, 0.76, 1.03, 40),
    cam(BRAKE, 0.68, -5.6, 1.95, 0.64, 1.03, 40), cam(152, 0.56, -5.56, 1.94, 0.54, 1.03, 40), cam(LET + 1, 0.6, -5.5, 1.93, 0.58, 1.03, 40.3),
    cam(162, 0.66, -5.4, 1.91, 0.64, 1.02, 40.8), cam(170, 0.92, -4.8, 1.83, 0.86, 0.98, 44), cam(Z, 0.94, -4.75, 1.82, 0.88, 0.97, 44.2),
  ]);
  st.mirror?.();                                // the reflected moon and frog follow the real ones (notes/water.md)
}
