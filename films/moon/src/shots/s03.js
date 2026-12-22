// s03: THE HERO FRAME. Long lens, low, behind the girl: tiny her and her scooter, the colossal moon asleep in mirror water.
// Cheats, this shot only: the moon lies at y 18 and is 1.4 times bigger (same rest pose), and the road sits 0.35 m lower,
// because from a camera this low the raised road would hide every bit of water.
import { stage, snore, smooth, lerp } from './s01.js';
const D2R = Math.PI / 180, DROP = 0.35, CAM = [0.1, -14, 2.35], C = 0.016, LENS = 60;
const H = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + 9.3) * 43758.5453; return s - Math.floor(s); };

export async function build(K) {
  const { D } = K, [a, b] = K.story.SHOTS.s03, A = a - 6, Z = b + 6;
  K.setGlobals({ dusk: 0.25, glow: 0.1 });
  const st = await stage(K, a, b, { moonAt: [-0.1, 18, 3.1], moonScale: 1.4, bubble: 'manual', frogScale: 1.5, frogRot: [0.1, 0.14, -0.55] });
  for (const n of ['pd_road', 'pd_marks', 'pd_ground', 'pd_flora', 'pd_pebbles', 'pd_bits', 'waterBank']) { const o = D.objects.get(n); if (o) o.location.z -= DROP; }
  { const fl = D.objects.get('pd_flora'); if (fl) fl.location.x -= 0.35; }                                 // its red lilies stood on the scooter's wheel
  for (const f of [A, Z]) st.paddy.water?.contact?.(f, -0.1, 17.72, 2.9, 1);                               // the bright line where the moon meets the pond, pulled towards us
  if (st.moon.bubble) for (let f = A; f <= Z; f += 3) st.moon.bubble(f, 0.3 + 0.12 * (1 - snore(f).fill));
  { const g = D.objects.get('moon_bubble_grp'); if (g) g.location.x += 0.2; }                              // hangs below the mouth, never over it

  // ---- light: the sun is behind the moon. The side facing us falls into shade, a gold lamp behind and above draws the top edge.
  const sky = st.paddy.sky;
  if (sky?.front) { sky.front.data.driver_remove('energy'); sky.front.data.energy = 0.14; }
  const amb = Array.from(K.scene().world.node_tree.nodes).find(n => n.bl_idname === 'ShaderNodeBackground'); if (amb) amb.inputs.get('Strength').default_value = 0.55;
  // a lamp that touches only the things named (light linking)
  const lampAt = (name, loc, energy, color, roots) => { const l = K.lamp(name, loc, { energy, color, size: 1 }); l.data.use_shadow = false; l.data.specular_factor = 0;
    const c = D.collections.new(name + '_on'), walk = o => { c.objects.link(o); for (const k of o.children) walk(k); }; roots.forEach(walk); l.light_linking.receiver_collection = c; return l; };

  // ---- scooter left, girl right, clear air between them
  const G0 = 0.5 - DROP;
  const sc = await K.asset('scooter', {}, { location: [-0.82, -0.55, G0], rotation: [0, 0, 4 * D2R] });
  for (const f of [A, Z]) { sc.light?.(f, 0); sc.tilt?.(f, 0.06); sc.steer?.(f, 0.3); }
  const girl = await K.asset('girl', {}, { location: [1.3, 0.1, G0] });
  if (girl.pose) for (const [f, v] of [[A, 1], [a + 12, 1], [a + 21, 0.85], [Z, 0.9]]) girl.pose(f, 'stand', v);
  if (girl.look) for (const [f, y, p] of [[A, 0.05, 0], [a + 1, 0.05, 0.05], [a + 12, 0.12, 0.95], [a + 21, 0.14, 0.86], [Z, 0.14, 0.95]]) girl.look(f, y, p);
  const R = []; for (let f = A; f <= Z; f += 2) R.push([f, [0, -0.15 * smooth((f - a - 2) / 11), 100 * D2R + 0.015 * Math.sin(f * 0.35)]]);
  K.key(girl.root, 'rotation_euler', R);

  // contact shadows: flat and drawn, right under the tyres and the boots
  const cs = K.glowMat('#6A5298', 1, 's03_contact'), blot = (n, x, y, rx, ry) => { const v = Array.from({ length: 28 }, (_, i) => [x + rx * Math.cos(i * Math.PI / 14), y + ry * Math.sin(i * Math.PI / 14), G0 + 0.017]); K.mesh('s03_cs' + n, v, [v.map((_, i) => i)], cs, null, false); };
  blot(0, -1.38, -0.62, 0.3, 0.1); blot(1, -0.24, -0.54, 0.3, 0.1); blot(2, -0.8, -0.58, 0.62, 0.06); blot(3, 1.3, 0.06, 0.25, 0.13);

  // K.toon switches on brightness and tints by hue only. Blue is nearly black to it, so a deep blue lamp from below left turns
  // the shade from peach to lilac-rose without lighting it.
  const M = [st.moon.root], her = [girl.root, sc.root], fr = [st.frog.root];
  // Rims: very strong gold lamps almost straight behind, so only a thin edge catches them.
  lampAt('s03_form', [8, 26.3, 10.2], 13000, '#FFC45A', M); lampAt('s03_gold', [-1.5, 29.3, 9.8], 70000, '#FFA41E', M); lampAt('s03_lilac', [-9, 8, -5], 12500, '#2000FF', M);
  lampAt('s03_kick', [3.4, -4.6, 2.7], 300, '#FFD0B0', her); lampAt('s03_edge', [2.1, 2.3, 2.6], 3200, '#FFAE3A', [girl.root]); lampAt('s03_edgeS', [-0.3, 2.0, 2.4], 1500, '#FFAE3A', [sc.root]);
  lampAt('s03_frog', [3.8, 13.6, 9.4], 1250, '#FFE0A0', fr); lampAt('s03_frogEdge', [1.9, 20, 9.2], 3600, '#FFAE3A', fr);

  // ---- foreground frame: dark out-of-focus grass and spider lilies hanging just inside the lens
  const dark = ['#2A2560', '#3B2F7C', '#1D4468'].map((c, i) => K.glowMat(c, 1, 's03_grass' + i)), reds = ['#C4274E', '#8C1F5E'].map((c, i) => K.glowMat(c, 1, 's03_lily' + i)), stem = K.glowMat('#27406B', 1, 's03_stem');
  const topZ = (d, frac) => CAM[2] + (C - 0.3 + 0.6 * frac) * d;                                         // world height of a frame fraction (0 = bottom edge)
  const clumps = [0, 1, 2].map(i => { const e = K.empty('s03_fg' + i); e.location = [0, 0, 1]; return e; });
  const parts = dark.map(() => ({ v: [], f: [] }));
  for (let i = 0; i < 210; i++) {
    const u = H(i, 1) * 2 - 1, d = 2.0 + 1.5 * H(i, 2), x = CAM[0] + u * 0.27 * d, e = Math.max(0, Math.abs(u) * 1.6 - 0.45), frac = 0.045 + 0.2 * Math.min(1, e) ** 1.5 + 0.055 * H(i, 3), h = 0.75, w = 0.011 + 0.012 * H(i, 4), lean = (H(i, 5) - 0.5) * 0.3 - u * 0.05, z1 = topZ(d, frac), { v, f } = parts[i % 3], o = v.length;
    for (let k = 0; k <= 5; k++) { const t = k / 5, ww = w * (1 - t ** 2.2) + 0.0008, xx = x + lean * t * t; v.push([xx - ww, CAM[1] + d, z1 - h + h * t - 1], [xx + ww, CAM[1] + d, z1 - h + h * t - 1]); if (k) f.push([o + 2 * k - 2, o + 2 * k - 1, o + 2 * k + 1, o + 2 * k]); }
  }
  parts.forEach((p, i) => { const g = K.mesh('s03_blades' + i, p.v, p.f, dark[i], clumps[i], false); g.visible_shadow = false; });
  [[-0.98, 2.3, 0.15, 1], [-0.84, 2.8, 0.075, 0], [1.0, 2.3, 0.13, 0], [0.84, 2.9, 0.07, 1]].forEach(([u, d, frac, m], i) => {
    const c = [CAM[0] + u * 0.169 * d, CAM[1] + d, topZ(d, frac) - 1], r = 0.095 + 0.02 * H(i, 9), p = clumps[i % 3];
    K.tube('s03_stem' + i, [[c[0] + 0.04, c[1], c[2] - 0.8], [c[0] + 0.015, c[1], c[2] - 0.35], c], 0.006, stem, p);
    for (let k = 0; k < 9; k++) { const q = 2 * Math.PI * k / 9 + i, dx = Math.cos(q), dy = Math.sin(q);
      K.tube(`s03_pet${i}_${k}`, [[0, 0, 0], [0.45, 0, 0.32], [0.85, 0, 0.42], [1.05, 0, 0.22], [0.98, 0, 0.02]].map(([s, , z]) => [c[0] + dx * s * r, c[1] + dy * s * r, c[2] + z * r]), 0.007, reds[m], p);
      K.tube(`s03_sta${i}_${k}`, [[0, 0, 0], [0.8, 0, 0.55], [1.5, 0, 0.95]].map(([s, , z]) => [c[0] + Math.cos(q + 0.35) * s * r, c[1] + Math.sin(q + 0.35) * s * r, c[2] + z * r]), 0.0022, reds[m], p); }
  });
  clumps.forEach((e, i) => { const S = []; for (let f = A; f <= Z; f += 3) S.push([f, [0, 0.012 * Math.sin(f * 0.16 + i * 1.3), 0]]); K.key(e, 'rotation_euler', S); });

  // ---- camera: the poster framing from the first frame; only a breath of rise and a slow push, the acting does the rest
  const rows = [];
  for (let f = A; f <= Z; f += 2) {
    const t = (f - a) / (b - a), e = 1 - (1 - Math.min(1, Math.max(0, t / 0.58))) ** 3, z = lerp(CAM[2] - 0.05, CAM[2], e) + 0.03 * t;
    rows.push([f, [CAM[0] + 0.05 * (0.6 - t), CAM[1] + 0.5 * (t - 0.6), z], [0.05, 18, z + lerp(C + 0.006, C, e) * 32], LENS]);
  }
  const cam = K.cameraMove(rows); cam.data.dof.use_dof = true; cam.data.dof.focus_distance = 18; cam.data.dof.aperture_fstop = 3.2;
  st.mirror(girl, sc);
}
