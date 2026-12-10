#!/bin/sh
# Final encode: rendered frames + mixed sound -> out/satellite.mp4 (1920x818, 24 fps, H.264 + AAC), with the camera
# finish of the approved look test (tools/post.sh): a pixel of lateral chromatic aberration, a vignette, sensor grain.
set -e
cd "$(dirname "$0")"
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i out/satellite_mix.wav \
  -vf "rgbashift=rh=1:bh=-1,vignette=angle=PI/5,noise=c0s=6:c1s=3:c2s=3:allf=t" \
  -c:v libx264 -preset slow -crf 16 -maxrate 20M -bufsize 40M -profile:v high -pix_fmt yuv420p -tune grain \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/satellite.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact out/satellite.mp4
