@echo off
setlocal EnableExtensions
title TACTICAL WARFARE // Dev Server
cd /d "%~dp0"

if exist "%~dp0.node\node.exe" (
  set "PATH=%~dp0.node;%PATH%"
)

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo [FEHLER] Node.js nicht gefunden. Bitte zuerst Install.bat ausfuehren.
  pause
  exit /b 1
)

echo [INFO] Starte TACTICAL WARFARE (Vite Dev-Server)...
call npm run dev -- --open
