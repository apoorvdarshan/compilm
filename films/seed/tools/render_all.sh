#!/bin/sh
# The whole film, detached: the second half first (while the first half is still being polished), then the first half,
# then the encode. Resumable: frames already rendered are skipped.
cd "$(dirname "$0")/.." || exit 1
echo "RENDER 865-2160 $(date '+%H:%M')" >> out/render.log
blender -b "$PWD/seed.blend" -P "$PWD/render.py" -- --range=865-2160 --out=out/frames --resume >> out/render_frames.log 2>&1
echo "RENDER 1-864 $(date '+%H:%M')" >> out/render.log
blender -b "$PWD/seed.blend" -P "$PWD/render.py" -- --range=1-864 --out=out/frames --resume >> out/render_frames.log 2>&1
n=$(ls out/frames | wc -l | tr -d ' ')
if [ "$n" -ge 2160 ] && ./encode.sh >> out/render.log 2>&1; then
  echo "FINISHED $(date '+%H:%M') -> out/seed.mp4 ($n frames)" >> out/render.log
else
  echo "INCOMPLETE $(date '+%H:%M') ($n frames)" >> out/render.log
fi
