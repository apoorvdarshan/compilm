#!/bin/sh
# After v27: render the mark (its own scene, frames 1-96) and encode v28. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v28 the mark 1-96 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v28/mark_v28.blend" -P "$PWD/render.py" -- --range=1-96 --out=out/v28/mark --resume >> out/v28/render.log 2>&1
if python3 tools/assemble.py v28 >> out/v28/finish.log 2>&1 && ./encode.sh v28 >> out/v28/finish.log 2>&1; then
  echo "FINISHED v28 $(date '+%H:%M') -> out/vigil_v28.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v28 $(date '+%H:%M') (see out/v28/finish.log)" >> out/pipeline.log
fi
