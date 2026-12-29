#!/bin/zsh
# build the picks, then draw them: see.sh TAG  -> raw/p_TAG_1.png raw/p_TAG_2.png
cd ${0:h}
uv run --offline --with numpy --with scipy --with soundfile --no-project python build.py 2>&1 | tail -30 || exit 1
z(){ uv run --offline --with numpy --with librosa --with pillow python zoom.py "$@" 2>/dev/null }
z raw/p_$1_1.png pick_breath_curious.wav:0:0.92 pick_breath_held.wav:0:1.12 pick_breath_sharp.wav:0:0.42 pick_eh.wav:0:0.97
z raw/p_$1_2.png pick_breath_shaking.wav:0:2.52 pick_breath_crying.wav:0:2.48 pick_breath_last.wav:0:1.844
