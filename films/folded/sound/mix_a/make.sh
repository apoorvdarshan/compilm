#!/bin/sh
# The whole of mix A, from films/folded: sh sound/mix_a/make.sh [--take s09=a ...]
set -e
uv run sound/mix_a/rescore.py "$@" > sound/mix_a/rescore.log 2>&1
uv run sound/mix.py --stems "$@" > sound/mix_a/run.log 2>&1
