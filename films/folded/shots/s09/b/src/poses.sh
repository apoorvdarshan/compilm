#!/bin/zsh
# s09b acting drawings: poses.sh p1 p2 ... (each is drawn once from the registered cut-out)
cd "$(dirname "$0")/../../../.." || exit 1
W=shots/s09/b/work
C="Cut-out cel layer for animation, on a fully transparent background: the next drawing of the same cut. The reference is the drawing before it. Exactly the same woman, same size, same position in the frame, same outline of hair, shoulders, sleeves, skirt, hem, legs and sandals, same flowers in the same places, same colours, same crisp black ink lines, line for line. Nothing else in the picture: no ground, no shadow, no background, no text. ONLY this changes: "
typeset -A P
P[p1]="her eyes and eyelids. She has lowered her gaze to the front of her own skirt, to something small at the height of her hands: the irises look straight down, upper eyelids half lowered with long lashes, the eyebrows drawn together a very little in quiet, polite puzzlement, lips closed. The head stays exactly where it is and does not tilt. Arms and hands stay exactly as they are."
P[p2]="her gaze and her arms. She looks down at the front of her skirt, eyelids half lowered, lips closed, head not moved. Her two hands have parted and are laid flat on the front of the skirt, side by side with a gap of one hand's width between them, on the same height, 50 percent down the frame, symmetrical: both palms pressed flat against the cloth, fingers together and straight, pointing downwards and slightly outwards, seen from the back of the hand, thumbs towards the middle. She is smoothing the cloth, carefully and politely. Slender hands, exactly four fingers and one thumb on each. The part of the skirt and the belt bow that the arms covered before is now visible, with the same print and the same straight folds."
P[p3]="her gaze and her arms. She looks down at the front of her skirt, eyelids half lowered, lips closed, head not moved. Both arms are now stretched almost straight, down and outwards, symmetrical left and right: she has smoothed the skirt from the middle to the sides. Each hand lies flat on the front of the skirt near its left and right side, both on the same height, 50 percent down the frame, still completely on the cloth and inside the outline of the skirt: palms pressed flat against the cloth, fingers together and straight, pointing downwards and outwards, seen from the back of the hand, thumbs towards the middle. Slender hands, exactly four fingers and one thumb on each. The middle of the skirt and the belt bow that the arms covered before are now fully visible, with the same print and the same straight folds."
P[p5]="her eyes and mouth. Her eyes are gently closed, the closed lids drawn as two calm downward curves with long lashes, eyebrows relaxed, lips closed in the smallest polite, apologetic smile, like someone about to bow. The head stays exactly where it is. Arms and hands stay exactly as they are."
for p in "$@"; do
  print -r -- "$C$P[$p]" > $W/$p.txt
  tools/flow image --who s09b --out $W/${p}_v.png --prompt @$W/$p.txt --ref $W/cut_v.png --bg transparent --res 2K --quality high &
  sleep 0.5
done
wait
