@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 or later from https://nodejs.org/ and reopen this file. & pause & exit /b 1)
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" || (echo Node.js 24 or later is required. & pause & exit /b 1)
if not defined PORT set PORT=7070
start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process ('http://127.0.0.1:' + $env:PORT)"
node server.mjs
pause
