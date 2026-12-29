"""Step 2: plates and layers in plate space (1152 x 2048).
 - three shelf plates (eyes shut, half, open) with the man's mustard parcel moved to the pigeonhole right behind hers
 - one soft mask per shelf eye, so only eyes ever change
 - the hand as its own layer: colour, matte, shadow, and the packet with its lifted corner
 - optical flow that lays the counter plate on the last frames of the camera move
"""
import cv2, numpy as np, json
W = 'shots/s15/a/work/'
K = 1.024                                    # the grid below was measured on a 1125 px wide view
rd = lambda n: cv2.imread(W + n)
S, H, O = rd('E_shut_1.png'), rd('E_half_1.png'), rd('E_open_1.png')
HL = rd('H_L2.png')

XS = [303, 418, 535, 651, 765, 880, 990]
YS = [152, 303, 458, 618, 778, 933, 1080, 1222]
def cell(r, c):                              # r 2..8, c 1..6, inner box in plate pixels
    return [int(v * K) for v in (XS[c - 1] + 5, YS[r - 2] + 6, XS[c] - 5, YS[r - 1] - 5)]

# ---- his parcel: one cloth for all three states, only the eye changes
def slit(img_from, x0, y0, x1, y1):
    return img_from[y0:y1, x0:x1].copy()
bx = cell(4, 3); x0, y0, x1, y1 = bx
cs, ch, co = (i[y0:y1, x0:x1].astype(np.float32) for i in (S, H, O))
hsv = cv2.cvtColor(co.astype(np.uint8), cv2.COLOR_BGR2HSV)
np.save(W + 'man_cells.npy', np.stack([cs, ch, co]))
json.dump({'man_box': bx}, open(W + 'man.json', 'w'))

# ---- eye masks
masks = {}; D = np.maximum(np.abs(S.astype(int) - O).mean(2), np.abs(S.astype(int) - H).mean(2)).astype(np.float32)
D = cv2.GaussianBlur(D, (0, 0), 2.2)
vis = O.copy()
for r in range(2, 9):
    for c in range(1, 7):
        a, b, x, y = cell(r, c); d = D[b:y, a:x]; h, w = d.shape
        m = (d > 26).astype(np.uint8)
        yy, xx = np.mgrid[0:h, 0:w]; m[(yy < .30 * h) | (yy > .80 * h)] = 0
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(m)
        if n < 2: print('no eye', r, c); continue
        j = 1 + np.argmax(st[1:, 4]); m = (lab == j).astype(np.uint8)
        hull = cv2.convexHull(cv2.findContours(m, 0, 2)[0][0]); m[:] = 0; cv2.fillConvexPoly(m, hull, 1)
        m = cv2.dilate(m, np.ones((7, 7), np.uint8)).astype(np.float32); m = cv2.GaussianBlur(m, (0, 0), 1.6)
        masks[f'{r}{c}'] = (a, b, m); print(r, c, 'eye box', st[j][:4], 'share %.2f' % m.mean())
        cnt = cv2.findContours((m > .5).astype(np.uint8), 0, 2)[0]; cv2.drawContours(vis[b:y, a:x], cnt, -1, (255, 255, 0), 1)
np.save(W + 'eye_masks.npy', masks, allow_pickle=True)
cv2.imwrite(W + 'v_masks.jpg', cv2.resize(vis[460:1260, 300:1020], None, fx=1.8, fy=1.8, interpolation=cv2.INTER_CUBIC))

# ---- hand matte: skin inside an outline drawn around it, grown to the ink contour
y0 = 1440; R = HL[y0:2048, 0:420]; h, w = R.shape[:2]
diff = cv2.GaussianBlur(np.abs(HL.astype(int) - S).mean(2).astype(np.float32), (0, 0), 1.5)[y0:2048, 0:420]
gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
gc[diff < 24] = cv2.GC_BGD; gc[diff > 85] = cv2.GC_PR_FGD
hs = cv2.cvtColor(R, cv2.COLOR_BGR2HSV).astype(int)
skin = (R[..., 2] > 190) & (R[..., 1] > 120) & (R[..., 0] > 70) & (diff > 40)
sk = cv2.morphologyEx(skin.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(sk)
sk = lab == 1 + np.argmax(st[1:, 4]); gc[cv2.erode(sk.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = cv2.GC_FGD
gc[(np.mgrid[0:h, 0:w][1] > 345)] = cv2.GC_BGD
cv2.grabCut(R, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
m = ((gc == 1) | (gc == 3)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
cv2.imwrite(W + 'hand_gc.png', m * 255)
chk = np.full_like(R, (170, 120, 40)); chk[m > 0] = R[m > 0]
cv2.imwrite(W + 'v_matte.png', cv2.resize(np.hstack([R, chk]), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))

# ---- counter flow, from the still end backwards so each frame starts from the next one's answer
PV = cv2.resize(S, (1080, 1920), interpolation=cv2.INTER_AREA); g = lambda i: cv2.cvtColor(i, cv2.COLOR_BGR2GRAY)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); fl = None; out = {}
for k in range(77, 46, -2):
    F = rd(f'pf1/{k:03d}.png'); fl = dis.calc(g(F), g(PV), None if fl is None else fl.copy()); s = cv2.GaussianBlur(fl, (0, 0), 9)
    yy, xx = np.mgrid[0:1920, 0:1080].astype(np.float32); w = cv2.remap(PV, xx + s[..., 0], yy + s[..., 1], cv2.INTER_LINEAR)
    e = np.abs(w.astype(int) - F).mean(2); print('src', k, 'flow max %.1f' % np.abs(s).max(), 'err counter %.1f' % e[1250:1700].mean(), 'raw %.1f' % np.abs(PV.astype(int) - F).mean(2)[1250:1700].mean(), flush=True)
    out[str(k)] = cv2.resize(s, (270, 480), interpolation=cv2.INTER_AREA).astype(np.float32)
    if k in (53, 59): cv2.imwrite(W + f'v_flow{k}.jpg', np.hstack([F[1000:1800], w[1000:1800]]))
np.savez(W + 'flow.npz', **out)
