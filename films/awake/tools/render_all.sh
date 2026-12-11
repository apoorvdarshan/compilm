#!/bin/sh
# Render every frame of the film, picking up where it left off if it is stopped or Blender falls over.
#   python3 tools/detach.py out/render.pid /bin/sh tools/render_all.sh        (log: out/render.log)
cd "$(dirname "$0")/.."
mkdir -p out/frames
n=0
while [ "$(ls out/frames | grep -c '^f[0-9]*\.png$')" -lt 2160 ] && [ $n -lt 40 ]; do
  caffeinate -i blender -b awake.blend -P render.py -- --range=1-2160 --out=out/frames --resume >> out/render.log 2>&1
  n=$((n+1))
  sleep 3
done
echo "RENDER FINISHED $(ls out/frames | grep -c '^f[0-9]*\.png$') frames after $n runs" >> out/render.log