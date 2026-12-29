#!/bin/zsh
# deliver.sh take.mp4 : make it the pick (byte copy), with its true first and last frames and the contact sheet
set -e; cd /Users/apoorvdarshan/compilm/.wt/folded/films/folded/shots/s01/b
cp $1 pick.mp4
ffmpeg -v error -y -i pick.mp4 -vf "select='eq(n,0)'" -frames:v 1 key.png
ffmpeg -v error -y -i pick.mp4 -vf "select='eq(n,59)'" -frames:v 1 end.png
ffmpeg -v error -y -i pick.mp4 -vf "select='not(mod(n,3))',scale=300:-2,tile=5x4" -fps_mode vfr -frames:v 1 pick_sheet.jpg
cat > pick.json <<'J'
{"in": 0.0, "len": 2.5, "speed": 1.0, "step": 1,
 "why": "A living hand hangs out of a folded coat in frame 0, above a tag readable at phone size. Frames 0-13 the fingers feel their way down the cloth one after another, 12-15 freeze, 16-22 whip back inside as one hand, 23-30 empty dark slit, 31-33 the fold snaps shut in one ruled line, then the tag lifts and settles and the packet breathes once, barely. Twos are built in, so step stays 1.",
 "weak": "Not the s14 camera (art/v2/hook.png): square-on and closer, so 'same picture, now it is her' only works if s14 copies this frame or the edit accepts a different angle. Between frames 32 and 33 the flap drawing changes in one frame: a hard snap by design, but it is a jump. No eyelid here, so s05 is the first eye. Pick is silent; closing fold lands on frame 33, bell trembles 9-19 and 33-45."}
J
python3 -m json.tool pick.json >/dev/null && ls -la pick.mp4 pick.json pick_sheet.jpg key.png end.png
