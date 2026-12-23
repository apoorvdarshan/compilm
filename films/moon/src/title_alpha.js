// the title alone on a clear background: out/cover/title_<layout>.png (stack: 3 lines, wide: 2 lines)
await ba.session.reset({ width: 1600, height: 1600, fps: 24 }); const { K } = await import('./kit.js'); K.setup(); const s = K.scene(), images = [];
for (const layout of params.layouts) {
  const t = await K.asset('title', { layout }); K.camera([0, -13.5, 0], [0, 0, 0], 60); s.render.film_transparent = true; s.world && (s.world.use_nodes = s.world.use_nodes); C.view_layer.update();
  const p = `${params.out}/title_${layout}.png`; await ba.render.frame({ path: p, percentage: 100, samples: 48 }); images.push([p, t.size, Array.from(D.objects).length]); for (const o of Array.from(D.objects)) if (o.type !== 'CAMERA') D.objects.remove(o);
}
return { images, problems: K.problems };
