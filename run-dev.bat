@echo off
chcp 65001 >nul
setlocal
title QUADRA — Desktop Dev Launcher

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed. Download LTS from https://nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install --legacy-peer-deps
)

if not exist "node_modules\electron" (
    echo Installing Electron locally...
    call npm install --save-dev --legacy-peer-deps electron
)

if not exist "electron\icon.png" (
    call node scripts\generate-icon.mjs
)

echo Starting Vite dev server on http://localhost:3000 ...
start "QUADRA Vite Server" cmd /c "npm run dev"

echo Waiting for server to start...
timeout /t 4 /nobreak >nul

echo Launching QUADRA Desktop Window...
set ELECTRON_DEV=true
call npx electron .
