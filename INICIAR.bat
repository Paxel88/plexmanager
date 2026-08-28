@echo off
title PlexManager - Servidor local
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   No se ha encontrado Node.js.
  echo   Instalalo desde https://nodejs.org  (version LTS^)
  echo.
  pause
  exit /b
)
echo Iniciando PlexManager...
start "" http://localhost:3000
node server.js
pause
