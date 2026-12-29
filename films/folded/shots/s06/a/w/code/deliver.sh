#!/bin/zsh
# deliver.sh framesdir: run from shots/s06/a/w. Encodes once, from the rendered PNGs, into shots/s06/a/.
set -e
d=$1
ffmpeg -v error -y -framerate 24 -i $d/%03d.png -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
  -c:v libx264 -preset slow -crf 11 -tune animation -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -movflags +faststart ../pick.mp4
cp $d/000.png ../key.png
cp $d/053.png ../end.png
ffmpeg -v error -y -i ../pick.mp4 -vf "trim=end_frame=54,setpts=PTS-STARTPTS,select='not(mod(n\,3))',scale=300:-2:in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24,tile=6x3,scale=out_color_matrix=bt601:out_range=full,format=yuvj444p" -frames:v 1 -fps_mode passthrough -q:v 2 ../pick_sheet.jpg
ffprobe -v error -select_streams v -count_frames -show_entries stream=width,height,nb_read_frames,r_frame_rate,pix_fmt,color_space -of default=nw=1 ../pick.mp4
ls -la ..
