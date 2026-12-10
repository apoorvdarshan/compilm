#!/bin/sh
# A quick preview of the whole film: every frame at half size and 16 samples, then out/satellite_preview.mp4 with the
# sound. Resumable: frames already rendered are skipped.
cd "$(dirname "$0")/.." || exit 1
echo "PREVIEW start $(date '+%H:%M')" >> out/render.log
blender -b "$PWD/satellite.blend" -P "$PWD/render.py" -- --percent=50 --samples=16 --out=out/preview --resume >> out/preview.log 2>&1
ffmpeg -y -loglevel error -framerate 24 -i out/preview/f%05d.png -i out/satellite_mix.wav \
  -vf "rgbashift=rh=1:bh=-1,vignette=angle=PI/5,noise=c0s=6:c1s=3:c2s=3:allf=t,scale=trunc(iw/2)*2:trunc(ih/2)*2" \
  -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart out/satellite_preview.mp4 >> out/render.log 2>&1 \
  && echo "PREVIEW done $(date '+%H:%M') -> out/satellite_preview.mp4" >> out/render.log || echo "PREVIEW encode failed $(date '+%H:%M')" >> out/render.log
