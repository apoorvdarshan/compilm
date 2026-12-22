// The village lane. Runs along Y (y -12..76), x -2.5..2.5, houses from |x| 3, open lot at +X y 18..30.
// It loads its own sky (light rig) and distance: pass {sky:false} to leave them out. {shot:'s07'} clears the right side near y 8.
// build() returns {root, sky, lampWave(frame, y), lampSet(frame, v), flicker(frame, i), lamps, lot}.
//   Out of the box: everything is lit until frame 560, then lamps, lanterns, shops and windows wait in the dark and pop on as the moon of
//   data/tow.bin reaches them (577-792), and the wires across the lane stretch over the moon and twang back.
//   lampWave(frame, y): your own wave front instead, called in increasing frames (sparse is fine); things light when y drops below them.
//   lampSet(frame, v) keys everything at once. flicker(frame, i) = one tired lamp (lamps[i]).
//   For s10 the houses at +X between the side camera and the lane (y 10..18 and 30..38) are hidden during frames 660-744.
import { Vector } from 'mathutils';

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;

// ---- many simple solids in one mesh -------------------------------------------------------------------------------
function batch() {
  const v = [], f = [], mi = [], mats = [], idx = new Map();
  const slot = m => { if (!idx.has(m.name)) { idx.set(m.name, mats.length); mats.push(m); } return idx.get(m.name); };
  const put = (pts, faces, mat, o = {}) => {
    const b = v.length, [rx, ry, rz] = o.rot || [0, 0, 0], c = Math.cos, s = Math.sin, at = o.at || [0, 0, 0];
    for (let [x, y, z] of pts) {
      [y, z] = [y * c(rx) - z * s(rx), y * s(rx) + z * c(rx)]; [x, z] = [x * c(ry) + z * s(ry), -x * s(ry) + z * c(ry)];
      [x, y] = [x * c(rz) - y * s(rz), x * s(rz) + y * c(rz)]; v.push([x + at[0], y + at[1], z + at[2]]);
    }
    const m = slot(mat); for (const q of faces) { f.push(q.map(i => i + b)); mi.push(m); }
  };
  const B = {
    put, v,
    // box centred at `at`, size s; t = top shrink
    box(at, s, mat, rot, t = 0) { const [x, y, z] = s.map(q => q / 2), X = x - t, Y = y - t;
      put([[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], mat, { at, rot }); return B; },
    cyl(at, r0, r1, h, mat, rot, n = 14) { const p = [], q = []; for (const [r, z] of [[r0, 0], [r1, h]]) for (let j = 0; j < n; j++) p.push([r * Math.cos(2 * Math.PI * j / n), r * Math.sin(2 * Math.PI * j / n), z]);
      for (let j = 0; j < n; j++) q.push([j, (j + 1) % n, n + (j + 1) % n, n + j]); q.push(Array.from({ length: n }, (_, i) => n - 1 - i), Array.from({ length: n }, (_, i) => n + i)); put(p, q, mat, { at, rot }); return B; },
    ball(at, r, mat, sc = [1, 1, 1], seg = 12, rings = 8) { const p = [[0, 0, r * sc[2]]], q = []; for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) { const a = Math.PI * i / rings, b = 2 * Math.PI * j / seg; p.push([r * sc[0] * Math.sin(a) * Math.cos(b), r * sc[1] * Math.sin(a) * Math.sin(b), r * sc[2] * Math.cos(a)]); }
      p.push([0, 0, -r * sc[2]]); const id = (i, j) => 1 + (i - 1) * seg + j % seg, z = p.length - 1; for (let j = 0; j < seg; j++) { q.push([0, id(1, j), id(1, j + 1)], [z, id(rings - 1, j + 1), id(rings - 1, j)]); for (let i = 1; i < rings - 1; i++) q.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]); } put(p, q, mat, { at }); return B; },
    done(K, name, parent, o = {}) { const ob = K.mesh(name, v, f, null, parent, !!o.smooth); for (const m of mats) ob.data.materials.append(m); ob.data.polygons.foreach_set('material_index', mi); ob.data.update();
      if (o.bevel) { const b = ob.modifiers.new('bevel', 'BEVEL'); b.width = o.bevel; b.segments = 2; b.limit_method = 'ANGLE'; } if (o.ink) K.ink(ob, o.ink); return ob; },
  };
  return B;
}

export async function build(K, opts = {}) {
  const { D, toon, hex, empty, key } = K, root = empty('lane');
  if (opts.preview) { for (const n of ['sun', 'floor']) { const o = D.objects.get(n); if (o) D.objects.remove(o); } K.setGlobals({ dusk: opts.preview.dusk ?? 0.65, glow: opts.preview.glow ?? 0.7 }); }

  // ---- materials ---------------------------------------------------------------------------------------------------
  const T = (a, b, o) => toon([a, b], { rim: 0, ...o });
  const slab = [T('#DDB2C2', '#8D78BA'), T('#CFA0B8', '#7F6BAC'), T('#E8C3C6', '#9A84C2'), T('#D6A9C6', '#8672B8')];
  const M = { joint: T('#94709E', '#5C4C90'), kerb: T('#D8CBDD', '#8F86BE'), gutter: T('#7468A8', '#4B4288'), soil: T('#D09A78', '#855A88'), grass: toon('grass', { rim: 0 }), grass2: T('#96DA55', '#2F9478'),
    wood: toon('wood', { rim: 0.15 }), dark: T('#7A5570', '#4C3768'), metal: toon('metal'), teal: T('#5CC7BE', '#2C7F9E'), pole: T('#C9A08E', '#7A5C92'), stone: toon('stone', { rim: 0.1 }), cream: toon('cream', { rim: 0.1 }), red: toon('helmet', { rim: 0.2 }), yellow: T('#FFCF4A', '#E08A4A') };
  const node = (nt, t) => nt.nodes.new(t);
  // object property 'lit' (0..1.5), the same one house, shop and props use
  const onAttr = nt => { const a = node(nt, 'ShaderNodeAttribute'); a.attribute_type = 'OBJECT'; a.attribute_name = 'lit'; return a.outputs.get('Fac'); };
  function onMat(name, off, on, gain) { const had = D.materials.get(name); if (had) return had; const m = D.materials.new(name); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
    const e = node(nt, 'ShaderNodeEmission'), out = node(nt, 'ShaderNodeOutputMaterial'), mul = node(nt, 'ShaderNodeMath'); mul.operation = 'MULTIPLY_ADD'; const a = onAttr(nt); nt.links.new(a, mul.inputs[0]); mul.inputs[1].default_value = gain - 1; mul.inputs[2].default_value = 1;
    nt.links.new(K.mixRGB(nt, 'MIX', a, hex(off), hex(on)), e.inputs.get('Color')); nt.links.new(mul.outputs.get('Value'), e.inputs.get('Strength')); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; }
  // soft additive glow: `disc` fades by distance from the object's centre, otherwise by facing (a ball)
  function haloMat(name, color, gain, disc) { const had = D.materials.get(name); if (had) return had; const m = D.materials.new(name); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear(); const L = (a, b) => nt.links.new(a, b);
    let fall; if (disc) { const tc = node(nt, 'ShaderNodeTexCoord'), ln = node(nt, 'ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L(tc.outputs.get('Object'), ln.inputs[0]); fall = ln.outputs.get('Value'); } else { const lw = node(nt, 'ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.5; fall = lw.outputs.get('Facing'); }
    const mr = node(nt, 'ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; L(fall, mr.inputs.get('Value')); mr.inputs.get('From Min').default_value = 1; mr.inputs.get('From Max').default_value = disc ? 0.1 : 0.0;
    const p = node(nt, 'ShaderNodeMath'); p.operation = 'POWER'; L(mr.outputs.get('Result'), p.inputs[0]); p.inputs[1].default_value = disc ? 1.2 : 2.2; const s = node(nt, 'ShaderNodeMath'); s.operation = 'MULTIPLY'; L(p.outputs.get('Value'), s.inputs[0]); L(onAttr(nt), s.inputs[1]);
    const g = node(nt, 'ShaderNodeMath'); g.operation = 'MULTIPLY'; L(s.outputs.get('Value'), g.inputs[0]); g.inputs[1].default_value = gain; const e = node(nt, 'ShaderNodeEmission'); e.inputs.get('Color').default_value = hex(color); L(g.outputs.get('Value'), e.inputs.get('Strength'));
    const t = node(nt, 'ShaderNodeBsdfTransparent'), add = node(nt, 'ShaderNodeAddShader'), out = node(nt, 'ShaderNodeOutputMaterial'); L(e.outputs.get('Emission'), add.inputs[0]); L(t.outputs.get('BSDF'), add.inputs[1]); L(add.outputs.get('Shader'), out.inputs.get('Surface')); return m; }
  const pane = onMat('lane_pane', '#7C8FD6', '#FFC768', 1.15);
  const setOn = (ob, v) => { ob['lit'] = 0.5; ob['lit'] = v; return ob; };

  // ---- loading other agents' assets (each shares its meshes between repeats); my own stand-ins are copied ---------------
  const protos = new Map(), t0 = Date.now(), marks = [], mark = n => marks.push(`${n} ${Date.now() - t0}ms`);
  function cloneTree(ob, parent) { const c = ob.copy(); K.scene().collection.objects.link(c); c.parent = parent; for (const k of Array.from(ob.children)) cloneTree(k, c); return c; }
  const missing = new Set();
  async function place(name, o, loc, rz = 0, s = 1, fb) { let r = null; const id = name + (o.kind || ''); if (!missing.has(id)) { r = await K.asset(name, o); if (r.standin) { missing.add(id); r = null; } }
    if (!r) { if (!fb) return null; if (!protos.has(id + fb.key)) { const m = fb(); protos.set(id + fb.key, m); r = { root: m, mine: true }; } else r = { root: cloneTree(protos.get(id + fb.key), root), mine: true }; }
    r.root.parent = root; r.root.location = loc; r.root.rotation_euler = [0, 0, rz]; r.root.scale = [s, s, s]; return r; }
  const tree_ = o => [o, ...Array.from(o.children).flatMap(tree_)];
  const facing = sx => sx > 0 ? -Math.PI / 2 : Math.PI / 2;

  // ---- ground: slabs, gutters, kerbs, lot ------------------------------------------------------------------------------
  const Y0 = -14, Y1 = 81;
  { const g = batch(); g.box([0, 34, -0.2], [90, 130, 0.3], M.grass); g.box([0, (Y0 + Y1) / 2, -0.08], [4.7, Y1 - Y0, 0.16], M.joint); g.done(K, 'lane_ground', root);
    const s = batch(); let n = 0; for (let y = Y0, r = 0; y < Y1; r++) { const h = 0.62 + 0.3 * hash(r + 5); let x = -2.0; while (x < 2.0 - 0.05) { let w = 0.6 + 0.65 * hash(++n * 1.7); if (2.0 - x - w < 0.45) w = 2.0 - x; s.box([x + w / 2, y + h / 2, -0.012], [w - 0.045, h - 0.045, 0.05], slab[Math.floor(hash(n * 3.1) * 4)], null, 0.018); x += w; } y += h; }
    s.done(K, 'lane_slabs', root);
    const k = batch(); for (const sx of [-1, 1]) for (let y = Y0; y < Y1; y += 1.02) { const lot = sx > 0 && y > 17.6 && y < 29.6; k.box([sx * 2.19, y + 0.5, -0.03], [0.3, 1.02, 0.02], M.gutter); if (!lot || y > 28.6 || y < 18.6) k.box([sx * 2.68, y + 0.5, 0.03], [0.62, 0.99, 0.12], M.kerb, null, 0.02); else k.box([sx * 2.5, y + 0.5, 0.02], [0.3, 0.98, 0.1], M.kerb, null, 0.02);
      if (Math.floor(y / 1.02) % 5 === 0) for (let i = 0; i < 5; i++) k.box([sx * 2.19, y + 0.2 + i * 0.13, 0.01], [0.27, 0.06, 0.03], M.metal); }
    k.done(K, 'lane_kerb', root, { ink: 0.012 });
    const l = batch(); l.box([10.4, 24, -0.05], [15.4, 11.6, 0.12], M.soil); for (let i = 0; i < 70; i++) { const x = 3.4 + 14 * hash(i * 2.3), y = 18.4 + 11.2 * hash(i * 5.9); if (Math.abs(y - 24) < 1.6 && x < 13) continue; const a = 0.10 + 0.14 * hash(i); for (let j = 0; j < 4; j++) l.put([[-0.035, 0, 0], [0.035, 0, 0], [(j - 1.5) * 0.07, 0.02, a * 2]], [[0, 1, 2], [2, 1, 0]], j % 2 ? M.grass : M.grass2, { at: [x + (j - 1.5) * 0.06, y, 0], rot: [0, 0, j] }); }
    l.done(K, 'lane_lot', root); }

  // ---- my own simple house: background rows, and the stand-in when house.js is missing ----------------------------------
  const huts = new Map(), WALL = [['#FFE3C2', '#C890B4'], ['#FFD0C0', '#C27FAE'], ['#DDEBE4', '#8F96CC'], ['#FFF0D2', '#CDA0B8'], ['#F6C9D6', '#B07FBE'], ['#FFDCA0', '#CC8AA0']], ROOF = [['#5C8CCB', '#3E4F9A'], ['#E0765A', '#97456A'], ['#4FA6A8', '#2F5F92'], ['#7D7FCB', '#4B4590'], ['#5C8CCB', '#3E4F9A'], ['#D9698A', '#8A3F7A']];
  function hut(v) { if (huts.has(v)) return huts.get(v); const r = empty('hut' + v, root), b = batch(), w = batch(), W = 6.5, wall = T(...WALL[v % 6]), tile = T(...ROOF[v % 6]), tile2 = T(ROOF[v % 6][1], ROOF[(v + 3) % 6][1]);
    b.box([0, 3.3, 1.4], [W, 6.4, 2.8], M.wood); b.box([0, 3.5, 4.1], [W - 0.2, 6, 2.8], wall);
    for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) b.box([x, 0.42, 4.1], [0.16, 0.16, 2.8], M.dark); for (const z of [3.05, 5.35]) b.box([0, 0.42, z], [W, 0.16, 0.16], M.dark);
    b.box([0, -0.25, 2.95], [W + 0.3, 1.1, 0.14], tile, [0.32, 0, 0]);
    const a = 0.52, len = 4.75; for (const s of [-1, 1]) { b.box([0, 3.5 + s * 2.05, 6.55], [W + 0.9, len, 0.2], tile, [-s * a, 0, 0]); for (let i = 0; i < 13; i++) b.box([-W / 2 - 0.35 + i * (W + 0.7) / 12, 3.5 + s * 2.05, 6.68], [0.13, len + 0.04, 0.1], tile2, [-s * a, 0, 0]); }
    b.box([0, 3.5, 7.75], [W + 1, 0.45, 0.35], tile2); b.put([[-W / 2 + 0.12, 0.5, 5.4], [-W / 2 + 0.12, 6.5, 5.4], [-W / 2 + 0.12, 3.5, 7.4], [W / 2 - 0.12, 0.5, 5.4], [W / 2 - 0.12, 6.5, 5.4], [W / 2 - 0.12, 3.5, 7.4]], [[0, 2, 1], [3, 4, 5]], wall);
    for (const [x, z, ww, hh, d] of [[-1.6, 4.25, 1.7, 1.3, 0.46], [1.6, 4.25, 1.7, 1.3, 0.46], [-1.5, 1.35, 2.5, 1.9, 0.08], [1.7, 1.2, 1.5, 2.1, 0.08]]) { w.box([x, d, z], [ww, 0.08, hh], pane); for (const q of [-1, 0, 1]) b.box([x + q * ww / 2, d - 0.05, z], [0.08, 0.1, hh + 0.1], M.dark); for (const q of [-1, 0.15, 1]) b.box([x, d - 0.05, z + q * hh / 2], [ww + 0.1, 0.1, 0.08], M.dark); }
    b.box([1.7, -0.12, 2.1], [1.7, 0.05, 0.6], v % 2 ? M.red : M.teal);
    b.done(K, `hut${v}_body`, r, { ink: 0.025 }); setOn(w.done(K, `hut${v}_win`, r), 0.85); huts.set(v, r); return r; }
  const shrub = (k = 0) => () => { const r = empty('shrub' + k, root), b = batch(), g = [T('#6FCB5A', '#23786F'), T('#93DC58', '#2E9076')]; for (let i = 0; i < 6; i++) b.ball([(hash(i + k) - 0.5) * 1.1, (hash(i * 3 + k) - 0.5) * 0.9, 0.35 + 0.5 * hash(i * 7 + k)], 0.42 + 0.2 * hash(i + 2), g[i % 2]); b.done(K, 'shrub_m' + k, r, { smooth: true, ink: 0.02 }); return r; };
  const tree = () => { const r = empty('ftree', root), b = batch(), g = [T('#5FC25A', '#1F6E70'), T('#8AD957', '#2B8874'), T('#4BAE5E', '#1F6078')]; b.cyl([0, 0, 0], 0.28, 0.18, 2.6, M.wood); for (let i = 0; i < 9; i++) b.ball([(hash(i) - 0.5) * 2.8, (hash(i * 3) - 0.5) * 2.6, 2.9 + 2 * hash(i * 7)], 0.95 + 0.5 * hash(i + 2), g[i % 3], [1, 1, 0.85]); b.done(K, 'ftree_m', r, { smooth: true, ink: 0.03 }); return r; };

  // ---- things that light up: every light-up part of the other assets reads the object property "lit" ----------------------------
  const lamps = [];
  function lit(y, r, o = {}) { const all = Array.isArray(r) ? r : tree_(r.root), l = { y, obs: [], lights: [], lo: o.lo ?? 0.03, hi: o.hi ?? 1, pop: o.pop ?? 1.5, rows: null, done: false };
    for (const q of all) { if (q.type === 'LIGHT') { q.data.use_shadow = false; l.lights.push([q.data, o.watts ?? q.data.energy]); } else if (Array.from(q.keys()).includes('lit')) l.obs.push(q); } if (l.obs.length || l.lights.length) lamps.push(l); return l; }

  // ---- buildings: fixed plots of 7.6 m -------------------------------------------------------------------------------------------
  const P = 7.6, plots = [];
  ['house3', 'shop0', 'house1', 'shop2', 'house4', 'house0', 'shop1', 'house5', 'house2', 'shop3', 'house3'].forEach((n, i) => plots.push([-1, 30 - P * (5 - i) + P / 2, n]));
  ['house5', 'shop3', 'house2'].forEach((n, i) => plots.push([1, 18 - P * (3 - i) + P / 2, n])); ['house4', 'shop0', 'house3', 'house1', 'shop2', 'house0'].forEach((n, i) => plots.push([1, 30 + P * i + P / 2, n]));
  const wild = [];
  for (const [i, [sx, y, what]] of plots.entries()) { const nm = what.slice(0, -1), vr = +what.slice(-1), fb = () => hut(vr); fb.key = vr; const near = y < 60;
    const r = await place(nm, { variant: vr, lights: near }, [sx * ((nm === 'house' ? 3.5 : 3.62) + 0.22 * hash(i + 3)), y + 0.3 * (hash(i) - 0.5), 0.04], facing(sx) + (hash(i + 9) - 0.5) * 0.05, 1, fb); if (r.mine) continue;
    const k = (r.size ? clamp((P - 0.5) / r.size[0], 0.95, 1.16) : 1); r.root.scale = [k, k, k * (0.97 + 0.1 * hash(i + 21))]; lit(y, r, nm === 'house' ? { lo: 0.18, hi: 1, pop: 1 } : { lo: 0.05, hi: 1, pop: 1.3 }); if (sx > 0 && (Math.abs(y - 14.2) < 1 || Math.abs(y - 33.8) < 1)) wild.push(...tree_(r.root)); }
  mark('buildings');
  // second row: roofs and trees that fill the gaps
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) { const y = -6 + i * 9 + (sx > 0 ? 3 : 0); if (sx > 0 && y > 8 && y < 42) continue; const h = cloneTree(hut((i * 2 + (sx > 0 ? 1 : 0)) % 6), root); h.location = [sx * (13 + 1.5 * hash(i + sx)), y, 0.6 + 0.9 * hash(i * 3 + sx)]; h.rotation_euler = [0, 0, facing(sx)]; }
  for (const h of huts.values()) if (!Array.from(protos.values()).includes(h)) for (const o of tree_(h)) o.hide_render = true;
  tree.key = ''; for (const [x, y, k] of [[-11, 3, 1.3], [-11.2, 30, 1.2], [-11, 52, 1.3], [10.8, 2.6, 1.3], [11, 45.4, 1.2], [-10.5, 68, 1.3], [10.8, 67, 1.3], [-9.5, 84, 1.5], [10, 84, 1.6]]) { if (!protos.has('bg')) protos.set('bg', tree()); const t = cloneTree(protos.get('bg'), root); t.location = [x, y, 0.4]; t.rotation_euler = [0, 0, x + y]; t.scale = [k, k, k * 1.15]; }
  if (protos.has('bg')) for (const o of tree_(protos.get('bg'))) o.hide_render = true;
  for (const [i, [kind, x, y, s]] of [['pine', -10.4, 19.6, 1.3], ['round', -5.6, 80.4, 1.05], ['cherry', 5.4, 81, 1.4]].entries()) await place('trees', { kind, variant: 0, detail: 0, seed: i, petals: kind === 'cherry' ? 6 : 0 }, [x, y, 0], i * 1.3, s, tree);
  { const b = batch(); for (let i = 0; i < 24; i++) b.box([-12 + i * 1.02, 81.4, 0.4], [1, 0.5, 0.75 + 0.1 * hash(i)], i % 3 ? M.stone : M.kerb, null, 0.03); b.done(K, 'lane_endwall', root, { ink: 0.02 }); }
  mark('back rows');

  // ---- poles and wires ------------------------------------------------------------------------------------------------------
  const PL = { L: [-0.4, 7.2, 22.4, 37.6, 52.8, 68], R: [2.8, 10.4, 18, 30, 37.6, 52.8, 68] }, wireMat = K.glowMat('#4A3568', 1, 'lane_wire'), top = 6.75;
  { const b = batch(); for (const [side, ys] of Object.entries(PL)) for (const y of ys) { const x = side === 'L' ? -3.12 : 3.12, s = Math.sign(x); b.cyl([x, y, 0], 0.13, 0.095, 7.5, M.pole, null, 12); b.cyl([x, y, 0.9], 0.142, 0.14, 0.24, M.yellow, null, 12); b.cyl([x, y, 1.14], 0.14, 0.138, 0.24, M.dark, null, 12);
        for (const z of [6.75, 7.15]) { b.box([x, y, z], [1.0, 0.1, 0.1], M.wood); for (const q of [-0.42, 0.42]) b.cyl([x + q, y, z + 0.04], 0.05, 0.035, 0.14, M.cream, null, 8); }
        if (hash(y) > 0.4) { b.cyl([x + s * 0.3, y, 5.75], 0.2, 0.2, 0.55, M.metal, null, 14); b.box([x + s * 0.15, y, 6.0], [0.3, 0.08, 0.08], M.dark); } }
    b.done(K, 'lane_poles', root, { ink: 0.016 }); }
  const wireTube = (name, pts, r = 0.022) => { const n = 6, v = [], f = []; pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], t = Vector([q[0] - o[0], q[1] - o[1], q[2] - o[2]]).normalized(), a = t.cross(Vector([0.13, 0.99, 0.05])).normalized().length > 0.2 ? t.cross(Vector(Math.abs(t.y) > 0.8 ? [1, 0, 0] : [0, 1, 0])).normalized() : Vector([1, 0, 0]), c = t.cross(a); for (let j = 0; j < n; j++) { const u = 2 * Math.PI * j / n, C = Math.cos(u) * r, S = Math.sin(u) * r; v.push([p[0] + a.x * C + c.x * S, p[1] + a.y * C + c.y * S, p[2] + a.z * C + c.z * S]); } if (i) for (let j = 0; j < n; j++) f.push([(i - 1) * n + j, (i - 1) * n + (j + 1) % n, i * n + (j + 1) % n, i * n + j]); }); return { v, f }; };
  { const v = [], f = []; for (const [side, ys] of Object.entries(PL)) for (const [q, z] of [[-0.42, 6.92], [0.42, 6.92], [-0.42, 7.32], [0.42, 7.32]]) { const x = (side === 'L' ? -3.12 : 3.12) + q; if (Math.abs(x) < 3) continue; const pts = []; ys.forEach((a, i) => { const e = ys[i + 1] ?? a + 14; for (let k = 0; k < 10; k++) { const u = k / 10; pts.push([x, a + (e - a) * u, z - 0.022 * (e - a) * 4 * u * (1 - u)]); } }); const t = wireTube('', pts, 0.018), b = v.length; v.push(...t.v); f.push(...t.f.map(p => p.map(i => i + b))); }
    K.mesh('lane_wires_long', v, f, wireMat, root); }
  // crossing wires can stretch over the passing moon
  const cross = [];
  for (const [i, [yl, yr]] of [[-0.4, 2.8], [7.2, 10.4], [22.4, 18], [37.6, 30], [52.8, 52.8], [68, 68]].entries()) for (const dz of [0, 0.4]) { const N = 28, rest = [], up = []; for (let k = 0; k <= N; k++) { const u = k / N, c = 2 * u - 1, y = yl + (yr - yl) * u, z = top + dz + 0.1; rest.push([2.7 * c, y, z - (0.35 + 0.15 * hash(i + dz)) * (1 - c * c)]);
        const a = (1 - u) * (Math.PI + 0.25) - 0.125; up.push([3.18 * Math.cos(a), y, z + 0.4 + 3.18 * Math.sin(a)]); } up[0] = rest[0]; up[N] = rest[N];
      const A = wireTube('', rest, 0.02), B = wireTube('', up, 0.02), ob = K.mesh(`lane_cross${i}_${dz ? 'b' : 'a'}`, A.v, A.f, wireMat, root); ob.shape_key_add({ name: 'rest', from_mix: false }); const kb = ob.shape_key_add({ name: 'up', from_mix: false }); kb.data.foreach_set('co', B.v.flat()); kb.slider_min = -1; kb.slider_max = 2; kb.value = 0; cross.push({ ob, y: (yl + yr) / 2, z: top + dz + 0.5, rows: [] }); }

  // ---- where the towed moon is: Blood's tow data, else the same ride in simple maths ------------------------------------------------
  let tow = null; try { if (fs.exists('data/tow.json') && fs.exists('data/tow.bin')) tow = K.blood('tow'); } catch (e) { tow = null; } if (tow && !(tow.first > 0 && tow.stride > 6 && tow.f32.length >= tow.stride * 200)) tow = null;
  const moonAt = f => { if (tow) { const n = Math.floor(tow.f32.length / tow.stride), i = clamp(Math.floor((f - tow.first) / (tow.step || 1)), 0, n - 1) * tow.stride; return [tow.f32[i + 5], tow.f32[i + 6]]; } return [56.2 - (clamp(f, 577, 792) - 577) * 0.223, 7.2]; };
  // wires across the lane: pushed up over the moon, then a twang
  const R = 3.15; for (const w of cross) { let off = 0; for (let f = 570; f <= 800; f++) { const [my, mz] = moonAt(f), d = my - w.y; let v = 0; if (Math.abs(d) < R) { v = Math.max(0, (mz + Math.sqrt(R * R - d * d) - w.z + 0.35) / R); off = f; } else if (off && f - off < 40) v = 0.5 * Math.exp(-(f - off) / 9) * Math.cos((f - off) * 0.95); w.rows.push([f, v]); } key(w.ob.data.shape_keys, 'key_blocks["up"].value', w.rows, 'LINEAR'); }

  // ---- lamp posts, rows of paper lanterns, light pools on the ground ---------------------------------------------------------------
  const pool = haloMat('lane_pool', '#FF9E4E', 0.4, true), disc = K.mesh('lamp_pool_m', [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], [[0, 1, 2, 3]], pool, root); let nd = 0;
  for (const [i, [sx, y]] of [[-1, 3.4], [1, 6.4], [-1, 11.6], [1, 17.2], [-1, 19.2], [-1, 26.2], [1, 30.9], [-1, 34.4], [1, 41.4], [-1, 45.2], [1, 49.4], [-1, 56.6], [1, 60.4], [-1, 64], [1, 71.6]].entries()) { if (opts.shot === 's07' && i === 1) continue;
    const r = await place('props', { kind: 'lamp_post', variant: i % 3 === 1 ? 1 : 0, lamp: y < 60 }, [sx * 2.66, y, 0.08], facing(sx)); if (!r) continue; const d = nd++ ? disc.copy() : disc; if (nd > 1) K.link(d); d.parent = root; d.location = [sx * 1.7, y, 0.026]; d.scale = [2.2, 2.5, 1]; d['lit'] = 0.5; d['lit'] = 1; d.visible_shadow = false; lit(y, [...tree_(r.root), d], { watts: 105 }); }
  for (const [i, [sx, y, what]] of plots.entries()) if (what[0] === 'h' && y > -3 && y < 66) for (let j = 0; j < 3; j++) { const yy = y - 2.2 + j * 2.2, r = await place('props', { kind: 'lantern', variant: (i + j) % 2, lamp: false }, [sx * 2.74, yy, 2.92], facing(sx)); if (!r) break; key(r.root, 'rotation_euler', Array.from({ length: 27 }, (_, q) => [402 + q * 15, [0.05 * Math.sin(q * 1.3 + j), 0.1 * Math.sin(q * 1.7 + yy), facing(sx)]])); lit(yy, r); if (sx > 0 && Math.abs(y - 14.2) + 0 < 1 || sx > 0 && Math.abs(y - 33.8) < 1) wild.push(...tree_(r.root)); }
  mark('lamps');
  // brackets the lanterns hang from
  { const b = batch(); for (const [sx, y, what] of plots) if (what[0] === 'h' && y > -3 && y < 66) b.box([sx * 2.74, y, 2.95], [0.05, 5.9, 0.05], M.dark); b.done(K, 'lane_rails', root); }
  for (const o of wild) if (o.type !== 'EMPTY') key(o, 'hide_render', [[1, 0], [660, 1], [745, 0]], 'CONSTANT');

  const put = (l, rows) => { l.rows = rows.sort((a, b) => a[0] - b[0]).filter((r, i, a) => !i || r[0] > a[i - 1][0]); for (const o of l.obs) key(o, '["lit"]', l.rows, 'LINEAR'); for (const [d, w] of l.lights) key(d, 'energy', l.rows.map(([f, v]) => [f, v * w]), 'LINEAR'); };
  const pops = (l, f) => [[f - 1, l.lo], [f + 2, l.hi * l.pop], [f + 6, l.hi * 0.72], [f + 10, l.hi * 1.08], [f + 15, l.hi]];
  for (const l of lamps) { let f = 571; while (f < 792 && moonAt(f)[0] > l.y + 3.5) f++; put(l, [[1, l.hi], [560, l.hi], ...(f <= 572 ? [] : [[561, l.lo], ...pops(l, f)])]); }
  let last = null;
  function lampWave(frame, y) { for (const l of lamps) { if (!last) { l.done = y < l.y + 0.5; put(l, [[frame - 8, l.done ? l.hi : l.lo]]); } else if (!l.done && y < l.y + 0.5) { l.done = true; put(l, [...l.rows, ...pops(l, Math.round(last[0] + clamp((last[1] - l.y - 0.5) / ((last[1] - y) || 1), 0, 1) * (frame - last[0])))]); } } last = [frame, y]; }
  let own = false; const lampSet = (frame, v) => { for (const l of lamps) put(l, [...(own ? l.rows : []), [frame, l.lo + (l.hi - l.lo) * v]]); own = true; };
  // a tired lamp: slow stutter, under 3 Hz
  const flicker = (frame, i = 0) => { const l = lamps[i]; put(l, [...l.rows, ...[[0, 1], [2, 0.12], [9, 0.12], [11, 0.8], [17, 0.75], [19, 0.08], [28, 0.08], [31, 1.4], [38, 1]].map(([d, v]) => [frame + d, v * l.hi])]); return l; };

  // ---- puddles ---------------------------------------------------------------------------------------------------------------
  { const m = D.materials.new('lane_puddle'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const L = (a, b) => nt.links.new(a, b), gl = node(nt, 'ShaderNodeBsdfGlossy'), e = node(nt, 'ShaderNodeEmission'), mx = node(nt, 'ShaderNodeMixShader'), out = node(nt, 'ShaderNodeOutputMaterial'); gl.inputs.get('Roughness').default_value = 0.02; gl.inputs.get('Color').default_value = [0.92, 0.94, 1, 1];
    L(K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), hex('#FFB3A0'), hex('#6F86F0')), e.inputs.get('Color')); mx.inputs[0].default_value = 0.16; L(gl.outputs.get('BSDF'), mx.inputs[1]); L(e.outputs.get('Emission'), mx.inputs[2]); L(mx.outputs.get('Shader'), out.inputs.get('Surface'));
    const v = [], f = [], rimv = [], rimf = []; for (const [i, [x, y, a, b]] of [[-0.75, 1.6, 0.9, 1.1], [0.95, 5.2, 0.8, 1.7], [-1.0, 9.4, 0.75, 1.4], [0.5, 13.4, 1.2, 1.3], [-0.6, 18.4, 1.1, 1.9], [0.8, 24.5, 1.0, 2.0], [-0.9, 30.5, 0.9, 2.0], [0.75, 34.4, 1.0, 1.7], [-0.7, 38.6, 1.2, 1.6], [0.9, 42.6, 0.9, 1.9], [-0.8, 46.8, 1.1, 1.7], [0.5, 51, 1.3, 1.8], [-0.7, 56, 1.1, 2.0], [0.6, 61.5, 1.2, 2.2], [6.4, 23, 1.7, 0.9], [9.3, 25.6, 1.1, 0.7]].entries()) { const n = 40, s = v.length; const ring = k => Array.from({ length: n }, (_, j) => { const t = 2 * Math.PI * j / n, r = (1 + 0.16 * Math.sin(3 * t + i) + 0.1 * Math.sin(5 * t + 2 * i)) * k; return [x + a * r * Math.cos(t), y + b * r * Math.sin(t)]; }); const z = x > 3 ? 0.024 : 0.02; v.push(...ring(1).map(p => [...p, z])); f.push(Array.from({ length: n }, (_, j) => s + j)); const q = rimv.length; rimv.push(...ring(1.0).map(p => [...p, z - 0.002]), ...ring(1.08).map(p => [...p, z - 0.003])); for (let j = 0; j < n; j++) rimf.push([q + j, q + n + j, q + n + (j + 1) % n, q + (j + 1) % n]); }
    K.mesh('lane_puddles', v, f, m, root, false); K.mesh('lane_puddle_rims', rimv, rimf, M.joint, root, false);
    if (opts.mirror !== false) try { const lp = D.lightprobes.new('lane_mirror', 'PLANE'), o = K.link(D.objects.new('lane_mirror', lp), root); o.location = [1, 31, 0.02]; o.scale = [10, 34, 1]; const ev = K.scene().eevee; ev.use_raytracing = true; ev.ray_tracing_method = 'SCREEN'; const q = ev.ray_tracing_options; q.resolution_scale = '1'; q.trace_max_roughness = 0.2; q.use_denoise = false; q.screen_trace_quality = 0.5; } catch (e) { K.problems.push('lane mirror: ' + String(e.message || e).slice(0, 160)); } }

  mark('puddles');
  // ---- props ------------------------------------------------------------------------------------------------------------------
  const s7 = opts.shot === 's07', V = (kind, variant, x, y, rz, s = 1) => [kind, variant, x, y, rz ?? facing(x), s];
  for (const [kind, variant, x, y, rz, s] of [V('vending', 0, -2.82, 9.4), V('mailbox', 0, 2.62, 9.9), V('bicycle', 0, -2.6, 14.6, 1.45), V('crate', 0, 2.66, 12.6), V('crate', 2, 2.62, 13.4, -1.3), V('bucket', 0, 2.5, 4.4), V('bench', 0, -2.68, 21.4), V('planter', 0, -2.66, 24.3), V('planter', 3, -2.66, 28.4), V('planter', 1, 2.68, 1.4), V('planter', 2, -2.68, 5.6), V('planter', 0, -2.68, 7.9), V('sign', 1, 2.5, 15.6),
    V('vending', 1, 2.84, 36.2), V('bicycle', 1, 2.6, 39.4, 1.7), V('planter', 1, -2.66, 31.8), V('planter', 3, -2.66, 40.4), V('mailbox', 1, -2.62, 43.2), V('crate', 1, -2.66, 48.2), V('sign', 3, 2.6, 46.2), V('planter', 0, 2.68, 51.6), V('bicycle', 2, -2.6, 54.2, 1.5), V('vending', 2, -2.84, 60.6), V('planter', 2, 2.68, 57.2),
    V('bench', 1, 4.2, 18.9, 0), V('bicycle', 2, 5.4, 29.2, 0.15), V('crate', 3, 7.6, 18.9, 0.3), V('bucket', 1, 6.7, 19.0, 0), V('sign', 2, 3.4, 28.6), V('lantern', 2, 3.7, 20.6)]) { if (s7 && x > 0 && y > 5 && y < 11) continue; const r = await place('props', { kind, variant, lamp: false }, [x, y, Math.abs(x) < 3 ? 0.09 : 0.02], rz, s); if (r) { const l = lit(y, r); if (!lamps.includes(l)) continue; put(l, [[1, 1]]); let f = 571; while (f < 792 && moonAt(f)[0] > l.y + 3.5) f++; put(l, [[1, 1], [560, 1], ...(f <= 572 ? [] : [[561, l.lo], ...pops(l, f)])]); } }
  const sh = shrub(0); sh.key = ''; for (const [kind, variant, x, y, s] of [['bush', 1, 5.2, 30.1, 1], ['bush', 1, 8, 30.2, 1], ['hydrangea', 0, 6.6, 17.7, 0.9], ['bush', 1, 9.4, 17.9, 1], ['bush', 0, -3.5, 14.8, 0.6], ['hydrangea', 1, -3.5, 30, 0.7], ['hydrangea', 2, 3.5, 45.2, 0.7], ['bush', 0, -3.5, 45.2, 0.6], ['bush', 0, 3.5, 60.4, 0.7], ['bush', 0, -4.4, 79.6, 1.3], ['bush', 0, 4.4, 79.8, 1.4], ['bush', 1, -1.6, 80, 1.2], ['bush', 1, 1.6, 80.2, 1.2]]) await place('trees', { kind, variant, seed: Math.round(y), count: 7, detail: y > 50 ? 0 : 1 }, [x, y, 0], 0, s, sh);
  mark('props');

  // ---- sky and far things --------------------------------------------------------------------------------------------------------
  let sky = null; if (opts.sky !== false) { sky = await K.asset('sky', { set: 'village', yaw: 0 }); const far = await K.asset('distance', { set: 'village' }); if (!opts.preview) { sky.root.parent = root; far.root.parent = root; } }
  mark('sky');
  if (opts.preview) return preview(K, opts.preview, { root, sky, lampWave }, marks, moonAt, tree_);
  return { root, sky, lampWave, lampSet, flicker, lamps, lot: { x: [3, 17], y: [18, 30] } };
}

// tools/bk preview only: stand in the lane instead of framing the whole set. opts.preview = {eye:[x,y,z], rise, side:true, dusk, glow}; run with
// --lens 35 --dist 1 --z -(rise/20). The moon of the tow data is shown at --frame N.
async function preview(K, p, out, marks, moonAt, tree_) {
  const [x, y, z] = p.eye || [0, -4, 1.3], d = 40, r = K.empty('lane_probe'), R = d / (35 / 36 * 2.025), c = p.side ? [x - d, y, z + (p.rise ?? 5)] : [x, y + d, z + (p.rise ?? 5)];
  K.mesh('lane_speck', [[c[0], c[1] - R / 2, c[2]], [c[0], c[1] + R / 2, c[2]], [c[0], c[1], c[2] + 1e-3]], [], null, r);
  if (p.ride !== false) { const m = await K.asset('moon', {}), g = []; for (let f = 577; f <= 792; f += 1) { const [my, mz] = moonAt(f); g.push([f, [0, my, mz]]); } K.key(m.root, 'location', g, 'LINEAR'); }
  const by = {}; let tot = 0; for (const o of tree_(out.root)) if (o.type === 'MESH' && !o.hide_render) { const n = o.data.loops.length - 2 * o.data.polygons.length, k = o.name.slice(0, 7); by[k] = (by[k] || 0) + n; tot += n; }
  K.problems.push(`info: frame ${K.scene().frame_current} tow ${moonAt(600)}; ${Math.round(tot / 1000)}k triangles; ` + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${Math.round(n / 1000)}k`).join(', '), 'info: ' + marks.join(', '));
  return { ...out, root: r };
}
