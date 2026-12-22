house (src/assets/house.js), for lane_set / hill_set / distance:
- Front faces -Y, origin = ground, middle of the FRONT WALL; body runs back to +Y. Eaves/balconies stick out up to 1.1 m in front.
- Lane: left row location [-3.6, y, 0] rotation [0,0,+PI/2]; right row [3.6, y, 0] rotation [0,0,-PI/2]. Widths 5.4-7.2 m (`size` = [w,d,h]), so step about 7.4 m.
- opts {variant 0-5, lit 0..1, lamp true, keys [[frame, 0..1], ..]}. No `lit` = windows follow global glow (0.35 = about half on). `light(frame, v)` keys one house's windows; use it for the lamp wave.
- Repeats of a variant share mesh data; `variant` 6+ wraps.
