#!/bin/sh
# After v25: render the re-lit hatch (main scene, 1167-1277) and the horde's third shot (horde scene, 169-264), then encode v26. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v26 the hatch re-lit 1167-1277 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v26/vigil_v26.blend" -P "$PWD/render.py" -- --range=1167-1277 --samples=16 --out=out/v26/frames --resume >> out/v26/render.log 2>&1
echo "RENDER v26 under the horde 169-264 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v26/horde_v26.blend" -P "$PWD/render.py" -- --range=169-264 --out=out/v26/horde --resume >> out/v26/render.log 2>&1
if python3 tools/assemble.py v26 >> out/v26/finish.log 2>&1 && ./encode.sh v26 >> out/v26/finish.log 2>&1; then
  echo "FINISHED v26 $(date '+%H:%M') -> out/vigil_v26.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v26 $(date '+%H:%M') (see out/v26/finish.log)" >> out/pipeline.log
fi
