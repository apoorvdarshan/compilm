#!/bin/zsh
# render, measure, classify. usage: src/all.sh TAG   (from sound/end)
cd "$(dirname $0)/.." ; R=(uv run --with numpy --with scipy --with opencv-python-headless python)
$R src/end.py && $R src/check.py $1 && $R src/seam.py seam_$1 && for k in 1 2 3 4 5; do echo "### $k"; ./look/ear -w 1 -n 4 look/strip_$k.wav | tail -n +2; done
./look/ear -w 0.8 -n 4 stems/1_held_breath/breath.wav; echo DONE
