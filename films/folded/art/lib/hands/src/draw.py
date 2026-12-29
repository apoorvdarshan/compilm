"""Prompts of the hands library. python3 art/lib/hands/src/draw.py NAME [NAME...]  (run from films/folded)"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
L = Path("art/lib/hands")
STYLE = Path("art/STYLE.txt").read_text().strip()

CUT = ("A single cut-out drawing for an animation layer: ONLY the arm and hand, nothing else in the picture. Fully transparent empty background: no table, "
       "no cast shadow, no glow, no paper, no frame, no text. The drawing fills most of the tall frame but the whole hand with every fingertip stays inside with a margin. ")
HER = ("The hand of a slender 26-year-old woman, a station clerk: elegant long fingers, slim wrist, short natural unpainted nails, pale peach skin. Exactly four fingers and one thumb, "
       "correct joints and lengths, no extra or fused fingers. Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. ")
CORD = ("A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. ")
BARE = ("This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. ")
LIGHT = ("Light: low golden sun from the upper LEFT. Clean amber-gold light shape on the left-facing planes, pale peach skin, and flat cool violet shadow shapes with fine black hatching on the right-facing "
         "planes. Bright and luminous, never muddy. Crisp unbroken black ink outline all the way round the silhouette. Same drawing hand, line weight, skin colour and shading as the references. ")
ANCHOR_L, ANCHOR_R = str(L / "raw/L01_rest.png"), str(L / "raw/R01b_rest.png")   # R01 was lit from the wrong side
SHEET, LOOK = "art/clerk_sheet.png", "art/look/clerk.png"

TOP_L = "Her LEFT hand. The forearm enters from the TOP RIGHT edge of the picture and points down and to the left; the fingers point DOWN towards the bottom of the picture. Seen from above, we see the BACK of the hand; the thumb is on the LEFT side of the picture. "
TOP_R = "Her RIGHT hand. The forearm enters from the TOP LEFT edge of the picture and points down and to the right; the fingers point DOWN towards the bottom of the picture. Seen from above, we see the BACK of the hand; the thumb is on the RIGHT side of the picture. "

MAN = ("The hand of a gaunt 35-year-old man who is a PERFECTLY FLAT sheet, cut exactly along his own outline like a paper doll, drawn with the same ink lines and skin as the man in the reference. Long bony elegant "
       "fingers, one thumb and four fingers, correct lengths. The whole flat sheet carries a regular grid of dead-straight thin pale crease lines, horizontal and vertical, exactly like the creases in the flat man "
       "reference, running straight across skin and sleeve alike. A very thin pale cut-paper edge rims the silhouette. No thickness, no bulging volume. Sleeve end: mustard yellow wool coat with a brown window check, "
       "and a narrow strip of white shirt cuff. ")
MREF = ["art/man_flat.png", "art/man_sheet.png"]

P = {
 "L01_rest": (TOP_L + "Pose: the hand rests lightly, palm down on an invisible table, relaxed, fingers gently spread and softly curved, a quiet careful hand. " + CORD, [SHEET, LOOK]),
 "M01_open": ("His LEFT hand, PALM side to us, seen straight on: forearm enters from the BOTTOM edge, fingers point straight UP, fingers straight and slightly apart, thumb on the LEFT side of the picture, held a little away from the palm. "
              "Drawn palm lines, no nails visible because this is the palm side. Sleeve at the bottom. ", MREF),
}

AL = [ANCHOR_L, SHEET, LOOK]
AR = [ANCHOR_R, SHEET, LOOK]
SAME = "The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. "
P.update({
 "L02_pinch": (SAME + TOP_L + "Pose: a precise, careful pinch: the pads of the thumb and the index finger almost touch at their tips, as if holding the edge of one thin sheet between them (nothing is drawn there, leave a hairline gap); middle, ring and little finger relaxed, gently curled in a graceful fan behind. " + CORD, AL),
 "L03_lift": (SAME + TOP_L + "Pose: the index finger is extended alone, long and straight, its fingertip and nail hooked slightly upward as if lifting the edge of a flap from below; thumb held close beside it, not touching; middle, ring and little finger loosely curled back under the hand. " + CORD, AL),
 "L04_press": (SAME + TOP_L + "Pose: pressing a crease flat: the four fingers straight, held close together side by side, laid flat and pressing down firmly, first finger joints slightly bent back from the pressure, thumb stretched out to the side. " + CORD, AL),
 "L05_claw": (SAME + TOP_L + "Pose: frantic and tense: all five fingers spread wide and bent like a rake, fingertips digging down, tendons standing out on the back of the hand, knuckles sharp. Panic, but still an elegant exact hand. " + CORD, AL),
 "L06_raised_back": (SAME + "Her LEFT arm raised upright: the forearm rises vertically from the BOTTOM edge of the picture, the hand is at the top, fingers pointing UP, relaxed and slightly parted, seen straight on from the BACK of the hand (nails visible), thumb on the RIGHT side of the picture. The navy sleeve has slipped down and covers only the lowest quarter; a long bare stretch of forearm and the whole wrist are clearly visible, wrist straight and in the middle of the picture. " + CORD.replace("just past the cuff", "exactly at the narrowest place"), AL),
 "L07_raised_palm": (SAME + "Her LEFT arm raised upright: the forearm rises vertically from the BOTTOM edge of the picture, the hand is at the top, seen straight on from the PALM side (no nails, fine palm lines), fingers pointing UP and softly curved, a little limp, thumb on the LEFT side of the picture. The navy sleeve has slipped down and covers only the lowest quarter; a long bare stretch of inner forearm with two faint tendons and the whole wrist are clearly visible, wrist straight and in the middle of the picture. " + CORD.replace("just past the cuff", "exactly at the narrowest place"), AL),
 "L08_caught": (SAME + "Her LEFT hand, caught and pulling back in shock. " + TOP_L.replace("Her LEFT hand. ", "") + "Pose: all fingers splayed wide apart and stiff, bent slightly backwards, wrist held rigid. The sleeve is pushed far up the arm, so there is a LONG bare stretch of forearm and wrist between cuff and hand, completely free, with nothing holding it. " + CORD.replace("just past the cuff", "exactly at the narrowest place"), AL),
 "R01_rest": ("The first reference shows her LEFT hand from the same set: match its proportions, skin, sleeve, ink and light, but draw the other hand. " + TOP_R + "Pose: the hand rests lightly, palm down on an invisible table, relaxed, fingers gently spread and softly curved, a quiet careful hand. ", AL),
 "M02_back": ("The first reference is the PALM side of this same flat sheet. Now draw the sheet turned over: the BACK of the same hand, seen straight on. Forearm enters from the BOTTOM edge, fingers point straight UP, straight and slightly apart; the outline is the exact mirror image of the first reference, so the thumb is on the RIGHT side of the picture. Knuckles, tendons and four short plain fingernails and one thumbnail are drawn on it. Same size and same place in the picture as the reference, mirrored. ", [str(L / "raw/M01_open.png"), *MREF]),
 "M06_press": ("His LEFT hand, the BACK side to us, lying palm down and pressing a crease politely flat: forearm enters from the BOTTOM edge, the four fingers point straight UP, perfectly straight and held tightly together side by side in one neat flat block, thumb on the RIGHT side of the picture lying close along the hand. Calm, tidy, exact. Knuckles, tendons, four short plain fingernails and a thumbnail. ", [str(L / "raw/M01_open.png"), *MREF]),
})

# after the rulings of 03:42: the hand study on the clerk sheet is a right hand, so it is no longer a reference
LOOK2 = "art/v2/clerk.png"
AR = [ANCHOR_R, LOOK2]
R_OPEN, OURS_OPEN = str(L / "raw/R03_pinch_open.png"), str(L / "raw/R05_ours_open.png")
P.update({
 "R02_string": (SAME + TOP_R + "Pose: delicately holding the end of a thin string: thumb pad and index fingertip pressed exactly together at one point, thumb and index forming a slim almond-shaped gap, middle finger just behind the index, ring and little finger lifted and gracefully curved. No string is drawn. ", AR),
 "R03_pinch_open": (SAME + TOP_R + "Pose: about to pick up the corner of a small packet: thumb and index finger open like a wide careful pincer, a clear gap of two finger widths between their tips, both tips at the same height; middle, ring and little finger softly curled behind. ", AR),
 "R04_pinch_shut": ("Exactly the same drawing as the first reference, same place, same size, same arm, same sleeve, same light, line for line. ONLY ONE THING CHANGES: the thumb and the index finger have closed, their pads now touch at the tips, gripping one thin edge. " + TOP_R, [R_OPEN, LOOK2]),
 "R06_smooth": (SAME + TOP_R + "Pose: running along a crease to sharpen it: the thumb is stretched out straight and its nail presses down along an invisible straight edge, the four fingers bent together in a loose half fist beside it, only the outer edge of the thumb and the index knuckle bear the weight. ", AR),
 "R05_ours_open": ("Same drawing style, ink, skin and light as the first reference, a slender adult woman's hand. This is a RIGHT hand reaching up into the picture: the bare forearm enters from the BOTTOM edge of the picture, slightly from the right, NO sleeve at all, and the hand reaches UP; we see the BACK of the hand, "
        "the thumb is on the LEFT side of the picture. Pose: thumb and index finger open like a careful pincer pointing up, a clear gap of two finger widths between their tips; middle, ring and little finger softly curled. ", AR),
 "R05b_ours_shut": ("Exactly the same drawing as the first reference, same place, same size, same forearm, same light, line for line. ONLY ONE THING CHANGES: the thumb and the index finger have closed, their pads now touch at the tips, gripping one thin edge. The bare forearm comes from the bottom edge, no sleeve. ", [OURS_OPEN, LOOK2]),
})

SUN = ("VERY IMPORTANT, the sun is on the LEFT side of the picture: the LEFT outline of the sleeve, forearm, hand and of every single finger carries the amber-gold light shape; the RIGHT side of the sleeve, forearm, hand and of every finger "
       "is in flat violet hatched shadow. Never the other way round. ")
P["R01b_rest"] = ("Exactly the same drawing as the first reference: same RIGHT hand, same pose, same outline, same place, same size, same sleeve, line for line. ONLY THE LIGHT CHANGES: in the reference the sun comes from the right, which is wrong. " + SUN +
                  "The second reference shows how the light must lie. " + TOP_R, [str(L / "raw/R01_rest.png"), ANCHOR_L])
for k in ("R02_string", "R03_pinch_open", "R04_pinch_shut", "R06_smooth", "R05_ours_open", "R05b_ours_shut"): P[k] = (P[k][0] + SUN, P[k][1])

P["M06b_press"] = ("The first reference is the BACK of this flat left hand. Draw the same back of the same hand again: same knuckles, tendons and five nails, same wrist, shirt cuff and sleeve, same crease grid, thumb on the RIGHT side of the picture. ONLY THE FINGERS CHANGE: the four fingers "
                   "are now perfectly straight and held tightly together side by side in one neat flat block pointing straight UP, and the thumb lies close along the side of the hand. It presses a crease politely flat. This is the BACK of the hand: absolutely no palm lines. ", [str(L / "raw/M02_back.png"), "art/man_flat.png"])

def go(n):
    body, refs = P[n]
    who = MAN if n[0] == "M" else HER.replace("Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. ", "") if "ours" in n else HER
    prompt = CUT + body + who + ("" if n[0] in "ML" else BARE) + LIGHT + STYLE + " For this cut-out the background is left completely empty and transparent."
    (L / "src" / f"{n}.txt").write_text(prompt)
    cmd = ["tools/flow", "image", "--who", "lib_hands", "--out", str(L / f"raw/{n}.png"), "--bg", "transparent", "--res", "2K", "--quality", "high", "--prompt", prompt]
    for r in refs: cmd += ["--ref", r]
    r = subprocess.run(cmd, capture_output=True, text=True)
    return n, (r.stdout.strip() or r.stderr.strip()[-600:])

if __name__ == "__main__":
    with ThreadPoolExecutor(6) as ex:
        for n, out in ex.map(go, sys.argv[1:]): print(n, out, flush=True)
