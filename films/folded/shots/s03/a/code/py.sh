#!/bin/sh
exec uv run --with numpy --with opencv-python-headless --with scipy python "$@"
