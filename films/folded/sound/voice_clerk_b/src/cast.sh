#!/bin/zsh
# Casting round: one word, three readings per call, six voices.
cd "$(dirname $0)/../../.."
P='[tired, low voice, very quiet, close to the microphone] え……？

[pause]

[whispering, disbelief, barely voiced] え……？

[pause]

[exhausted, breath catches, small and low] え……っ？'
for v in mint:hHE6ewiIvfn9j19uaImg yuko:jjzcn7OA5f9Cxnj4VVvC kana:dhGvgIx0X6G3xzSWqOye madoka:c0XssQPDlTVZqNqRpblF sara:l7ME2dcqpdvq6E8sCS24 satomi:Kt4aLvXGEcRaswIGBJny; do
  tools/flow tts --who voice_clerk_b --out sound/voice_clerk_b/raw/cast_${v%%:*}.mp3 --voice ${v##*:} --stability 0.35 --prompt "$P" &
done
wait
