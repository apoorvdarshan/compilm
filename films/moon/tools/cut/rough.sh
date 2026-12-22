#!/bin/zsh
# rough.sh sNN [pct=25] : every frame of one shot, small, through the fast sequence renderer, to look/rough/sNN.mp4 (+ frames)
setopt null_glob
F=/private/var/folders/lz/q5g78gnn0039f4ks9758z0ym0000gn/T/opencode/moon/films/moon; cd $F
S=$1; PC=${2:-25}; R=$F/look/rough/$S; mkdir -p $R; t0=$SECONDS
for try in 1 2; do
  rm -rf out/$S; MOON_DIRECTOR=${BOSS:-1} tools/bk render $S --pct $PC --samples 4 > $R.log 2>&1 && break
  grep -q "changed size\|changed" $R.log || { tail -c 600 $R.log; exit 1; }
done
rm -f $R/*.png; for f in out/$S/frame_*.png; do mv $f $R/${${f:t}#frame_}; done; rm -rf out/$S
grep PROBLEM $R.log | head -3
ffmpeg -v error -y -framerate 24 -pattern_type glob -i "$R/*.png" -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -crf 20 -pix_fmt yuv420p $R.mp4
echo "$S $(ls $R/*.png | wc -l) frames in $((SECONDS-t0)) s"; python3 -I ../../../motion.py $R | grep -E "JUMP|FROZEN" | head -12
