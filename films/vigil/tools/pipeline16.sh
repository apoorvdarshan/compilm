#!/bin/sh
# After v18: render the machine falling (main scene) and encode v19. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v19 the machine falls 2737-2820 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v19/vigil_v19.blend" -P "$PWD/render.py" -- --range=2737-2820 --samples=16 --out=out/v19/frames --resume >> out/v19/render.log 2>&1
if python3 tools/assemble.py v19 >> out/v19/finish.log 2>&1 && ./encode.sh v19 >> out/v19/finish.log 2>&1; then
  echo "FINISHED v19 $(date '+%H:%M') -> out/vigil_v19.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v19 $(date '+%H:%M') (see out/v19/finish.log)" >> out/pipeline.log
fi
