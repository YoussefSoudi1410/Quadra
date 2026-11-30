$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

Write-Host "Installing build dependencies..." -ForegroundColor Cyan
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install pyinstaller

Write-Host "Generating application icon..." -ForegroundColor Cyan
python create_icon.py

Write-Host "Building Windows executable..." -ForegroundColor Cyan
python -m PyInstaller --clean --noconfirm numerical_solver.spec

$exe = Join-Path $PSScriptRoot "dist\Numerical Solver.exe"
if (-not (Test-Path $exe)) {
    throw "Build failed: $exe was not created"
}

Write-Host "Executable created at: $exe" -ForegroundColor Green

$iscc = Get-Command iscc -ErrorAction SilentlyContinue
if (-not $iscc) {
    $isccCandidates = @(
        "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe",
        "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
        "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
    )
    $isccPath = $isccCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($isccPath) {
        $iscc = @{ Source = $isccPath }
    }
}

if ($iscc) {
    Write-Host "Creating Windows installer..." -ForegroundColor Cyan
    & $iscc.Source "numerical_solver.iss"
    Write-Host "Installer created in dist\installer" -ForegroundColor Green
}
else {
    Write-Host "Inno Setup was not found. The executable is ready, but the installer was not created." -ForegroundColor Yellow
    Write-Host "Install Inno Setup 6, then run: iscc numerical_solver.iss" -ForegroundColor Yellow
}
