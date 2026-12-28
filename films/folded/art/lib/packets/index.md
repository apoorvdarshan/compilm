# Packets: 40 folded people

Clear background, 1024 x 1024 RGBA, one scale, centred, all standing on the line **y = 968** (tie ends may hang a little lower).
Same camera (front, slightly above) and same light (low sun from the upper left) as `art/bg_shelf_packets.png`.
Look at `sheet.jpg` for all 40 and `eyes_sheet.jpg` for the twelve with eyes.

## With an eye in the slit (01-12)
`NN_name_open.png`, `NN_name_half.png`, `NN_name_shut.png`. Only the eye differs: every other pixel is identical, so cut straight between
them. Blink or wake on twos: shut, half, open (2 frames each), then hold.

| file | who |
|---|---|
| 01_missing_man | mustard check coat, green tie, round spectacles, folded slightly wrong |
| 02_old_lady | front commuter of `bg_platform.png`: plum cardigan, flowered blouse, brown skirt |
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

`packets.json` holds each packet's box, tag corners and eye box. `build.py` cuts the sheets in `raw/` again.
