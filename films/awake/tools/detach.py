#!/usr/bin/env python3
"""Start a command detached from this shell (its own session), and write its pid to a file.
    python3 tools/detach.py out/render.pid /bin/sh tools/render_all.sh
"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pidfile, cmd = sys.argv[1], sys.argv[2:]
log = open(os.path.join(ROOT, 'out', 'detach.log'), 'a')
p = subprocess.Popen(cmd, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
with open(os.path.join(ROOT, pidfile), 'w') as f:
    f.write(str(p.pid))
print(p.pid)
