"""6 s test: clouds drift at three speeds, the sea glitters on twos, everything else holds.  -> test/town_test.mp4"""
import cv2, numpy as np, os, subprocess, sys
cv2.setNumThreads(2); B = 'art/lib/town/'; sys.path.insert(0, B); import town
os.makedirs(B + 'test', exist_ok=True); T = town.Town(); front = T.flat(town.STACK[5:]); N = 144
ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1080x1920', '-r', '24', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12',
                       '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-threads', '4', sys.argv[1]], stdin=subprocess.PIPE)
for f in range(N):
    t = f / 24; out = T.get('01_sky')[..., :3].copy()
    for n, v in (('02_cloud_far', 2.0), ('03_cloud_mid', 6.5), ('04_cloud_big', 4.2)): town.over(out, T.moved(n, v * t + 1e-3, 0))     # px per second
    town.over(out, T.sea(t)); town.over(out, front)
    ff.stdin.write(cv2.resize(np.clip(out + .5, 0, 255).astype(np.uint8), (1080, 1920), interpolation=cv2.INTER_AREA).tobytes())
ff.stdin.close(); print('ffmpeg', ff.wait())
