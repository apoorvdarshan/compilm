#!/bin/sh
# Final encode: rendered frames + mixed sound -> out/awake.mp4 (1920x818, 24 fps, H.264 + AAC), with a camera's finish:
# a pixel of lateral chromatic aberration, a vignette, and the grain of something shot in the dark.
set -e
cd "$(dirname "$0")"
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i out/awake_mix.wav \
  -vf "rgbashift=rh=1:bh=-1,vignette=angle=PI/5,noise=c0s=7:c1s=3:c2s=3:allf=t" \
  -c:v libx264 -preset slow -crf 15 -maxrate 24M -bufsize 48M -profile:v high -pix_fmt yuv420p -tune grain \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/awake.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact out/awake.mp4