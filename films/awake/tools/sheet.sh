#!/bin/sh
# A contact sheet of stills, in name order: tools/sheet.sh out.png columns width 'glob'
out="$1"; cols="$2"; width="$3"; glob="$4"
n=$(ls $glob | wc -l | tr -d ' ')
rows=$(( (n + cols - 1) / cols ))
ffmpeg -y -loglevel error -pattern_type glob -framerate 1 -i "$glob" -vf "scale=${width}:-2,tile=${cols}x${rows}:padding=4:color=0x303030" -frames:v 1 "$out"
echo "$out ($n stills, ${cols}x${rows})"