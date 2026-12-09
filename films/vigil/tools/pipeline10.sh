#!/bin/sh
# After v12: render the cabin (its own scene) and the descent in fire (main scene), then encode v13. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v13 cabin 1-72 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v13/cabin_v13.blend" -P "$PWD/render.py" -- --range=1-72 --out=out/v13/cabin --resume >> out/v13/render.log 2>&1
echo "RENDER v13 descent 925-1109 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v13/vigil_v13.blend" -P "$PWD/render.py" -- --range=925-1109 --samples=16 --out=out/v13/frames --resume >> out/v13/render.log 2>&1
if python3 tools/assemble.py v13 >> out/v13/finish.log 2>&1 && ./encode.sh v13 >> out/v13/finish.log 2>&1; then
  echo "FINISHED v13 $(date '+%H:%M') -> out/vigil_v13.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v13 $(date '+%H:%M') (see out/v13/finish.log)" >> out/pipeline.log
fi
