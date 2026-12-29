#!/bin/zsh
# land on a flat cyan mask, for exact shorelines
cd /Users/apoorvdarshan/compilm/.wt/folded/films/folded
W=art/lib/town/work
f(){ tools/flow image --who lib_town_layers --out $W/$1.png --prompt @$W/$1.txt --ref $W/$2.png --res 4K --quality high }
[[ -e $W/hills_c.png ]] || f hills_c p4 &
[[ -e $W/town_c.png ]] || f town_c p3 &
wait
echo masks done
