// SKY RIVAL: gradient dome + modelled cel cumulus + the light rig. Everything follows the scene globals "dusk" (0 sunset .. 0.6 twilight .. 1 night).
// opts: set 'paddy'|'village'|'hill' (cloud composition, key angle)
//       key / back: light gains, dome:false = lights only, drift = cloud speed gain (same names as sky.js, so PICKS can swap them)
//       yaw radians, turns the sunset AND the rig: 0 = camera looks +Y (default), Math.PI/2 = camera looks -X (s10), -Math.PI/2 = looks +X.
// Returns { root, back, front, dome, frame (yawed empty, sunset at its +Y), lights: {key, back, moon}, gradient: node group 'SkyB' (Dir in sky frame -> Color) }.
// The dome material is called 'sky_dome' (TexCoord Object -> group -> Emission) so water_b can reflect this very sky.
// Preview: tools/bk asset sky_b --views front --lens 24 --z -0.35 --opts '{"preview":1,"dusk":0}'
const RAD = Math.PI / 180, FAR = 1900, DOME = 2300;
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- colour keys: sunset, twilight, night ----------
const DOME_NEAR = [
  [[0, '#FFE08A'], [3, '#FFC06A'], [8, '#FF9468'], [15, '#FF7896'], [25, '#D270D2'], [37, '#8676EC'], [54, '#4870E4'], [90, '#224CC2']],
  [[0, '#FFD08A'], [4, '#FF9F84'], [10, '#F47BAE'], [20, '#B56BDC'], [33, '#7166E2'], [52, '#4058CE'], [90, '#263CA8']],
  [[0, '#BCDCFF'], [3.5, '#8DB6F8'], [10, '#5C85E8'], [22, '#3C5FD0'], [44, '#2944AC'], [90, '#1B2E86']]];
const DOME_AWAY = [
  [[0, '#FFB9A2'], [7, '#F996B6'], [17, '#C08CE4'], [32, '#7790F2'], [56, '#4470E2'], [90, '#224CC2']],
  [[0, '#E3A6DC'], [9, '#B78CE6'], [22, '#7E7AE6'], [46, '#465CCE'], [90, '#263CA8']],
  [[0, '#93B9F7'], [7, '#668CE8'], [19, '#4264D0'], [44, '#2A46AE'], [90, '#1B2E86']]];
const CLOUD = { //  sunset     twilight   night
  lit: ['#FFF4D2', '#FFC9C4', '#CFE1FF'], mid: ['#FFBCA0', '#E695CF', '#7F9FEE'],
  shade: ['#D48BCB', '#9272D6', '#5270D2'], base: ['#9C7FDC', '#6A63CC', '#435CBE'], rim: ['#FFE27E', '#FFB98C', '#F6FAFF'] };

// ---------- cumulus geometry: balls on balls, front half only, shaded by one smooth normal field ----------
export function cumulusData(seed, bumps, o = {}) {
  const R = rng(seed), top = Math.max(...bumps.map(b => b[2])), B = [], sq = o.squash ?? 1, dist3 = (p, b) => Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]);
  // each bump is a heap: wide balls at the foot, a big round crown on top
  for (const [c, w, hh] of bumps) { const crown = Math.min(w * 0.8, hh * 0.55); let z = 0, k = 0; while (z < hh - crown * 0.98) { const t = z / hh, r = Math.min(w * (0.98 - 0.26 * t), hh * 0.6) * (0.9 + 0.2 * R()); B.push([c + (k % 2 ? 1 : -1) * w * 0.2 * R(), 0.1 * R() + 0.1 * t, z, r, 0]); if (t < 0.5) for (const sd of [-1, 1]) B.push([c + sd * w * (0.78 - 0.45 * t) * (0.9 + 0.3 * R()), -0.06 + 0.12 * R(), z * 0.8, r * (0.55 + 0.2 * R()), 0]); z += r * 0.8; k++; } B.push([c, 0.08, hh - crown, crown, 0]); }
  const inside = (p, lim, own) => B.some(b => b !== own && dist3(p, b) < b[3] - lim);
  for (const [gen, n, lo, va, min] of [[1, 7, 0.4, 0.26, 0.05], [2, 5, 0.38, 0.24, 0.034]]) for (const b of B.filter(b => b[4] === gen - 1)) for (let i = 0; i < n; i++) {
    const t = (-10 + 200 * (i + 0.15 + 0.7 * R()) / n) * RAD, v = -0.8 * R() * R(), q = Math.sqrt(1 - v * v), r = b[3] * (lo + va * R()), k = b[3] - r * 0.3, p = [b[0] + Math.cos(t) * q * k, b[1] + v * k, b[2] + Math.sin(t) * q * k];
    if (p[2] < -0.02 || r < min * (o.fine ?? 1) || inside(p, r * 0.3, b)) continue; B.push([...p, r, gen]); }
  for (const b of B.filter(b => b[4] === 0 && b[3] > 0.12)) for (let i = 0; i < 3; i++) { const t = (20 + 140 * (i + R()) / 3) * RAD, q = 0.45 + 0.35 * R(), v = -Math.sqrt(1 - q * q), r = b[3] * (0.36 + 0.24 * R()), k = b[3] - r * 0.55, p = [b[0] + Math.cos(t) * q * k, b[1] + v * k, b[2] + Math.sin(t) * q * k]; if (!inside(p, -r * 0.2, b)) B.push([...p, r, 1]); }
  const V = [], F = [], N = [], H = [];
  for (const b of B) { const seg = Math.round(12 + Math.min(26, b[3] * 90)), rings = Math.max(4, Math.round(seg * 0.26)), at0 = V.length, deep = [], near = B.filter(q => dist3(q, b) < q[3] * 1.5 + b[3]);
    for (let i = 0; i <= rings; i++) for (let j = 0; j < (i ? seg : 1); j++) { const th = i / rings * 100 * RAD, a = 2 * Math.PI * j / seg, u = [Math.sin(th) * Math.cos(a), -Math.cos(th), Math.sin(th) * Math.sin(a)], p = [b[0] + u[0] * b[3], b[1] + u[1] * b[3], b[2] + u[2] * b[3]];
      const n = [0, 0, 0], big = [0, 0, 0]; let hid = false;
      for (const q of near) { const dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2], l = Math.hypot(dx, dy, dz) || 1e-6, e = l / q[3] - 1; if (q !== b && e < -0.12) hid = true; const w = Math.exp(-9 * Math.max(e, -0.1)) / l * (q[4] === 2 ? 0.5 : 1); n[0] += dx * w; n[1] += dy * w; n[2] += dz * w; if (q[4] === 0) { const k = Math.exp(-3.5 * Math.max(e, -0.3)) / l * q[3]; big[0] += dx * k; big[1] += dy * k; big[2] += dz * k; } }
      const ln = Math.hypot(...n) || 1, lb = Math.hypot(...big) || 1, z = p[2] < 0 ? p[2] * 0.18 : p[2];
      V.push([p[0], p[1], z * sq]); for (let k = 0; k < 3; k++) N.push(n[k] / ln * 0.6 + big[k] / lb * 0.4); H.push(z / top); deep.push(hid); }
    const id = (i, j) => i ? 1 + (i - 1) * seg + (j % seg) : 0, put = (...f) => { if (!f.every(k => deep[k])) F.push(f.map(k => k + at0)); };
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) i ? put(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)) : put(0, id(1, j), id(1, j + 1)); }
  return { V, F, N, H, top: top * sq, balls: B.length };
}
// bumps: [centre x, half width, height] in cloud units (cloud is about 2 wide)
export const KINDS = {
  tower: [11, [[-0.12, 0.4, 1.7], [0.42, 0.34, 1.1], [-0.62, 0.32, 0.72], [0.84, 0.24, 0.42]]],
  tower2: [29, [[0.18, 0.38, 1.4], [-0.36, 0.34, 0.92], [0.7, 0.28, 0.58], [-0.82, 0.22, 0.34]]],
  bank: [5, [[-0.5, 0.34, 0.66], [0.02, 0.3, 0.44], [0.46, 0.34, 0.8], [0.9, 0.2, 0.3], [-0.92, 0.18, 0.24]]],
  puff: [17, [[-0.12, 0.4, 0.52], [0.42, 0.3, 0.32], [-0.62, 0.24, 0.22]]],
  bar: [41, [[-0.35, 0.34, 0.24], [0.1, 0.36, 0.3], [0.55, 0.3, 0.2], [0.88, 0.2, 0.12], [-0.78, 0.22, 0.13]], { squash: 0.5 }] };

export async function build(K, opts = {}) {
  const { D, hex, key } = K, scn = K.scene(), set = opts.set || 'paddy';
  if (scn['dusk'] === undefined || scn['dusk'] === null) K.setGlobals({ dusk: 0 });
  const root = K.empty('sky_b'), pre = opts.preview, frame = K.empty('sky_b_frame', pre ? null : root); frame.rotation_euler = [0, 0, opts.yaw || 0];

  // ---------- small node helpers ----------
  const wire = (nt, v, s) => { if (v && v.node) nt.links.new(v, s); else s.default_value = v; };
  const math = (nt, op, a, b, c) => { const n = nt.nodes.new('ShaderNodeMath'); n.operation = op; wire(nt, a, n.inputs[0]); if (b !== undefined) wire(nt, b, n.inputs[1]); if (c !== undefined) wire(nt, c, n.inputs[2]); return n.outputs.get('Value'); };
  const step = (nt, v, a, b, lo = 0, hi = 1) => { const n = nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; wire(nt, v, n.inputs.get('Value')); n.inputs.get('From Min').default_value = a; n.inputs.get('From Max').default_value = b; n.inputs.get('To Min').default_value = lo; n.inputs.get('To Max').default_value = hi; return n.outputs.get('Result'); };
  const vm = (nt, op, a, b, out = 'Value') => { const n = nt.nodes.new('ShaderNodeVectorMath'); n.operation = op; wire(nt, a, n.inputs[0]); if (b !== undefined) wire(nt, b, n.inputs[1]); return n.outputs.get(out); };
  const xyz = (nt, v) => { const n = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(v, n.inputs[0]); return ['X', 'Y', 'Z'].map(k => n.outputs.get(k)); };
  const mix = (nt, f, a, b, blend = 'MIX') => K.mixRGB(nt, blend, f, a, b);
  const phases = nt => { const d = K.globalNode(nt, 'dusk'); const c = (a, b) => { const n = nt.nodes.new('ShaderNodeMapRange'); wire(nt, d, n.inputs.get('Value')); n.inputs.get('From Min').default_value = a; n.inputs.get('From Max').default_value = b; return n.outputs.get('Result'); }; return [c(0, 0.6), c(0.6, 1), d]; };
  const three = (nt, ph, [a, b, c]) => mix(nt, ph[1], mix(nt, ph[0], a, b), c);
  const emit = (nt, c) => { const e = nt.nodes.new('ShaderNodeEmission'), o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(c, e.inputs.get('Color')); nt.links.new(e.outputs.get('Emission'), o.inputs.get('Surface')); };

  // ---------- the gradient, as a group so clouds melt into exactly the sky behind them ----------
  const g = D.node_groups.new('SkyB', 'ShaderNodeTree');
  g.interface.new_socket({ name: 'Dir', in_out: 'INPUT', socket_type: 'NodeSocketVector' }); g.interface.new_socket({ name: 'Color', in_out: 'OUTPUT', socket_type: 'NodeSocketColor' });
  { const gi = g.nodes.new('NodeGroupInput'), go = g.nodes.new('NodeGroupOutput'), dir = vm(g, 'NORMALIZE', gi.outputs.get('Dir'), undefined, 'Vector'), [x, y, z] = xyz(g, dir), ph = phases(g);
    const elev = math(g, 'DIVIDE', math(g, 'ARCSINE', math(g, 'MAXIMUM', z, 0)), Math.PI / 2);
    const ramp = stops => { const n = g.nodes.new('ShaderNodeValToRGB'), cr = n.color_ramp; cr.interpolation = 'EASE'; g.links.new(elev, n.inputs[0]); cr.elements[1].position = 1; cr.elements[1].color = hex(stops[stops.length - 1][1]); cr.elements[0].position = 0; cr.elements[0].color = hex(stops[0][1]); for (const [p, c] of stops.slice(1, -1)) { const e = cr.elements.new(p / 90); e.color = hex(c); } return n.outputs.get('Color'); };
    let c = mix(g, step(g, y, 0.2, 0.97), three(g, ph, DOME_AWAY.map(ramp)), three(g, ph, DOME_NEAR.map(ramp)));
    // broad soft light rays fanning out of the place where the sun went down
    const fan = g.nodes.new('ShaderNodeValToRGB'), fr = fan.color_ramp; fr.interpolation = 'EASE'; g.links.new(math(g, 'DIVIDE', math(g, 'ARCTAN2', z, x), Math.PI), fan.inputs[0]);
    const W = [[0, 0], [0.17, 0], [0.25, 0.7], [0.31, 0.8], [0.38, 0], [0.55, 0], [0.62, 0.9], [0.66, 1], [0.72, 0.9], [0.8, 0], [1, 0]];
    fr.elements[0].color = [0, 0, 0, 1]; fr.elements[1].color = [0, 0, 0, 1]; for (const [p, v] of W.slice(1, -1)) { const e = fr.elements.new(p); e.color = [v, v, v, 1]; }
    const day = math(g, 'SUBTRACT', 1, step(g, ph[2], 0.35, 0.8)), rays = math(g, 'MULTIPLY', math(g, 'MULTIPLY', fan.outputs.get('Color'), step(g, y, 0.55, 0.93)), math(g, 'MULTIPLY', day, 0.17));
    c = mix(g, rays, c, hex('#FFE6C4'));
    c = mix(g, math(g, 'MULTIPLY', step(g, y, 0.93, 1), math(g, 'MULTIPLY', day, 0.4)), c, hex('#FFF3B8'));
    g.links.new(c, go.inputs.get('Color')); }
  const skyDir = nt => { const t = nt.nodes.new('ShaderNodeTexCoord'); t.object = frame; return t.outputs.get('Object'); };
  const skyCol = (nt, dir) => { const n = nt.nodes.new('ShaderNodeGroup'); n.node_tree = g; nt.links.new(dir, n.inputs.get('Dir')); return n.outputs.get('Color'); };
  const bare = name => { const m = D.materials.new(name); m.use_nodes = true; m.node_tree.nodes.clear(); return m; };
  const quiet = ob => { ob.visible_shadow = false; return ob; };

  const mDome = bare('sky_dome'); emit(mDome.node_tree, skyCol(mDome.node_tree, skyDir(mDome.node_tree)));
  const picture = opts.dome !== false, dome = picture ? quiet(K.sphere('sky_b_dome', DOME, mDome, frame, 64, 48)) : null; if (dome) dome.visible_volume_scatter = false;

  // ---------- cloud material. ob.color = light direction in the cloud's own space (rgb, packed 0..1) and haze (alpha) ----------
  const mc = bare('sky_b_cloud'); { const nt = mc.node_tree, ph = phases(nt);
    const at = (n, o) => { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = n; return a.outputs.get(o); };
    const N = vm(nt, 'NORMALIZE', at('soft_n', 'Vector'), undefined, 'Vector'), h = at('soft_h', 'Fac'), info = nt.nodes.new('ShaderNodeObjectInfo');
    const Lv = vm(nt, 'SUBTRACT', vm(nt, 'MULTIPLY', info.outputs.get('Color'), [2, 2, 2], 'Vector'), [1, 1, 1], 'Vector'), d = vm(nt, 'DOT_PRODUCT', N, Lv), [, ny, nz] = xyz(nt, N);
    const C = {}; for (const k in CLOUD) C[k] = three(nt, ph, CLOUD[k].map(hex));
    let c = mix(nt, step(nt, h, 0.02, 0.5), C.base, C.shade);
    c = mix(nt, step(nt, d, 0.16, 0.23), c, C.mid);
    c = mix(nt, step(nt, math(nt, 'SUBTRACT', d, math(nt, 'MULTIPLY', ph[1], 0.13)), 0.56, 0.64), c, C.lit);
    // hot rim: outer edge on the lit side
    c = mix(nt, math(nt, 'MULTIPLY', step(nt, ny, -0.42, -0.3), step(nt, d, 0.12, 0.4)), c, C.rim);
    const haze = math(nt, 'MAXIMUM', step(nt, h, 0.3, -0.03, 0, 0.92), info.outputs.get('Alpha'));
    emit(nt, mix(nt, haze, c, skyCol(nt, skyDir(nt)))); }

  const cumulus = (name, seed, bumps, o) => { const { V, F, N, H, top } = cumulusData(seed, bumps, o), me = D.meshes.new(name); me.from_pydata(V, [], F); me.update(); me.materials.append(mc);
    me.attributes.new({ name: 'soft_n', type: 'FLOAT_VECTOR', domain: 'POINT' }).data.foreach_set('vector', new Float32Array(N)); me.attributes.new({ name: 'soft_h', type: 'FLOAT', domain: 'POINT' }).data.foreach_set('value', new Float32Array(H));
    return { me, top }; };
  const KIND = {}; if (picture) for (const k in KINDS) KIND[k] = cumulus('sky_b_' + k, ...KINDS[k]);

  // ---------- placing: az (deg, + = right of the sunset), el (deg, base), half width (deg) ----------
  const span = { paddy: [1, 576], village: [409, 792], hill: [793, 1200] }[set] || [1, 1200], mid = (span[0] + span[1]) / 2;
  const layers = [0.11, 0.2, 0.34].map((rate, i) => { const e = K.empty('sky_b_drift' + i, frame), rr = rate * (opts.drift ?? 1) * RAD / 24; key(e, 'rotation_euler', [[-20, [0, 0, -rr * (-20 - mid)]], [1240, [0, 0, -rr * (1240 - mid)]]], 'LINEAR'); return e; });
  let count = 0; const cloud = (kind, az, el, w, layer = 1, haze = 0, flip = 1) => { if (!picture) return; const k = KIND[kind], a = az * RAD, e = el * RAD, dist = FAR + 60 * (1 - layer) + (count % 7) * 9, s = dist * Math.tan(w * RAD), i = count++;
    const ob = quiet(K.link(D.objects.new('sky_b_c' + i, k.me), layers[layer])); ob.location = [Math.sin(a) * Math.cos(e) * dist, Math.cos(a) * Math.cos(e) * dist, Math.sin(e) * dist]; const axis = Math.round(az / 90) * 90; ob.rotation_euler = [0, 0, -(Math.abs(az - axis) < 26 ? axis : az) * RAD];
    const side = az === 0 ? 1 : -Math.sign(Math.sin(a) || 1) * Math.min(1, 0.45 + Math.abs(Math.sin(a)) * 1.2), L = [side * 0.55 * flip, -0.3 - 0.25 * (1 - Math.cos(a)), 0.84], l = Math.hypot(...L); ob.color = [...L.map(v => v / l * 0.5 + 0.5), haze];
    const rows = []; for (let f = -20, n = i * 1.7; f <= 1240; f += 60, n += 0.8) rows.push([f, [s * flip * (1 + 0.012 * Math.sin(n * 0.7)), s, s * (1 + 0.035 * Math.sin(n))]]); key(ob, 'scale', rows); return ob; };
  const HERO = {
    paddy: [['tower', 13.5, 0.3, 15, 1, 0.02, 1], ['tower2', -15.5, 0.3, 12.5, 1, 0.05, 1], ['bank', -3, 0.2, 7, 0, 0.4, 1], ['bank', 4, 0.2, 6, 0, 0.48, -1], ['puff', -9, 29, 6.5, 2, 0, 1], ['puff', 4, 41, 4, 2, 0.08, -1], ['bar', -3, 17, 6, 2, 0.05, 1], ['bar', 0, 24, 3.5, 2, 0.2, -1], ['puff', -16, 45, 5.5, 2, 0.05, -1]],
    village: [['tower2', 9, 2, 14, 1, 0.02, -1], ['tower', -14, 1, 11, 1, 0.06, -1], ['bank', -3, 2, 8, 0, 0.35, 1], ['puff', -7, 28, 9, 2, 0, -1], ['bar', 5, 37, 7, 2, 0.1, 1], ['puff', 10, 46, 8, 2, 0.05, 1], ['bar', -12, 38, 5, 2, 0.1, -1]],
    hill: [['tower', -15, -1.5, 12, 1, 0.05, -1], ['tower2', 16, -1.5, 11, 1, 0.08, 1], ['bank', -4, -0.8, 8, 0, 0.35, 1], ['bank', 6, -0.8, 7, 0, 0.42, -1], ['bar', -10, 23, 7, 2, 0.05, 1], ['bar', 10, 30, 6, 2, 0.1, -1], ['puff', -15, 37, 4.5, 2, 0.05, 1]] };
  for (const c of HERO[set] || HERO.paddy) cloud(...c);
  // the rest of the ring, so any other camera direction is covered too
  const R = rng(set.length * 97 + 3), kinds = ['tower', 'bank', 'tower2', 'bank', 'puff'];
  for (let az = 34, i = 0; az < 330; az += 17, i++) { cloud(kinds[i % 5], az + 4 * R(), 0.4, [8.5, 10, 8, 11, 6][i % 5], 1, 0.06, R() < 0.5 ? -1 : 1); if (i % 2) cloud('bank', az + 9, 0.2, 7, 0, 0.4, 1); cloud(i % 3 ? 'bar' : 'puff', az + 8 * R(), 20 + 22 * R(), 3.5 + 2.5 * R(), 2, 0.08, R() < 0.5 ? -1 : 1); }

  // ---------- light rig ----------
  const drive = (id, path, i, [a, b, c]) => { const fc = i === null ? id.driver_add(path) : id.driver_add(path, i), dr = fc.driver; dr.type = 'SCRIPTED'; const v = dr.variables.new(); v.name = 'd'; v.type = 'SINGLE_PROP'; const t = v.targets[0]; t.id_type = 'SCENE'; t.id = scn; t.data_path = '["dusk"]'; const n = x => x.toFixed(4); dr.expression = `${n(a)}+(${n(b - a)})*min(d/0.6,1)+(${n(c - b)})*max((d-0.6)/0.4,0)`; };
  const beam = (name, dir, energy, colors, angle) => { const ob = K.sun({ energy: energy[0], color: colors[0], dir, angle }); ob.name = name; ob.parent = frame; const c = colors.map(hex); drive(ob.data, 'energy', null, energy); for (let i = 0; i < 3; i++) drive(ob.data, 'color', i, c.map(v => v[i])); return ob; };
  const keyDir = { paddy: [0.55, 0.72, -0.55], village: [0.14, 0.85, -0.55], hill: [0.5, 0.75, -0.55] }[set] || [0.5, 0.7, -0.55];
  const lights = { key: beam('sky_b_key', keyDir, [2.35, 2.35, 2.2].map(e => e * (opts.key ?? 1)), ['#FFD6B0', '#F0BCE6', '#C4DAFF'], 0.12),
    back: beam('sky_b_back', [-0.22, -0.95, -0.24], [4.6, 2.6, 0].map(e => e * (opts.back ?? 1)), ['#FF9A52', '#FF86A4', '#FF86A4'], 0.05),
    moon: beam('sky_b_moon', [-0.12, -0.6, -0.8], [0, 0.9, 3].map(e => e * (opts.back ?? 1)), ['#CFE4FF', '#CFE4FF', '#D8EAFF'], 0.05) };
  // violet fill lives in the world
  const w = scn.world; if (w) { w.use_nodes = true; const nt = w.node_tree; nt.nodes.clear(); const bg = nt.nodes.new('ShaderNodeBackground'), out = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(three(nt, phases(nt), ['#C493DC', '#9F8CE6', '#86A6F2'].map(hex)), bg.inputs.get('Color')); bg.inputs.get('Strength').default_value = 0.35; nt.links.new(bg.outputs.get('Background'), out.inputs.get('Surface')); }

  if (pre) preview(K, root, opts);
  return { root, back: lights.back, front: lights.key, dome, frame, lights, gradient: g };
}

// Only for tools/bk asset previews: a proxy moon, girl, road and mirror under the sky, camera on the road.
function preview(K, root, o) {
  const { D } = K; for (const n of ['sun', 'floor']) { const ob = D.objects.get(n); if (ob) { ob.hide_render = true; } }
  K.setGlobals({ dusk: o.dusk ?? 0 }); const r = (o.dist ?? 17) / (2.025 * (o.lens ?? 24) / 36), c = o.at || [0, 9, 7.5];
  K.mesh('sky_b_bounds', [[c[0] - r / 2, c[1], c[2]], [c[0] + r / 2, c[1], c[2]]], [], null, root);
  const m = K.ink(K.sphere('pv_moon', 3, K.toon('moon'), null), 0.05); m.location = [0, 9, 1.7];
  const road = K.box('pv_road', 80, 3.2, 0.5, K.toon('road'), null, 0.05); road.location = [0, 0, 0.25];
  const b = K.ink(K.sphere('pv_body', 0.32, K.toon('jacket'), null, 32, 16, [1, 1, 1.3]), 0.015); b.location = [-1.5, 0, 0.95]; const hd = K.ink(K.sphere('pv_head', 0.36, K.toon('helmet'), null), 0.015); hd.location = [-1.5, 0, 1.6];
  const mm = D.materials.new('pv_water'); mm.use_nodes = true; const nt = mm.node_tree; nt.nodes.clear(); const gl = nt.nodes.new('ShaderNodeBsdfGlossy'), out = nt.nodes.new('ShaderNodeOutputMaterial'); gl.inputs.get('Roughness').default_value = 0; nt.links.new(gl.outputs.get('BSDF'), out.inputs.get('Surface'));
  K.mesh('pv_water', [[-400, 1.6, 0], [400, 1.6, 0], [400, 900, 0], [-400, 900, 0]], [[0, 1, 2, 3]], mm, null, false);
  const lp = D.lightprobes.new('pv_probe', 'PLANE'), po = K.link(D.objects.new('pv_probe', lp)); po.location = [0, 60, 0.001]; po.scale = [80, 80, 1]; lp.clip_end = 4000; K.scene().eevee.use_raytracing = true;
}
