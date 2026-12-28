#!/bin/bash
# raw material for the five openings; each line: name|dur|influence|prompt
cd "$(dirname "$0")/../../.."
gen(){ tools/flow sfx --who hook_sound --out "sound/hook/raw/$1.mp3" --dur "$2" --influence "$3" --prompt "$4" > "sound/hook/raw/$1.log" 2>&1 & }
while IFS='|' read -r n d i p; do [ -n "$n" ] && [ ! -e "sound/hook/raw/$n.mp3" ] && gen "$n" "$d" "$i" "$p"; done < sound/hook/src/prompts.txt
wait; tail -qn1 sound/hook/raw/*.log
