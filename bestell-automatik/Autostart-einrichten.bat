@echo off
rem Legt eine Startdatei in den Windows-Autostart, damit das Programm nach jedem Neustart von selbst laeuft.
set "ZIEL=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Colline Bestell-Automatik.bat"
> "%ZIEL%" echo @echo off
>> "%ZIEL%" echo start "Colline Bestell-Automatik" /min /d "%~dp0." cmd /c npm start
echo Autostart eingerichtet: %ZIEL%
pause
