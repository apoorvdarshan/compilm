// Sky dome and the ONE light rig, everything driven by the scene's "dusk" (0 sunset, ~0.55 afterglow, 1 bright moonlit night).
// opts: set 'paddy'|'village'|'hill', yaw (radians, turns sunset and lights away from +Y), key (front key gain), back (back light gain),
//       drift (cloud speed gain), dome:false (lights only). Returns {root, back, front, dome}.
// Cel maths: K.toon turns lit at diffuse 0.32. Ambient is about 0.10, the back light alone or the key on a camera-facing surface goes over it,
// ground in shadow stays under it. Extra lamps are fine, extra suns are not.
const KEYS = [0, 0.55, 1];
const lerp3 = v => { const [a, b, c] = v.map(x => +x.toFixed(5)), f = x => `(${x.toFixed(5)})`;
  return `${f(a)}+${f(b - a)}*min(d/${KEYS[1]},1)+${f(c - b)}*max((d-${KEYS[1]})/${(1 - KEYS[1]).toFixed(2)},0)`; };

export function build(K, opts = {}) {
  const { D, hex } = K, scene = K.scene(), root = K.empty('sky'); root.rotation_euler = [0, 0, 0];
  const set = opts.set || 'paddy';
  const drive = (owner, path, index, vals) => { const fc = index < 0 ? owner.driver_add(path) : owner.driver_add(path, index); const dr = fc.driver; dr.type = 'SCRIPTED';
    const v = dr.variables.new(); v.name = 'd'; v.type = 'SINGLE_PROP'; const t = v.targets[0]; t.id_type = 'SCENE'; t.id = scene; t.data_path = '["dusk"]'; dr.expression = lerp3(vals); };
  const light = (name, o) => { const l = D.lights.new(name, 'SUN'); l.angle = o.angle; l.use_shadow = o.shadow; const ob = K.link(D.objects.new(name, l), root);
    // aim: elevation of the source above the horizon and azimuth of the source from +Y (positive towards +X), degrees
    const r = Math.PI / 180; ob.rotation_euler = [0, 0, 0];
    drive(ob, 'rotation_euler', 0, o.elev.map(e => -(90 - e) * r)); drive(ob, 'rotation_euler', 2, o.az.map(a => -a * r));
    drive(l, 'energy', -1, o.energy); for (let c = 0; c < 3; c++) drive(l, 'color', c, o.color.map(h => hex(h)[c])); return ob; };
  const kg = opts.key ?? 1, bg = opts.back ?? 1;
  // Back light: hot sun low behind the scene, turning into high silver moonlight.
  const back = light('sky_back', { shadow: true, angle: 0.03, elev: [22, 30, 48], az: [20, 14, -12], energy: [3.5, 3.2, 3.4].map(e => e * bg), color: ['#FFB067', '#FF9CB4', '#C9DCFF'] });
  // Front key: soft sky light from behind the camera's left shoulder, no shadows, so every face reads.
  const front = light('sky_front', { shadow: false, angle: 0.4, elev: [20, 22, 26], az: [208, 208, 208], energy: [1.55, 1.5, 1.5].map(e => e * kg), color: ['#FFD3C4', '#E3C2FF', '#BBD0FF'] });

  // World: flat coloured fill only (the picture is the dome).
  const w = scene.world; w.use_nodes = true; { const nt = w.node_tree; nt.nodes.clear(); const e = nt.nodes.new('ShaderNodeBackground'), out = nt.nodes.new('ShaderNodeOutputWorld');
    const dusk = K.globalNode(nt, 'dusk'); nt.links.new(K.mixRGB(nt, 'MIX', dusk, hex('#7A5C9C'), hex('#4F66B8')), e.inputs.get('Color')); e.inputs.get('Strength').default_value = 0.8; nt.links.new(e.outputs.get('Background'), out.inputs.get('Surface')); }

  let dome = null;
  if (opts.dome !== false) {
    dome = K.sphere('sky_dome', 2800, skyMat(K, root, opts), root, 96, 48); dome.visible_shadow = false; dome.visible_volume_scatter = false;
  }
  if (opts.yaw) root.rotation_euler = [0, 0, opts.yaw];
  if (opts.test !== undefined) return preview(K, root, dome, opts);
  return { root, back, front, dome };
}

// tools/bk asset sky --opts '{"test":0.6}' --lens 35 --views front : a ball, a post and ground under the rig, seen from inside the dome.
function preview(K, root, dome, opts) {
  const { D } = K;
  K.setGlobals({ dusk: opts.test, glow: 0.6 }); const r = K.empty('sky_preview'); const st = D.objects.get('sun'); if (st) D.objects.remove(st);
  const b = K.sphere('pv_ball', 3, K.toon('moon'), r); b.location = [0, 9, 3];
  const c = K.box('pv_box', 1, 1, 2.4, K.toon('scooter'), r); c.location = [-4, 4, 1.2]; const h = K.sphere('pv_head', 0.8, K.toon('skin'), r); h.location = [4, 4, 0.8];
  return { root: r, dome };
}

function skyMat(K, root, opts) {
  const { D, hex } = K, m = D.materials.new('sky_dome'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
  const put = (s, v) => { if (v && v.node) L(v, s); else s.default_value = v; };
  const math = (op, a, b, clamp) => { const x = n('ShaderNodeMath'); x.operation = op; put(x.inputs[0], a); if (b !== undefined) put(x.inputs[1], b); x.use_clamp = !!clamp; return x.outputs.get('Value'); };
  const dusk = K.globalNode(nt, 'dusk');
  const k1 = math('DIVIDE', dusk, KEYS[1], true), k2 = math('DIVIDE', math('SUBTRACT', dusk, KEYS[1]), 1 - KEYS[1], true);
  const by = (a, b, c) => K.mixRGB(nt, 'MIX', k2, K.mixRGB(nt, 'MIX', k1, a, b), c);
  const tc = n('ShaderNodeTexCoord'); tc.object = root; const nv = n('ShaderNodeVectorMath'); nv.operation = 'NORMALIZE'; L(tc.outputs.get('Object'), nv.inputs[0]);
  const sp = n('ShaderNodeSeparateXYZ'); L(nv.outputs.get('Vector'), sp.inputs[0]); const [x, y, z] = ['X', 'Y', 'Z'].map(k => sp.outputs.get(k));
  const el = math('DIVIDE', math('ARCSINE', z), Math.PI / 2);
  const ramp = stops => { const r = n('ShaderNodeValToRGB'); const e = r.color_ramp.elements; stops.forEach(([p, c], i) => { const q = i < 2 ? e[i] : e.new(p); q.position = p; q.color = hex(c); }); L(el, r.inputs.get('Fac')); return r.outputs.get('Color'); };
  const grad = by(
    ramp([[0, '#FFD27A'], [1, '#2C50B8'], [0.07, '#FFB06B'], [0.17, '#FF8E86'], [0.32, '#E07CC0'], [0.52, '#7E70DC']]),
    ramp([[0, '#FF9E7A'], [1, '#22348F'], [0.06, '#FF7F92'], [0.16, '#D46CC0'], [0.32, '#7F5FCF'], [0.55, '#3E4DB8']]),
    ramp([[0, '#A9D3FF'], [1, '#16277A'], [0.08, '#7FB2F7'], [0.22, '#5486E6'], [0.45, '#3158C4'], [0.7, '#203C9C']]));
  const e = n('ShaderNodeEmission'); L(grad, e.inputs.get('Color')); const out = n('ShaderNodeOutputMaterial'); L(e.outputs.get('Emission'), out.inputs.get('Surface'));
  return m;
}
