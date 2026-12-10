#!/bin/sh
# The whole film at full quality, detached and resumable (frames already rendered are skipped), then the encode.
#   python3 tools/detach.py out/render.pid /bin/sh tools/render_all.sh
cd "$(dirname "$0")/.." || exit 1
echo "RENDER 1-2064 $(date '+%H:%M')" >> out/render.log
blender -b "$PWD/satellite.blend" -P "$PWD/render.py" -- --range=1-2064 --out=out/frames --resume >> out/render_frames.log 2>&1
n=$(ls out/frames | wc -l | tr -d ' ')
if [ "$n" -ge 2064 ] && ./encode.sh >> out/render.log 2>&1; then
  echo "FINISHED $(date '+%H:%M') -> out/satellite.mp4 ($n frames)" >> out/render.log
else
  echo "INCOMPLETE $(date '+%H:%M') ($n frames)" >> out/render.log
fi
