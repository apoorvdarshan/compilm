#!/bin/zsh
# trial.sh label [score.py options]: render under another name, then ask the classifier about the crowd alone and the whole
cd ${0:A:h}/..
export VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1
PY=(uv run --with praat-parselmouth --with numpy --with scipy --with matplotlib --with soundfile --with pyloudnorm python)
l=$1; shift
$PY score.py --name ab/$l "$@" > ab/$l.log 2>&1 || { tail -4 ab/$l.log; exit 1 }
for s in men women rows; do echo "$l $s"; $PY ear.py stems/$s.wav 2>/dev/null | grep s15; done
echo "$l mix"; $PY ear.py ab/$l.wav 2>/dev/null | grep -E 's13|s15'
