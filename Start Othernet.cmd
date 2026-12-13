@echo off
setlocal
cd /d "%~dp0"
if exist "runtime\node.exe" goto packaged
if exist "server.mjs" goto checkout
echo Please extract the entire Othernet ZIP before opening this launcher.
pause
exit /b 1

:checkout
node server.mjs --open
goto finished

:packaged
set "OTHERNET_ORIGIN="
set "OTHERNET_PLAYER_ORIGIN="
set "OTHERNET_PUBLIC="
set "NODE_OPTIONS="
set "OTHERNET_PORT=4497"
title Othernet - Your personal internet
echo Keep this window open while playing. Press Ctrl+C when you are done.
echo If the browser does not open, visit http://127.0.0.1:4497/
"runtime\node.exe" "app\server.mjs" --desktop --open

:finished
if errorlevel 1 pause
