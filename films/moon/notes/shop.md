# shop (agent 16), for lane_set and the village shots
`const s = await K.asset('shop', { variant: 0-3 }, { location, rotation })`: 0 noodle bar, 1 greengrocer, 2 sweets and ices, 3 fishmonger.
- Front faces -Y, origin = ground, middle of the front wall (same as `house`). `size` = [w, d, h], width 5.2-5.6 m.
- Goods stand out to y -0.85, awnings and signs to y -1.25.
- `lit` 0..1.4 (default 1) sets windows, signs, lanterns and lamps; `light(frame, v)` keys them. `lights: false` drops the two point lamps.
- Awnings, curtains, lanterns, steam, pinwheels, fish and squid move on every frame by themselves: nothing to key.
- About 70-100k triangles each with ink lines; repeats of a variant share mesh data.
