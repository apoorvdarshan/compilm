// The girl: oversized red helmet with goggles, plum bob, mustard jacket, denim shorts, chunky boots. 1.45 m, faces +X, left = +Y.
// const g = await K.asset('girl', opts); returns {root, pose, look, face, sockets:{handR, handL}, STRIDE}
//   pose(frame, name, amount=1)  keys one pose; calls may come in any order, about 5-10 frames apart reads best.
//     stand  0 slumped .. 1 upright          ride   0 cruising .. 1 hunched (origin = scooter origin, hands on the grips)
//     lean   0 .. 1 how far over the bars    prod   0 pole drawn back .. 1 full lunge (pole lies along handR's +X)
//     honk   0 hand on the horn .. 1 whole body pressing; hand lands at about (0.42, -0.12, 0.90) from her origin
//     tie    0 crouched, hands together .. 1 tug the knot tight    wave  0 .. 1 = arm swept out .. in (alternate every 5-6 frames)
//     walkA / walkB  the two contact poses; alternate them, move the root STRIDE*amount (0.34 m) per step. The passing pose in between
//     is added by itself. pushA / pushB: the same with both hands on a scooter that stands 0.42 m to her right.
//   look(frame, yaw, pitch)  radians on top of the pose; yaw + = her left, pitch + = up
//   face(frame, {mouth:'smile'|'open'|'o'|'flat', eyes:'dot'|'happy'|'shut', brow:-1 cross..1 raised})  only to override a pose
// opts: pose, amount, look:[yaw,pitch] (static start), ink (line width m), seat, grips, floor, footX (scooter fit), wind 0..1 (hair)
const RAD = Math.PI / 180, { sin, cos, abs, min, max, hypot } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => max(a, min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, s) => a.map(v => v * s), len = a => hypot(...a), nor = a => mul(a, 1 / (len(a) || 1)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rot = ([x, y, z], v) => { let [a, b, c] = v; [b, c] = [b * cos(x) - c * sin(x), b * sin(x) + c * cos(x)]; [a, c] = [a * cos(y) + c * sin(y), -a * sin(y) + c * cos(y)]; [a, b] = [a * cos(z) - b * sin(z), a * sin(z) + b * cos(z)]; return [a, b, c]; };
const ARM = 0.24, LEG = 0.19, SKULL = [0.262, 0.276, 0.25], HELM = 0.335;

export async function build(K, o = {}) {
  if (o.sheet) return sheet(K, o);
  const { D } = K, W = o.ink ?? 0.009, root = K.empty('girl');
  const seat = o.seat || [-0.26, 0, 0.65], grip = o.grips || [0.17, 0.26, 0.91], floor = o.floor ?? 0.25, footX = o.footX ?? 0.03;
  // ---------- colours
  const M = {
    skin: K.toon(['#FFDDC2', '#F2A590'], { name: 'girl_skin', at: 0.16, soft: 0.05, rim: 0.12, glow: 0.04, nightTint: 0.35 }),
    helmet: K.toon(['#FF5546', '#B92C5E'], { name: 'girl_helmet', rim: 0.35 }), cream: K.toon(['#FFF3DA', '#DDA6B4'], { name: 'girl_cream', rim: 0.2 }),
    jacket: K.toon(['#FFC43A', '#E5803C'], { name: 'girl_jacket', rim: 0.3 }), rib: K.toon(['#F08A35', '#B8504A'], { name: 'girl_rib', rim: 0.2 }),
    denim: K.toon(['#5486DA', '#3A4C9E'], { name: 'girl_denim', rim: 0.25 }), hair: K.toon(['#6B3F58', '#3F2349'], { name: 'girl_hair', at: 0.36, rim: 0.35 }),
    boot: K.toon(['#C8453F', '#7E2A58'], { name: 'girl_boot', rim: 0.3 }), strap: K.toon(['#5A4A78', '#352A55'], { name: 'girl_strap', rim: 0.25 }),
    lens: K.toon(['#8FE9F0', '#3E9BC4'], { name: 'girl_lens', glow: 0.12, rim: 0.5, rimColor: '#FFE9B8' }), blush: K.toon(['#FF9C8C', '#EE7F86'], { name: 'girl_blush', at: 0.16, rim: 0, nightTint: 0.35 }),
    dark: K.glowMat('#341B45', 1, 'girl_dark'), white: K.glowMat('#FFFFFF', 1.1, 'girl_white'), mouth: K.glowMat('#8E2A4A', 1, 'girl_mouth'), tongue: K.glowMat('#FF7F86', 1, 'girl_tongue'),
  };
  // ---------- mesh helpers
  const E = (n, p, loc) => { const e = K.empty(n, p); if (loc) e.location = loc; return e; };
  const at = (ob, loc, r) => { if (loc) ob.location = loc; if (r) ob.rotation_euler = r; return ob; };
  const smoothProfile = (p, n = 5) => { const q = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(p.length - 1, i + 2)];
    q.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } q.push(p[p.length - 1]); return q; };
  // profile [[r,z]..] bottom to top; closed = ring section
  const lathe = (name, prof, mat, parent, { sx = 1, sy = 1, seg = 36, closed = false } = {}) => { const v = [], f = [], m = prof.length; for (const [r, z] of prof) for (let j = 0; j < seg; j++) { const a = 2 * Math.PI * j / seg; v.push([max(r, 1e-4) * cos(a) * sx, max(r, 1e-4) * sin(a) * sy, z]); }
    for (let i = 0; i < (closed ? m : m - 1); i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, i2 = (i + 1) % m; f.push([i * seg + j, i * seg + k, i2 * seg + k, i2 * seg + j]); }
    if (!closed) { f.push(Array.from({ length: seg }, (_, j) => seg - 1 - j)); f.push(Array.from({ length: seg }, (_, j) => (m - 1) * seg + j)); } return K.mesh(name, v, f, mat, parent); };
  const ring = (name, R, r, mat, parent, opt = {}) => lathe(name, Array.from({ length: 12 }, (_, i) => { const a = 2 * Math.PI * i / 12; return [R + r * cos(a), (opt.h ?? 1) * r * sin(a)]; }), mat, parent, { ...opt, closed: true });
  // capsule from the origin along +Y
  const limb = (name, r0, r1, L, mat, parent, y0 = 0) => { const prof = [], N = 7; for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / N; prof.push([r0 * cos(a), y0 + r0 * sin(a)]); } for (let i = 0; i <= N; i++) { const a = Math.PI / 2 * i / N; prof.push([r1 * cos(a), L + r1 * sin(a)]); }
    const ob = lathe(name, prof, mat, parent, { seg: 24 }); ob.rotation_euler = [-Math.PI / 2, 0, 0]; return ob; };
  const ink = (ob, w = W) => K.ink(ob, w);
  // ---------- skeleton
  const body = E('girl_body', root), breath = E('girl_breath', body), chest = E('girl_chest', breath, [0, 0, 0.04]), head = E('girl_head', chest, [0, 0, 0.335]), lookE = E('girl_look', head), skull = E('girl_skullE', lookE, [0, 0, 0.238]);
  skull.scale = [1.06, 1.06, 1.06]; const side = { L: 1, R: -1 }, J = {};
  for (const s of ['L', 'R']) { const y = side[s];
    J['hand' + s] = E('girl_hand' + s, root); J['elbow' + s] = E('girl_elbow' + s, root); J['foot' + s] = E('girl_foot' + s, root); J['knee' + s] = E('girl_knee' + s, root);
    const bone = (n, parent, loc, target, L) => { const b = E('girl_' + n + s, parent, loc); const c = b.constraints.new('STRETCH_TO'); c.target = target; c.rest_length = L; c.volume = 'VOLUME_XZX'; c.keep_axis = 'SWING_Y'; return b; };
    const ua = bone('upperarm', chest, [0, y * 0.118, 0.265], J['elbow' + s], ARM), fa = bone('forearm', J['elbow' + s], [0, 0, 0], J['hand' + s], ARM), th = bone('thigh', body, [0, y * 0.078, 0], J['knee' + s], LEG), sh = bone('shin', J['knee' + s], [0, 0, 0], J['foot' + s], LEG);
    // sleeves: puffy, one ribbed cuff
    ink(limb('girl_sleeveU' + s, 0.074, 0.07, ARM, M.jacket, ua)); ink(limb('girl_sleeveF' + s, 0.07, 0.072, ARM - 0.075, M.jacket, fa));
    ink(at(lathe('girl_cuff' + s, smoothProfile([[0.05, 0], [0.066, 0.008], [0.066, 0.04], [0.05, 0.048]], 3), M.rib, fa, { seg: 24 }), [0, ARM - 0.078, 0], [-Math.PI / 2, 0, 0]), W * 0.8);
    // legs, shorts, socks
    ink(limb('girl_thigh' + s, 0.058, 0.052, LEG, M.skin, th)); ink(limb('girl_shin' + s, 0.052, 0.05, LEG, M.skin, sh));
    ink(at(lathe('girl_shorts' + s, smoothProfile([[0.084, -0.05], [0.09, 0], [0.096, 0.06], [0.1, 0.112], [0.092, 0.118], [0.06, 0.112]], 3), M.denim, th, { seg: 28 }), null, [-Math.PI / 2, 0, 0]));
    ink(at(ring('girl_turnup' + s, 0.093, 0.013, M.cream, th, { h: 1.3, seg: 28 }), [0, 0.104, 0], [-Math.PI / 2, 0, 0]), W * 0.7);
    ink(at(ring('girl_sock' + s, 0.052, 0.02, M.cream, sh, { h: 1.3, seg: 24 }), [0, 0.085, 0], [-Math.PI / 2, 0, 0]), W * 0.7);
    // boot: ankle at the origin, ground 0.11 below
    const F = J['foot' + s];
    ink(lathe('girl_bootshaft' + s, smoothProfile([[0.07, -0.08], [0.074, -0.02], [0.074, 0.04], [0.08, 0.075], [0.06, 0.082]], 4), M.boot, F, { sx: 1.05, seg: 28 }));
    ink(at(K.sphere('girl_boottoe' + s, 1, M.boot, F, 28, 16, [0.128, 0.09, 0.082]), [0.052, 0, -0.052]));
    ink(at(lathe('girl_sole' + s, smoothProfile([[0.05, 0], [0.086, 0.004], [0.09, 0.02], [0.086, 0.036], [0.05, 0.04]], 3), M.cream, F, { sx: 1.52, sy: 1.02, seg: 36 }), [0.042, 0, -0.11]));
    at(K.box('girl_heel' + s, 0.012, 0.05, 0.03, M.cream, F, 0.004), [-0.078, 0, 0.066]);
    for (const k of [0, 1]) at(K.tube('girl_lace' + s + k, [[0, -0.034, 0], [0.006, 0, 0.008], [0, 0.034, 0]], 0.008, M.cream, F), [0.078 + k * 0.03, 0, 0.022 - k * 0.018]);
    // mitten hand: +X = along the forearm
    const h = J['palm' + s] = E('girl_palm' + s, J['hand' + s]); h.rotation_mode = 'QUATERNION';
    ink(at(K.sphere('girl_mitt' + s, 1, M.skin, h, 24, 14, [0.064, 0.048, 0.056]), [0.006, 0, 0]), W * 0.8);
    ink(at(limb('girl_thumb' + s, 0.021, 0.019, 0.03, M.skin, h), [0.01, -y * 0.02, 0.04], [0.9 * y, 0, -0.5]), W * 0.7);
    J['sock' + s] = E('girl_socket' + s, J['hand' + s]);
  }
  // ---------- body
  ink(lathe('girl_pelvis', smoothProfile([[0.05, -0.075], [0.125, -0.055], [0.15, 0], [0.145, 0.07], [0.1, 0.1]], 4), M.denim, body, { sx: 0.88, sy: 1.05 }));
  const jp = smoothProfile([[0.12, 0.012], [0.166, 0.016], [0.188, 0.05], [0.19, 0.1], [0.178, 0.17], [0.152, 0.25], [0.112, 0.315], [0.06, 0.345]], 5);
  const JX = 0.9; ink(lathe('girl_jacket', jp, M.jacket, chest, { sx: JX, sy: 1.04, seg: 48 }));
  ink(at(lathe('girl_hem', smoothProfile([[0.12, 0], [0.158, 0.004], [0.166, 0.022], [0.158, 0.042], [0.12, 0.046]], 3), M.rib, chest, { sx: JX, sy: 1.04, seg: 40 }), [0, 0, -0.016]), W * 0.8);
  ink(at(lathe('girl_collar', smoothProfile([[0.07, 0], [0.116, 0.004], [0.128, 0.03], [0.118, 0.058], [0.07, 0.062]], 3), M.cream, chest, { seg: 36 }), [0, 0, 0.29], [0, 0.06, 0]), W * 0.8);
  const jr = z => { let k = 0; while (k < jp.length - 2 && jp[k + 1][1] < z) k++; const [a, b] = [jp[k], jp[k + 1]]; return lerp(a[0], b[0], clamp((z - a[1]) / ((b[1] - a[1]) || 1), 0, 1)); };
  const onJacket = (az, z, off) => { const r = jr(z) + off; return [r * cos(az) * JX, r * sin(az) * 1.04, z]; };
  K.tube('girl_zip', Array.from({ length: 16 }, (_, i) => onJacket(0, lerp(0.025, 0.29, i / 15), 0.001)), 0.006, M.rib, chest);
  for (const y of [1, -1]) K.tube('girl_pocket' + y, [[0.42, 0.13], [0.62, 0.108], [0.86, 0.082]].map(([a, z]) => onJacket(y * a, z, 0.001)), 0.0055, M.rib, chest);
  // patch helper: fan of rings on a surface fn(az, el, off); its own origin at the centre so it can scale (blink)
  const patch = (name, fn, az, el, haz, hel, mat, parent, off, shape) => { const c = fn(az, el, off), v = [[0, 0, 0]], f = [], R = 5, S = 28; for (let i = 1; i <= R; i++) for (let j = 0; j < S; j++) { const a = 2 * Math.PI * j / S, [x, y] = shape ? shape(a) : [cos(a), sin(a)]; v.push(sub(fn(az + haz * x * i / R, el + hel * y * i / R, off), c)); }
    for (let j = 0; j < S; j++) { f.push([0, 1 + j, 1 + (j + 1) % S]); for (let i = 0; i < R - 1; i++) f.push([1 + i * S + j, 1 + (i + 1) * S + j, 1 + (i + 1) * S + (j + 1) % S, 1 + i * S + (j + 1) % S]); } const ob = K.mesh(name, v, f, mat, parent); ob.location = c; return ob; };
  // round moon patch on her back: she wears the plot
  patch('girl_moonpatch', (a, z, off) => onJacket(a, z, off), Math.PI, 0.15, 0.42, 0.072, M.cream, chest, 0.004);
  patch('girl_moonbite', (a, z, off) => onJacket(a, z, off), Math.PI - 0.14, 0.165, 0.3, 0.052, M.rib, chest, 0.007);
  // ---------- head
  const onSkull = (az, el, off = 0) => { const p = [cos(el) * cos(az), cos(el) * sin(az), sin(el)], ch = 0.02 * Math.exp(-((el + 0.42) ** 2) / 0.09) * max(0, p[0]); return p.map((v, i) => v * (SKULL[i] + ch + off)); };
  { const v = [], f = [], R = 28, S = 56; for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) v.push(onSkull(2 * Math.PI * j / S, Math.PI * (i / R - 0.5))); for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const k = (j + 1) % S; f.push([i * S + j, i * S + k, (i + 1) * S + k, (i + 1) * S + j]); } ink(K.mesh('girl_skull', v, f, M.skin, skull)); }
  const eyes = {}, arcs = {}, brows = {};
  for (const s of ['L', 'R']) { const y = side[s], az = y * 23 * RAD, el = -9 * RAD;
    const e = eyes[s] = E('girl_eyeE' + s, skull, onSkull(az, el, 0.003)), loc = sub([0, 0, 0], onSkull(az, el, 0.003)), hold = eyes[s + 'b'] = E('girl_blinkE' + s, e);
    const g = E('girl_eyeG' + s, hold, loc); patch('girl_eye' + s, onSkull, az, el, 7.2 * RAD, 11 * RAD, M.dark, g, 0.004); patch('girl_glint' + s, onSkull, az + 1.8 * RAD, el + 4.4 * RAD, 2.4 * RAD, 3 * RAD, M.white, g, 0.0065); patch('girl_glint2' + s, onSkull, az - 2.2 * RAD, el - 4.6 * RAD, 1.2 * RAD, 1.5 * RAD, M.white, g, 0.0065);
    const a = arcs[s] = E('girl_arcE' + s, skull, onSkull(az, el, 0.003)); K.tube('girl_arc' + s, Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return sub(onSkull(az + t * 7.5 * RAD, el + (4.5 - 7.5 * t * t) * RAD, 0.004), onSkull(az, el, 0.003)); }), 0.0085, M.dark, a);
    const baz = y * 22 * RAD, bel = 9 * RAD, bc = onSkull(baz, bel, 0.012); brows[s] = E('girl_browE' + s, skull, bc); brows[s + 'loc'] = bc;
    K.tube('girl_brow' + s, Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return sub(onSkull(baz + t * 6 * RAD, bel + (1 - 2 * t * t) * RAD, 0.012), bc); }), 0.0075, M.hair, brows[s]);
    patch('girl_blush' + s, onSkull, y * 42 * RAD, -23 * RAD, 9.5 * RAD, 6 * RAD, M.blush, skull, 0.003);
    for (const k of [-1, 0, 1]) K.tube('girl_blushline' + s + k, [onSkull(y * (42 + k * 4 - 1) * RAD, -25.5 * RAD, 0.005), onSkull(y * (42 + k * 4 + 1) * RAD, -20.5 * RAD, 0.005)], 0.0026, M.boot, skull);
  }
  at(K.sphere('girl_nose', 1, M.blush, skull, 16, 10, [0.014, 0.018, 0.013]), onSkull(0, -17 * RAD, 0.003));
  // mouth: one little patch, shape keys do the acting
  const MOUTH = { smile: t => { const u = -1.2 + 3 * t * t; return [8.5, u, u - 2.5 * (1 - 0.7 * t * t)]; }, open: t => [11, 1.5 + 1.2 * t * t, 1.5 + 1.2 * t * t - 12.5 * Math.sqrt(max(0, 1 - t * t))], o: t => { const q = Math.sqrt(max(0, 1 - t * t)); return [4.4, 3.8 * q - 1, -5 * q - 1]; }, flat: t => { const u = 0.4 - 1.6 * t * t; return [6.5, u, u - 2.5 * (1 - 0.6 * t * t)]; } };
  const mouthKeys = (name, mat, off, part) => { const N = 17, H = 5, co = sh => { const v = []; for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) { const t = i / (N - 1) * 2 - 1; let [w, u, l] = MOUTH[sh](t); let ww = w; if (part) { const T = 0.62 * t; [w, u, l] = MOUTH[sh](T); const low = l + 0.9, top = sh === 'open' ? -4.6 - 1.4 * t * t : lerp(u, l, 0.5); u = max(low, top); l = low; if (sh !== 'open') { u = l = (u + l) / 2; } ww = 0.62 * w; } v.push(onSkull(t * ww * RAD, (-29 + lerp(u, l, j / (H - 1))) * RAD, off)); } return v; };
    const f = []; for (let j = 0; j < H - 1; j++) for (let i = 0; i < N - 1; i++) f.push([j * N + i, (j + 1) * N + i, (j + 1) * N + i + 1, j * N + i + 1]); const ob = K.mesh(name, co('smile'), f, mat, skull); ob.shape_key_add({ name: 'Basis' }); for (const sh of ['open', 'o', 'flat']) { const kb = ob.shape_key_add({ name: sh, from_mix: false }); kb.data.foreach_set('co', new Float32Array(co(sh).flat())); kb.value = 0; } return ob; };
  const mouths = [mouthKeys('girl_mouth', M.mouth, 0.004, false), mouthKeys('girl_tongue', M.tongue, 0.006, true)];
  // hair: thick bob below the helmet, with shape keys for wind and sway
  { const N = 132, p0 = 47 * RAD, prof = t => t, v = { b: [], blow: [], sway: [] }, f = [], M1 = 15; void prof;
    for (let i = 0; i <= N; i++) { const u = i / N, phi = lerp(p0, 2 * Math.PI - p0, u), end = ss(0, 0.07, min(u, 1 - u)), back = 0.5 - 0.5 * cos(phi), lk = abs(sin(5.5 * Math.PI * u + 0.0)), lock = Math.pow(lk, 0.6);
      const zb = -0.225 - 0.045 * lock + 0.012 * back - 0.012 * (1 - end), g = 1 - 0.035 * (1 - lock);
      for (let k = 0; k < M1; k++) { let r, z, t; if (k < 9) { t = k / 8; r = (0.272 + 0.085 * Math.sin(t * 2.25) - 0.012 * t) * g; z = lerp(0.07, zb, t); } else { t = 1 - (k - 9) / 5; r = lerp(0.262, 0.292, t); z = lerp(0.07, zb + 0.012, t); }
        r = lerp(0.292, r, 0.35 + 0.65 * end); const x = r * cos(phi) * 1.0, y = r * sin(phi) * 1.0, q = t * t; v.b.push([x, y, z]);
        v.blow.push([x - q * (0.05 + 0.13 * back) * (0.6 + 0.4 * lock), y * (1 - 0.1 * q * back), z + q * (0.03 + 0.1 * back)]); v.sway.push([x + 0.012 * q * sin(phi * 3), y + 0.03 * q, z + 0.01 * q * sin(phi)]); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < M1; k++) { const k2 = (k + 1) % M1; f.push([i * M1 + k, i * M1 + k2, (i + 1) * M1 + k2, (i + 1) * M1 + k]); } f.push(Array.from({ length: M1 }, (_, k) => M1 - 1 - k)); f.push(Array.from({ length: M1 }, (_, k) => N * M1 + k));
    const h = J.hair = K.mesh('girl_hair', v.b, f, M.hair, skull); h.shape_key_add({ name: 'Basis' }); for (const n of ['blow', 'sway']) { const kb = h.shape_key_add({ name: n, from_mix: false }); kb.data.foreach_set('co', new Float32Array(v[n].flat())); kb.slider_min = -1; kb.value = 0; } ink(h); }
  // fringe: five fat locks swept to her left
  { const L = [[-50, 13, 8], [-33, 14, 0], [-13, 15, 3], [9, 15, -1], [30, 14, 3], [49, 13, 9]]; L.forEach(([az, w, tip], q) => { const v = [], f = [], R = 9, S = 9; for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const t = i / R, wid = w * Math.pow(1 - t, 0.55) * (1 - 0.1 * t) + 0.4, x = j / (S - 1) * 2 - 1; v.push(onSkull((az + 6 * t * t + x * wid * 0.82) * RAD, lerp(44, tip, t) * RAD, 0.012 + 0.022 * (1 - x * x) * (1 - 0.4 * t) + (q % 2) * 0.005)); }
      for (let i = 0; i < R; i++) for (let j = 0; j < S - 1; j++) f.push([i * S + j, (i + 1) * S + j, (i + 1) * S + j + 1, i * S + j + 1]); ink(K.mesh('girl_fringe' + q, v, f, M.hair, skull), W * 0.75); }); }
  // helmet: big jet shell with a trimmed opening
  const HC = [-0.018, 0, 0.03], onHelm = (az, el, off = 0) => [HC[0] + (HELM * 1.03 + off) * cos(el) * cos(az), HC[1] + (HELM * 1.0 + off) * cos(el) * sin(az), HC[2] + (HELM * 0.985 + off) * sin(el)];
  const edge = az => { let a = abs(((az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) / RAD; return lerp(lerp(22, -17, ss(34, 78, a)), -26, ss(95, 170, a)) * RAD; };
  { const S = 80, R = 20, v = [], f = []; for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const az = 2 * Math.PI * j / S; v.push(onHelm(az, lerp(Math.PI / 2, edge(az), Math.pow(i / R, 0.9)))); } const n = v.length; for (let j = 0; j < S; j++) { const az = 2 * Math.PI * j / S; v.push(onHelm(az, edge(az) + 0.03, -0.045)); }
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const k = (j + 1) % S, a = i * S, b = i === R ? n : (i + 1) * S; f.push([a + j, b + j, b + k, a + k]); } ink(K.mesh('girl_helmet', v, f, M.helmet, skull), W * 1.15);
    ink(K.tube('girl_trim', Array.from({ length: 96 }, (_, j) => { const az = 2 * Math.PI * j / 96; return onHelm(az, edge(az), -0.006); }), 0.014, M.cream, skull, true), W * 0.7);
    const strip = (name, mat, a, b, off) => { const v = [], f = [], n = a.length; for (let i = 0; i < n; i++) for (let j = 0; j <= 4; j++) v.push(onHelm(lerp(a[i][0], b[i][0], j / 4), lerp(a[i][1], b[i][1], j / 4), off)); for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) f.push([i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1]); return K.mesh(name, v, f, mat, skull); };
    // twin racing stripes over the crown (plane sections, so they stay parallel)
    for (const y of [-1, 1]) { const v = [], f = [], n = 40; for (let i = 0; i <= n; i++) for (let j = 0; j <= 3; j++) { const th = lerp(24, 180 + 24, i / n) * RAD, yy = (y * 0.05 + (j / 3 - 0.5) * 0.05) / HELM, c = Math.sqrt(1 - yy * yy), r = 0.004; v.push([HC[0] + (HELM * 1.03 + r) * c * cos(th), HC[1] + (HELM + r) * yy, HC[2] + (HELM * 0.985 + r) * c * sin(th)]); } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) f.push([i * 4 + j, i * 4 + j + 1, (i + 1) * 4 + j + 1, (i + 1) * 4 + j]); K.mesh('girl_stripe' + y, v, f, M.cream, skull); }
    const band = (d) => Array.from({ length: 97 }, (_, i) => { const az = 2 * Math.PI * i / 96; return [az, (20 + 25 * cos(az) + d) * RAD]; }); ink(strip('girl_strap', M.strap, band(5), band(-5), 0.007), W * 0.6);
  }
  // goggles up on the helmet
  const gog = E('girl_goggles', skull);
  for (const y of [1, -1]) { const az = y * 19 * RAD, el = 46 * RAD, p = onHelm(az, el, 0.02), na = y * 13 * RAD, ne = 23 * RAD, nrm = nor([cos(ne) * cos(na), cos(ne) * sin(na), sin(ne)]), e = E('girl_gog' + y, gog, p); e.rotation_euler = K.Vector(nrm).to_track_quat('Z', 'Y').to_euler();
    ink(lathe('girl_gogcup' + y, smoothProfile([[0.08, -0.08], [0.09, -0.03], [0.092, 0.015], [0.085, 0.03]], 4), M.strap, e, { seg: 36, sx: 1.04 })); ink(at(ring('girl_gogrim' + y, 0.084, 0.015, M.cream, e, { seg: 36, sx: 1.04 }), [0, 0, 0.032]), W * 0.7); at(K.sphere('girl_goglens' + y, 1, M.lens, e, 32, 14, [0.081, 0.077, 0.035]), [0, 0, 0.034]);
    const gl = (a) => { const v = [], f = [], n = 6; for (let i = 0; i <= n; i++) { const s = lerp(-0.045, 0.045, i / n), h = Math.sqrt(max(0, 1 - (s / 0.06) ** 2)); for (const d of [a[0], a[1]]) { const x = s, yy = d * (0.6 + 0.4 * h); v.push([x * 0.7 + yy * 0.7, -x * 0.7 + yy * 0.7, 0.034 + 0.0365 * Math.sqrt(max(0.05, 1 - (x * x + yy * yy) / 0.0066))]); } } for (let i = 0; i < n; i++) f.push([i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1]); return v.length ? K.mesh('girl_gogglint' + y + a[0], v, f, M.white, e) : null; }; gl([0.012, 0.034]); gl([-0.008, 0.002]); }
  ink(at(K.box('girl_gogbridge', 0.03, 0.05, 0.035, M.strap, gog, 0.01), onHelm(0, 45 * RAD, 0.035), [0, -30 * RAD, 0]), W * 0.7);
  // buckle at the back, for the shots from behind
  ink(at(K.box('girl_buckle', 0.02, 0.075, 0.052, M.cream, skull, 0.008), onHelm(Math.PI, -5 * RAD, 0.01), [0, 0, 0]), W * 0.7);

  // ---------- poses. Numbers in degrees and metres, root space.
  const G = 0.11; // ankle height
  const sole = (x, y, pitch = 0, yaw = 0, ground = 0, lift = 0) => { const p = pitch * RAD, low = min(...[[0.175, -G], [-0.09, -G], [0.15, -0.09]].map(([a, b]) => -a * sin(p) + b * cos(p))); return { p: [x, y, ground + lift - low], r: [0, pitch, yaw] }; };
  const base = () => ({ hip: [0, 0, 0.475], hr: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0, 0], sq: 1, hR: [0.05, -0.235, 0.4], hL: [0.05, 0.235, 0.4], eR: [-0.7, -0.6, -0.2], eL: [-0.7, 0.6, -0.2], fR: sole(0, -0.09, 0, -14), fL: sole(0, 0.09, 0, 14), kR: [1, -0.25, 0], kL: [1, 0.25, 0], aim: [1, 0, 0], palmR: null, palmL: null, hair: 0, f: { mouth: 'smile', eyes: 'dot', brow: 0 } });
  const walk = (a, s, push) => { const p = base(), h = 0.17 * a, f = s > 0 ? 'fL' : 'fR', b = s > 0 ? 'fR' : 'fL'; p[f] = sole(h, s * 0.075, -16 * a, s * 6); p[b] = sole(-h, -s * 0.075, 30 * a, -s * 8); p.hip = [0, 0, 0.475 - 0.03 * a]; p.hr = [s * 2, 5, -s * 8 * a]; p.ch = [-s * 2, 5, s * 18 * a]; p.hd = [s * 3, -5, -s * 9 * a];
    const fw = s > 0 ? 'hR' : 'hL', bw = s > 0 ? 'hL' : 'hR'; p[fw] = [0.05 + 0.19 * a, -s * 0.2, 0.4 + 0.12 * a]; p[bw] = [0.03 - 0.2 * a, s * 0.25, 0.4 + 0.05 * a]; if (push) grips(p, 0.42); p.hair = 0.12 * a; return p; };
  const pass = (a, s, push) => { const p = base(), st = s > 0 ? 'fL' : 'fR', sw = s > 0 ? 'fR' : 'fL'; p[st] = sole(0, s * 0.07, 0, s * 6); p[sw] = sole(-0.02, -s * 0.085, 26 * a, 0, 0, 0.1 * a); p.hip = [0, s * 0.012, 0.478]; p.hr = [-s * 3, 4, 0]; p.ch = [s * 3, 3, 0]; p.hd = [0, -3, 0]; p.hR = [0.06, -0.24, 0.4]; p.hL = [0.06, 0.24, 0.4]; if (push) grips(p, 0.42); return p; };
  const grips = (p, dy = 0) => { p.hR = [grip[0], -grip[1] - dy, grip[2]]; p.hL = [grip[0], grip[1] - dy, grip[2]]; p.palmR = [1, 0, -0.25]; p.palmL = [1, 0, -0.25]; };
  const P = {
    stand: a => { const p = base(), s = 1 - a; p.hip = [0, 0, 0.475 - 0.02 * s]; p.ch = [0, -5 + 24 * s, 0]; p.hr = [0, 4 - 2 * s, 0]; p.hd = [0, 1 - 12 * s, 0]; if (s) { p.hR = lerp3(p.hR, [0.14, -0.17, 0.36], s); p.hL = lerp3(p.hL, [0.14, 0.17, 0.36], s); } p.f = { mouth: s > 0.5 ? 'flat' : 'smile', eyes: 'dot', brow: 0.15 }; return p; },
    ride: a => { const p = base(); p.hip = [seat[0] + 0.05 + 0.02 * a, 0, seat[2] + 0.07 - 0.012 * a]; p.hr = [0, 6 + 4 * a, 0]; p.ch = [0, 13 + 9 * a, 0]; p.hd = [0, -15 - 12 * a, 0]; p.sq = 1 - 0.04 * a; grips(p); p.eR = [-0.3, -0.8, -0.5]; p.eL = [-0.3, 0.8, -0.5]; p.fR = sole(footX, -0.105, 14, -10, floor); p.fL = sole(footX, 0.105, 14, 10, floor); p.kR = [1, -0.35, 0.5]; p.kL = [1, 0.35, 0.5]; p.hair = 0.55 + 0.25 * a; p.f = { mouth: 'smile', eyes: 'dot', brow: 0.1 }; return p; },
    lean: a => { const p = base(); p.hip = [seat[0] + 0.07 + 0.05 * a, 0, seat[2] + 0.085 + 0.04 * a]; p.hr = [0, 14 + 8 * a, 0]; p.ch = [0, 18 + 10 * a, 0]; p.hd = [0, -36 - 16 * a, 0]; p.sq = 1 + 0.03 * a; grips(p); p.eR = [-0.35, -1, 0.25]; p.eL = [-0.35, 1, 0.25]; p.fR = sole(footX - 0.02, -0.11, 22, -12, floor); p.fL = sole(footX - 0.02, 0.11, 22, 12, floor); p.kR = [1, -0.6, 0.3]; p.kL = [1, 0.6, 0.3]; p.hair = 0.9; p.f = { mouth: 'flat', eyes: 'dot', brow: -1 }; return p; },
    prod: a => { const p = base(); p.fL = sole(0.2, 0.09, 0, 8); p.fR = sole(-0.21, -0.1, 12 + 18 * a, -30); p.hip = [-0.07 + 0.15 * a, 0, 0.415 - 0.025 * a]; p.hr = [0, 2 + 10 * a, -14 + 10 * a]; p.ch = [0, -4 + 22 * a, -20 + 14 * a]; p.hd = [0, 2 - 24 * a, 30 - 20 * a]; p.sq = 0.98 + 0.05 * a; const x = -0.1 + 0.27 * a, z = 0.57 + 0.05 * a; p.hR = [x, -0.13, z]; p.hL = [x + 0.32, -0.12, z + 0.045]; p.aim = [1, 0, 0.13]; p.eR = [-1, -0.7, 0.2]; p.eL = [0, 0.9, -0.6]; p.palmR = [1, 0.25, 0]; p.palmL = [0.5, -1, 0.2]; p.hair = 0.15 * a; p.f = { mouth: a > 0.5 ? 'o' : 'flat', eyes: 'dot', brow: -0.6 }; return p; },
    honk: a => { const p = base(); p.fL = sole(0.1, 0.1, 0, 12); p.fR = sole(-0.12, -0.1, 24 * a, -14); p.hip = [0.02 + 0.05 * a, 0, 0.465 - 0.035 * a]; p.hr = [0, 6 + 10 * a, 6]; p.ch = [0, 6 + 24 * a, 14]; p.hd = [0, -6 - 24 * a, -14]; p.sq = 1 - 0.06 * a; p.hR = [0.42, -0.12, 0.93 - 0.035 * a]; p.eR = [-0.3, -0.8, 0.5 * a - 0.2]; p.palmR = [0.6, 0, -1]; p.hL = [-0.08 - 0.12 * a, 0.27, 0.46 + 0.1 * a]; p.hair = 0.2 * a; p.f = { mouth: a > 0.5 ? 'open' : 'flat', eyes: a > 0.5 ? 'shut' : 'dot', brow: -0.8 * a }; return p; },
    tie: a => { const p = base(); p.fL = sole(0.12, 0.11, 0, 14); p.fR = sole(-0.24, -0.1, 52, -8); p.hip = [-0.09 - 0.04 * a, 0, 0.3]; p.hr = [0, 12 - 8 * a, 0]; p.ch = [0, 22 - 24 * a, 0]; p.hd = [0, -10 + 4 * a, 0]; p.sq = 0.97 + 0.06 * a; p.hR = [0.26 - 0.04 * a, -0.035 - 0.19 * a, 0.46 + 0.05 * a]; p.hL = [0.26 - 0.04 * a, 0.035 + 0.19 * a, 0.46 + 0.05 * a]; p.eR = [-0.3, -1, 0]; p.eL = [-0.3, 1, 0]; p.kL = [1, 0.35, 0.5]; p.kR = [1, -0.2, -0.6]; p.palmR = [1, 0.7 - 1.4 * a, 0]; p.palmL = [1, -0.7 + 1.4 * a, 0]; p.f = { mouth: 'flat', eyes: a > 0.6 ? 'shut' : 'dot', brow: -0.5 }; return p; },
    wave: a => { const p = base(), t = a * 2 - 1; p.hip = [0, 0.03, 0.482]; p.hr = [-5, 0, 0]; p.ch = [-9 - 3 * t, -4, 0]; p.hd = [6 + 3 * t, -3, 0]; p.sq = 1.04; p.fR = sole(0, -0.1, 16, -14); p.fL = sole(0, 0.09, 6, 14); p.hR = [0.05, -0.53 + 0.11 * a, 1.13 + 0.13 * a]; p.eR = [0.1, -1, -0.7]; p.palmR = [0.1, -0.35 + 0.7 * a, 1]; p.hL = [0.03, 0.27, 0.47]; p.hair = 0.1; p.f = { mouth: 'open', eyes: 'happy', brow: 0.6 }; return p; },
    walkA: a => walk(a, 1), walkB: a => walk(a, -1), passA: a => pass(a, 1), passB: a => pass(a, -1),
    pushA: a => walk(a, 1, 1), pushB: a => walk(a, -1, 1), passPushA: a => pass(a, 1, 1), passPushB: a => pass(a, -1, 1),
  };
  function lerp3(a, b, t) { return a.map((v, i) => lerp(v, b[i], t)); }
  // two-bone solve; past full reach the bones stretch (StretchTo does the drawing)
  const joint = (a, b, L, hint) => { const d = sub(b, a), l = len(d), n = nor(d), h = nor(hint), up = nor(sub(h, mul(n, dot(h, n)))); const half = min(l / 2, L), k = Math.sqrt(max(0, L * L - half * half)); return add(add(a, mul(n, l / 2)), mul(up, k)); };
  // ---------- keys
  const curves = new Map(), rows = new Map(), lastQ = {};
  const put = (f, id, path, v, interp) => { const vec = Array.isArray(v), vals = vec ? v : [v];
    if (f == null) { if (path.startsWith('key_blocks')) id.key_blocks.get(path.split('"')[1]).value = v; else id[path] = v; return; }
    vals.forEach((x, i) => { const key = id.name + '|' + path + '|' + i; let fc = curves.get(key); if (!fc) { id.animation_data_create(); if (!id.animation_data.action) id.animation_data.action = D.actions.new(id.name + '_act'); const act = id.animation_data.action; fc = vec ? act.fcurve_ensure_for_datablock(id, path, { index: i }) : act.fcurve_ensure_for_datablock(id, path); curves.set(key, fc); }
      const k = fc.keyframe_points.insert(f, x); k.interpolation = interp || 'BEZIER'; k.handle_left_type = 'AUTO_CLAMPED'; k.handle_right_type = 'AUTO_CLAMPED'; fc.update(); }); };
  const setFace = (f, e) => { if (e.mouth) for (const m of mouths) for (const n of ['open', 'o', 'flat']) put(f, m.data.shape_keys, `key_blocks["${n}"].value`, e.mouth === n ? 1 : 0);
    if (e.eyes) for (const s of ['L', 'R']) { const d = e.eyes === 'dot' ? 1 : 0.001, h = e.eyes === 'happy' ? 1 : e.eyes === 'shut' ? -0.8 : 0.001; put(f, eyes[s], 'scale', [d, d, d], 'CONSTANT'); put(f, arcs[s], 'scale', [abs(h), abs(h), h], 'CONSTANT'); }
    if (e.brow != null) for (const s of ['L', 'R']) { put(f, brows[s], 'rotation_euler', [side[s] * (e.brow < 0 ? -e.brow * 24 : -e.brow * 10) * RAD, 0, 0]); put(f, brows[s], 'location', add(brows[s + 'loc'], [0, 0, e.brow < 0 ? 0.016 * e.brow : 0.02 * e.brow])); } };
  const apply = (f, p, lin) => { const R = a => a.map(v => v * RAD), hr = R(p.hr), ch = R(p.ch), w = 1 / Math.sqrt(p.sq), inBody = v => add(p.hip, rot(hr, [v[0] * w, v[1] * w, v[2] * p.sq]));
    put(f, body, 'location', p.hip); put(f, body, 'rotation_euler', hr); put(f, body, 'scale', [w, w, p.sq]); put(f, chest, 'rotation_euler', ch); put(f, head, 'rotation_euler', R(p.hd));
    for (const s of ['L', 'R']) { const y = side[s], sh = inBody(add([0, 0, 0.04], rot(ch, [0, y * 0.118, 0.265]))), hp = inBody([0, y * 0.078, 0]), h = p['h' + s], ft = p['f' + s];
      const el = joint(sh, h, ARM, p['e' + s]); put(f, J['hand' + s], 'location', h); put(f, J['elbow' + s], 'location', el); put(f, J['foot' + s], 'location', ft.p, lin); put(f, J['foot' + s], 'rotation_euler', R(ft.r)); put(f, J['knee' + s], 'location', joint(hp, ft.p, LEG, p['k' + s]));
      const quat = (ob, d) => { const q = K.Vector(nor(d)).to_track_quat('X', 'Z'); let v = [q.w, q.x, q.y, q.z]; const l = lastQ[ob.name]; if (l && l.reduce((t, x, i) => t + x * v[i], 0) < 0) v = v.map(x => -x); lastQ[ob.name] = v; put(f, ob, 'rotation_quaternion', v); };
      quat(J['palm' + s], p['palm' + s] || sub(h, el)); J['sock' + s].rotation_mode = 'QUATERNION'; quat(J['sock' + s], p.aim); }
    put(f, J.hair.data.shape_keys, 'key_blocks["blow"].value', max(p.hair, o.wind ?? 0)); setFace(f, p.f); };
  const steps = { walkA: ['walkB', 'passA'], walkB: ['walkA', 'passB'], pushA: ['pushB', 'passPushA'], pushB: ['pushA', 'passPushB'] };
  const between = (f0, f1) => { const a = rows.get(f0), b = rows.get(f1), s = a && b && steps[a[0]]; if (s && s[0] === b[0] && f1 - f0 >= 4 && f1 - f0 <= 40) { apply(Math.round((f0 + f1) / 2), P[s[1]]((a[1] + b[1]) / 2), 'LINEAR'); return true; } return false; };
  function pose(frame, name, amount = 1) { if (!P[name]) throw Error(`girl: no pose ${name}`); rows.set(frame, [name, amount]); apply(frame, P[name](amount), steps[name] ? 'LINEAR' : undefined); const fs = [...rows.keys()].sort((a, b) => a - b), i = fs.indexOf(frame); if (i > 0) between(fs[i - 1], frame); if (i < fs.length - 1) between(frame, fs[i + 1]); }
  const lookAt = (f, yaw, pitch) => { const y = clamp(yaw, -1.35, 1.35), q = clamp(pitch, -0.6, 0.95); put(f, lookE, 'rotation_euler', [0, -q, y]); for (const s of ['L', 'R']) put(f, eyes[s], 'location', onSkull(side[s] * 23 * RAD + clamp(y * 0.09, -0.06, 0.06), -9 * RAD + clamp(q * 0.12, -0.05, 0.07), 0.003)); };
  apply(null, P[o.pose || 'stand'](o.amount ?? 1)); if (o.look) lookAt(null, ...o.look); if (o.face) setFace(null, o.face);
  // always alive: breath, hair sway, blinks over the whole film
  for (let i = 0, f = -23; f < 1230; i++, f += 22) { const s = i % 2; put(f, breath, 'scale', s ? [1.012, 1.012, 1.018] : [1, 1, 0.996]); put(f + 5, J.hair.data.shape_keys, 'key_blocks["sway"].value', s ? 0.7 : -0.5); }
  let bf = 38; for (let i = 0; bf < 1200; i++) { for (const s of ['L', 'R']) { put(bf, eyes[s + 'b'], 'scale', [1, 1, 1]); put(bf + 2, eyes[s + 'b'], 'scale', [1, 1.15, 0.1]); put(bf + 3, eyes[s + 'b'], 'scale', [1, 1.15, 0.1]); put(bf + 6, eyes[s + 'b'], 'scale', [1, 1, 1]); } bf += 58 + (i * 37) % 41; }
  return { root, pose, look: (f, yaw = 0, pitch = 0) => lookAt(f, yaw, pitch), face: setFace, sockets: { handR: J.sockR, handL: J.sockL, head: skull }, STRIDE: 0.34, joints: J };
}
// preview only: many poses in one picture (opts.sheet = list of [pose, amount, yaw, pitch])
async function sheet(K, o) { const root = K.empty('girl_sheet'), L = o.sheet === true ? [['stand', 1], ['ride', 0], ['lean', 1], ['walkA', 1], ['prod', 0], ['prod', 1], ['honk', 1], ['tie', 0], ['tie', 1], ['wave', 0.5]] : o.sheet, C = o.cols || 5, dir = o.dir || [0.8, 0.6], gap = o.gap || 1.25;
  for (let i = 0; i < L.length; i++) { const [p, a, y, q] = L[i], g = await build(K, { ...o, sheet: null, pose: p, amount: a, look: y != null ? [y, q || 0] : null }); g.root.parent = root; const c = i % C, r = Math.floor(i / C); g.root.location = [c * gap * dir[0] , c * gap * dir[1], r * 1.95]; if ((p === 'ride' || p === 'lean') && o.scooter !== false) { const sc = await K.asset('scooter'); sc.root.parent = g.root; } if (o.turn) g.root.rotation_euler = [0, 0, o.turn[i % o.turn.length]]; }
  return { root }; }
