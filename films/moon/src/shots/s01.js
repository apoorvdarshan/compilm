// s01: sunset. A huge moon snores face down in a flooded rice field. Slow push in. Also exports the sleeping-moon stage s03 reuses.
const D2R = Math.PI / 180;
export const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
// The snore: in at 0.4 s (+2.6 n), full at 1.6, blown out by 2.8. fill 0..1 = lungs, out 0..1 = how hard it is blowing.
export function snore(f) {
  const t = (f - 1) / 24, u = (((t - 0.4) % 2.6) + 2.6) % 2.6;
  if (u < 1.2) return { fill: smooth(u / 1.2), out: 0, u };
  const o = (u - 1.2) / 1.4; return { fill: 1 - smooth(o * 1.05), out: Math.sin(Math.PI * Math.min(1, o)) ** 0.7, u };
}
// Paddy, sleeping moon breathing in its bed, frog on top. a..b = frames to key.
export async function stage(K, a, b, o = {}) {
  const at = o.moonAt || [0, 9, 1.7], size = o.moonScale ?? 1;
  const paddy = await K.asset('paddy_set', {});
  if (paddy.standin || !paddy.sky || paddy.sky.standin) backupSky(K);
  const bed = K.empty('moon_bed'), moon = await K.asset('moon', { asleep: true, bubble: o.bubble ?? true });
  moon.root.parent = bed; moon.root.location = [0, 0, 0]; moon.root.rotation_euler = [0, 75 * D2R, 0];
  const L = [], S = [], R = [];
  for (let f = a - 6; f <= b + 6; f += 2) {
    const s = snore(f), k = s.fill, shake = s.out * Math.sin(f * 1.9) * 0.012;
    L.push([f, [at[0], at[1], at[2] + 0.16 * k * size + shake]]);
    S.push([f, [size * (1 + 0.02 * k), size * (1 + 0.02 * k), size * (1 + 0.045 * k)]]);
    R.push([f, [-0.03 * k, 0.05 * k + shake, 0.02 * Math.sin(f / 40)]]);
  }
  K.key(bed, 'location', L); K.key(bed, 'scale', S); K.key(bed, 'rotation_euler', R);
  if (moon.face) for (let f = a - 6; f <= b + 6; f += 3) {
    const s = snore(f), flap = s.out * (0.5 + 0.5 * Math.sin(f * 1.6));
    moon.face(f, { lidL: 1, lidR: 1, mouth: s.u < 1.2 ? 0.12 + 0.5 * s.fill : 0.08 + 0.22 * flap, smile: 0.1, puff: s.out * 0.9, brow: 0.15 * s.fill, blush: 0.8 });
  }
  const frog = await K.asset('frog', {}); frog.root.parent = bed; frog.root.location = o.frogAt || [0.75, -0.55, 2.86]; frog.root.rotation_euler = o.frogRot || [0.08, 0.12, -38 * D2R]; if (o.frogScale) frog.root.scale = [o.frogScale, o.frogScale, o.frogScale];
  // a cheated moon (farther and bigger) takes its mud ring and water line along
  const [mx, my] = at, wl = o.waterline ?? Math.sqrt(Math.max(0.1, 9 * size * size - at[2] * at[2]));
  if (paddy.nest && (size !== 1 || my !== 9)) { paddy.nest.scale = [size, size, size]; paddy.nest.location = [mx, my - 9 * size, 0]; }
  if (paddy.water?.contact && (size !== 1 || my !== 9)) for (const f of [a - 6, b + 6]) paddy.water.contact(f, mx, my, wl, 1);
  return { paddy, bed, moon, frog, mirror: (...more) => { try { paddy.water?.mirror?.([moon, frog, ...more]); } catch (e) { K.problems.push('mirror: ' + e.message); } } };
}
// The light of s01-s03: sun behind the moon, our side in shade. Values in notes/s03.md. Lamps touch only what they are linked to.
export const EVENING = { dusk: 0.25, glow: 0.1, key: 0.14, ambient: 0.55 };
export function lampOn(K, name, loc, energy, color, roots) {
  const l = K.lamp(name, loc, { energy, color, size: 1 }); l.data.use_shadow = false; l.data.specular_factor = 0;
  const c = K.D.collections.new(name + '_on'), walk = o => { c.objects.link(o); for (const k of o.children) walk(k); }; roots.forEach(walk); l.light_linking.receiver_collection = c; return l;
}
// K.toon switches on brightness and tints by hue only. Blue is nearly black to it, so a deep blue lamp from below left turns the
// shade from peach to lilac-rose without lighting it. Rims: strong gold lamps almost straight behind, so only a thin edge catches them.
export function evening(K, st, at = [0, 9, 1.7], size = 1) {
  K.setGlobals({ dusk: EVENING.dusk, glow: EVENING.glow });
  const front = st.paddy.sky?.front; if (front) { front.data.driver_remove('energy'); front.data.energy = EVENING.key; }
  const amb = Array.from(K.scene().world.node_tree.nodes).find(n => n.bl_idname === 'ShaderNodeBackground'); if (amb) amb.inputs.get('Strength').default_value = EVENING.ambient;
  const q = size / 1.4, on = (name, off, e, color, what) => lampOn(K, name, at.map((v, i) => v + off[i] * q), e * q * q, color, [what.root]);
  on('ev_form', [8.1, 8.3, 7.1], 13000, '#FFC45A', st.moon); on('ev_gold', [-1.4, 11.3, 6.7], 70000, '#FFA41E', st.moon); on('ev_lilac', [-8.9, -10, -8.1], 12500, '#2000FF', st.moon);
  on('ev_frog', [3.9, -4.4, 6.3], 1250, '#FFE0A0', st.frog); on('ev_frogEdge', [2, 2, 6.1], 3600, '#FFAE3A', st.frog);
}
// Only while sky.js is missing: a gradient dome and a sun, so the framing can be judged.
export function backupSky(K) {
  const m = K.D.materials.new('backup_sky'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t);
  const g = n('ShaderNodeNewGeometry'), sx = n('ShaderNodeSeparateXYZ'), r = n('ShaderNodeValToRGB'), mr = n('ShaderNodeMapRange'), e = n('ShaderNodeEmission'), out = n('ShaderNodeOutputMaterial');
  nt.links.new(g.outputs.get('Position'), sx.inputs.get('Vector')); nt.links.new(sx.outputs.get('Z'), mr.inputs.get('Value')); mr.inputs.get('From Max').default_value = 700;
  nt.links.new(mr.outputs.get('Result'), r.inputs.get('Fac')); const el = r.color_ramp.elements; el[0].color = K.hex('#FFC46B'); el[1].color = K.hex('#3B5FD0');
  let k = el.new(0.25); k.color = K.hex('#FF8A7A'); k = el.new(0.55); k.color = K.hex('#C77BD0');
  nt.links.new(r.outputs.get('Color'), e.inputs.get('Color')); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface'));
  K.sphere('backup_dome', 900, m, null, 48, 24); K.sun({ energy: 3, dir: [-0.5, -0.6, -0.5], color: '#FFC79A' }); K.sun({ energy: 1.6, dir: [0.35, 0.8, -0.5], color: '#FFD9C0' });
}
// Soft dark frame of grass and spider lilies at the bottom edge, tallest in the corners. It hangs on the camera, so the push never runs
// into it; the zoom from `lens` to the end lens spreads it outwards and lets it sink away. Everything leans a little with the snore.
function foreground(K, cam, a, b, lens) {
  const H = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + 4.1) * 43758.5453; return v - Math.floor(v); }, T = 18 / lens, PIV = -1.1;
  const clumps = [0, 1, 2].map(i => { const e = K.empty('s01_fg' + i, cam); e.location = [0, PIV, 0]; return e; });
  const dark = ['#2A2560', '#3B2F7C', '#1D4468'].map((c, i) => K.glowMat(c, 1, 's01_grass' + i)), stem = K.glowMat('#27406B', 1, 's01_stem');
  const parts = dark.map(() => ({ v: [], f: [] }));
  // u -1..1 across the frame, frac = height in the frame (0 bottom, 1 top), d = metres from the lens
  for (let i = 0; i < 230; i++) {
    const u = (H(i, 1) * 2 - 1) * 1.25, d = 0.85 + 0.6 * H(i, 2), hh = T * d, x = u * hh * 0.5625, e = Math.min(1, Math.max(0, (Math.abs(u) - 0.3) / 0.75)), frac = 0.055 + 0.19 * e ** 1.5 + 0.06 * H(i, 3);
    const top = (2 * frac - 1) * hh, h = hh * (0.5 + 2 * frac), w = hh * (0.012 + 0.014 * H(i, 4)), lean = hh * ((H(i, 5) - 0.5) * 0.3 - u * 0.06), { v, f } = parts[i % 3], o = v.length;
    for (let k = 0; k <= 5; k++) { const t = k / 5, ww = w * (1 - t ** 2.2) + 0.0005, xx = x + lean * t * t, y = top - h + h * t - PIV; v.push([xx - ww, y, -d], [xx + ww, y, -d]); if (k) f.push([o + 2 * k - 2, o + 2 * k - 1, o + 2 * k + 1, o + 2 * k]); }
  }
  parts.forEach((p, i) => { const g = K.mesh('s01_blades' + i, p.v, p.f, dark[i], clumps[i], false); g.visible_shadow = false; });
  // Lilies: the field set's own flower (paddy_set `lily`: flat petal ribbons curling back, fine stamens), redrawn smooth for this close,
  // in dark crimson, tipped towards the lens so the ribbons show their faces. Farther out than the grass, so soft but still flowers.
  const curve = (P, n) => Array.from({ length: n + 1 }, (_, q) => { const t = q / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), x = t - k, g = m => P[Math.max(0, Math.min(P.length - 1, m))];
    return [0, 1].map(c => { const [p0, p1, p2, p3] = [k - 1, k, k + 1, k + 2].map(m => g(m)[c]); return 0.5 * (2 * p1 + (p2 - p0) * x + (2 * p0 - 5 * p1 + 4 * p2 - p3) * x * x + (3 * p1 - p0 - 3 * p2 + p3) * x * x * x); }); });
  const PETAL = curve([[0.03, 0], [0.3, 0.3], [0.65, 0.46], [0.95, 0.38], [1.12, 0.15], [1.08, -0.1], [0.93, -0.18]], 18), STAMEN = curve([[0.03, 0.02], [0.45, 0.2], [0.95, 0.42], [1.38, 0.82], [1.52, 1.22]], 14);
  const tone = [['#C22A48', '#8F1B44'], ['#99204A', '#6E1A4A']].map((q, i) => q.map((c, k) => K.glowMat(c, 1, `s01_petal${i}${k}`))), fine = ['#D9506A', '#B03A62'].map((c, i) => K.glowMat(c, 1, 's01_stamen' + i));
  [[-0.93, 2.2, 0.27, 0], [-0.7, 2.5, 0.185, 1], [-1.02, 2.6, 0.19, 1], [0.95, 2.3, 0.25, 1], [0.76, 2.1, 0.165, 0], [1.03, 2.6, 0.17, 0]].forEach(([u, d, frac, m], i) => {
    const hh = T * d, c = [u * hh * 0.5625, (2 * frac - 1) * hh - PIV, -d], r = hh * (0.092 + 0.02 * H(i, 9)), p = clumps[i % 3], tip = 0.62 + 0.25 * H(i, 10), roll = -u * 0.16 + 0.24 * (H(i, 11) - 0.5);
    // flower space (x right, y away from the lens, z along the stem) -> camera space (x right, y up, z towards us)
    const at = (x, y, z) => { const up = z * Math.cos(tip) + y * Math.sin(tip), to = z * Math.sin(tip) - y * Math.cos(tip); return [c[0] + r * (x * Math.cos(roll) + up * Math.sin(roll)), c[1] + r * (up * Math.cos(roll) - x * Math.sin(roll)), c[2] + r * to]; };
    const V = [[], []], F = [[], []], N = 9;
    for (let k = 0; k < N; k++) { const q = 2 * Math.PI * (k + 0.35 * (H(i * 20 + k, 12) - 0.5)) / N + i, L = 0.86 + 0.24 * H(i * 20 + k, 13), lift = 0.85 + 0.35 * H(i * 20 + k, 14), v = V[k % 2], f = F[k % 2], o = v.length, ca = Math.cos(q), sa = Math.sin(q);
      PETAL.forEach(([s_, z], n) => { const t = n / 18, w = 0.012 + 0.088 * Math.sin(Math.PI * t ** 0.85) ** 0.9 * (1 - 0.35 * t); v.push(at(ca * s_ * L - sa * w, sa * s_ * L + ca * w, z * lift), at(ca * s_ * L + sa * w, sa * s_ * L - ca * w, z * lift)); if (n) f.push([o + 2 * n - 2, o + 2 * n - 1, o + 2 * n + 1, o + 2 * n]); }); }
    V.forEach((v, k) => { const g = K.mesh(`s01_petals${i}_${k}`, v, F[k], tone[m][k], p, false); g.visible_shadow = false; });
    for (let k = 0; k < 6; k++) { const q = 2 * Math.PI * (k + 0.5 * H(i * 20 + k, 15)) / 6 + i + 0.4, L = 0.85 + 0.25 * H(i * 20 + k, 16), t = K.tube(`s01_stamen${i}_${k}`, STAMEN.map(([s_, z]) => at(Math.cos(q) * s_ * L, Math.sin(q) * s_ * L, z * L)), 0.015 * r, fine[m], p); t.data.splines[0].points.foreach_set('radius', STAMEN.map((_, n) => n === 14 ? 1.7 : 1.1 - 0.5 * n / 14)); t.visible_shadow = false; }
    const st = K.tube('s01_stem' + i, curve([[-u * 0.06, -0.95], [-u * 0.035, -0.5], [0, 0]], 10).map(([x, y]) => [c[0] + x * hh, c[1] + y * hh, c[2]]), 0.0055 * hh, stem, p); st.visible_shadow = false;
  });
  clumps.forEach((e, i) => { const R = []; for (let f = a - 6; f <= b + 6; f += 2) R.push([f, [0, 0, 0.011 * Math.sin(f * 0.11 + i * 1.4) + 0.005 * Math.sin(f * 0.27 + i) - 0.014 * snore(f).out]]); K.key(e, 'rotation_euler', R); });
}
export async function build(K) {
  const [a, b] = K.story.SHOTS.s01;
  const st = await stage(K, a, b, { frogScale: 1.5, bubble: 'manual' }); evening(K, st);
  // the drool bubble breathes with the snore but hangs below the mouth: mouth and both eyes must read
  if (st.moon.bubble) for (let f = a - 6; f <= b + 6; f += 3) st.moon.bubble(f, 0.3 + 0.24 * (1 - snore(f).fill));
  { const g = K.D.objects.get('moon_bubble_grp'); if (g) g.location.x += 0.26; }
  // the road sits 0.35 m lower, as in s02 and s03: a thin strip, more mirror, and the same ground across the cut
  for (const n of ['pd_road', 'pd_marks', 'pd_ground', 'pd_flora', 'pd_pebbles', 'pd_bits', 'waterBank']) { const ob = K.D.objects.get(n); if (ob) ob.location.z -= 0.35; }
  const rows = [];
  for (let f = a - 6; f <= b + 6; f += 3) {
    const t = (f - a) / (b - a), e = t < 0 ? t * 0.6 : 0.6 * t + 0.4 * smooth(t);
    rows.push([f, lerp([1.3, -4.3, 2.75], [0.2, -2.4, 2.5], e), lerp([0.1, 9, 3.15], [0, 9, 2.3], e), lerp(26, 30, e)]);
  }
  const cam = K.cameraMove(rows); cam.data.dof.use_dof = true; cam.data.dof.focus_distance = 11; cam.data.dof.aperture_fstop = 1.6;
  foreground(K, cam, a, b, 26);
  st.mirror();
}
