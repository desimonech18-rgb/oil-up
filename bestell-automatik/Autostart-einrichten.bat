@echo off
rem Legt eine Verknuepfung in den Windows-Autostart, damit das Programm nach jedem Neustart von selbst laeuft.
set "ZIEL=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Colline Bestell-Automatik.bat"
> "%ZIEL%" echo @echo off
>> "%ZIEL%" echo start "Colline Bestell-Automatik" /min cmd /c "cd /d "%~dp0" ^&^& npm start"
echo Autostart eingerichtet: %ZIEL%
pause
