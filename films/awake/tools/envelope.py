import subprocess, struct, sys, math
bars = ' .:-=+*#%@'
for path in sys.argv[1:]:
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', '4000', '-f', 's16le', '-'], capture_output=True).stdout
    x = struct.unpack('<%dh' % (len(raw) // 2), raw)
    w = 400                                   # a tenth of a second
    env = []
    for i in range(0, len(x) - w, w):
        seg = x[i:i + w]
        env.append(20 * math.log10(math.sqrt(sum(v * v for v in seg) / w) / 32768 + 1e-7))
    hi = max(env)
    lo = hi - 36.0
    line = ''.join(bars[max(0, min(9, int((e - lo) / 36.0 * 9.99)))] for e in env)
    print(f'{path.split("/")[-1]:22s} peak {hi:6.1f} dB  floor {sorted(env)[len(env)//10]:6.1f} dB')
    for k in range(0, len(line), 100):
        print('   ' + line[k:k + 100])