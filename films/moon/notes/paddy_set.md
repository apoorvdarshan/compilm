# paddy_set
- `await K.asset('paddy_set', {})` already loads sky, water, distance, all rice fields and the pine: shots add none of those.
- Open mirror x -9..9, y 2.6..24. Kept clear for actors: road |x| < 3 and the water in front of the moon.
- Where things are: bus stop with lantern (-8.3, 2.75), orange road mirror (-5.35, 2), egret (-5.4, 15), shrine and pine (-9.4, 29.5),
  first pole (11.8, 2.2), more poles from (7.6, 25.6) to the horizon, sluice gate (10.6, 2.75). Red spider lilies on both banks;
  none on the near bank for x 3.6..8.4, where s08 looks across the road from knee height.
- Leave pieces out: `{bus:false, egret:false, nest:false, distance:false}`. Hide later: `set.nest.hide_render = true` (mud lip round the moon,
  sides and back only), `set.flora`, `set.poles` are objects too. `set.bus`, `set.egret`, `set.shrine` are empties.
- Moves by itself on frames 1-582: grass and lilies in the wind, lantern swing, egret dips, five red dragonflies.
