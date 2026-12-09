@echo off
cd /d "%~dp0"
node src/server/main.ts
exit /b %errorlevel%
