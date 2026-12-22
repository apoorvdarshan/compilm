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
export async function build(K) {
  const [a, b] = K.story.SHOTS.s01;
  const st = await stage(K, a, b, { frogScale: 1.5 }); evening(K, st);
  const rows = [];
  for (let f = a - 6; f <= b + 6; f += 3) {
    const t = (f - a) / (b - a), e = t < 0 ? t * 0.6 : 0.6 * t + 0.4 * smooth(t);
    rows.push([f, lerp([1.3, -4.3, 2.75], [0.2, -2.4, 2.5], e), lerp([0.1, 9, 2.75], [0, 9, 1.95], e), lerp(26, 30, e)]);
  }
  K.cameraMove(rows);
  st.mirror();
}
