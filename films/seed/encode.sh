#!/bin/sh
# Final encode: rendered frames + mixed sound -> out/seed.mp4 (1920x818, 24 fps, H.264 + AAC), with the grade:
# a little more contrast, cooler shadows, warmer highlights, a soft vignette and a fine grain.
set -e
cd "$(dirname "$0")"
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i out/seed_mix.wav \
  -vf "colorbalance=rs=-0.025:gs=-0.005:bs=0.03:rh=0.03:gh=0.008:bh=-0.035,eq=contrast=1.06:saturation=1.07,vignette=angle=0.4:mode=forward,noise=c0s=3:c0f=t+u" \
  -c:v libx264 -preset slow -crf 17 -maxrate 20M -bufsize 40M -profile:v high -pix_fmt yuv420p -tune film \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/seed.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact out/seed.mp4
