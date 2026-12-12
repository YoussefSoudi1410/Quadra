@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo            Quadra Desktop Build
echo ========================================

REM Use the regular Python command first. The Windows py launcher is optional.
where python >nul 2>nul
if not errorlevel 1 (
    set "PYTHON_CMD=python"
) else (
    where py >nul 2>nul
    if not errorlevel 1 (
        set "PYTHON_CMD=py -3"
    ) else (
        echo ERROR: Python was not found.
        echo Install Python 3.11 or 3.12 x64 and enable "Add Python to PATH".
        goto :error
    )
)

echo Using:
%PYTHON_CMD% --version
if errorlevel 1 goto :error

if not exist .venv (
  %PYTHON_CMD% -m venv .venv
  if errorlevel 1 goto :error
)
call .venv\Scripts\activate.bat
if errorlevel 1 goto :error
python -m pip install --upgrade pip
if errorlevel 1 goto :error
python -m pip install -r requirements-build.txt
if errorlevel 1 goto :error

if exist build rmdir /s /q build
if exist dist rmdir /s /q dist
python -m PyInstaller --noconfirm --clean Quadra.spec
if errorlevel 1 goto :error

echo.
echo Build complete: dist\Quadra\Quadra.exe
echo Test this folder before creating the installer.
pause
exit /b 0
:error
echo.
echo BUILD FAILED. Read the error above.
pause
exit /b 1
