#!/bin/sh
# After v26: render the re-lit step (main scene, 1278-1416) and the sunset (prologue scene, 517-612), then encode v27. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v27 the step re-lit 1278-1416 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v27/vigil_v27.blend" -P "$PWD/render.py" -- --range=1278-1416 --samples=16 --out=out/v27/frames --resume >> out/v27/render.log 2>&1
echo "RENDER v27 the sunset 517-612 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v27/prologue_v27.blend" -P "$PWD/render.py" -- --range=517-612 --out=out/v27/prologue --resume >> out/v27/render.log 2>&1
if python3 tools/assemble.py v27 >> out/v27/finish.log 2>&1 && ./encode.sh v27 >> out/v27/finish.log 2>&1; then
  echo "FINISHED v27 $(date '+%H:%M') -> out/vigil_v27.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v27 $(date '+%H:%M') (see out/v27/finish.log)" >> out/pipeline.log
fi
