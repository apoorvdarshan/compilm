#!/bin/sh
# After v7: render the launch (its own scene) and encode v8. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v8 launch 1-264 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v8/launch_v8.blend" -P "$PWD/render.py" -- --range=1-264 --out=out/v8/launch --resume >> out/v8/render.log 2>&1
if python3 tools/assemble.py v8 >> out/v8/finish.log 2>&1 && ./encode.sh v8 >> out/v8/finish.log 2>&1; then
  echo "FINISHED v8 $(date '+%H:%M') -> out/vigil_v8.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v8 $(date '+%H:%M') (see out/v8/finish.log)" >> out/pipeline.log
fi
