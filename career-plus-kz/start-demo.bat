@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Karera+ KZ: http://localhost:3000
start /b "" cmd /c "timeout /t 2 /nobreak >nul & start "" http://localhost:3000"
node --no-warnings server.js --demo
pause
