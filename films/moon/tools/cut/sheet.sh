#!/bin/zsh
# sheet.sh OUT COLS CELLW CELLH img...
out=$1; c=$2; w=$3; h=$4; shift 4; n=$#; a=(); f=""; i=0
for x in "$@"; do a+=(-i "$x"); f+="[$i:v]scale=$w:$h:force_original_aspect_ratio=decrease,pad=$w:$h:-1:-1:black,setsar=1,format=rgb24[v$i];"; i=$((i+1)); done
l=""; for ((k=0;k<n;k++)); do l+="[v$k]"; done; lay=""; for ((k=0;k<n;k++)); do lay+="$(( (k%c)*w ))_$(( (k/c)*h ))|"; done
if (( n == 1 )); then f+="[v0]copy"; else f+="${l}xstack=inputs=${n}:layout=${lay%|}:fill=black"; fi
ffmpeg -v error -y "${a[@]}" -filter_complex "$f" -frames:v 1 "$out"
