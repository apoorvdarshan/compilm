#!/bin/zsh
# sheet.sh dir out cols rows width
ffmpeg -v error -y -pattern_type glob -i "$1/*.png" -vf "scale=$5:-2,tile=$3x$4" -frames:v 1 $2
