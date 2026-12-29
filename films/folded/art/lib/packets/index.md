# Packets: 40 folded people

Clear background, 1024 x 1024 RGBA, one scale, centred, all standing on the line **y = 968** (tie ends may hang a little lower).
Same camera (front, slightly above) and same light (low sun from the upper left) as `art/bg_shelf_packets.png`.
Look at `sheet.jpg` for all 40 and `eyes_sheet.jpg` for the twelve with eyes. Tags are blank; `packets.py` can write on them.

## Ready-made shelf (for s15)
- `shelf_full_shut.png`, `shelf_full_half.png`, `shelf_full_open.png`: every pigeonhole filled, 2304 x 4096, same frame as
  `bg_shelf_packets.png` at twice the size, the right man on the poster. The three differ only inside the 12 eye boxes.
- `shelf_full_eyes.json`: box of each eye in those plates (left, top, right, bottom). Copy one box from half, then open, to wake one eye.
- `example_wake.py` does exactly that, `example_wake.mp4` is the result (72 frames, silent).
- `shelf_empty.png` (1152 x 2048), `shelf_cells.json` (inside of each pigeonhole), `shelf_ivy_mask.png` (ivy hangs in front).
- On a phone an eye here is small. Frame closer than the full plate, or put a big packet (1024 px) in front.

## With an eye in the slit (01-12)
`NN_name_open.png`, `NN_name_half.png`, `NN_name_shut.png`. Only the eye differs: every other pixel is identical, so cut straight between
them. Blink or wake on twos: shut, half, open (2 frames each), then hold.

| file | who |
|---|---|
| 01_missing_man | mustard check coat, green tie, round spectacles, grey iris, folded slightly wrong |
| 02_old_lady | commuter: plum cardigan, flowered blouse, brown skirt |
| 03_office_worker | commuter: tweed suit, striped tie |
| 04_green_dress | commuter: green flowered dress |
| 05_postman | commuter: navy uniform, red mail-bag strap |
| 06_rice_farmer | commuter: straw-coloured shirt, towel, straw rope |
| 07_cook | commuter: cook's whites, apron strings |
| 08_bride | white crane kimono, scarlet and gold cord |
| 09_fisherman | yellow oilskin, net cord, float |
| 10_singer | green velvet, lace, long glove, pearls |
| 11_station_master | black uniform, gold braid, whistle |
| 12_bathhouse_lady | morning-glory cotton, pink towel, orange sash |

## Without an eye (13-40), `NN_name.png`
13_nurse, 14_carpenter, 15_painter, 16_dressmaker, 17_inn_hostess, 18_sumo_wrestler, 19_ballet_dancer, 20_band_leader,
21_mountaineer, 22_pearl_diver, 23_baseball_player, 24_beekeeper, 25_professor, 26_motorcyclist, 27_widow, 28_holiday_maker,
29_farmers_wife, 30_sailor, 31_doctor, 32_mechanic, 33_pilot, 34_fortune_teller, 35_harlequin, 36_hotel_porter,
37_grandfather, 38_swimmer, 39_kendo_fencer, 40_sleeper

## Code: `packets.py` (numpy, opencv)
- `load(8, "shut", text=True, turn=0)`: a packet; `text` writes "don't unfold me." on its tag in the film's handwriting (`tag_text.png`,
  lifted from `art/packet_navy.png`); `turn` recolours the cloth, tag kept (not for eye packets: the skin would turn too).
- `put(frame, im, x, floor, width, light)`: places it with a hard violet shadow, sub-pixel.
- `shelf(frame, order, eyes, text, light, scale)`: fills `shelf_empty.png`. Slow, so render once and keep the plate.

`packets.json` holds each packet's box, tag corners and eye box. Rebuild from `raw/` (not in git): `build.py`, `build_extras.py`,
`build_shelf.py`, `example_wake.py`, in that order.
