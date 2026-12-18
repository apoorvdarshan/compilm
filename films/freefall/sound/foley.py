# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0"]
# ///
"""Free Fall | run `uv run sound/foley.py` from the film directory. No playback.
All times are seconds. Levels are dB relative to the loudest short window,
before master gain. Every source except the named Compilm samples is synthesized.
"""
from functools import cache
from pathlib import Path

import numpy as np
import pyloudnorm as loud
import soundfile as sf
from scipy import signal as s, ndimage
from scipy.interpolate import PchipInterpolator

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
TAU = 2 * np.pi
rng = np.random.default_rng(352119)
mix = np.zeros((60 * SR, 2))
send = np.zeros(len(mix))
TARGET = -18.0
TRIM = dict(air=0, pip=0, kitten=0, foley=0, town=0)


def clock(d):
    return np.arange(round(d * SR)) / SR


def curve(t, values):
    return PchipInterpolator(np.linspace(0, t[-1], len(values)), values)(t)


def gain(db):
    return 10 ** (db / 20)


def db(x):
    return 20 * np.log10(np.maximum(1e-10, x))


def band(x, lo, hi):
    return s.sosfilt(s.butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def noise(t, lo, hi):
    x = band(rng.standard_normal(len(t)), lo, hi)
    return x / x.std()


def sway(t, hz):
    return curve(t, rng.normal(size=max(3, round(t[-1] * hz))))


def env(t, attack, release):
    return np.sin(np.minimum(1, np.minimum(t / attack, (t[-1] - t) / release)) * np.pi / 2) ** 2


def put(at, x, level, pan=0, wet=.13, bus='foley'):
    # A sliding 40 ms window keeps the level of tiny hits predictable.
    n = min(len(x), 1920)
    power = np.cumsum(np.r_[0., x*x])
    rms = np.sqrt(np.max(power[n:] - power[:-n]) / n)
    x = x * (gain(level + TRIM[bus]) / max(rms, 1e-8))
    angle = (np.linspace(*pan, len(x)) if isinstance(pan, tuple) else pan)
    angle = (1 + angle) * np.pi / 4
    sl = slice(round(at*SR), round(at*SR)+len(x))
    mix[sl, 0] += x * np.cos(angle)
    mix[sl, 1] += x * np.sin(angle)
    send[sl] += x * wet


@cache
def sample(name):
    # Existing, versioned ElevenLabs effects from Anyway and Four; no live calls.
    folder = 'four/audio/sfx' if name == 'gasp' else 'anyway/audio/clips'
    x, rate = sf.read(ROOT.parent / folder / (name+'.mp3'), always_2d=True)
    return s.resample_poly(x.mean(1), SR, rate)


def take(at, name, start, duration, speed, level, pan=0, lo=60, hi=11000,
         fade=(.003, .035), wet=.13, bus='foley'):
    t = clock(duration)
    x = sample(name)
    y = np.interp((start + t*speed)*SR, np.arange(len(x)), x, right=0)
    put(at, band(y, lo, hi)*env(t, *fade), level, pan, wet, bus)


def phase(freq):
    return np.cumsum(freq) * (TAU / SR)


def call(at, d, pitches, level, kind='coo', pan=0, wet=.2):
    """Moving vocal resonances. The kitten opens from nasal /m/ through /ia/ to /u/.
    Pip has a rolling throat, two beak resonances, a breath edge and occasional cracks.
    """
    t = clock(d)
    u = t/d
    cat = kind == 'mew'
    cry = kind in ('cry', 'mew', 'gull')
    opening = curve(t, [.01,.36,.94,1,.96,.84,.66,.21,.03] if cat
                    else [.12,.79,1,.88,.81,.3,.05])
    pitch = curve(t, pitches)
    pitch *= 1 + .009*sway(t, 48) + .004*sway(t, 250)
    pitch *= 1 + (.031 if cry else .018)*np.sin(TAU*(6.5*t + .16*sway(t, 4))) * u**.5
    roll = np.sin(phase(23 + 5*sway(t, 7)))
    pitch *= 1 + (.014 if cry else .025)*roll
    p = phase(pitch)
    if cat:
        formants = [(600+730*opening, 310, 1.2),
                    (1650+1350*opening-780*u, 430, .88), (3970, 580, .38)]
    elif cry:
        formants = [(760+260*opening, 290, 1), (1620+540*opening, 410, .74),
                    (3080, 490, .34)]
    else:
        formants = [(380+140*opening, 240, 1), (860+190*opening, 260, .43),
                    (1990, 470, .12)]
    y = np.zeros_like(t)
    for h in range(1, 13):
        weight = sum(a*np.exp(-.5*((pitch*h-f)/b)**2) for f,b,a in formants)
        y += (.075 + weight)*np.sin(h*p + .4*np.sin(h*2.5)) / h**(.68 if cry else 1.25)
    # Prevent a disappearing fundamental on high, short questions.
    y += (.25 if cry else .42)*np.sin(p)
    y *= 1 + (.08 if cry else .26)*roll + .065*sway(t, 83)
    if cry:
        y += .12*np.sin(p*.5)*opening + .09*noise(t, 900, 3700)*opening
        y *= 1 + .13*noise(t, 20, 150)
    else:
        y += .082*noise(t, 410, 1600) + .13*np.sin(.5*p)*opening
        y += (.18+.085*roll)*np.sin(2*p+.3)*opening
    y += .046*noise(t, 1700, 4900)*(1-opening)
    shape = curve(t, [.16,.69,1,.92,.81,.89,.7,.4,.08] if cat else [.33,1,.87,.89,.64,.35,.09])
    if kind == 'gull':
        y = band(y, 660, 2700)
    put(at, np.tanh(y)*shape*env(t, min(.022,d*.18), d*.19), level, pan, wet,
        'kitten' if cat else 'town' if kind=='gull' else 'pip')


def coo(at, pitch=1, level=-18, pan=0, scale=1):
    # Pip's signature: an upbeat, a rolled downstroke, then a little catch.
    for offset, d, notes, delta in [(0,.154,[315,447,465,396],-2),
                                    (.138,.39,[335,295,351,344,280,246],0),
                                    (.51,.113,[265,317,248],-5)]:
        call(at+offset*scale, d*scale, np.array(notes)*pitch, level+delta, pan=pan)


def breath(at, level, speed=1.6, pan=0):
    take(at, 'gasp', .976, .54/speed, speed, level-3, pan, 210, 5000, bus='pip')
    take(at-.024, 'inhale', 0, .59/speed, speed*1.13, level, pan, 550, 6300,
         (.033,.07), bus='pip')


def purr(at, d):
    t = clock(d)
    glottis = phase(24 + 1.25*sway(t, 6)+.5*sway(t, 60))
    pulse = (.5+.5*np.sin(glottis))**12
    air = noise(t, 240, 670) + .24*noise(t, 800, 2700)
    y = band(pulse, 98, 710) + (.28*pulse+.028)*air
    put(at, y*env(t,.14,.26)*curve(t,[.3,1,.86,.22,.8,.9,.25]), -19,.22,.09,'kitten')


def slide(at, d, pitches, level, pan=0, shape=(.18,1,.88,.67,.39,.03), wet=.19):
    t = clock(d)
    p = phase(curve(t, pitches)*(1+.004*sway(t, 40)+.006*np.sin(TAU*7*t)))
    breathy = noise(t, 700, 4700)
    y = np.sin(p)+.12*np.sin(2*p)+.035*np.sin(3*p)+.087*breathy
    put(at, y*(1+.08*sway(t, 16))*curve(t, shape)*env(t,.016,.041),level,pan,wet)


def wind(at, d, levels, width=.73):
    t = clock(d)
    for side in [-1,1]:
        low = noise(t, 61, 303)*(1+.17*sway(t, 6))
        silk = noise(t, 370, 1440)*.44 + noise(t, 1770, 6800)*.19
        y = low + silk*(1+.19*sway(t, 4))
        put(at, y*gain(curve(t,levels)-max(levels))*env(t,.065,.1),
            max(levels), side*width, .015, 'air')


def passby(at, d, level, pan=(-.7,.7), size=1):
    """Anchor on nearest approach; warp filtered air through a Doppler curve."""
    t = clock(d)
    speed = 1.05-.57*np.tanh((t/d-.42)*7)
    src = clock(1.7*d)
    x = noise(src, 90*size, 275*size)+.55*noise(src, 410*size, 740*size)
    x += .27*noise(src, 1100*size, min(4750*size, 15000))
    y = np.interp(np.cumsum(speed), np.arange(len(src)), x)
    y *= curve(t,[0,.14,.55,1,.67,.33,.14,.055,0])*env(t,.01,.01)
    put(at-.375*d,y,level,pan,.17,'air')


def hit(at, level, pitch=1, pan=0, d=.25):
    t = clock(d)
    p = phase(pitch*(71+182*np.exp(-t/(.072*d))))
    y = np.sin(p)+.38*np.sin(2*p)+.51*noise(t,82*pitch,470*pitch)
    y += np.exp(-t/.013)*noise(t,580,5800)
    put(at, y*np.exp(-5*t/d)*env(t,.002,.022), level, pan)


def slap(at, level, speed=1, pan=0):
    take(at-.008,'thwack_3',.143,.29/speed,speed,level,pan,450,7400)
    hit(at,level+1,speed,pan)


def pop(at, level, freq=500, pan=0, d=.072):
    t = clock(d)
    p = phase(freq*(.54+1.48*(1-np.exp(-4*t/d))))
    y = np.sin(p)+.23*np.sin(2*p)+.28*noise(t,360,3100)
    put(at, y*np.exp(-5*t/d)*env(t,.0018,.007), level, pan)


def flutter(at, d, level, pan=0, bright=1):
    t = clock(d)
    y = noise(t,210*bright,970*bright)+.5*noise(t,1420*bright,6200*bright)
    y *= (.55+.38*sway(t, 58)+.19*sway(t, 260)) * env(t,d*.31,d*.58)
    put(at,y,level,pan,.08)


def wing(at, level, size=1, pan=0):
    take(at-.049/size,'tail_swish',0,.205/size,size,level,pan,95,2400)
    flutter(at-.036/size,.15/size,level-3,pan,size)
    flutter(at+.046/size,.084/size,level-8,pan,1.32*size)


def twang(at, level, freq, pan):
    # Stiff string modes rapidly fan out, then relax together.
    t = clock(.85)
    f = freq*(1+.89*np.exp(-t*23)+.36*np.cos(39*t)*np.exp(-t*4.5))
    p = phase(f)
    y = sum(np.sin(p*h*(1+.0012*h*h))*np.exp(-(4.8+1.45*h)*t)/h**.62
            for h in range(1,14))
    put(at, y*env(t,.001,.07),level,pan)


def crunch(at, level, speed=1, pan=0):
    take(at,'house_crunch',.006,.36/speed,1.75*speed,level,pan,870,10600)
    hit(at,level-2,2*speed,pan,.14)
    for i in range(14):
        dt = rng.uniform(0,.2)/speed
        flutter(at+dt,rng.uniform(.009,.035), level-6-38*dt,pan,1.65)


def splat(at, level, pan, scale=1):
    take(at-.045*scale,'splash',.064,.51*scale,2/scale,level,pan,155,8000)
    for i in range(22):
        dt = rng.exponential(.107)
        pop(at+dt*scale,level-6-33*dt,rng.uniform(180,790)/scale,
            pan+rng.uniform(-.23,.23),rng.uniform(.039,.103)*scale)


def gulp(at, level):
    call(at-.054,.208,[260,211,140,154,241],level-4)
    pop(at,level-2,210,d=.115)
    pop(at+.114,level,372,d=.09)
    hit(at+.15,level-6,1.64,d=.118)


def leaves(at,d,level):
    for i in range(round(51*d)):
        dt = rng.uniform(0,d)
        pan = rng.uniform(-.91,.91)
        vel = level+rng.uniform(-9,0)-13*dt/d
        flutter(at+dt,rng.uniform(.025,.115),vel,pan,rng.uniform(1.15,2.3))
        if i%4==0:
            take(at+dt,'house_crunch',rng.uniform(.04,.41),.088,1.57,vel-2,pan,2600,9300)


def harbor():
    # Breakers, cicadas, a pair of gulls out over the water.
    for at,d,start,speed,level in [(0,7.8,.2,1.15,-33),(16.45,2.6,5,.91,-35),
                                   (21.94,2.52,2.2,1.12,-34),(27.96,4.1,4.3,1.27,-34),
                                   (44.35,8.8,0,1.09,-32),(52.65,4.1,3.5,.96,-36)]:
        take(at,'amb_evening',start,d,speed,level,-.52,145,5400,(.19,.42),.06,'town')
        take(at,'amb_evening',start+.22,d,speed*.94,level-2,.65,120,3800,(.24,.39),.06,'town')
    for at,pan,level in [(1.19,-.55,-32),(2.57,.4,-37),(16.79,.66,-39),
                         (45.44,.58,-30),(48.47,-.62,-29),(51.69,.5,-38)]:
        f = rng.uniform(.77,1.18)
        call(at,.45/f,np.array([630,886,900,790,545,489])*f,level,'gull',pan,.49)
        call(at+.46/f,.23/f,np.array([704,883,740,600])*f,level-3,'gull',pan,.49)


def jump():
    wind(0,3.38,[-34,-31,-36,-32,-34,-24,-33])
    flutter(.12,.55,-30,-.33)
    coo(.24,1.08)
    breath(1.05,-24,1.09)
    call(1.76,.3,[310,420,583,505],-20)
    passby(2.28,.93,-21,(.25,-.25),.69)
    slide(2.27,.78,[840,620,340,238],-30)
    gulp(3.30,-19)
    wind(3.62,4.45,[-35,-32,-28,-31,-35,-36,-41])
    for i,at in enumerate([3.79,3.99,4.20,4.34,4.46,4.57,4.67,4.75]):
        pan = -.19+.052*i
        hit(at,-24+i*.5,3.16+(-1)**i*.47,pan,.086)
        flutter(at-.027,.084,-27,pan,1.58)
    call(4.78,.223,[404,286,203,250],-19)
    hit(4.78,-21,1.47)
    passby(5.12,.59,-15,(-.29,.51))
    wing(5.052,-18,.81)
    call(5.13,.5,[324,435,627,664,531],-18)
    flutter(5.66,.32,-28,.46)
    wing(6.02,-23,.5)
    passby(6.38,1.54,-28,(.6,-.43),.71)
    pop(7.18,-24,793)
    flutter(7.46,.16,-25)
    breath(7.65,-21,1.91)
    hit(8.02,-17,.83)
    slide(8.01,.445,[1145,1100,571,312,206],-19)
    wind(8.26,4.46,[-34,-25,-24,-21,-24,-26,-21,-25])
    passby(8.56,.62,-18)
    call(8.65,.81,[368,690,851,729,764,655,483,318],-14,'cry')
    for i in range(16):
        wing(8.67+.174*i,-22+rng.uniform(-3,1),rng.uniform(1.12,1.73),(-1)**i*.39)
    passby(9.99,.62,-16,(.78,-.62),.78)
    call(10.17,.35,[481,617,504,348],-19,'cry',-.2)
    passby(10.97,.48,-18)


def laundry():
    for i,at in enumerate([11.62,12.02,12.33,12.51]):
        side = (-1)**i*.85
        passby(at,.29,-21+i,(side,-side),1.72)
        flutter(at-.06,.22,-24,-side*.59)
    slap(12.70,-17,.89)
    flutter(12.68,.34,-19)
    twang(12.71,-19,119,-.24)
    # Tension climbs in little steps as the fabric takes the weight.
    t=clock(.65)
    p=phase(curve(t,[140,182,274,307,319,374])*(1+.037*sway(t,43)))
    y=sum(np.sin(i*p)/i for i in range(1,8))*(.6+.38*sway(t,38))
    put(12.7,y*env(t,.11,.035),-23)
    call(12.86,.444,[348,367,415,471,631],-21)
    slap(13.35,-16,1.28)
    twang(13.35,-15,182,.23)
    passby(13.64,.51,-18,(.52,-.61))
    flutter(13.54,.45,-22,-.25)
    hit(14.15,-16,1.22)
    twang(14.15,-17,253,-.42)
    flutter(14.12,.26,-19,.25)
    pop(14.29,-20,321)
    wind(14.36,2.14,[-34,-31,-33,-32,-24])
    call(14.68,.34,[282,272,342,539,497],-20)
    for at in [15.28,15.41]:
        pop(at,-24,906)
    pop(16,-21,550)
    passby(16.12,.42,-18,(-.1,.87),1.49)
    flutter(16,.37,-21,.53)


def wedding():
    coo(16.64,.81,-24,-.47,.89)
    coo(17.06,1.32,-23,.42,.84)
    slide(17.79,.886,[1680,1520,1270,860,431,231],-18,(.4,0),
          (.05,.14,.31,.65,1,.78))
    passby(18.61,.42,-17,(.24,0),.73)
    slap(18.65,-16,.83)
    splat(18.65,-15,0)
    for side in [-1,1]:
        breath(18.78+side*.045,-21,1.6+.39*side,.55*side)
        splat(18.94+.1*side,-21,side*.54,.6)
        call(19.24+side*.106,.414,np.array([295,532,561,420,272])*(1+.26*side),
             -19,'cry',side*.51)
    for at,f,pan in [(19.71,399,.63),(19.92,535,-.4),(20.06,683,-.37)]:
        pop(at,-22,f,pan)
    flutter(20.36,.32,-25)
    pop(20.68,-16,257,d=.132)
    splat(20.70,-18,.04,.88)
    passby(20.92,.73,-18,(-.15,.58))
    call(21.08,.46,[519,658,543,362,279],-20,'cry',.27)
    wind(20.76,1.29,[-31,-24,-28,-26])


def deli():
    # Reflected glint on a plate, with one small sympathetic glass resonance.
    t=clock(.76)
    y=sum(np.sin(TAU*t*f)*np.exp(-t*r)*a for f,r,a in
          [(1740,6,1),(1747,7,.45),(3817,10,.37),(5536,15,.18)])
    put(22.70,y*env(t,.002,.09),-24,.2,.32)
    flutter(22.51,.34,-31,.17,2)
    passby(23.85,.54,-18,(.85,-.38),1.1)
    crunch(23.90,-17,.82)
    pop(23.94,-19,306)
    take(24.21,'thwack_2',.053,.14,1.33,-26,-.38,800,6400)
    take(24.234,'splash',.103,.24,2.6,-24,.43,580,4500)
    wind(24.09,3.68,[-27,-24,-29,-25,-24,-31])
    for i,at in enumerate([24.65,24.95,25.20,25.45,25.70,25.95,26.20,26.48,26.90]):
        side=.32*(-1)**i
        passby(at-.112,.25,-23,(side*2,0),1.48)
        if i in [0,3,5,8]:
            crunch(at,-19 if i<8 else -15,1.34-.062*i,side)
        else:
            hit(at,-21,2.9+side,side,.09)
            pop(at,-20,308+29*i,side)
            flutter(at,.097,-24,side)
        if i in [1,4,7]:
            call(at+.017,.114,[343,442+25*i,275],-23,pan=side)
    gulp(27.55,-17)
    call(27.73,.237,[301,338,295,202],-20)


def rescue():
    wind(28,3.85,[-35,-33,-30,-36,-29,-32])
    leaves(28.04,.5,-29)
    call(28.65,.744,[390,525,711,742,710,628,492,361],-16,'mew',.22)
    flutter(29.32,.24,-22,.25,1.68)
    take(29.398,'house_crunch',.155,.147,1.4,-23,.32,1180,7200)
    leaves(29.42,.49,-25)
    passby(30.25,.41,-22,(.46,-.22),1.35)
    breath(30.29,-19,1.51)
    call(30.46,.343,[312,481,603,530],-20)
    hit(31.10,-22,2.48,d=.1)
    call(31.12,.28,[292,302,212,179],-19)
    leaves(31.59,.68,-23)
    pop(31.85,-20,448,.38)
    passby(31.99,.48,-18,(.66,-.24))
    wind(31.91,3.64,[-32,-24,-28,-24,-21,-19,-23])
    call(32.45,.956,[510,722,889,854,794,816,686,523,309],-15,'mew',.31,.29)
    wing(33.25,-18,.94,-.33)
    passby(33.41,.64,-16,(-.55,.46),.74)
    for i,at in enumerate([34.10,34.82,35.32]):
        side=.88*(-1)**i
        passby(at,.52-i*.085,-18,(side,-side),1+i*.22)
    breath(35.29,-23,2.19)
    hit(35.55,-14,.87,d=.335)
    flutter(35.49,.39,-18)
    call(35.58,.31,[367,231,191,177],-18)
    wing(35.86,-23,1.17)
    wind(35.65,2.18,[-32,-27,-32,-39,-34])
    call(36.07,.34,[305,231,196,274,191],-18,'cry')
    call(36.65,.43,[445,527,577,688,509],-20,'mew',.19)
    pop(37.14,-26,680)
    breath(37.38,-19,1.39)
    call(37.80,1.31,[332,632,745,702,649,686,528,493,417,302],-16,'cry',-.28,.27)
    call(37.824,1.42,[480,715,920,947,852,876,788,668,483,317],-17,'mew',.3,.27)
    wind(37.72,4.09,[-32,-25,-23,-20,-22,-19,-18,-20,-23])
    passby(39.06,.82,-16,(.79,-.69),.77)
    for i,at in enumerate([39.63,40.13,40.51,40.83,41.07]):
        side=.91*(-1)**i
        passby(at,.46-i*.04,-20+i,(side,-side),1.28)
    hit(41.2,-17,.68,d=.37)
    breath(41.47,-22,1.88)


def soar():
    # Pressure vanishes at 41.8. Leave just the close-up and the score.
    passby(42.351,.39,-16,(0,.24),.72)
    slap(42.35,-15,.73)
    for side in [-1,1]:
        wing(42.371+side*.013,-17,.63+side*.04,side*.72)
        flutter(42.36,.54,-20,side*.87)
    wind(42.36,8.61,[-27,-19,-22,-25,-29,-27,-31,-28,-26,-28,-34])
    leaves(42.58,1.75,-20)
    passby(43.05,.78,-14,(-.84,.84),.64)
    take(42.99,'splash',.16,.96,.78,-22,.18,610,5200,(.08,.35))
    wing(44.39,-19,.72)
    passby(44.59,.84,-20,(.54,-.6))
    call(44.87,.46,[306,422,643,591,470],-19)
    call(45.69,.61,[490,590,684,626,516,423],-20,'mew',.21)
    wing(46.29,-22,.79,.17)
    coo(47,1.25,-16,0,1.16)
    call(47.74,.27,[378,487,589,400],-19)
    passby(48.35,1.16,-22,(-.73,.81))
    wing(49.06,-21,.89)
    for i,at in enumerate([50.04,50.46,50.76]):
        wing(at,-22+i,.91+i*.21,(-1)**i*.3)


def encore():
    hit(50.95,-19,1.88,.25,.14)
    hit(51.018,-24,2.46,.32,.105)
    flutter(50.89,.33,-23,.28)
    call(51.17,.376,[394,512,568,445,327],-21,'mew',.28)
    purr(51.41,1.49)
    wing(52.54,-26,1.05,-.32)
    coo(52.81,1,-20,-.21,.84)
    wind(50.95,4.47,[-34,-36,-32,-34,-35,-31,-34])
    for i,at in enumerate([53.67,53.88,54.05,54.19,54.32,54.43,54.53]):
        hit(at,-28+i*.6,3.52+(-1)**i*.41,.33,.068)
        flutter(at-.028,.087,-29+i*.6,.37,1.8)
    call(54.34,.49,[346,431,485,590,712],-22,'mew',.32)
    twang(54.85,-20,224,.32)
    passby(55.05,.56,-18,(.62,-.22),1.47)
    call(54.91,.491,[520,680,741,688,490],-18,'mew',.16)
    slap(55.45,-14,.84)
    flutter(55.431,.21,-20)
    call(55.469,.14,[352,251,158],-18)
    # Completely dry pause, then the question, then the trapdoor.
    call(56.50,.218,[374,433,671,742,649],-17,wet=.095)
    pop(56.95,-18,268)
    passby(57.028,.4,-17,(0,-.24),1.22)
    slide(56.96,1.077,[1460,1540,1170,822,589,382,271,162],-16,(0,.23))
    flutter(57.77,.41,-32,.22,1.41)


def finish():
    # Short reflections from the two stucco walls; different scattering on each side.
    t = clock(.73)
    for channel, delays in enumerate([[.022,.052,.082],[.032,.047,.109]]):
        ir = noise(t,180,4900)*np.exp(-t*9)*env(t,.061,.23)
        ir *= .5 / np.linalg.norm(ir)
        for delay, amp in zip(delays,[.62,-.42,.36]):
            ir[round(delay*SR)] += amp
        mix[:,channel] += s.oaconvolve(send,ir)[:len(send)]
    x = s.sosfilt(s.butter(2,39,'highpass',fs=SR,output='sos'),mix,axis=0)
    meter = loud.Meter(SR)
    # Linked look-ahead gain reduction preserves pans and transient shapes.
    x *= gain(TARGET-meter.integrated_loudness(x))
    peaks = ndimage.maximum_filter1d(abs(x).max(axis=1), int(.016*SR))
    reduction = np.minimum(1, gain(-2.8)/np.maximum(peaks,1e-9))
    smooth = ndimage.uniform_filter1d(reduction, int(.009*SR))
    x *= smooth[:,None]
    x *= gain(TARGET-meter.integrated_loudness(x))
    peak = max(abs(s.resample_poly(ch,4,1)).max() for ch in x.T)
    x *= gain(min(0,-2.2-db(peak)))
    out = ROOT/'out'/'sfx.wav'
    out.parent.mkdir(exist_ok=True)
    temp = out.with_name('sfx-writing.wav')
    sf.write(temp,x,SR,subtype='FLOAT')
    rendered, rate = sf.read(temp)
    assert rate == SR and rendered.shape == (60*SR, 2) and np.isfinite(rendered).all()
    integrated = meter.integrated_loudness(rendered)
    true_peak = db(max(abs(s.resample_poly(ch,4,1)).max() for ch in rendered.T))
    print(out, len(rendered), 'frames; LUFS', round(integrated,2),
          'dBTP', round(true_peak,2), 'limited %',round(100*np.mean(smooth<.999),2))
    assert true_peak <= -2 and abs(integrated - TARGET) < .5
    temp.replace(out)

    phone = band(rendered.mean(axis=1),300,6000)
    print('Mono 300–6000 Hz | RMS dBFS before and after each cue (160 ms)')
    for at in (3.30,5.05,8.65,12.70,13.35,14.15,18.65,20.70,22.70,23.90,26.90,
               27.55,28.65,32.45,35.55,37.80,41.80,42.35,43.05,47,50.95,
               51.63,54.85,55.45,56.50,56.95):
        j, w = round(at*SR), round(.16*SR)
        pair = phone[j-w:j+w].reshape(2,w)
        print(f'{at:5.2f}', *np.round(db(np.sqrt(np.mean(pair**2,axis=1))),1))


if __name__ == '__main__':
    harbor()
    jump()
    laundry()
    wedding()
    deli()
    rescue()
    soar()
    encore()
    finish()
