#!/bin/bash
# muffled voice for opening 4. usage: tts.sh NAME VOICE_ID STABILITY TEXT
cd "$(dirname "$0")/../../.."
tools/flow tts --who hook_sound --model eleven_v4 --out "sound/hook/raw/$1.mp3" --voice "$2" --stability "$3" --prompt "$4" 2>&1 | tail -1
