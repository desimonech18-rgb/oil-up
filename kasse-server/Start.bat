@echo off
title Colline Kassen-Server (TESTMODUS)
cd /d "%~dp0"
if not exist kasse-daten\einstellungen.json (
  echo Erste Einrichtung der Testkasse ...
  node src\cli.js einrichten
)
echo Kassen-Server laeuft. Dieses Fenster offen lassen (minimieren ist ok).
echo Neues Geraet verbinden: in diesem Fenster Enter druecken.
:neustart
node src\server.js
echo.
echo Der Kassen-Server wurde beendet. Neustart in 5 Sekunden ... (Fenster schliessen = Kasse aus)
timeout /t 5 >nul
goto neustart
