# four: puts the layers of each shot together and finishes the picture (out/layers -> out/frames), with ffmpeg.
#
#   python3 compose.py [--layers=out/layers] [--out=out/frames] [--frames=200,450] [--shots=s4,s9a]
#   (any Python 3; needs ffmpeg)
#
# What is done to every frame, in this order (the recipes, the camera stand and the light are in scene/story.py):
#   1. the layers go on top of each other: what the mirror shows is flipped, cooled and a little soft, far walls are
#      out of focus, and the picture itself has a hole where the glass is;
#   2. the camera stand: a slow push-in, a jolt when the lift shudders, a punch-in (2D, on a picture 3x the size);
#   3. the light of the scene: one grade per part of the story (calm, cold, sick, the red emergency lamp);
#   4. glow: what is bright bleeds a little into what is next to it;
#   5. the corners and the bottom of the frame fall into the dark;
#   6. a little grain, so that the soft gradients do not band.
import importlib.util
import os
import subprocess
import sys
import types

ROOT = os.path.dirname(os.path.abspath(__file__))
# story.py only needs two numbers from the lift module here; give it a stand-in so that no Blender is needed
pkg = types.ModuleType('scene'); pkg.__path__ = [os.path.join(ROOT, 'scene')]; sys.modules['scene'] = pkg
lift = types.ModuleType('scene.lift'); lift.BACK_Y, lift.DISPLAY = 0.55, (0.60, 0.17); sys.modules['scene.lift'] = lift
for name in ('lipsync', 'story'):
    spec = importlib.util.spec_from_file_location('scene.' + name, os.path.join(ROOT, 'scene', name + '.py'))
    mod = importlib.util.module_from_spec(spec); sys.modules['scene.' + name] = mod; spec.loader.exec_module(mod)
story = sys.modules['scene.story']

args = dict(a.lstrip('-').split('=', 1) for a in sys.argv[1:] if '=' in a)
src = os.path.join(ROOT, args.get('layers', 'out/layers'))
dst = os.path.join(ROOT, args.get('out', 'out/frames'))
os.makedirs(dst, exist_ok=True)
only = [int(x) for x in args['frames'].split(',')] if 'frames' in args else None
W, H, FPS, K = 1920, 818, story.FPS, 3

# the light of each part of the story
GRADES = {
    'calm': "colorbalance=rs=-0.05:gs=0.00:bs=0.05:rm=-0.02:gm=0.01:bm=0.01:rh=0.02:gh=0.01:bh=-0.03,"
            "curves=all='0/0 0.28/0.22 0.72/0.73 1/1'",
    'cold': "colorbalance=rs=-0.09:gs=-0.01:bs=0.10:rm=-0.04:gm=0.00:bm=0.04:rh=0.00:gh=0.01:bh=0.02,"
            "curves=all='0/0 0.30/0.21 0.72/0.71 1/0.99'",
    'sick': "colorbalance=rs=-0.07:gs=0.05:bs=0.01:rm=-0.03:gm=0.04:bm=-0.03:rh=-0.02:gh=0.03:bh=-0.05,"
            "curves=all='0/0 0.32/0.20 0.74/0.68 1/0.94'",
    # the emergency lamp: what is bright stays pale, the middle goes red, the dark goes to black
    'red':  "colorchannelmixer=rr=0.55:rg=0.36:rb=0.09:gr=0.22:gg=0.62:gb=0.16:br=0.22:bg=0.30:bb=0.48,"
            "curves=r='0/0 0.25/0.36 0.60/0.88 1/1':g='0/0 0.45/0.07 0.75/0.34 1/0.86':b='0/0.01 0.45/0.09 0.75/0.33 1/0.80'",
    # the same lamp, for what the mirror shows (which reaches here cooler and dimmer): opened up first
    'redm': "colorchannelmixer=rr=0.74:rg=0.49:rb=0.12:gr=0.30:gg=0.84:gb=0.22:br=0.30:bg=0.40:bb=0.65,"
            "curves=r='0/0 0.25/0.36 0.60/0.88 1/1':g='0/0 0.45/0.07 0.75/0.34 1/0.86':b='0/0.01 0.45/0.09 0.75/0.33 1/0.80'",
    None: 'null',
}
GLOW = "split=2[a%(i)d][b%(i)d];[b%(i)d]curves=all='0/0 0.56/0 1/1',gblur=sigma=%(sigma)s[g%(i)d];" \
       "[a%(i)d][g%(i)d]blend=all_mode=screen:all_opacity=%(amount)s"
OVER = os.path.join(ROOT, 'out', 'overlays')
DARK = os.path.join(OVER, 'dark.png')


def overlays():
    """The dark that the corners and the bottom of the frame fall into: one picture, made once."""
    if os.path.exists(DARK):
        return
    os.makedirs(OVER, exist_ok=True)
    a = ("255*clip(0.66*pow(hypot((X-%d)/%d,(Y-%d)/%d),2.4)+0.34*pow(Y/%d,3.4)+0.08*pow(1-Y/%d,4),0,0.86)"
         % (W // 2, int(W * 0.62), int(H * 0.46), int(H * 0.78), H, H))
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', f'color=black:s={W}x{H},format=rgba',
                    '-vf', f"geq=r=3:g=5:b=11:a='{a}'", '-frames:v', '1', DARK], check=True)


def stand(shot, off):
    """The camera stand's move for a shot, as a zoompan filter (None: the picture is left where it is)."""
    spec = story.POST.get(shot)
    if not spec:
        return None
    a, b = story.span(shot)
    n = int(round((b - a) * FPS))
    on = f'(on+{off})'
    shakes = spec.get('shakes', [])
    z = '%.4f' % (1.0 + (0.014 if shakes else 0.0))
    if spec.get('push'):
        z += f"+{spec['push']}*{on}/{n}"
    if spec.get('punch'):
        t0, dz = spec['punch']
        z += f"+{dz}*clip(({on}-{int(round(t0 * FPS))})/3,0,1)"
    cx, cy = spec.get('at', (0.5, 0.5))
    x, y = f'(iw-iw/zoom)*{cx}', f'(ih-ih/zoom)*{cy}'
    for t0, amp in shakes:
        f0 = int(round(t0 * FPS))
        env = f'gte({on},{f0})*exp(-({on}-{f0})/6.5)'
        x += f'+{amp * K:.1f}*sin({on}*2.9+0.7)*{env}'
        y += f'+{amp * K * 0.8:.1f}*sin({on}*3.7+2.1)*{env}'
    return f"scale=iw*{K}:ih*{K}:flags=bicubic,zoompan=z='{z}':x='{x}':y='{y}':d=1:s={W}x{H}:fps={FPS}"


def run(first, count, shot, grade):
    recipe = story.RECIPES[shot]
    a, _ = story.span(shot)
    off = first - (int(round(a * FPS)) + 1)                       # frames since the shot began
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
    for layer, _ in recipe:
        cmd += ['-framerate', str(FPS), '-start_number', str(first), '-i', os.path.join(src, layer, 'f%05d.png')]
    dark = shot != 's9c'
    if dark:
        cmd += ['-i', DARK]                       # one picture: the overlay keeps its last frame (no endless input)
    parts, prev = [], None
    for i, (layer, flt) in enumerate(recipe):
        parts.append(f'[{i}:v]{flt or "null"}[l{i}]')
        if prev is None:
            prev = f'[l{i}]'
        else:
            parts.append(f'{prev}[l{i}]overlay=format=auto[o{i}]')
            prev = f'[o{i}]'
    chain = ['format=gbrp']
    move = stand(shot, off)
    if move:
        chain += [move, 'format=gbrp']
    chain.append(GRADES[grade])
    sp = (story.POST.get(shot) or {}).get('split')
    if sp:                                                        # times here are counted from this run's first frame
        t0 = sp[0] - off / FPS
        chain.append(f"rgbashift=rh={sp[2]}:bh=-{sp[2]}:enable='between(t,{t0:.3f},{t0 + sp[1]:.3f})'")
    chain.append(GLOW % dict(i=0, sigma=story.GLOW.get(shot, story.GLOW[None])[0], amount=story.GLOW.get(shot, story.GLOW[None])[1]))
    parts.append(prev + ','.join(chain) + '[lit]')
    if dark:
        parts.append(f'[lit][{len(recipe)}:v]overlay=format=auto:eof_action=repeat[dk]')
        last = '[dk]'
    else:
        last = '[lit]'
    up = ''
    if shot == story.SHOTS[0][0] and off / FPS < story.FADE_IN:        # the film comes up out of black
        up = f'fade=t=in:st=0:d={story.FADE_IN - off / FPS:.3f},'
    parts.append(f'{last}{up}format=yuv444p,noise=c0s=5:c0f=t+u,format=rgb24[out]')
    cmd += ['-filter_complex', ';'.join(parts), '-map', '[out]', '-frames:v', str(count), '-start_number', str(first),
            os.path.join(dst, 'f%05d.png')]
    subprocess.run(cmd, check=True)


def grade_at(shot, frame):
    """The light a frame (1-based) is in: a grade begins on the frame nearest to its time."""
    name = None
    for a, g in story.GRADE[shot]:
        if frame >= int(round(a * FPS)) + 1:
            name = g
    return name


def main():
    overlays()
    if only:
        for f in only:
            s = story.shot((f - 1) / FPS)[0]
            run(f, 1, s, grade_at(s, f))
        return
    wanted = args['shots'].split(',') if 'shots' in args else None          # --shots=s4,s9a: only these
    for name, _ in story.SHOTS:
        if wanted and name not in wanted:
            continue
        a, b = story.span(name)
        fa, fb = int(round(a * FPS)) + 1, int(round(b * FPS)) + 1
        cuts = sorted({fa, fb} | {int(round(t * FPS)) + 1 for t, _ in story.GRADE[name] if a < t < b})
        for x, y in zip(cuts, cuts[1:]):
            run(x, y - x, name, grade_at(name, x))
        print(f'{name}: frames {fa}-{fb - 1}', flush=True)


if __name__ == '__main__':
    main()
