#!/bin/zsh
# demo_N.mp4: each ending over the approved stills, running over the cut into the first 60 frames, so a person can judge it with ears and eyes
cd "$(dirname $0)/.."; A=../../art; S='scale=540:960:force_original_aspect_ratio=increase,crop=540:960,setsar=1,format=yuv420p,fps=24'
for k in 1 2 3 4 5; do
ffmpeg -v error -y -loop 1 -t 2.75 -i $A/packet_navy.png -loop 1 -t 3 -i $A/bg_shelf_packets.png -f lavfi -t 1.5 -i color=black:s=540x960:r=24 -loop 1 -t 2.5 -i $A/look/hook.png -i look/strip_$k.wav \
 -filter_complex "[0:v]$S,trim=end_frame=66,setpts=N/24/TB[a];[1:v]$S,trim=end_frame=72,setpts=N/24/TB[b];[2:v]$S,trim=end_frame=36,setpts=N/24/TB[c];[3:v]$S,trim=end_frame=60,setpts=N/24/TB[d];[a][b][c][d]concat=n=4:v=1[v]" \
 -map "[v]" -map 4:a -c:v libx264 -crf 22 -preset veryfast -threads 2 -c:a aac -b:a 256k -movflags +faststart demo_$k.mp4; done
