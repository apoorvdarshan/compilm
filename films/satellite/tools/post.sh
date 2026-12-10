#!/bin/zsh
# Camera finish for stills: a little lateral chromatic aberration, vignette, and sensor grain.
#   tools/post.sh in.png out.jpg
set -e
ffmpeg -loglevel error -y -i "$1" -vf "rgbashift=rh=1:bh=-1,vignette=angle=PI/5,noise=c0s=6:c1s=3:c2s=3:allf=t" -q:v 2 "$2"
