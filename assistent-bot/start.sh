#!/usr/bin/env bash
# Start für Linux/Mac (oder später Raspberry Pi).
set -e
cd "$(dirname "$0")"
[ -f .env ] || { echo "Die Datei .env fehlt. Siehe ANLEITUNG.md, Schritt 4."; exit 1; }
[ -d venv ] || python3 -m venv venv
. venv/bin/activate
pip install -q -r requirements.txt
[ -f stimmen/de_DE-thorsten-high.onnx ] || python -m piper_tts.download_voices de_DE-thorsten-high --download-dir stimmen
exec python bot.py
