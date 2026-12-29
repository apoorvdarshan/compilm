"""s07: the last flap (coat cloth, over the right half of his face, as s04-s05 leave it) springs open in the first frames.
uv run --with numpy --with opencv-python-headless python shots/s07/a/code_flap.py      (from films/folded)"""
import cv2, numpy as np, subprocess, sys
W, H, X0, X1, Y0, Y1, D = 1080, 1920, 600., 1092., -30., 1301., 2600.
ANG = {0: 0, 1: 0, 2: 5, 3: 24, 4: 50, 5: 76}
src = cv2.imread('shots/s04/b/work/back.png')[1664:3750, 1105:2060].astype(np.float32)
th, tw = int(Y1 - Y0), int(X1 - X0); k = .90
tex = cv2.resize(src[40:40 + int(th / k), 60:60 + int(tw / k)], (tw * 2, th * 2), interpolation=cv2.INTER_AREA)
yy, xx = np.mgrid[0:th * 2, 0:tw * 2].astype(np.float32) / 2
bar = np.sin((yy + xx * .9) / 150.) ; lit = np.clip(.5 + bar * 1.6, 0, 1)[..., None]               # the room's window light, same slope as on his face
lit = cv2.GaussianBlur(lit, (0, 0), 14)[..., None]
tex = tex * (np.float32([.74, .66, .70]) * (1 - lit) + np.float32([.98, 1.0, 1.02]) * lit)
for gx in (tw / 3, 2 * tw / 3): tex += (np.exp(-((xx - gx) / 1.3) ** 2) * 60)[..., None] * np.float32([.6, .9, 1])
for gy in np.arange(118, th, 190.): tex += (np.exp(-((yy - gy) / 1.3) ** 2) * 60)[..., None] * np.float32([.6, .9, 1])
e = np.minimum(xx, np.minimum(yy, th - yy)); tex = np.where((e < 4)[..., None], np.float32([18, 14, 26]), tex)
tex = np.where(((xx > 4) & (xx < 8))[..., None], np.minimum(tex * 1.3 + 25, 255), tex); tex = np.clip(tex, 0, 255)

def quad(a, lift=1.):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); w = X1 - X0; p = []
    for x, y, z in ((X1 - w * c, Y0, w * s * lift), (X1, Y0, 0), (X1, Y1, 0), (X1 - w * c, Y1, w * s * lift)):
        f = D / (D - z); p.append((540 + (x - 540) * f, 960 + (y - 960) * f))
    return np.float32(p)

def over(im, f):
    a = ANG.get(f)
    if a is None: return im
    im = im.astype(np.float32); S = 2; q = quad(a); s = np.sin(np.radians(a))
    sh = np.zeros((H, W), np.float32); g = quad(a, 0) - np.float32([26 + 240 * s, -(18 + 60 * s)]) ; g[1:3] += np.float32([200, 0])
    cv2.fillConvexPoly(sh, np.int32(g), 1., cv2.LINE_AA); sh = cv2.GaussianBlur(sh, (0, 0), 7 + 26 * s)[..., None] * (.62 - .25 * s)
    im = im * (1 - sh) + im * np.float32([.55, .30, .38]) * sh
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [tw * 2, 0], [tw * 2, th * 2], [0, th * 2]]), q * S)
    t = cv2.warpPerspective(np.dstack([tex * (1 - .45 * s), np.full(tex.shape[:2], 255, np.float32)]), M, (W * S, H * S), flags=cv2.INTER_LINEAR)
    t = cv2.resize(t, (W, H), interpolation=cv2.INTER_AREA); m = t[..., 3:] / 255
    return np.clip(im * (1 - m) + t[..., :3], 0, 255).astype(np.uint8)

if __name__ == '__main__':
    r = subprocess.Popen('ffmpeg -v error -i shots/s07/a/pick.mp4 -vf scale=in_color_matrix=bt709:in_range=tv -f rawvideo -pix_fmt bgr24 -'.split(), stdout=subprocess.PIPE)
    w = subprocess.Popen(('ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 24 -i - -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v libx264 -preset slow -crf 8 '
                          '-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv shots/s07/a/flap.mp4').split(), stdin=subprocess.PIPE)
    f = 0
    while len(b := r.stdout.read(W * H * 3)) == W * H * 3:
        o = over(np.frombuffer(b, np.uint8).reshape(H, W, 3), f); w.stdin.write(o.tobytes())
        if f < 7: cv2.imwrite(f'shots/s07/a/work/flap/{f:03d}.png', o)
        f += 1
    w.stdin.close(); w.wait(); print(f)
