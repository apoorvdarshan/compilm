#!/bin/sh
# After v14: render the fallen (main scene) and encode v15. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v15 fallen 2809-2928 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v15/vigil_v15.blend" -P "$PWD/render.py" -- --range=2809-2928 --samples=16 --out=out/v15/frames --resume >> out/v15/render.log 2>&1
if python3 tools/assemble.py v15 >> out/v15/finish.log 2>&1 && ./encode.sh v15 >> out/v15/finish.log 2>&1; then
  echo "FINISHED v15 $(date '+%H:%M') -> out/vigil_v15.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v15 $(date '+%H:%M') (see out/v15/finish.log)" >> out/pipeline.log
fi
