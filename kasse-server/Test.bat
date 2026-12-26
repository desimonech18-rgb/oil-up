@echo off
title Colline Kasse - Selbsttest
cd /d "%~dp0"
echo Selbsttest der Kasse (TESTSTAND, keine echte Signaturkarte)...
call npm test
echo.
echo Fertig. Steht oben "fail 0", ist alles in Ordnung.
pause
