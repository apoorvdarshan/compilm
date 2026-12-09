#!/bin/sh
# After v17: render the standard falling and the clash again (main scene), then encode v18. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v18 the standard falls + clash 2581-2736 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v18/vigil_v18.blend" -P "$PWD/render.py" -- --range=2581-2736 --samples=16 --out=out/v18/frames --resume >> out/v18/render.log 2>&1
if python3 tools/assemble.py v18 >> out/v18/finish.log 2>&1 && ./encode.sh v18 >> out/v18/finish.log 2>&1; then
  echo "FINISHED v18 $(date '+%H:%M') -> out/vigil_v18.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v18 $(date '+%H:%M') (see out/v18/finish.log)" >> out/pipeline.log
fi
