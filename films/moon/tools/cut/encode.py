#!/usr/bin/env python3
"""encode.py OUT.mp4 [a|b] : checks all final frames, joins them with the chosen mix, then checks the movie."""
import json, os, subprocess, sys
F = os.path.dirname(os.path.dirname(os.path.dirname(os.path.realpath(__file__)))); out = sys.argv[1]; mix = f"{F}/out/mix_{(sys.argv[2] if len(sys.argv) > 2 else 'a').lower()}.wav"
SH = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import('{F}/src/story.js').then(m=>console.log(JSON.stringify(m.SHOTS)))"], capture_output=True, text=True, check=True).stdout)
fr = [f'{F}/out/final/{s}/{k:04d}.png' for s, (a, b, *_) in SH.items() for k in range(a, b + 1)]
nums = [int(p[-8:-4]) for p in fr]; assert nums == list(range(1, len(fr) + 1)), 'shots do not follow each other'
gone = [p for p in fr if not os.path.exists(p)]; assert not gone, f'{len(gone)} frames missing: {gone[:3]}'
lst = f'{F}/out/final/list.txt'; open(lst, 'w').write(''.join(f"file '{p}'\nduration {1 / 24:.8f}\n" for p in fr)); tmp = out + '.part.mp4'; n = len(fr)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-r', '24', '-f', 'concat', '-safe', '0', '-i', lst, '-i', mix, '-map', '0:v', '-map', '1:a', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', '24', '-frames:v', str(n),
  '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '14', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-c:a', 'aac', '-b:a', '320k', '-t', f'{n / 24:.5f}', '-movflags', '+faststart', tmp], check=True)
q = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-of', 'json', tmp], capture_output=True, text=True, check=True).stdout)['streams']; v = next(s for s in q if s['codec_type'] == 'video'); s = next(s for s in q if s['codec_type'] == 'audio')
assert (v['width'], v['height'], int(v['nb_read_frames'])) == (1080, 1920, n), v; assert abs(float(s['duration']) - n / 24) < 0.05, s['duration']
os.replace(tmp, out); print(out, n, 'frames', n / 24, 's', os.path.getsize(out) // 1_000_000, 'MB')
