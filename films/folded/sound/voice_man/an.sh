#!/bin/zsh
# an.sh SHEET.png files...   measurements, picture and offline transcript. Set WHISPER_MODEL to a multilingual ggml Whisper model.
cd ${0:a:h}
uv run --with numpy --with scipy --with matplotlib python analyze.py "$@"
