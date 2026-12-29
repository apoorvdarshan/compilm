#!/bin/zsh
# go.sh outdir frames : render stills, then two sheets
cd /Users/apoorvdarshan/compilm/.wt/folded/films/folded/shots/s01/b
uv run -q --with numpy --with opencv-python-headless python render.py - ${3} --frames $2 --png $1 && uv run -q --with pillow python sheet.py $1 ${1}_a.jpg 6 330 && uv run -q --with pillow python sheet.py $1 ${1}_b.jpg 4 500 ${4:-200,700,880,1210}
echo done
