@echo off
title Colline Kassen-Server (TESTMODUS)
cd /d "%~dp0"
if not exist kasse-daten\einstellungen.json (
  echo Erste Einrichtung der Testkasse ...
  node src\cli.js einrichten
)
echo Kassen-Server laeuft. Dieses Fenster offen lassen (minimieren ist ok).
node src\server.js
pause
