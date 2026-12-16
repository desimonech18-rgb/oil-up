@echo off
title Colline Bestell-Automatik - Einrichtung
cd /d "%~dp0"
if not exist node_modules call npm install --no-audit --no-fund
call npm run einrichten
pause
