// Key art from the climb (s12) with its own framing. params: frame, w, h, zoom (lens factor), sx, sy (lens shift), out, pct
await ba.session.reset({ width: 1080, height: 1920, fps: 24 }); const { K } = await import('./kit.js'); Object.assign((await import('./picks.js')).PICKS, {}); K.setup(); const m = await import(`./shots/${params.shot || 's12'}.js`); await m.build(K);
const s = K.scene(), images = [];
for (const v of params.views) { s.frame_set(v.frame); const cam = s.camera, d = cam.data; if (d.animation_data) d.animation_data_clear(); const L = v.lens; s.render.resolution_x = v.w; s.render.resolution_y = v.h; d.sensor_fit = 'VERTICAL'; d.lens = L; d.shift_x = v.sx; d.shift_y = v.sy; C.view_layer.update();
  await ba.render.frame({ path: v.out, frame: v.frame, percentage: v.pct || 40, samples: v.samples || 10 }); images.push(v.out); }
return { images, lens: s.camera.data.lens, problems: K.problems };
