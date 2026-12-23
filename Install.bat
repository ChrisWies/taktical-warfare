@echo off
setlocal EnableExtensions
title TACTICAL WARFARE - Portable Installer
cd /d "%~dp0"

set "NODE_DIR=%~dp0.node"
set "NODE_ZIP=%~dp0.node-win-x64.zip"
set "NODE_VERSION=v22.14.0"
set "NODE_URL=https://nodejs.org/dist/%NODE_VERSION%/node-%NODE_VERSION%-win-x64.zip"

if exist "%NODE_DIR%\node.exe" (
  echo [OK] Portables Node.js gefunden in .node\
  set "PATH=%NODE_DIR%;%PATH%"
  goto :install_deps
)

where node >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  echo [OK] System-Node.js gefunden.
  goto :install_deps
)

echo [INFO] Lade portables Node.js %NODE_VERSION% LTS nach .node\ (kein Admin noetig)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop'; Invoke-WebRequest -Uri '%NODE_URL%' -OutFile '%NODE_ZIP%'; Expand-Archive -Path '%NODE_ZIP%' -DestinationPath '%~dp0.node-tmp' -Force; $sub = Get-ChildItem '%~dp0.node-tmp' | Select-Object -First 1; if (Test-Path '%NODE_DIR%') { Remove-Item '%NODE_DIR%' -Recurse -Force }; Move-Item $sub.FullName '%NODE_DIR%'; Remove-Item '%~dp0.node-tmp' -Recurse -Force; Remove-Item '%NODE_ZIP%' -Force"

if not exist "%NODE_DIR%\node.exe" (
  echo [FEHLER] Konnte portables Node.js nicht einrichten.
  pause
  exit /b 1
)

set "PATH=%NODE_DIR%;%PATH%"
echo [OK] Portables Node.js erfolgreich installiert.

:install_deps
echo [INFO] Installiere Abhaengigkeiten (npm install)...
call npm install --no-audit --no-fund
if %ERRORLEVEL% NEQ 0 (
  echo [FEHLER] npm install fehlgeschlagen.
  pause
  exit /b 1
)

echo.
echo [FERTIG] Installation abgeschlossen. Starte das Spiel mit start.bat
pause
