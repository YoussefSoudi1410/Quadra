@echo off
chcp 65001 >nul
setlocal
title QUADRA — Windows Desktop Builder

echo ========================================================
echo   QUADRA Windows Desktop Builder
echo   Outputs: release\QUADRA.exe  and  release\QUADRA-Setup.exe
echo ========================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed on this computer.
    echo Please download and install Node.js LTS from: https://nodejs.org
    echo After installing, reopen and run build-windows.bat again.
    echo.
    pause
    exit /b 1
)

echo [1/5] Node.js found:
node -v
echo.

echo [2/5] Installing project dependencies...
call npm install --legacy-peer-deps
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm install failed. Check your internet connection and retry.
    pause
    exit /b 1
)
echo.

echo [3/5] Ensuring Electron packaging tools are installed locally...
if not exist "node_modules\electron" (
    call npm install --save-dev --legacy-peer-deps electron electron-builder
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Failed to install electron / electron-builder.
        pause
        exit /b 1
    )
) else if not exist "node_modules\electron-builder" (
    call npm install --save-dev --legacy-peer-deps electron-builder
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Failed to install electron-builder.
        pause
        exit /b 1
    )
)
echo.

echo [4/5] Generating QUADRA icon and building production bundle...
if not exist "electron\icon.png" (
    call node scripts\generate-icon.mjs
)
call node scripts\build-electron.mjs
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Vite build failed.
    pause
    exit /b 1
)
echo.

echo [5/5] Packaging QUADRA.exe and QUADRA-Setup.exe...
call npx electron-builder --win --config electron-builder.yml
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Windows packaging failed.
    pause
    exit /b 1
)

echo.
echo ========================================================
echo   BUILD COMPLETE!
echo   Portable executable: release\QUADRA.exe
echo   Windows installer:   release\QUADRA-Setup.exe
echo ========================================================
echo.

if exist "release" (
    explorer "release"
)
pause
