# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Folded, foley for s08-s16. From films/folded:  uv run sound/foley_2/foley.py [name ...]
Every sound is made of the recordings in raw/ plus a little shaped noise, and is written three ways:
  pick_NAME.wav   the whole sound (thing + crease), ready to drop on its frame
  mat/NAME.wav    only the thing that is being folded (sea, roof tiles, wool, timber, glass), same length and same hit, to put under
                  another crease from sound/folds without doubling it
  stem.wav        everything at the frames in EVENTS, 44.25 s
cues.json holds, for each file, the frame it belongs to, the second inside the file that lands there, and its level."""
import json, sys
from scipy import ndimage
from kit import *

EVENTS = dict(sky_line=454, fold_sea=488, fold_hills=512, person1=540, person2=549, person3=558, person4=567, person5=576, person6=592,
              hands_wrong=602, grip=638, wrist_line=678, hand_tip=706, face_line=740, face_slip=762, tear=774, room1=802, room2=820, room3=834, room4=846,
              room5=856, room6=864, room7=870, room8=875, square=880, last_eye=918, ding=936, eyelids=962, pinch=1012, title_line=1027, title_shut=1053)      # s16 = the finished pick of shots/s16/a; the others = the events of sound/mix_a until picks land
OUT, META = {}, {}
def sound(name, sync="hit", peak=-6.0):
    def deco(fn): OUT[name] = (fn, sync, peak); return fn
    return deco
def reeds(sec, r):
    """dry basket reeds giving way, separate creaks that crowd together"""
    x = rs(cut("wicker_b", .03, 1.95, .005, .03), r); x = nrm(F(x, ("hp", 300), ("lp", 7500))); y = rs(raw("card_bend")[int(.60 * SR):int(1.45 * SR)].mean(1), 1.35); y = nrm(F(y, ("bp", 350, 3000)))
    n = int(sec * SR); o = np.zeros(n); q = min(n, len(x)); o[:q] += x[:q]; q = min(n, len(y)); o[:q] += .35 * y[:q]; return fade(o * np.linspace(.4, 1, n), .01, .015)
S = lambda f: f / 24                                                     # film frames to seconds
seed = lambda n: sum(ord(c) * (i + 7) for i, c in enumerate(n))

def mass(r, tau):
    """the give of a very big sheet right after it shuts: a slow, low crumple, dying fast"""
    x = F(rs(np.concatenate([cut("map_fold", .53, .78), cut("map_fold", .93, 1.12)]), r), ("hp", 110)); return nrm(fade(x * np.exp(-np.arange(len(x)) / SR / tau), .0005, .05))

# ---------------------------------------------------------------------------------------------------------- s08 the sky
@sound("sky_line", "start", -15)
def _(rng, d=S(30)):
    """light scored across the sky by a ruler, left to right, tightening, and gone in one sample"""
    b, c = buf(d + .02), buf(d + .02); n = int(d * SR); u = np.linspace(0, 1, n)
    e = (.10 + .90 * u ** 1.8) * np.minimum(1, u / .02); put(b, thread(rng, d, 420, 3000, .7) * e[:, None], 0, -8, [-.92, .92]); put(c, line("sky", d), 0, -5)
    f = rs(cut("sky_sheet", .5, 3.2, .05, .02), 1.6); put(b, nrm(F(f[:n], ("hp", 90))) * u[:len(f)] ** 2.6, 0, -13, [-.3, .3])      # the sheet starts to feel it
    for x in (b, c): x[n - 90:n] *= np.linspace(1, 0, 90)[:, None]; x[n:] = 0
    return b, c, 0.0

@sound("fold_sea", "hit", -2.5)
def _(rng, lead=S(22)):
    """the bay is lifted like a sheet: water rising, turning to paper as it comes up, one crack, and the hills answer"""
    b = buf(lead + 2.4); n = int(lead * SR); u = np.linspace(0, 1, n)
    w = F(rs(raw("sea_lift")[int(1.55 * SR):int(2.75 * SR)], 1.15)[:n], ("hp", 90), ("pk", 1500, .7, 5)); w = np.pad(w, ((0, n - len(w)), (0, 0)))
    w = nrm(w) * (u ** 1.2 * (1 - .8 * np.clip((u - .70) / .26, 0, 1)))[:, None]; put(b, w, 0, -3)
    m = F(np.concatenate([cut("map_fold", .28, 1.1), cut("hands_frantic", .5, 1.4)]), ("hp", 120)); m = rs(m, .62)[:n]; m = np.pad(m, (n - len(m), 0))
    put(b, nrm(m) * np.clip((u - .35) / .6, 0, 1) ** 1.5, 0, -6, [-.5, .4])
    q = n - int(S(4) * SR); b[q - 900:q] *= np.linspace(1, 0, 900)[:, None]; b[q:] = 0            # every drop stops at once, four frames before the crack: hiss, bang would be a rocket
    put(b, fade(mass(.40, .16), .012, .05), lead + .001, -11, -.2); put(b, fade(thump(52, .07, rng), .006, .02), lead, -15)
    c = crease(7, lead, 0, 0, 0, 2.4) + crease(6, lead, 1, .3, -9, 2.4)
    for i, (t, g, p, hz) in enumerate(((.045, -8, .55, 7000), (.10, -11, .85, 5000), (.46, -21, -.6, 2600), (.90, -28, .5, 1600))):      # it runs on along the horizon, then the far shore creases too, smaller
        put(c, F(crease(6 - i // 2, .5, 2 + i % 2, 0, 0, .5), ("lp", hz))[(0 if i > 1 else int(.498 * SR)):], lead + t - (.5 if i > 1 else 0), g, p)
    settle(c, rng, lead + .10, 1.1, 44, -20); e = int(lead * SR); c[:e] = crease(7, lead, 0, 0, 0, 2.4)[:e]
    return b, sat(wet(c, bay(), -19)), lead

@sound("fold_hills", "hit", -4)
def _(rng, lead=S(15)):
    """a hundred tiled roofs and house frames tip together. No echo comes back: there is nothing left to answer"""
    b = buf(lead + .7); n = int(lead * SR); t = F(raw("hills")[int(1.84 * SR):int(2.62 * SR)], ("hp", 180)); t = nrm(t)
    for i, (at, r, g, p) in enumerate(((.02, 1.22, -19, .8), (.13, .94, -16, .45), (.25, 1.1, -13, .65), (.36, .83, -11, .2))): put(b, fade(rs(t, r)[:int(.42 * SR)], .001, .08), at, g, p * .6)
    k = rs(raw("beam")[int(.12 * SR):int(.75 * SR)].mean(1), .82); put(b, nrm(F(k, ("hp", 120), ("lp", 4200)))[:n] * np.linspace(.2, 1, min(n, len(k))) ** 2, 0, -14, -.25)
    for i in range(46):                                                       # single tiles, thickening
        p = 1 - (1 - rng.random()) ** 1.7; q = rs(fade(t[int(.02 * SR):int(.06 * SR)], .0005, .02), rng.uniform(.9, 2.1)); put(b, q, p * (lead - .06), -27 + 9 * p + rng.uniform(-4, 4), rng.uniform(-.2, .95))
    q = n - int(.026 * SR); b[q - 150:q] *= np.linspace(1, 0, 150)[:, None]; b[q:] = 0
    put(b, rs(snap("slam", .06), .8), lead + .001, -13, .2, True); put(b, mass(.6, .10), lead + .001, -7, -.3); put(b, fade(rs(t, .85)[:int(.10 * SR)], .0005, .07), lead, -7, .45, True); put(b, thump(66, .04, rng), lead, -13)
    c = crease(7, lead, 1, .1, 0, .7, r=1.12); e = np.ones(len(b)); q = int((lead + .16) * SR); e[q:] = np.exp(-np.arange(len(b) - q) / SR / .05)
    return sat(b * e[:, None]), sat(c * e[:, None]), lead

# ------------------------------------------------------------------------------------------------- s09 six commuters
def person(rng, things, size, far, pan, sd, lead=S(8), tail=.35):
    """fold, fold, pat: a shirt being put away. things = [(sound, seconds from the hit, dB)]"""
    b = buf(lead + tail)
    for x, t, g in things: put(b, x, lead + t, g + (6 if t < 0 else 0), pan, t <= 0 and len(x) < .3 * SR)
    q = int((lead - .012) * SR); hold = np.ones(len(b)); hold[q - 200:q] = np.linspace(1, .08, 200); hold[q:int((lead - .002) * SR)] = .08; b *= hold[:, None]
    c = crease(5, lead, sd, 0, -1, tail, .4, size)
    put(c, rs(snap("card"), 1.15), lead - S(5), -15, 0, True); put(c, rs(snap("map"), 1.1), lead - S(2.5), -14, 0, True)
    i = (np.clip(pan, -1, 1) + 1) * np.pi / 4; c = np.stack([c.mean(1) * np.cos(i), c.mean(1) * np.sin(i)], 1) * 2 ** .5
    lp = 13000 * .80 ** far; ir = room(.55, 4500, 9, .012); o = []
    for q in (b, c): q = F(q, ("lp", lp), ("hp", 70 + 30 * far)); o.append(wet(q, ir, -27 + 1.6 * far))
    return *o, lead

pat = lambda r=1.0: rs(snap("pat"), r)
flat = lambda r=1.0: F(pat(r), ("hp", 170))
def soft(name, a, b, r=1.0, lo=90, hi=9000): return nrm(F(rs(cut(name, a, b, .01, .03), r), ("hp", lo), ("lp", hi)))

@sound("person1", "hit", -14)
def _(rng):                                                               # the cook: starched apron
    return person(rng, [(soft("c4_dress", .04, .30, 1.5, 500, 9000), -S(8), -11), (soft("sheet_snap", .62, .90, 1.8, 300, 9000), -S(4.5), -9), (F(rs(snap("cloth"), 1.25), ("hp", 300)), 0, -9), (flat(1.1), 0, -5)], 1.16, 4, .5, 1)
@sound("person2", "hit", -12.5)
def _(rng):                                                               # the farmer: straw hat
    return person(rng, [(soft("c2_farmer", .42, .80, 1.15, 500, 12000), -S(8), -7), (nrm(cut("c2_farmer", .495, .56)), -S(4), -6), (nrm(cut("c2_farmer", 1.06, 1.16)), -S(1.5), -8), (flat(.95), 0, -4), (rs(snap("cloth"), 1.05), 0, -8)], 1.06, 3.2, .38, 2)
@sound("person3", "hit", -11)
def _(rng):                                                               # the postman: heavy uniform, satchel, one buckle
    return person(rng, [(soft("c3_postman", .02, .33, 1.0, 120, 7000), -S(8), -8), (nrm(F(rs(snap("buckle"), 1.7), ("hp", 1200))), -S(3), -7), (flat(.8), 0, -3), (rs(snap("cloth2"), .85), 0, -6)], .98, 2.4, .2, 3)
@sound("person4", "hit", -10)
def _(rng):                                                               # the green dress: thin cotton, a flutter
    return person(rng, [(soft("c4_dress", .04, .42, 1.15, 200, 9000), -S(8), -6), (nrm(F(rs(snap("cloth"), 1.7), ("hp", 300))), -S(2.5), -12), (rs(snap("cloth2"), 1.35), 0, -7), (flat(1.2), 0, -5)], 1.10, 1.6, .05, 4)
@sound("person5", "hit", -8.5)
def _(rng):                                                               # the office man: wool, one briefcase latch
    return person(rng, [(soft("c5_suit", .20, .52, .95, 90, 8000), -S(8), -6), (nrm(F(rs(snap("latch", .012), 1.9), ("hp", 900))), -S(3.5), -11), (flat(.75), 0, -2), (rs(snap("cloth"), .8), 0, -6)], .95, .8, -.2, 5)
@sound("person6", "hit", -7)
def _(rng):                                                               # the old lady: slow, wicker first, very close
    return person(rng, [(reeds(S(12.5), .55), -S(14), -13), (soft("cloth_fold", .55, 1.2, 1.3, 120, 6000), -S(13), -9), (rs(snap("cloth2"), .72), 0, -5), (flat(.7), 0, 0)], .92, 0, -.32, 0, S(15), .5)

# The shot may show three clear folds instead of six quick ones: the same six people again, slower: fold ... fold ... pat, 5 frames apart.
SLOW = {}
def slow(name, sd, pan, far, r, peak, things):
    def fn(rng, lead=S(17)):
        b, c, lead = person(rng, things, r, far, pan, sd, lead, .5); i = (pan + 1) * np.pi / 4
        for t, q, g in ((S(11), 2, -9), (S(5.5), 3, -6)):                      # two real small creases before the last one
            y = crease(q, S(4), 1 + sd % 3, 0, g, .12, .4); put(c, np.stack([y.mean(1) * np.cos(i), y.mean(1) * np.sin(i)], 1) * 2 ** .5, lead - t - S(4))
        return b, c, lead
    SLOW[name] = (fn, "hit", peak)
A, B = -S(14), -S(9)
slow("cook", 1, .5, 3, 1.12, -11, [(soft("c4_dress", .04, .42, 1.35, 500, 9000), A, -10), (soft("sheet_snap", .6, .95, 1.6, 300, 9000), -S(9), -11), (flat(1.1), 0, -5), (F(rs(snap("cloth"), 1.25), ("hp", 300)), 0, -10)])
slow("farmer", 2, .38, 2.4, 1.05, -10, [(soft("c2_farmer", .42, 1.1, 1.1, 500, 12000), A, -9), (nrm(cut("c2_farmer", .495, .56)), -S(11), -8), (nrm(cut("c2_farmer", 1.06, 1.16)), -S(5.5), -8), (flat(.95), 0, -4)])
slow("postman", 3, .2, 1.8, .98, -9, [(soft("c3_postman", .02, .33, .8, 120, 7000), A, -9), (nrm(F(rs(snap("buckle"), 1.7), ("hp", 1200))), -S(11), -8), (soft("c3_postman", .78, 1.3, 1.2, 120, 6000), B, -10), (flat(.8), 0, -3)])
slow("dress", 4, .05, 1.2, 1.08, -8.5, [(soft("c4_dress", .04, .42, .8, 200, 9000), A, -7), (soft("c4_dress", .04, .42, 1.1, 250, 9000), B, -10), (rs(snap("cloth2"), 1.35), 0, -7), (flat(1.2), 0, -5)])
slow("suit", 5, -.2, .6, .95, -7.5, [(soft("c5_suit", .20, .52, .8, 90, 8000), A, -8), (nrm(F(rs(snap("latch", .012), 1.9), ("hp", 900))), -S(5.5), -14), (flat(.75), 0, -2)])
slow("grandmother", 0, -.32, 0, .92, -6.5, [(reeds(S(14), .5), -S(16.5), -13), (soft("cloth_fold", .55, 1.1, 1.2, 120, 6000), B, -10), (flat(.7), 0, 0)])

# -------------------------------------------------------------------------------------------- s10 the wrong way, the grip
@sound("hands_wrong", "start", -9)
def _(rng, d=S(35)):
    """frantic: every crease starts and none of them sets. Presses get faster, the paper keeps springing open"""
    b, c = buf(d + .05), buf(d + .05); n = int(d * SR); h = nrm(F(raw("hands_frantic")[int(.3 * SR):int(.3 * SR) + n].mean(1), ("hp", 150))); u = np.linspace(0, 1, n)
    e = np.zeros(n)
    for i, (f, p) in enumerate(((3, -.35), (9, .3), (14, -.1), (18.5, .35), (22, -.3), (25, .15), (28, -.2), (30.5, .25), (32.5, 0))):
        put(b, pat(rng.uniform(.75, 1.05)), S(f), -5 + .4 * i, p, True); q = S(2.6 - .12 * i)
        a, z = ((.28, .46), (.53, .77), (.93, 1.10))[i % 3]; g = nrm(F(rs(cut("map_fold", a, z, .02, .03), rng.uniform(.8, 1.2)), ("hp", 200))); put(b, g[:int(S(3.4) * SR)], S(f) - S(1.9), -7 + .4 * i, [p, -p]); j = int(S(f) * SR); e[max(0, j - 4000):j + 1500] = 1
        x = crease(2 + i % 2, q, i % 4, 0, -5, .12); put(c, x, S(f) - q, .4 * i - 3, p * .8)
        for k in range(5): put(c, rs(pick(.5, rng, .4), rng.uniform(.8, 1.3)), S(f) + .03 + .022 * k + rng.uniform(0, .01), -20 - 2 * k, -p)     # springs open again
    e = s.sosfiltfilt(s.butter(1, 14, fs=SR, output="sos"), e); put(b, h * (.12 + .88 * np.clip(e, 0, 1)) * (.6 + .4 * u), 0, -12)
    for x in (b, c): x[n - 240:n] *= np.linspace(1, 0, 240)[:, None]; x[n:] = 0
    return b, c, 0.0

@sound("grip", "hit", -11)
def _(rng, lead=S(5)):
    """a flat hand closes round a wrist. It asks, it does not grab: paper comes over, lies down, four fingers follow one after another, one small squeeze, then it just holds"""
    b, c = buf(lead + 1.1), buf(lead + 1.1); put(b, air(lead, 220, 1700, rng, .95, 1.6), 0, -20, [-.4, 0]); put(b, fade(flat(.80), .003, .02), lead, -5, 0, True)
    put(c, F(crease(3, lead, 2, 0, 0, .3, .6), ("lp", 7000)), 0)
    for i, (t, g) in enumerate(((.14, -12), (.25, -14), (.345, -16), (.43, -19))): put(c, F(crease(1, S(2), i, 0, g, .08, .5, .8), ("lp", 6000)), lead + t - S(2), 0, .3 - .2 * i)
    k = nrm(F(rs(cut("map_fold", .53, .78, .05, .1), .6), ("bp", 250, 4200))); put(c, k * arch(len(k), .4, 1.2, 1.4), lead + .52, -17); return b, c, lead                         # the squeeze: one slow crumple

# ------------------------------------------------------------------------------------------------- s11 wrist, s12 face
def hairline(rng, d, which, lo, hi, pan, glide=0.0):
    """a crease drawing itself in skin: a thread of hiss at steady speed, with fibres giving way one by one"""
    m = int(d * SR); u = np.linspace(0, 1, m); c = buf(d + .3); put(c, thread(rng, d, lo, hi, glide) * (np.minimum(1, u / .015) * (.5 + .5 * u))[:, None], 0, -17, pan); put(c, line(which, d), 0, 0)
    c[m - 60:m] *= np.linspace(1, 0, 60)[:, None]; c[m:] = 0; return c

@sound("wrist_line", "start", -17)
def _(rng, d=S(26)):
    c = hairline(rng, d, "wrist", 900, 4200, [-.45, .45], .3); put(c, rs(snap("card"), 1.35), d + .004, -6, .4, True); b = buf(d + .3)
    put(b, nrm(F(cut("pinch", .1, .85), ("bp", 400, 3000))), .02, -24, [-.4, .3]); return b, c, 0.0                     # skin, not paper, under it

@sound("hand_tip", "hit", -21)
def _(rng, lead=S(9)):
    """the hand goes over along the line. Almost nothing: the air under it, and one flat pat"""
    b, c = buf(lead + .22), buf(lead + .22); put(b, air(lead, 160, 1500, rng, .93, 1.8), 0, -11); put(b, pat(.82), lead, 0, 0, True)
    for i in range(7): put(c, rs(pick(.3, rng, .2), .9), lead * (.25 + .1 * i), -22 + rng.uniform(-3, 2), .4 - .1 * i)
    put(c, rs(snap("card"), 1.1), lead, -9, 0, True); return b, c, lead

@sound("face_line", "start", -17)
def _(rng, d=S(20)):
    """forehead to chin, dead centre, sinking as it goes; where it crosses the iris it is wet for one instant"""
    c = hairline(rng, d, "face", 1300, 5200, [0, 0], -1.0); b = buf(d + .3); put(b, F(rs(cut("drop_paper", .165, .24), 1.5), ("hp", 500)), d * .42, 6, 0, True)
    c[int(d * .42 * SR) - 300:int(d * .42 * SR) + 900] *= .3; return b, c, 0.0

@sound("face_slip", "hit", -13)
def _(rng, lead=.03):
    """two halves, a hair apart: one tick, heard twice, once on each side"""
    b, c = buf(.3), buf(.3); hp = ("hp", 400); put(c, F(rs(snap("card"), 1.28), hp), lead, 0, -.95, True); put(c, F(rs(snap("card"), 1.2), hp), lead + .019, -1.5, .95, True)
    put(c, rs(snap("map"), 1.6)[:int(.05 * SR)], lead + .002, -13, -.6, True); put(b, F(pat(1.5), ("hp", 200)), lead, -15, 0, True); return b, c, lead

@sound("tear", "hit", -18)
def _(rng, d=S(17)):
    """one drop finds the crease and follows it down: stick, slip, stick, slip, then it lets go and lands on cloth"""
    b, c = buf(d + .35), buf(d + .35); t = 0.03; drop = cut("drop_paper", .16, .30, .002, .04)
    while t < d - .1:                                                         # each slip is a tiny bubble-chirp in water
        k = t / d; L = int(rng.uniform(.006, .014) * SR); q = np.arange(L) / SR; f0 = rng.uniform(1900, 3400) * (1 - .3 * k); y = np.sin(2 * np.pi * (f0 * q + f0 * rng.uniform(4, 9) * q * q)) * np.exp(-q / .0022) * np.minimum(1, q / .0006)
        put(b, fade(y, .0004, .003), t, -23 + rng.uniform(-6, 3), 0); put(b, F(rs(pick(.5, rng, .3), .8), ("lp", 3500)), t + .004, -27 + rng.uniform(-4, 3)); t += rng.uniform(.035, .11) * (1.25 - .6 * k)
    h = F(noise(int(d * SR), rng), ("bp", 1800, 5200)); put(b, nrm(h) * arch(len(h), .8, 1.5, .5) * (.6 + .4 * np.sin(2 * np.pi * 5.3 * np.arange(len(h)) / SR)), 0, -31)
    put(b, nrm(drop), d, 0, 0, True); put(c, pat(1.5), d + .002, -16, 0, True); return b, c, d

# ---------------------------------------------------------------------------------------------------- s13 the room folds
# Each fold halves the room, so every length in it shrinks by the square root of two: pitch rises by exactly that (six semitones), the run gets
# shorter, the space left to ring gets smaller. Eight folds take it from a building to a fingertip.
GAP = [10, 18, 14, 12, 10, 8, 6, 5]
def roomfold(k, rng, things):
    lead = S(min(GAP[k] - .6, 16)); tail = max(.12, 1.7 * .62 ** k); b = buf(lead + tail)
    for x, t, g, p in things: put(b, x, lead + t, g, p, t >= 0 and len(x) < .7 * SR)
    side = -1 if k % 2 else 1; a = air(lead, 70 * 1.3 ** k, 700 * 1.25 ** k, rng, .985, 2.0 + .1 * k); put(b, a, 0, -13 - 1.6 * k, [.8 * side * .8 ** k, -.5 * side * .8 ** k])
    c = crease((8, 8, 7, 6, 5, 4, 3, 2)[k], lead, (0, 1, 2, 0, 5, 1, 2, 3)[k], .2 * side * .8 ** k, 0, tail, .95 ** k); ir = room(max(.06, 1.1 * .66 ** k), 4200, 20 + k, .012 * .7 ** k); g = -16 - 1.3 * k
    if k < 5: settle(c, rng, lead + .03, .8 * .7 ** k, int(50 * .75 ** k), -14, .9 * .8 ** k, .5 * 1.2 ** k)
    q = int((lead - .018) * SR); z = b[:int((lead - .002) * SR)]; z[q - 200:q] *= np.linspace(1, .03, 200)[:, None]; z[q:] *= .03
    return sat(wet(b, ir, g), 1.6), sat(wet(c, ir, g), 1.6), lead

wood = lambda a, z, r, lo=70, hi=8000: nrm(F(rs(raw("beam")[int(a * SR):int(z * SR)].mean(1), r), ("hp", lo), ("lp", hi)))
glass = lambda a, z, r: nrm(F(rs(raw("panes")[int(a * SR):int(z * SR)].mean(1), r), ("hp", 160)))
slam = lambda r: rs(snap("slam"), r)

@sound("room1", "hit", -1.0)
def _(rng): return roomfold(0, rng, [(fade(wood(.10, .95, 1.5) * np.linspace(.3, 1, int(.85 / 1.5 * SR)), .01, .01)[-int(.36 * SR):], -.375, -13, -.5), (slam(.5), .002, -12, -.25), (mass(.36, .22), .001, -3, .3), (rs(snap("board"), .42), .004, -7, .4), (glass(.36, 1.1, .8), .035, -13, -.8), (thump(41, .13, rng), 0, -5, 0)])
@sound("room2", "hit", -2.0)
def _(rng): return roomfold(1, rng, [(wood(.72, 1.35, 1.05), -S(16), -14, .6), (slam(.6), .001, -13, .3), (mass(.45, .16), .001, -4, -.3), (glass(.50, .95, .9), .02, -15, -.6), (thump(52, .09, rng), 0, -7, 0)])
@sound("room3", "hit", -3.2)
def _(rng):                                                               # the shelves: everything on them knocks once
    k = nrm(F(raw("building_a")[int(.36 * SR):int(1.0 * SR)].mean(1), ("hp", 90))); return roomfold(2, rng, [(fade(rs(k, 1.25), .002, .03), -S(12.5), -13, -.4), (slam(.75), .001, -13, -.2), (mass(.56, .11), .001, -5, .2), (fade(rs(k[:int(.2 * SR)], 1.1), .001, .08), .004, -9, .5), (nrm(cut("building_b", .30, .5)), .012, -13, -.5), (thump(66, .06, rng), 0, -9, 0)])
@sound("room4", "hit", -4.4)
def _(rng):                                                               # the lamp: thin metal, once
    l = nrm(F(rs(raw("bell")[int(.0 * SR):int(.30 * SR)].mean(1), .62), ("hp", 800), ("lp", 7000))) * np.exp(-np.arange(int(.30 * SR / .62)) / SR / .05)[:int(.30 * SR / .62)]
    return roomfold(3, rng, [(slam(.92), .001, -13, .2), (mass(.7, .08), .001, -6, -.2), (fade(l, .001, .05), .0, -20, .5), (wood(1.40, 1.62, 1.3), .003, -10, -.3), (thump(84, .045, rng), 0, -10, 0)])
@sound("room5", "hit", -6)
def _(rng): return roomfold(4, rng, [(mass(.9, .05), .001, -7, -.15), (rs(snap("cloth2"), .7), 0, -9, .2), (thump(105, .03, rng), 0, -13, 0)])
@sound("room6", "hit", -8)
def _(rng): return roomfold(5, rng, [(mass(1.1, .035), .001, -9, .1), (rs(snap("cloth"), .85), 0, -8, -.1), (pat(.7), 0, -7, 0)])
@sound("room7", "hit", -10)
def _(rng): return roomfold(6, rng, [(rs(snap("cloth2"), 1.1), 0, -7, 0), (pat(.85), 0, -6, 0)])
@sound("room8", "hit", -12)
def _(rng): return roomfold(7, rng, [(rs(snap("cloth"), 1.3), 0, -8, 0), (pat(1.05), 0, -6, 0)])
@sound("square", "hit", -12)
def _(rng, lead=.03):
    """one small cloth square on old wood, no room round it any more"""
    b, c = buf(.4), buf(.4); put(b, pat(.68), lead, 0, 0, True); put(b, thump(130, .018, rng), lead, -8); put(b, rs(snap("cloth2"), .8), lead, -12, 0, True); put(b, pat(1.0), lead + .062, -17, 0, True); k = nrm(F(rs(cut("sheet_snap", .62, .95, .03, .12), 2.1), ("bp", 900, 7000))); put(b, k, lead + .05, -21, [-.15, .15])         # the neckerchief settles
    put(c, rs(snap("card"), .95), lead, -14, 0, True); return b, c, lead

# ------------------------------------------------------------------------------------------------ s14 the eye, the bell
def lid(rng, r=1.0, wetness=1.0):
    """one eyelid: the lashes part (dry tick), the eye shows (wet tick, 25-45 ms later)"""
    x = buf(.16).mean(1); a = F(pick(.35, rng, .3), ("lp", 7500 * r), ("hp", 700)); w = cut("drop_paper", .172, .235, .001, .03); w = nrm(fade(F(rs(w * np.exp(-np.arange(len(w)) / SR / .013), 1.45 * r), ("hp", 600), ("lp", 6000)), .0022, .008))
    q = np.stack([x, x], 1); put(q, fade(nrm(a)[:int(.010 * SR)], .0018, .004), .004, -9); put(q, w, .004 + rng.uniform(.020, .040) / r, -1 + 6 * (wetness - 1)); return q.mean(1)

@sound("last_eye", "hit", -20)
def _(rng, lead=S(3)):
    b, c = buf(.5), buf(.5); put(b, nrm(F(cut("pinch", .52, .86, .03, .05), ("bp", 350, 5000))), 0, -15); y = lid(rng, .8, 1.2); put(b, y, lead, 0, 0, True); put(c, rs(pick(.2, rng, .1), .7), lead - .05, -14); return b, c, lead

@sound("ding", "hit", -6)
def _(rng, lead=.01):
    """the desk bell, once. Nobody touches it. 1052 Hz (a C, nine cents sharp) with 2759 and 5132 above it"""
    b = buf(4.4); x = raw("bell_b")[: int(4.05 * SR)]; n = len(x); t = np.arange(n) / SR; x = F(x, ("hp", 500), ("pk", 1052, 4, 6), ("pk", 8900, 1, -5)); x = x * np.where(t < 2.4, 1, np.cos(np.clip((t - 2.4) / 1.6, 0, 1) * np.pi / 2) ** 2)[:, None]
    i = attack(x, .5); put(b, nrm(fade(x, .0004, .01)), lead - i / SR, 0)
    m = np.arange(int(4.3 * SR)) / SR; y = (.11 * np.sin(2 * np.pi * 1052 * m) * 10 ** (-3 * m / 5.6) + .012 * np.sin(2 * np.pi * 2759 * m) * 10 ** (-3 * m / 3.2)) * np.sin(np.clip((m - 2.4) / 1.6, 0, 1) * np.pi / 2) ** 2      # takes over as the take runs out, so the tail never stops short
    put(b, fade(y, .002, .9), lead); put(b, rs(snap("latch"), 2.2)[:int(.02 * SR)], lead, -21, 0, True); return wet(b, room(.45, 7000, 31), -21), buf(4.4), lead

# ------------------------------------------------------------------------------------- s15 every pigeonhole, s16 the title
@sound("eyelids", "start", -11)
def _(rng, d=S(40), n=84, late=False):
    """one. another. three. then all of them, spreading outwards from the middle; they stop together, and it is still"""
    b, c = buf(S(44)), buf(S(44)); u = np.arange(n - 5) / (n - 5); a = 2.6; first = np.array([0, .30, .52, .69, .82])
    T = np.r_[first, .92 + np.log(1 + u * (np.exp(a) - 1)) / a * (d - .92)]
    for i, t in enumerate(T):
        k = t / d; far = rng.uniform(0, 1) * k; p = rng.choice([-1, 1]) * rng.uniform(.1, 1) * (.15 + .85 * k); g = (-3 if i < 5 else -9 - 9 * far + rng.uniform(-4, 3)); r = (rng.uniform(.8, .95) if i < 5 else rng.uniform(.85, 1.75))
        x = lid(rng, r, 1.1 if i < 5 else rng.uniform(.6, 1.1)); put(b, F(x, ("lp", 12000 * .45 ** far)), t + rng.uniform(-.004, .004) * (i > 4), g + 4 * u[max(0, i - 5)], p * .9)
        if i > 4 and i % 2: put(c, rs(pick(.55, rng, .4), rng.uniform(.8, 1.3)), t + rng.uniform(0, .02), -19 - 8 * far, p)       # the cloth round it gives a little
    ir = room(.5, 5500, 41); b, c = wet(b, ir, -15), wet(c, ir, -15); q = int((d + .07) * SR); f = np.ones(len(b)); f[q:] = np.exp(-np.arange(len(b) - q) / SR / .03); b *= f[:, None]; c *= f[:, None]
    if late: put(b, lid(rng, .78, 1.2), S(49), -3, -.12)
    return b, c, 0.0

@sound("pinch", "hit", -17)
def _(rng, lead=S(2)):
    """our finger and thumb: skin on wool, and the corner starts to lift"""
    b, c = buf(.6), buf(.6); put(b, pat(1.25), lead, 0, .1, True); put(b, nrm(F(cut("pinch", .55, 1.0, .02, .06), ("hp", 250), ("lp", 7000))), lead + .03, -7, .1); put(b, nrm(F(rs(cut("cloth_fold", .8, 1.2), 1.2), ("bp", 300, 5000))), 0, -17, .1)
    put(c, rs(snap("tick"), 1.2), lead + S(6), -8, .15, True); return b, c, lead

@sound("title_line", "start", -16)
def _(rng, d=S(7)):
    """the line runs through FOLDED: one letter a frame, left to right, six small ticks on one thread"""
    b, c = buf(d + .12), buf(d + .12); put(c, thread(rng, d, 900, 5200, .4) * np.linspace(.4, 1, int(d * SR))[:, None], 0, -15, [-.6, .6])
    for i in range(6): p = -.6 + .24 * i; put(c, F(rs(snap("card"), 1.25 + .05 * i), ("hp", 250)), S(i + 1), -5 + .8 * i, p, True); put(c, rs(pick(.6, rng, .2), 1.1), S(i + 1.45), -13, p, True)
    c[int(d * SR) + 900:] = 0; return b, c, 0.0

@sound("title_shut", "hit", -3)
def _(rng, lead=S(9)):
    """in the black: a straight run, then a cover closing. Nothing after it, not even a room"""
    b, c = buf(lead + .30), buf(lead + .30); put(b, air(lead, 120, 1400, rng, .985, 2.4), 0, -20); put(b, rs(snap("board", .034), .86), lead, 0, 0, True); put(b, rs(snap("slam", .03), 1.05), lead + .0005, -8, 0, True); put(b, thump(74, .03, rng), lead, -7)
    c = crease(4, lead, 2, 0, -2, .30, r=.92); q = int((lead + .10) * SR)
    f = np.ones(len(b)); f[q:] = np.exp(-np.arange(len(b) - q) / SR / .028); return b * f[:, None], c * f[:, None], lead

# --------------------------------------------------------------------------------------------------------------------- out
def render(name, fn, sync, peak):
    b, c, hit = fn(np.random.default_rng(seed(name))); n = max(len(b), len(c)); b, c = (np.pad(q, ((0, n - len(q)), (0, 0))) for q in (b, c)); x = b + c
    if sync == "hit" and name != "tear":                                      # round off whatever sticks out before the hit, so the hit stays the tallest thing
        h = int((hit - .003) * SR); top = np.abs(x[h:h + 1200]).max() * G(-8); w = np.abs(x[:h]).max(1); red = np.minimum(1, top / np.maximum(1e-9, ndimage.maximum_filter1d(w, 480)))
        red = ndimage.uniform_filter1d(red, 480)[:, None]; b[:h] *= red; c[:h] *= red; x = b + c
    k = G(peak) / np.abs(x).max(); return fade(x * k, .0005, .012), fade(b * k, .0005, .012), 0.0 if sync == "start" else hit

def write(path, x): path.parent.mkdir(exist_ok=True); sf.write(path, x, SR, subtype="PCM_24")

def main():
    stem = np.zeros((1062 * FR, 2)); mats = stem.copy(); cues = []; only = sys.argv[1:]
    for name, (fn, sync, peak) in {**OUT, **{f"slow_{k}": v for k, v in SLOW.items()}}.items():
        x, b, at_s = render(name, fn, sync, peak); fast = name in OUT; base = f"pick_{name}" if fast else f"slow/{name[5:]}"; at = EVENTS.get(name)
        if not only or name in only: write(HERE / f"{base}.wav", x); write(HERE / "mat" / f"{name}.wav", b)
        if fast:
            start = at * FR - int(round(at_s * SR))
            for tr, q in ((stem, x), (mats, b)): i = max(0, start); y = q[i - start:][:len(tr) - i]; tr[i:i + len(y)] += y
        cues.append(dict(name=name, file=f"sound/foley_2/{base}.wav", mat=f"sound/foley_2/mat/{name}.wav", event_frame=at, sync=sync, sync_seconds=round(at_s, 4), file_starts_at_frame=None if at is None else round(at - at_s * 24, 2),
                         seconds=round(len(x) / SR, 3), peak_dbfs=peak, what=" ".join((fn.__doc__ or "").split())))
    write(HERE / "stem.wav", stem); write(HERE / "stem_mat.wav", mats); (HERE / "cues.json").write_text(json.dumps(cues, indent=1, ensure_ascii=False)); print("peak of stem", round(float(db(np.abs(stem).max())), 2))
main()
