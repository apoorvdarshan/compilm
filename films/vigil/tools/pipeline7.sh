#!/bin/sh
# After v9: re-render the forge (new iron) and render the coda, then encode v10. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v10 coda 3169-3408 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v10/vigil_v10.blend" -P "$PWD/render.py" -- --range=3169-3408 --samples=16 --out=out/v10/frames --resume >> out/v10/render.log 2>&1
echo "RENDER v10 forge 1-804 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v10/vigil_v10.blend" -P "$PWD/render.py" -- --range=1-804 --samples=24 --out=out/v10/frames --resume >> out/v10/render.log 2>&1
if python3 tools/assemble.py v10 >> out/v10/finish.log 2>&1 && ./encode.sh v10 >> out/v10/finish.log 2>&1; then
  echo "FINISHED v10 $(date '+%H:%M') -> out/vigil_v10.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v10 $(date '+%H:%M') (see out/v10/finish.log)" >> out/pipeline.log
fi
