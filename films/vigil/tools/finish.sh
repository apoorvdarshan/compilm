#!/bin/sh
# Wait for a render to end, then assemble the version's frames and encode it.
#   tools/finish.sh v2 <render pid>
cd "$(dirname "$0")/.." || exit 1
V="$1"; W="$2"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
python3 tools/assemble.py "$V" && ./encode.sh "$V" && echo "FINISHED $V $(date '+%H:%M')"
