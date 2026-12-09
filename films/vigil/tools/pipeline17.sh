#!/bin/sh
# After v19: render the fleet (the prologue's fleet shot again, and the wide of the armada), then encode v20. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v20 the fleet 121-324 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v20/prologue_v20.blend" -P "$PWD/render.py" -- --range=121-324 --out=out/v20/prologue --resume >> out/v20/render.log 2>&1
if python3 tools/assemble.py v20 >> out/v20/finish.log 2>&1 && ./encode.sh v20 >> out/v20/finish.log 2>&1; then
  echo "FINISHED v20 $(date '+%H:%M') -> out/vigil_v20.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v20 $(date '+%H:%M') (see out/v20/finish.log)" >> out/pipeline.log
fi
