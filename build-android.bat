@echo off
chcp 65001 >nul
setlocal
title QUADRA — Android App Builder (Capacitor)

echo ========================================================
echo   QUADRA Android App Builder (QUADRA.apk)
echo   Uses Capacitor to wrap QUADRA into a native Android app
echo ========================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed.
    echo Install Node.js LTS from: https://nodejs.org
    pause
    exit /b 1
)

echo [1/5] Installing project dependencies...
call npm install --legacy-peer-deps
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
)
echo.

echo [2/5] Installing Capacitor CLI and Android platform...
if not exist "node_modules\@capacitor\core" (
    call npm install --legacy-peer-deps @capacitor/core @capacitor/cli @capacitor/android
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Failed to install Capacitor packages.
        pause
        exit /b 1
    )
)
echo.

echo [3/5] Generating QUADRA icons and building mobile bundle...
if not exist "public\pwa-512x512.png" (
    call node scripts\generate-icon.mjs
)
call node scripts\build-mobile.mjs
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Mobile bundle build failed.
    pause
    exit /b 1
)
echo.

echo [4/5] Creating / syncing native Android project...
if not exist "android" (
    call npx cap add android
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] npx cap add android failed.
        pause
        exit /b 1
    )
)
call npx cap sync android
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npx cap sync android failed.
    pause
    exit /b 1
)
echo.

echo [5/5] Building APK (if Java/Gradle SDK is configured) or opening Android Studio...
if exist "android\gradlew.bat" (
    where java >nul 2>nul
    if %ERRORLEVEL% EQU 0 (
        if defined ANDROID_HOME (
            echo Attempting debug APK build with Gradle...
            pushd android
            call gradlew.bat assembleDebug
            popd
            if exist "android\app\build\outputs\apk\debug\app-debug.apk" (
                if not exist "release" mkdir release
                copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "release\QUADRA.apk" >nul
                echo.
                echo ========================================================
                echo   BUILD COMPLETE!
                echo   APK ready at: release\QUADRA.apk
                echo ========================================================
                explorer "release"
                pause
                exit /b 0
            )
        )
    )
)

echo Opening native project in Android Studio...
echo Inside Android Studio: Build -^> Build Bundle(s) / APK(s) -^> Build APK(s)
call npx cap open android
echo.
pause
