#!/usr/bin/env python3
"""Start a command in its own session (it survives the agent's shell and server restarts); prints its PID.
    python3 tools/detach.py out/pipeline.pid /bin/sh tools/pipeline.sh"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pidfile, cmd = sys.argv[1], sys.argv[2:]
log = open(os.path.join(ROOT, 'out', 'detached.log'), 'a')
p = subprocess.Popen(cmd, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
open(os.path.join(ROOT, pidfile), 'w').write(str(p.pid))
print(p.pid)
