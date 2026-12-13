@echo off
REM Doppelklick startet den Assistenten. Beim ersten Mal dauert es ein paar Minuten.
cd /d "%~dp0"
if not exist .env (
  echo Die Datei .env fehlt. Siehe ANLEITUNG.md, Schritt 4.
  pause
  exit /b 1
)
if not exist venv (
  echo Richte Python-Umgebung ein ...
  py -3.12 -m venv venv || py -3 -m venv venv || python -m venv venv
)
call venv\Scripts\activate.bat
pip install -q -r requirements.txt
if not exist stimmen\de_DE-thorsten-high.onnx (
  echo Lade Thorsten-Stimme herunter ...
  python -m piper_tts.download_voices de_DE-thorsten-high --download-dir stimmen
)
python bot.py
pause
