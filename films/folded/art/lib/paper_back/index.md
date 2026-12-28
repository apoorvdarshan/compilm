# paper_back: the plain back of folded things

Warm cream paper with the ink of the front bleeding through. First glance: a blank sheet. Second glance: you know what is on
the other side. RGB, 1152x2048, flat even light, no crease, no shadow, no text.

| file | back of | lies exactly behind |
|---|---|---|
| `town_back.png` | sky, sea, town, train (s08) | `art/bg_town.png` |
| `room_back.png` | the office (s13); she is a stain without a face, the poster is blank | `art/bg_office_wide.png` |
| `platform_back.png` | the platform and commuters (s09); the station sign is blank | `art/bg_platform.png` |
| `man_back.png` | the flat man (s04, s07, s10), RGBA cut-out, his creases included | `art/man_flat.png` |
| `sky_back.png` | only sky, full height, for big sky panels (s08) | nothing: its own clouds, any crop |
| `skin_back.png` | her skin (s11, s12) | any crop |
| `cloth_check_back.png` | his coat; bands straight to 3 px over the plate | any crop |
| `cloth_navy_back.png` | her uniform | any crop |
| `plain_back.png` | anything; also good under a fold | any crop |

See them all in `sheet.jpg`. Ghosts sit within about 1 px of their fronts (median), 2 px in most places; the man up to 4 px in a few.

## Registration: do not flip
Pixel (x, y) of a back is directly behind pixel (x, y) of its front. Use the same coordinates for both sides of a panel; turning
it 180 degrees mirrors it by itself. `art/lib/crease/fold.py` works this way, so:

    from fold import Paper                                                    # art/lib/crease
    town, back = cv2.imread("art/bg_town.png"), cv2.imread("art/lib/paper_back/town_back.png")
    p = Paper(town, back, under=...).fold((0, 846), (1152, 846), "below")

Only when a whole back is shown as a flat still, with nothing turning it, flip it once: `back[:, ::-1]`.
For the man, use the alpha of `man_back.png` for the front too, then both sides share one outline.

## The back of any other picture
    uv run --with numpy --with opencv-python-headless python art/lib/paper_back/back.py shots/s11/b/key.png shots/s11/b/key_back.png --paper skin

or `from back import make_back` (RGB or RGBA in, same size out; takes well under a second). `--ink`, `--stain`, `--strength` set how
much comes through, `--weave 1` presses in a cloth imprint, `blank=[(x0, y0, x1, y1)]` (0-1) keeps words and faces off.
Same picture and seed give the same pixels, so make ONE back per plate and move it; never one per frame.

## Light
The paper is bright (luma about 200-220). Let the fold code shade it, or multiply by RGB (0.86, 0.72, 0.60) for low sun and
(0.62, 0.48, 0.66) for violet shade, before it fills more than a third of the frame.

`folds.jpg` shows the plates on real folds. `build.py` rebuilds them from `raw/`.
