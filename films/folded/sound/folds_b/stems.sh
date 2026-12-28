#!/bin/zsh
# folds only, on the frames mix_a and ambience use (s08 line across 470, sea 488, hills 512, commuters, wrist, face, room ...)
cd "$(dirname $0)"; P(){ uv run -q --with numpy --with scipy python family.py place "$@" }
P stem_film.wav 1062 breath_packet@36  1a@147 2a@154  unfold_4_a@188 unfold_4_b@216 \
  draw_sky@470 land_8_building@488 7a@512:+1 \
  5a@540:-5~-.6 5b@549:-4~.5 5c@558:-3~-.3 5d@567:-2~.35 5e@576:-1~-.12 5f@592:+1 \
  4b@604:-1~-.25 3b@614~.3 4c@624 land_5_body@638 \
  draw_wrist@702 land_4_sheet@706:-8 \
  draw_face@762 \
  8a@802 8b@820 7a@834 6a@846:+1 5c@856:+2 4a@864:+3 3a@870:+4 2a@875:+5 1a@880:+9 \
  1b@918 2c@1012 land_6_wall@1048:-3
# s13 the way the family itself would time it: every wait is the last one divided by sqrt 2, eight sizes, 96 frames
P stem_s13_halving.wav 96 8a@22 7a@43.2 6a@58.2:+1 5a@68.8:+2 4a@76.3:+3 3a@81.6:+4 2a@85.4:+5 1a@88:+5
# all eight, small to large, one a second: for judging the family
P ladder.wav 216 1a@12 2a@36 3a@60 4a@84 5a@108 6a@132 7a@156 8a@180
