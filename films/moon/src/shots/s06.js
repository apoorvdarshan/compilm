// s06 (313-408): the moon heaves itself over, flops on its back, grumbles, and tucks itself in with the pond.
const TAU = Math.PI * 2;
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const deg = d => d * Math.PI / 180;

export async function build(K) {
  const { fr, CUES } = K.story;
  const A = 307, Z = 414, R0 = fr(CUES.roll_start), R1 = fr(CUES.roll_end), B = fr(CUES.blanket); // 318, 356, 371
  const FLOP = R1 - 8; // body slaps the water just before the roll has settled
  K.key(K.scene(), '["dusk"]', [[A, 0.18], [Z, 0.24]], 'LINEAR'); K.key(K.scene(), '["glow"]', [[A, 0.35], [Z, 0.38]], 'LINEAR');
  await K.asset('paddy_set', {});

  // ---- moon: anticipation (sinks deeper into its cheek), heave, overshoot, settle, snuggle
  const moon = await K.asset('moon', { bubble: false }), m = moon.root; m.rotation_mode = 'XYZ';
  K.key(m, 'location', [[A, [1.3, 9, 1.7]], [R0 - 1, [1.3, 9, 1.7]], [R0 + 7, [1.62, 9.1, 1.52]], [R0 + 19, [0.75, 9, 2.45]], [FLOP, [-0.35, 8.9, 1.42]], [R1, [-0.12, 8.95, 1.86]], [R1 + 7, [0, 9, 1.66]],
    [B - 3, [0, 9, 1.72]], [B + 7, [0, 9.05, 1.58]], [B + 13, [0, 9, 1.7]], [B + 22, [0, 9, 1.64]], [Z, [0, 9, 1.72]]]);
  K.key(m, 'rotation_euler', [[A, [0, deg(75), 0]], [R0 - 1, [0, deg(74), 0]], [R0 + 7, [deg(6), deg(86), 0]], [R0 + 19, [deg(-6), deg(34), 0]], [FLOP, [deg(-34), deg(-13), 0]], [R1, [deg(-20), deg(7), 0]], [R1 + 7, [deg(-26), deg(-3), 0]],
    [B - 3, [deg(-25), deg(2), 0]], [B + 6, [deg(-20), deg(-5), 0]], [B + 13, [deg(-26), deg(5), 0]], [B + 20, [deg(-24), deg(-4), 0]], [B + 27, [deg(-26), deg(3), 0]], [Z, [deg(-25), deg(4), 0]]]);
  if (moon.squash) for (const [f, z] of [[A, 0.97], [R0 - 1, 1], [R0 + 7, 0.86], [R0 + 19, 1.1], [FLOP + 1, 0.8], [R1 + 1, 1.08], [R1 + 7, 0.97], [B - 3, 1], [B + 6, 0.94], [B + 13, 1.03], [B + 22, 0.98], [Z, 1.02]]) moon.squash(f, z);
  const F = (f, v) => moon.face && moon.face(f, { lidL: 1, lidR: 1, mouth: 0.1, smile: 0, puff: 0.2, brow: 0, blush: 0.6, ...v });
  F(A, { mouth: 0.25, smile: 0.1 }); F(R0, { mouth: 0.1, brow: -0.4 }); F(R0 + 7, { mouth: 0, brow: -1, smile: -0.8, puff: 0.9 }); F(R0 + 19, { mouth: 0.35, brow: -0.8, smile: -0.7, puff: 0.5 });
  F(FLOP, { mouth: 0.6, brow: 0.6, smile: -0.2 }); F(FLOP + 5, { mouth: 0, brow: -1, smile: -1, puff: 1 }); // grumble
  F(R1 + 4, { mouth: 0.2, brow: -1, smile: -1, puff: 0.6 }); F(R1 + 7, { mouth: 0.05, brow: -1, smile: -1, puff: 1 }); F(R1 + 10, { mouth: 0.22, brow: -0.9, smile: -0.9, puff: 0.6 });
  F(B - 1, { mouth: 0, brow: -0.7, smile: -0.7, puff: 0.9 }); F(B + 8, { mouth: 0, brow: 0.2, smile: 0.5, puff: 0.6, blush: 0.9 }); F(B + 16, { mouth: 0.05, brow: 0.4, smile: 1, puff: 0.5, blush: 1 });
  F(B + 26, { mouth: 0.12, brow: 0.2, smile: 0.8, puff: 0.2, blush: 1 }); F(Z, { mouth: 0.04, brow: 0.2, smile: 0.9, puff: 0.6, blush: 1 });

  // ---- the blanket: two greedy tugs, then a hitch higher
  const bl = await K.asset('blanket', {}, { location: [0, 9, 0] });
  if (bl.pull) for (const [f, v] of [[A, 0], [B - 8, 0], [B - 1, 0.45], [B + 3, 0.4], [B + 10, 0.92], [B + 14, 0.86], [B + 20, 1], [Z, 1]]) bl.pull(f, v);

  // ---- girl in the near corner, for scale and reaction
  const girl = await K.asset('girl', {}), g = girl.root, gx = -0.86;
  K.key(g, 'location', [[A, [gx, 0.7, 0.5]], [R0 + 8, [gx, 0.7, 0.5]], [R0 + 13, [gx - 0.05, 0.45, 0.78]], [R0 + 18, [gx - 0.08, 0.2, 0.5]], [FLOP + 2, [gx - 0.08, 0.2, 0.5]], [FLOP + 6, [gx - 0.12, 0, 0.72]], [FLOP + 11, [gx - 0.15, -0.15, 0.5]], [Z, [gx - 0.15, -0.15, 0.5]]]);
  K.key(g, 'rotation_euler', [[A, [0, 0, deg(82)]], [Z, [0, 0, deg(78)]]]);
  if (girl.pose) { girl.pose(A, 'prod', 1); girl.pose(R0 + 4, 'prod', 1); girl.pose(R0 + 12, 'stand', 1); girl.pose(Z, 'stand', 1); }
  if (girl.look) for (const [f, y, p] of [[A, 0, 0.2], [R0 + 8, -0.1, 0.35], [FLOP, 0.1, 0.2], [B, 0.05, 0.1], [B + 16, 0.25, 0.1], [Z, 0.25, 0.12]]) girl.look(f, y, p);

  // ---- splash: fat cel droplets and foam rings where it lands
  const drop = K.toon(['#F4FBFF', '#8FC4F0'], { name: 's06_drop', rim: 0.6, rimColor: '#FFD0C0', nightTint: 0.2 });
  const burst = (tag, n, f0, c, vh, vz, s0) => { for (let i = 0; i < n; i++) {
    const a = deg(180 + 180 * (i + 0.5) / n + 14 * (rnd(i + n) - 0.5)), h = vh * (0.55 + 0.7 * rnd(i * 3 + n)), v = vz * (0.6 + 0.6 * rnd(i * 5 + 1)), s = s0 * (0.5 + 0.9 * rnd(i * 7 + 2));
    const ob = K.sphere(`s06_${tag}_${i}`, 1, drop, null, 14, 9), t1 = 2 * v / 9.8 * 24, rows = [], sc = [], N = 7;
    for (let k = 0; k <= N; k++) { const u = k / N, t = u * t1 / 24, w = s * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.86)) ** 0.6, st = 1 + 0.5 * Math.abs(1 - 2 * u);
      rows.push([f0 + u * t1, [c[0] + Math.cos(a) * (2.5 + h * t), c[1] + Math.sin(a) * (2.2 + h * t), 0.05 + v * t - 4.9 * t * t]]); sc.push([f0 + u * t1, [w / st ** 0.5, w / st ** 0.5, w * st]]); }
    K.key(ob, 'location', rows, 'LINEAR'); K.key(ob, 'scale', [[f0 - 1, [0, 0, 0]], ...sc, [f0 + t1 + 1, [0, 0, 0]]], 'LINEAR'); } };
  burst('heave', 9, R0 + 6, [1.4, 9, 0], 1.2, 4.2, 0.13); burst('flop', 24, FLOP - 1, [-0.2, 9, 0], 2.6, 7.6, 0.24);
  const foam = K.glowMat('#FFF6F0', 1, 's06_foam');
  const ring = (i, f0, c, r0, r1, len, w) => { const v = [], q = [], n = 96; for (let j = 0; j < n; j++) { const a = TAU * j / n, k = 1 + 0.02 * Math.sin(a * 5 + i * 2), th = w * (0.6 + 0.4 * Math.sin(a * 3 + i)); v.push([Math.cos(a) * k, Math.sin(a) * k, 0], [Math.cos(a) * (k - th), Math.sin(a) * (k - th), 0]); }
    for (let j = 0; j < n; j++) { const b = (j + 1) % n; q.push([2 * j, 2 * b, 2 * b + 1, 2 * j + 1]); } const ob = K.mesh(`s06_ring_${i}`, v, q, foam); ob.location = [c[0], c[1], 0.03 + 0.004 * i];
    K.key(ob, 'scale', [[f0 - 1, [0, 0, 0]], [f0, [r0, r0, 1]], [f0 + len * 0.45, [r0 + (r1 - r0) * 0.7, r0 + (r1 - r0) * 0.7, 1]], [f0 + len, [r1, r1, 1]], [f0 + len + 1, [0, 0, 0]]], 'LINEAR'); };
  ring(0, R0 + 6, [1.4, 9], 2.6, 4.6, 22, 0.02); ring(1, FLOP, [-0.2, 9], 2.7, 6.2, 26, 0.045); ring(2, FLOP + 7, [-0.1, 9], 2.7, 5.6, 26, 0.028); ring(3, B + 9, [0, 9], 2.8, 4.8, 26, 0.02);

  // ---- camera: over her shoulder, a jolt on the flop, then push in past her to the tucked-in face
  K.cameraMove([[A, [0.35, -7.6, 3.0], [0.1, 9, 2.0], 40], [R0 + 19, [0.3, -7.0, 3.1], [0.1, 9, 2.0], 40], [FLOP, [0.28, -6.7, 3.15], [0.05, 9, 1.95], 40], [FLOP + 2, [0.28, -6.6, 3.0], [0.05, 9, 2.2], 40], [FLOP + 5, [0.27, -6.45, 3.25], [0.03, 9, 1.85], 40],
    [FLOP + 9, [0.26, -6.2, 3.25], [0.02, 9, 1.95], 40], [B + 6, [0.12, -3.6, 3.8], [0, 9, 1.8], 38], [B + 20, [0.05, -2.9, 3.95], [0, 9, 1.75], 38], [Z, [0, -2.5, 4.05], [0, 9, 1.75], 38]]);
}
