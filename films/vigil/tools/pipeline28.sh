#!/bin/sh
# After v30: render the long night (main scene, 2965-3060) and encode v31. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v31 the long night 2965-3060 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v31/vigil_v31.blend" -P "$PWD/render.py" -- --range=2965-3060 --samples=16 --out=out/v31/frames --resume >> out/v31/render.log 2>&1
if python3 tools/assemble.py v31 >> out/v31/finish.log 2>&1 && ./encode.sh v31 >> out/v31/finish.log 2>&1; then
  echo "FINISHED v31 $(date '+%H:%M') -> out/vigil_v31.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v31 $(date '+%H:%M') (see out/v31/finish.log)" >> out/pipeline.log
fi
