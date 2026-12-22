# paddy_set
- `await K.asset('paddy_set', {})` already loads sky, water, distance, all rice fields and the pine: shots add none of those.
- Open mirror x -9..9, y 2.6..24. Kept clear for actors: road |x| < 3 and the water in front of the moon.
- Where things are: bus stop with lantern (-8.3, 2.75), orange road mirror (-5.35, 2), egret (-5.4, 15), shrine and pine (-9.4, 29.5),
  first pole (11.8, 2.2), more poles from (7.6, 25.6) to the horizon, sluice gate (10.6, 2.75). Red spider lilies on both banks;
  none on the near bank for x 3.6..8.4, where s08 looks across the road from knee height.
- Leave pieces out: `{bus:false, egret:false, nest:false, distance:false}`. Hide later: `set.nest.hide_render = true` (mud lip round the moon,
  sides and back only), `set.flora`, `set.poles` are objects too. `set.bus`, `set.egret`, `set.shrine` are empties.
- Moves by itself on frames 1-582: grass and lilies in the wind, lantern swing, egret dips, five red dragonflies.
- Ready-made: everything but sky and water is loaded from `data/paddy_set_std.blend` (other opts get their own file, `_noegret` and so on). git ignores
  these files. A missing or outdated one is made again in JavaScript and saved by the next render that needs it, with an `(info) paddy_set` line.
- The key covers every byte of `paddy_set.js`, `rice.js`, `trees.js`, `distance.js`, `kit.js`, `story.js`, `picks.js`, `data/wind.json` and
  `data/wind.bin`, plus the opts above. `shot`, `preview` and `dusk` change nothing in the file. An asset added to `make()` must be added to `BAKED`.
- Bake and self-check: `MOON_DIRECTOR=1 tools/bk asset paddy_set --opts '{"bake":true,"tag":"x","pct":40}' --views front --pct 5`. It compares all
  objects, five moments of motion and the train, birds and gust handles, and leaves `look/paddy_set/bake_x_made_*.png` and `bake_x_loaded_*.png`.
  Add `"dusk":0.5` to compare at another hour. The file is saved unpacked (30 MB) because unpacking took half the loading time.
- `{fresh:true}` skips the file and always builds in JavaScript.
