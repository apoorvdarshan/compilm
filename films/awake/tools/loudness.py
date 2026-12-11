import subprocess, struct, sys, math
path = sys.argv[1]
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', '4000', '-f', 's16le', '-'], capture_output=True).stdout
x = struct.unpack('<%dh' % (len(raw) // 2), raw)
bars = ' .:-=+*#%@'
w = 1000                                         # a quarter of a second
env = [20 * math.log10(math.sqrt(sum(v * v for v in x[i:i + w]) / w) / 32768 + 1e-7) for i in range(0, len(x) - w, w)]
print(f'{path}: {len(x) / 4000:.1f}s  rms per quarter second, {min(env):.0f}..{max(env):.0f} dB   (scale: space = below -60 dB, @ = above -12 dB)')
for s in range(0, len(env), 40):
    seg = env[s:s + 40]
    print(f'{s / 4:5.0f}s |' + ''.join(bars[max(0, min(9, int((e + 60.0) / 48.0 * 9.99)))] for e in seg) + '|  ' + ' '.join(f'{sum(seg[k:k + 8]) / max(1, len(seg[k:k + 8])):4.0f}' for k in range(0, len(seg), 8)))