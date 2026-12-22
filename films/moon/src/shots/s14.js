// s14 (961-1032): from behind her. The moon lifts off, brightens, and a wave of silver runs over the fields below.
// Helpers at the top are shared with s15.
export const h = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (a, b, s = 1) => { const r = []; for (let f = a; f < b; f += s) r.push(f); r.push(b); return r; };
// a keyed 0..n scene number that materials read with K.globalNode
export function prop(K, name, rows, interp = 'LINEAR') { const s = K.scene(); s[name] = 0.5; K.key(s, `["${name}"]`, rows, interp); }
export const math = (nt, op, a, b, c, cl) => { const m = nt.nodes.new('ShaderNodeMath'); m.operation = op; m.use_clamp = !!cl; [a, b, c].forEach((v, i) => { if (v === undefined || v === null) return; if (v.node) nt.links.new(v, m.inputs[i]); else m.inputs[i].default_value = v; }); return m.outputs.get('Value'); };
export const smooth = (nt, v, a, b) => { const r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; nt.links.new(v, r.inputs.get('Value')); const put = (n, x) => { if (x.node) nt.links.new(x, r.inputs.get(n)); else r.inputs.get(n).default_value = x; }; put('From Min', a); put('From Max', b); return r.outputs.get('Result'); };
export const attr = (nt, name, out = 'Fac') => { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs.get(out); };
export function flat(K, name, fn, { add = false } = {}) { const had = K.D.materials.get(name); if (had) return had; const m = K.D.materials.new(name); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const [col, str] = fn(nt); const e = nt.nodes.new('ShaderNodeEmission'); if (col.node) nt.links.new(col, e.inputs.get('Color')); else e.inputs.get('Color').default_value = col; if (str !== undefined) { if (str.node) nt.links.new(str, e.inputs.get('Strength')); else e.inputs.get('Strength').default_value = str; }
  const out = nt.nodes.new('ShaderNodeOutputMaterial'); let sh = e.outputs.get('Emission');
  if (add) { const t = nt.nodes.new('ShaderNodeBsdfTransparent'), a = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(sh, a.inputs[0]); nt.links.new(t.outputs.get('BSDF'), a.inputs[1]); sh = a.outputs.get('Shader'); m.surface_render_method = 'BLENDED'; }
  nt.links.new(sh, out.inputs.get('Surface')); return m; }
export const noShadow = ob => { ob.visible_shadow = false; return ob; };
// soft additive disc (halo, firefly glow). Unit radius, faces -Z..+Z; aim it at the camera with a TRACK_TO or a parent.
export function disc(K, name, color, power, parent, falloff = 2.2, prop0) { const n = 40, v = [[0, 0, 0]], f = []; for (let j = 0; j < n; j++) { const a = 2 * Math.PI * j / n; v.push([Math.cos(a), Math.sin(a), 0]); f.push([0, 1 + j, 1 + (j + 1) % n]); }
  const m = flat(K, `disc_${color}_${power}_${falloff}_${prop0 || ''}`, nt => { const g = nt.nodes.new('ShaderNodeTexCoord'), l = nt.nodes.new('ShaderNodeVectorMath'); l.operation = 'LENGTH'; nt.links.new(g.outputs.get('Object'), l.inputs[0]);
    let k = math(nt, 'POWER', math(nt, 'SUBTRACT', 1, l.outputs.get('Value'), null, true), falloff); k = math(nt, 'MULTIPLY', k, power); if (prop0) k = math(nt, 'MULTIPLY', k, K.globalNode(nt, prop0)); return [K.hex(color), k]; }, { add: true });
  return noShadow(K.mesh(name, v, f, m, parent)); }
export function faceCam(ob) { const c = ob.constraints.new('TRACK_TO'); c.target = ob.id_data ? null : null; return c; }
// moon path + tumble: Blood `rise` when it is there, otherwise a gentle lift. Returns f -> {p, r, sq}
export function risePath(K) { const b = K.blood('rise'); if (b) return f => { const i = clamp(Math.floor((f - b.first) / (b.step || 1)), 0, b.frames - 1) * b.stride, d = b.f32; return { p: [d[i], d[i + 1], d[i + 2]], r: [d[i + 3], d[i + 4], d[i + 5]], sq: d[i + 6], sc: [d[i + 7], d[i + 8], d[i + 9]], data: true }; };
  return f => { const u = (f - 961) / 240; return { p: [0.5 * Math.sin(u * 9), 15 + 16 * u, 4.6 + 44 * u ** 1.25], r: [0, 0.07 * Math.sin(u * 14), 0], sq: 1 }; }; }

// stand-in valley: a patchwork of terraces and mirror paddies, only used until hill_set is there
function valley(K, root) { const vs = [], fs1 = [], fs2 = []; const wx = (x, y) => x + 9 * Math.sin(y * 0.021 + 1) + 4 * Math.sin(y * 0.06), wy = (x, y) => y + 7 * Math.sin(x * 0.03) + 3 * Math.sin(x * 0.083 + 2); let y = 14, n = 0;
  for (let j = 0; j < 26; j++) { const dy = 9 + j * 0.9; let x = -230 - 20 * h(j, 3); while (x < 230) { const dx = 16 + 22 * h(n, 1), g = 1.1, b = vs.length, m = 6; for (let i = 0; i <= m; i++) { const xx = x + g + (dx - 2 * g) * i / m; for (const yy of [y + g, y + dy - g]) vs.push([wx(xx, yy), wy(xx, yy), 0]); } for (let i = 0; i < m; i++) (h(n, 2) < 0.45 ? fs2 : fs1).push([b + 2 * i, b + 2 * i + 2, b + 2 * i + 3, b + 2 * i + 1]); x += dx; n++; } y += dy; }
  const z = -25; const mk = (name, f, a, b, c) => { const o = K.mesh(name, vs, f, flat(K, name + '_m', nt => silver(K, nt, a, b, c)), root); o.location = [0, 0, z]; return o; };
  mk('v_rice', fs1, '#3D6FA8', '#8FE0E8', 0.5); mk('v_water', fs2, '#7C78D8', '#E9F6FF', 1);
  const g = K.mesh('v_ground', [[-900, -60, 0], [900, -60, 0], [900, 1200, 0], [-900, 1200, 0]], [[0, 1, 2, 3]], flat(K, 'v_ground_m', nt => silver(K, nt, '#2F4A8C', '#4F8FC4', 0.3)), root); g.location = [0, 0, z - 0.3];
  [['#4C5FB8', 420, 60, 1], ['#6C80D0', 560, 95, 2], ['#93A6E6', 720, 130, 3]].forEach(([c, yy, hh, k]) => { const v = [], f = [], N = 90; for (let i = 0; i <= N; i++) { const x = -700 + 1400 * i / N; v.push([x, yy, -40], [x, yy, -25 + hh * (0.35 + 0.3 * Math.sin(x * 0.009 + k * 2) + 0.18 * Math.sin(x * 0.023 + k) + 0.08 * Math.sin(x * 0.06 + k * 5))]); } for (let i = 0; i < N; i++) f.push([2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1]); K.mesh('v_mt' + k, v, f, flat(K, 'v_mt' + k, () => [K.hex(c), 1]), root); }); }
// colour a -> b behind the travelling wavefront (scene '["silverR"]' = its radius), with a hot white crest
export const WAVE0 = [0, 30];
export function silver(K, nt, a, b, crest = 1) { const { r, R } = waveDist(K, nt); const past = smooth(nt, math(nt, 'SUBTRACT', R, r), -6, 34), c = K.mixRGB(nt, 'MIX', past, K.hex(a), K.hex(b)); const e = crestOf(nt, r, R);
  return [K.mixRGB(nt, 'MIX', math(nt, 'MULTIPLY', e, crest), c, K.hex('#FFFFFF')), 1]; }
export function waveDist(K, nt) { const g = nt.nodes.new('ShaderNodeNewGeometry'), s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs.get('Position'), s.inputs[0]); const x = math(nt, 'SUBTRACT', s.outputs.get('X'), WAVE0[0]), y = math(nt, 'SUBTRACT', s.outputs.get('Y'), WAVE0[1]);
  // wobble the front so it looks brushed, not stamped
  const wob = math(nt, 'MULTIPLY', math(nt, 'SINE', math(nt, 'MULTIPLY', s.outputs.get('X'), 0.11)), 3); const r = math(nt, 'ADD', math(nt, 'SQRT', math(nt, 'ADD', math(nt, 'MULTIPLY', x, x), math(nt, 'MULTIPLY', y, y))), wob); return { r, R: K.globalNode(nt, 'silverR') }; }
export const crestOf = (nt, r, R) => { const d = math(nt, 'SUBTRACT', R, r); return math(nt, 'MULTIPLY', smooth(nt, d, -4, 3), math(nt, 'SUBTRACT', 1, smooth(nt, d, 8, 40)), null, true); };
// stand-in night sky and lights, only until sky.js is there
export function nightSky(K, root) { const m = flat(K, 'night_dome', nt => { const g = nt.nodes.new('ShaderNodeNewGeometry'), s = nt.nodes.new('ShaderNodeSeparateXYZ'), nz = nt.nodes.new('ShaderNodeVectorMath'); nz.operation = 'NORMALIZE'; nt.links.new(g.outputs.get('Position'), nz.inputs[0]); nt.links.new(nz.outputs.get('Vector'), s.inputs[0]); const z = s.outputs.get('Z');
    let c = K.mixRGB(nt, 'MIX', smooth(nt, z, -0.05, 0.35), K.hex('#A9B8F2'), K.hex('#5272DC')); c = K.mixRGB(nt, 'MIX', smooth(nt, z, 0.25, 0.95), c, K.hex('#2B45B4')); return [c, 1]; });
  noShadow(K.sphere('night_dome', 1500, m, root, 48, 24)); K.sun({ energy: 2.6, color: '#C9D8FF', dir: [0.3, 0.6, -0.7] }); K.sun({ energy: 1.6, color: '#FFE6D0', dir: [-0.4, -0.7, -0.5] }); }

// one soft ring of light leaving the moon as it brightens: this is what starts the wave
export function pulse(K, target, R, f0, f1, parent) { prop(K, 'pulse', [[f0 - 12, 0], [f0, 0], [f1, 1], [f1 + 60, 1]]); const n = 72, v = [[0, 0, 0]], f = []; for (let j = 0; j < n; j++) { const a = 2 * Math.PI * j / n; v.push([Math.cos(a), Math.sin(a), 0]); f.push([0, 1 + j, 1 + (j + 1) % n]); }
  const m = flat(K, 's14_pulse', nt => { const g = nt.nodes.new('ShaderNodeTexCoord'), l = nt.nodes.new('ShaderNodeVectorMath'); l.operation = 'LENGTH'; nt.links.new(g.outputs.get('Object'), l.inputs[0]); const r = l.outputs.get('Value'), u = math(nt, 'POWER', K.globalNode(nt, 'pulse'), 0.6), d = math(nt, 'SUBTRACT', math(nt, 'MULTIPLY', u, 0.94), r);
    const band = math(nt, 'MULTIPLY', smooth(nt, d, -0.035, 0.0), math(nt, 'SUBTRACT', 1, smooth(nt, d, 0.0, 0.20))); const on = math(nt, 'MULTIPLY', smooth(nt, u, 0.02, 0.2), math(nt, 'SUBTRACT', 1, u)); return [K.hex('#DCE8FF'), math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', band, on), 0.75)]; }, { add: true });
  const o = noShadow(K.mesh('s14_pulse', v, f, m, parent)); o.scale = [R, R, 1]; const a = o.constraints.new('COPY_LOCATION'); a.target = target; const c = o.constraints.new('DAMPED_TRACK'); c.target = K.D.objects.get('CAM'); c.track_axis = 'TRACK_Z'; return o; }

export async function build(K) {
  const A = 955, B = 1038, DEG = Math.PI / 180, LENS = 27, rise = risePath(K), F = range(A, B, 2);
  K.setGlobals({ dusk: 1, glow: 0.7 }); K.key(K.scene(), '["glow"]', [[A, 0.62], [964, 0.66], [974, 1], [980, 0.9], [B, 1]]);
  prop(K, 'silverR', range(A, B, 3).map(f => [f, -10 + 560 * clamp((f - 972) / 52) ** 1.7]));
  const hill = await K.asset('hill_set'), sky = hill.standin || !hill.sky ? await K.asset('sky', { set: 'hill' }) : hill.sky, fx = K.empty('s14_fx');
  if (sky.standin) nightSky(K, fx);
  if (hill.standin) { valley(K, fx); const lip = K.cyl('v_lip', 9, 5.4, 6, K.toon('grass'), fx, 40); lip.location = [0, 0, -6]; }
  // moon: swells a little as it lights up
  const moon = await K.asset('moon', { bubble: false }); const size = f => 1.25 + 0.14 * ease((f - 964) / 10) - 0.04 * ease((f - 974) / 8);
  K.key(moon.root, 'location', F.map(f => [f, rise(f).p])); K.key(moon.root, 'rotation_euler', F.map(f => [f, rise(f).r])); K.key(moon.root, 'scale', F.map(f => [f, [size(f), size(f), size(f)]]));
  if (moon.squash) for (const [f, z] of [[A, 0.98], [963, 0.93], [970, 1.07], [977, 0.98], [986, 1.02], [998, 1], [1014, 1.02], [B, 1]]) moon.squash(f, z);
  if (moon.face) for (const [f, o] of [[A, { lidL: 0.05, lidR: 0.05, mouth: 0.2, smile: 0.8, puff: 0.3, brow: 0.6, blush: 0.8, lookX: 0, lookY: 0.4 }], [963, { lidL: 0.85, lidR: 0.85, mouth: 0, smile: 0.6, puff: 1, brow: -0.2 }], [971, { lidL: 0, lidR: 0, mouth: 0.6, smile: 1, puff: 0, brow: 1, lookY: 0 }], [996, { lidL: 0, lidR: 0, mouth: 0.35, smile: 1, puff: 0.1, brow: 0.6, lookY: -0.5 }], [B, { lidL: 0.1, lidR: 0.1, mouth: 0.25, smile: 1, puff: 0.1, brow: 0.5, blush: 1, lookY: -0.5 }]]) moon.face(f, o);
  // girl, back to us; a hop on tiptoe when the light hits her
  const girl = await K.asset('girl', { wind: 0.8 }, { rotation: [0, 0, Math.PI / 2] }), gx = -0.75, gy = 2.0;
  K.key(girl.root, 'location', [[A, [gx, gy, 0]], [972, [gx, gy, 0]], [976, [gx, gy - 0.12, 0.17]], [980, [gx, gy - 0.22, 0]], [B, [gx, gy - 0.22, 0]]]); K.key(girl.root, 'scale', [[A, [1, 1, 1]], [970, [1.03, 1.03, 0.95]], [975, [0.97, 0.97, 1.07]], [980, [1.05, 1.05, 0.92]], [985, [1, 1, 1]], [B, [1, 1, 1]]]);
  if (girl.pose) { girl.pose(A, 'stand', 1); girl.pose(B, 'stand', 1); for (const [f, y, p] of [[A, 0, 0.15], [972, 0, 0.3], [990, 0.05, 0.45], [1002, 0.45, -0.05], [1016, -0.4, -0.05], [1028, 0, 0.45], [B, 0, 0.5]]) girl.look(f, y, p); }
  // camera: at her shoulder with the moon right in front of her, then a crane up that opens the whole valley under it
  const end = rise(1032).p, camE = [0.7, -8.6, 4.3], em = Math.atan2(end[2] - camE[2], end[1] - camE[1]), pE = clamp(em - Math.atan(0.24 * 36 / LENS), 0.5 * DEG, 9 * DEG);
  const cam = f => { const u = ease((f - 962) / 46), s = f < 962 ? (f - 962) * 0.02 : 0, d = (f - 1008) * 0.006 * ease((f - 990) / 18), l = [lerp(0.35, camE[0], u), lerp(-4.7 + s, camE[1], u) - d, lerp(1.15, camE[2], u) + d], p = lerp(8 * DEG, pE, ease((f - 962) / 40)), yaw = Math.atan2(lerp(-0.2, end[0] * 0.35, u) - l[0], 30); return [f, l, [l[0] + 30 * Math.tan(yaw), l[1] + 30, l[2] + 30 * Math.tan(p)], LENS]; };
  K.cameraMove(range(A, B, 3).map(cam), 'LINEAR');
  pulse(K, moon.root, 30, 969, 990, fx);
  const nfx = await K.asset('nightfx', { fx: ['silver', 'moonbeams'], center: [end[0], 50, -25], reach: 300, moon: moon.root });
}
