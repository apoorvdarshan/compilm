// Shared kit. FROZEN API: agents import it, never edit it (ask in notes/ if something is missing).
import bpy from 'bpy';
import { Vector } from 'mathutils';
import * as story from './story.js';
import { PICKS } from './picks.js';
export { story };
const D = bpy.data;
const scene = () => bpy.context.scene;
export const hex = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return [...c.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 1]; };
// lit / shade pairs. Bright, saturated, never grey; shade is always a hue shift towards violet or teal, never black.
export const PAL = {
  moon: ['#FFF3C9', '#F2B98A'], moonBlush: ['#FF9E8F', '#E87A86'], skin: ['#FFD9BC', '#EE9D8C'], helmet: ['#FF5D4D', '#B72F5C'],
  scooter: ['#4FD0C4', '#2380A0'], cream: ['#FFF1D6', '#D9A6A8'], jacket: ['#FFC23D', '#E07B3E'], denim: ['#4C79C9', '#33478F'],
  hair: ['#5B3A4E', '#35203F'], rubber: ['#4A4562', '#2C2848'], metal: ['#E6E9F5', '#8E8FBF'], rope: ['#F4C987', '#B9764F'],
  rice: ['#9BE05A', '#2E9C77'], grass: ['#7CCB4B', '#24806E'], leaf: ['#58B858', '#1F6E70'], mud: ['#A8705A', '#6A4060'],
  road: ['#C9A3B4', '#7E6AA6'], wood: ['#D08A55', '#7F4660'], plaster: ['#FFE8CF', '#C795B4'], tile: ['#5C86B8', '#3B4C8C'],
  tileRed: ['#E0704F', '#94405F'], stone: ['#C3BBD0', '#7C75A8'], frog: ['#7BE04E', '#25966B'], cat: ['#FF9C4A', '#C75A4E'],
  cloth: ['#FFFFFF', '#B9B4E6'], lamp: ['#FFD58A', '#FFB05C'], ink: ['#3A2450', '#3A2450'],
};
export const GLOBALS = ['dusk', 'glow'];
export function link(ob, parent) { if (!ob.users_collection.length) scene().collection.objects.link(ob); if (parent) ob.parent = parent; return ob; }
export function empty(name, parent) { return link(D.objects.new(name, null), parent); }
// Read an animated scene property inside a material without recompiling it per frame.
export function globalNode(nt, name) { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_type = 'VIEW_LAYER'; a.attribute_name = name; return a.outputs.get('Fac'); }
const mixRGB = (nt, blend, fac, a, b) => { const m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend; m.clamp_factor = true;
  const put = (s, v) => { if (v && v.node) nt.links.new(v, s); else s.default_value = v; };
  put(m.inputs.get('Factor'), fac); put(m.inputs.get('A'), a); put(m.inputs.get('B'), b); return m.outputs.get('Result'); };
export { mixRGB };
// Cel material. toon('skin') or toon(['#lit','#shade'], opts). opts: name, soft (edge softness 0..0.4), at (threshold),
// rim (0..1), rimColor, glow (constant emission added), nightTint (0..1), color: fn(nt)->[litSocketOrRGBA, shadeSocketOrRGBA] for textured colour
export function toon(pair, o = {}) {
  const p = typeof pair === 'string' ? PAL[pair] : pair;
  const key = o.name || `toon_${typeof pair === 'string' ? pair : pair.join('')}_${o.soft ?? ''}_${o.rim ?? ''}_${o.glow ?? ''}_${o.at ?? ''}`;
  const had = D.materials.get(key); if (had) return had;
  const m = D.materials.new(key); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
  const diff = n('ShaderNodeBsdfDiffuse'); diff.inputs.get('Color').default_value = [1, 1, 1, 1];
  const s2r = n('ShaderNodeShaderToRGB'); L(diff.outputs.get('BSDF'), s2r.inputs.get('Shader'));
  const bw = n('ShaderNodeRGBToBW'); L(s2r.outputs.get('Color'), bw.inputs.get('Color'));
  const r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; const at = o.at ?? 0.32, sf = (o.soft ?? 0.06) + 0.002;
  L(bw.outputs.get('Val'), r.inputs.get('Value')); r.inputs.get('From Min').default_value = at - sf; r.inputs.get('From Max').default_value = at + sf;
  const [lit, shade] = o.color ? o.color(nt) : [hex(p[0]), hex(p[1])];
  let c = mixRGB(nt, 'MIX', r.outputs.get('Result'), shade, lit);
  // light hue bleeds in a little; night cools everything
  c = mixRGB(nt, 'SOFT_LIGHT', 0.35, c, s2r.outputs.get('Color'));
  const night = mixRGB(nt, 'MULTIPLY', 1, c, hex('#6E86E8'));
  const k = n('ShaderNodeMath'); k.operation = 'MULTIPLY'; L(globalNode(nt, 'dusk'), k.inputs[0]); k.inputs[1].default_value = o.nightTint ?? 0.6;
  c = mixRGB(nt, 'MIX', k.outputs.get('Value'), c, night);
  const lw = n('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.25;
  const rr = n('ShaderNodeMapRange'); L(lw.outputs.get('Facing'), rr.inputs.get('Value')); rr.inputs.get('From Min').default_value = 0.55; rr.inputs.get('From Max').default_value = 0.75; rr.inputs.get('To Max').default_value = o.rim ?? 0.35;
  c = mixRGB(nt, 'ADD', rr.outputs.get('Result'), c, hex(o.rimColor || '#FF9A7A'));
  const e = n('ShaderNodeEmission'); L(c, e.inputs.get('Color')); e.inputs.get('Strength').default_value = 1 + (o.glow ?? 0);
  const out = n('ShaderNodeOutputMaterial'); L(e.outputs.get('Emission'), out.inputs.get('Surface'));
  return m;
}
export function glowMat(color, strength = 3, name) { const key = name || `glow_${color}_${strength}`; const had = D.materials.get(key); if (had) return had;
  const m = D.materials.new(key); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const e = nt.nodes.new('ShaderNodeEmission'); e.inputs.get('Color').default_value = hex(color); e.inputs.get('Strength').default_value = strength;
  const out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; }
// Ink line: an inside-out shell. width in metres.
export function ink(ob, width = 0.02, color = '#3A2450') {
  let m = D.materials.get('ink' + color); if (!m) { m = glowMat(color, 1, 'ink' + color); m.use_backface_culling = true; m.use_backface_culling_shadow = true; }
  ob.data.materials.append(m); const s = ob.modifiers.new('ink', 'SOLIDIFY'); s.thickness = -width; s.offset = -1; s.use_flip_normals = true; s.use_rim = false;
  s.material_offset = ob.data.materials.length - 1; return ob;
}
// Meshes. verts [[x,y,z]..], faces [[i,j,k,..]..]
export function mesh(name, verts, faces, mat, parent, smooth = true) { const me = D.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); if (smooth) me.shade_smooth(); const ob = D.objects.new(name, me); if (mat) me.materials.append(mat); return link(ob, parent); }
export function sphere(name, r, mat, parent, seg = 48, rings = 24, sc = [1, 1, 1]) { const v = [[0, 0, r * sc[2]]], f = [];
  for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) { const a = Math.PI * i / rings, b = 2 * Math.PI * j / seg; v.push([r * sc[0] * Math.sin(a) * Math.cos(b), r * sc[1] * Math.sin(a) * Math.sin(b), r * sc[2] * Math.cos(a)]); }
  v.push([0, 0, -r * sc[2]]); const id = (i, j) => 1 + (i - 1) * seg + (j % seg), z = v.length - 1;
  for (let j = 0; j < seg; j++) { f.push([0, id(1, j), id(1, j + 1)]); f.push([z, id(rings - 1, j + 1), id(rings - 1, j)]); }
  for (let i = 1; i < rings - 1; i++) for (let j = 0; j < seg; j++) f.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]); return mesh(name, v, f, mat, parent); }
export function box(name, sx, sy, sz, mat, parent, bevel = 0.02) { const x = sx / 2, y = sy / 2, z = sz / 2; const ob = mesh(name, [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]],
  [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], mat, parent, false); if (bevel) { const b = ob.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 3; } return ob; }
export function cyl(name, r0, r1, h, mat, parent, seg = 24) { const v = [], f = []; for (let j = 0; j < seg; j++) { const a = 2 * Math.PI * j / seg; v.push([r0 * Math.cos(a), r0 * Math.sin(a), 0]); } for (let j = 0; j < seg; j++) { const a = 2 * Math.PI * j / seg; v.push([r1 * Math.cos(a), r1 * Math.sin(a), h]); }
  for (let j = 0; j < seg; j++) f.push([j, (j + 1) % seg, seg + (j + 1) % seg, seg + j]); f.push(Array.from({ length: seg }, (_, i) => seg - 1 - i)); f.push(Array.from({ length: seg }, (_, i) => seg + i)); return mesh(name, v, f, mat, parent); }
export function tube(name, pts, r, mat, parent, cyclic = false) { const cu = D.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = true; const s = cu.splines.new('POLY'); s.points.add(pts.length - 1);
  s.points.foreach_set('co', pts.flatMap(p => [...p, 1])); s.use_cyclic_u = cyclic; if (mat) cu.materials.append(mat); return link(D.objects.new(name, cu), parent); }
// Keys: key(ob,'location',[[frame,[x,y,z]],..],'BEZIER'|'LINEAR'|'CONSTANT'); scalars too. key(scene,'["dusk"]',..) for globals.
export function key(ob, path, rows, interp = 'BEZIER') { const dim = Array.isArray(rows[0][1]) ? rows[0][1].length : 0;
  ob.animation_data_create(); if (!ob.animation_data.action) ob.animation_data.action = D.actions.new(ob.name + '_act'); const act = ob.animation_data.action;
  for (let i = 0; i < (dim || 1); i++) { const fc = dim ? act.fcurve_ensure_for_datablock(ob, path, { index: i }) : act.fcurve_ensure_for_datablock(ob, path);
    const co = rows.flatMap(([f, v]) => [f, dim ? v[i] : v]); while (fc.keyframe_points.length) fc.keyframe_points.remove(fc.keyframe_points[0]); fc.keyframe_points.add(rows.length); fc.keyframe_points.foreach_set('co', co);
    if (interp !== 'BEZIER') for (const k of fc.keyframe_points) k.interpolation = interp; fc.update(); } return ob; }
export function setGlobals(v) { const s = scene(); for (const k of GLOBALS) if (v[k] !== undefined) { s[k] = 0.5; s[k] = v[k]; } }
// Lights
export function sun(o = {}) { const l = D.lights.new('sun', 'SUN'); l.energy = o.energy ?? 3; l.color = hex(o.color || '#FFB27A').slice(0, 3); l.angle = o.angle ?? 0.05; const ob = link(D.objects.new('sun', l)); const d = Vector(o.dir || [0.5, -0.7, -0.45]); ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return ob; }
export function lamp(name, loc, o = {}, parent) { const l = D.lights.new(name, 'POINT'); l.energy = o.energy ?? 100; l.color = hex(o.color || '#FFD58A').slice(0, 3); l.shadow_soft_size = o.size ?? 0.3; const ob = link(D.objects.new(name, l), parent); ob.location = loc; return ob; }
export function camera(loc, target, lens = 35) { const s = scene(); let ob = D.objects.get('CAM'); if (!ob) { ob = link(D.objects.new('CAM', D.cameras.new('CAM'))); } ob.data.lens = lens; ob.data.sensor_fit = 'VERTICAL'; ob.data.sensor_height = 36; ob.data.clip_end = 4000; ob.location = loc; aim(ob, target); s.camera = ob; return ob; }
export function aim(ob, target) { ob.rotation_euler = Vector(target).sub(Vector(ob.location.toArray())).to_track_quat('-Z', 'Y').to_euler(); return ob; }
// Camera move: rows [[frame,[loc],[target],lens],..]; keys position, rotation (unwrapped) and lens.
export function cameraMove(rows, interp = 'BEZIER') { const c = camera(rows[0][1], rows[0][2], rows[0][3] ?? 35); const R = []; let prev = null; for (const [f, l, t] of rows) { c.location = l; aim(c, t); let e = [c.rotation_euler.x, c.rotation_euler.y, c.rotation_euler.z]; if (prev) e = e.map((v, i) => { while (v - prev[i] > Math.PI) v -= 2 * Math.PI; while (v - prev[i] < -Math.PI) v += 2 * Math.PI; return v; }); prev = e; R.push([f, e]); }
  key(c, 'location', rows.map(r => [r[0], r[1]]), interp); key(c, 'rotation_euler', R, interp); key(c.data, 'lens', rows.map(r => [r[0], r[3] ?? 35]), interp); return c; }
// Assets. Always load through here: a missing or broken module becomes a labelled stand-in, so shots never wait.
const STAND = { moon: [3, 'moon'], girl: [0.6, 'jacket'], scooter: [0.6, 'scooter'], frog: [0.18, 'frog'], cat: [0.25, 'cat'] };
export const problems = [];
export const timings = [];
export async function asset(name, opts = {}, tf = {}) { const t0 = Date.now(); const r = await asset0(name, opts, tf); timings.push([PICKS[name] || name, ((Date.now() - t0) / 1000).toFixed(1)]); return r; }
async function asset0(name, opts = {}, tf = {}) { let r; try { const m = await import(`./assets/${PICKS[name] || name}.js`); r = await m.build(K, opts); if (!r || !r.root) throw Error('build() must return {root}'); }
  catch (e) { problems.push(`${name}: ${String(e && e.message || e).slice(0, 300)}`); const root = empty(name + '_standin'); const s = STAND[name]; if (s) { const b = sphere(name + '_ball', s[0], toon(s[1]), root); b.location = [0, 0, name === 'moon' ? 0 : s[0]]; } r = { root, standin: true }; }
  if (tf.location) r.root.location = tf.location; if (tf.rotation) r.root.rotation_euler = tf.rotation; if (tf.scale) r.root.scale = [tf.scale, tf.scale, tf.scale]; return r; }
// Blood data: data/<name>.json header {frames, count, stride, first, ...} beside data/<name>.bin (little-endian f32).
export function blood(name) { try { const head = JSON.parse(fs.read(`data/${name}.json`)); const b = fs.read_bytes(`data/${name}.bin`); return { ...head, f32: new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4) }; } catch (e) { problems.push(`blood ${name}: ${String(e.message || e).slice(0, 200)}`); return null; } }
export function setup() { const s = scene(); const r = s.render; r.engine = 'BLENDER_EEVEE'; r.resolution_x = story.W; r.resolution_y = story.H; r.fps = story.FPS; s.frame_start = 1; s.frame_end = story.LAST; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.eevee.taa_render_samples = 24; s.eevee.use_raytracing = false; s.eevee.use_shadows = true;
  const w = D.worlds.new('W'); s.world = w; w.use_nodes = true; const bg = w.node_tree.nodes.get('Background'); if (bg) { bg.inputs.get('Color').default_value = hex('#C98BB8'); bg.inputs.get('Strength').default_value = 0.35; } setGlobals({ dusk: 0, glow: 0.35 }); }
// default light rig used by asset previews: low warm sun from the right-back, violet fill from the world
export function studio() { sun({ energy: 3.2, dir: [-0.55, 0.65, -0.6] }); const g = mesh('floor', [[-60, -60, 0], [60, -60, 0], [60, 60, 0], [-60, 60, 0]], [[0, 1, 2, 3]], toon(['#F6B79B', '#B07BB8'], { name: 'floor', rim: 0 })); return g; }
export const K = { bpy, D, story, hex, PAL, link, empty, globalNode, mixRGB, toon, glowMat, ink, mesh, sphere, box, cyl, tube, key, setGlobals, sun, lamp, camera, aim, cameraMove, asset, blood, setup, studio, problems, Vector, scene };
