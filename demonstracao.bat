@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 22.13 ou superior: https://nodejs.org & pause & exit /b 1)
node --no-warnings src/seed.js
node --no-warnings src/servidor.js
pause
