#!/bin/zsh
# run.sh [picture.png]: render, measure, and ask the classifier. Logs land in score.log, check.log, ear.log.
cd ${0:A:h}
export VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 EAR=${EAR:-$TMPDIR/ear}
PY=(uv run --with praat-parselmouth --with numpy --with scipy --with matplotlib --with soundfile --with pyloudnorm python)
[ -x $EAR ] || { sed 's/rq.overlapFactor = 0/rq.overlapFactor = 0.67/' ../ambience/ear.swift > $EAR.swift && swiftc -O $EAR.swift -o $EAR }
$PY score.py > score.log 2>&1 || { tail -5 score.log; exit 1 }
$PY check.py --png ${1:-look/now.png} > check.log 2>&1 || tail -5 check.log
$PY ear.py > ear.log 2>&1
