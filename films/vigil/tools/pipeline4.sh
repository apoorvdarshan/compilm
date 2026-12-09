#!/bin/sh
# After v6: render v7's last wide (the line arriving) and encode v7. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v7 last wide 3039-3168 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v7/vigil_v7.blend" -P "$PWD/render.py" -- --range=3039-3168 --samples=16 --out=out/v7/frames --resume >> out/v7/render.log 2>&1
if python3 tools/assemble.py v7 >> out/v7/finish.log 2>&1 && ./encode.sh v7 >> out/v7/finish.log 2>&1; then
  echo "FINISHED v7 $(date '+%H:%M') -> out/vigil_v7.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v7 $(date '+%H:%M') (see out/v7/finish.log)" >> out/pipeline.log
fi
