# Director's rulings (03:42). These beat STORY.md, CONTRACT.md and the older masters.

1. New masters in `art/v2/`: use them instead of the old ones.
   - `art/v2/hook.png` replaces `art/look/hook.png`: the slit now shows a closed eyelid with a spectacle rim. s01 starts from it.
   - `art/v2/clerk.png` replaces `art/look/clerk.png`: poster = the same man, same big window-check. The packet lies in front of her.
   - `art/v2/bg_office_wide.png`: right poster, no writing. `art/v2/bg_platform.png`: no spectacles man, no sign text.
   - `art/v2/packet_navy.png`: s14 is now the exact s01 camera, only the packet differs. s15 starts from this frame.
2. The man on the counter is a flat body cut along his own outline (`art/man_flat.png`). Never on white paper.
3. Hands: she stands behind the counter facing us, so in overhead shots her hands come from the TOP of frame: her left (red cord) from
   our right, her right (bare) from our left. A shot that is already finished from her own side is fine if it is beautiful and both hands
   are correct. Plain navy cuffs, no cuff button, no shirt edge. Seen from the back of the hand with fingers down, a LEFT hand has its
   thumb on our left. `art/clerk_sheet.png`'s hand study is wrong (it is a right hand): don't copy it.
4. s04 ends with a straight VERTICAL flap covering one half of his face, visible eye shut. s05 is that visible eye. s07 he is fully open.
5. Her irises are teal blue-green, never lime. His are grey.
6. s09: three clearly seen folds beat six blurs.
7. s10: his hand asks, it does not attack.
8. s13: she stays visible to the last fold, and the last square is navy with the red neckerchief.
9. s15: eyes first, then stillness, then the hand alone.
10. s01: something is alive in the very first frame, the breath peaks before frame 14, and the top flap never separates from the stack.
11. If your take is already finished with an old master, redo the key frame only when the difference is visible in your framing.
    You get 8 extra images and 4 extra video takes for this. The queue is long: plan each call.
12. Read your shot's notes in `notes/continuity.md` and `notes/critic.md` before you deliver, and once more after.

# Part 2 (04:55): pictures and video are closed. Finish with what you have.

- The grant's allowance for pictures AND video is used up (HTTP 402). `tools/flow image` and `tools/flow video` are closed. Do not retry them,
  do not look for another account, key, model or service. Sounds still work.
- Finish with the drawings and clips already made: yours, any other job's (`shots/*/*/work`, copy, never edit in place), and `art/lib/`
  (clerk_faces, hands, man_parts, hair, eyes, packets, paper_back, crease and fold code, dust and light). Read their `index.md`.
- Only if ONE missing drawing blocks your shot: the `edit_image` tool (connector openai, size 1024x1536, quality high, your own frame as
  first reference). At most 2 calls per job in total. It is Apoorv's own plan, so treat each call as expensive.
- Never use `generate_video`: it costs real money.
- The route that has given the best shot so far is drawings + code: see `shots/s05/d/pick_sheet.jpg`. Few drawings, perfect registration,
  confident timing, dead-straight creases, one or two living layers. Aim there.
- The Mac is overloaded (80 renders at once). `export OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2`, `cv2.setNumThreads(2)`, test at 540x960 on few
  frames, one render at a time, full size only for the pick. If you rendered folds with `art/lib/crease/fold.py` before 04:32, render again.
- DELIVER a pick as soon as you have a good one, then improve it (new file name for the clip you replace it with only when it is better).
  A shot with a solid simple pick beats an unfinished clever one.
