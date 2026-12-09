#!/bin/sh
# After v16: re-render the last wide and render the last shot (main scene), then encode v17. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v17 last wide 3255-3384, last shot 3625-3708 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v17/vigil_v17.blend" -P "$PWD/render.py" -- --range=3625-3708 --samples=16 --out=out/v17/frames --resume >> out/v17/render.log 2>&1
blender -b "$PWD/out/v17/vigil_v17.blend" -P "$PWD/render.py" -- --range=3255-3384 --samples=16 --out=out/v17/frames --resume >> out/v17/render.log 2>&1
if python3 tools/assemble.py v17 >> out/v17/finish.log 2>&1 && ./encode.sh v17 >> out/v17/finish.log 2>&1; then
  echo "FINISHED v17 $(date '+%H:%M') -> out/vigil_v17.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v17 $(date '+%H:%M') (see out/v17/finish.log)" >> out/pipeline.log
fi
