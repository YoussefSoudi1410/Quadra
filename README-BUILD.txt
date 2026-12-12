QUADRA DESKTOP - WINDOWS BUILD

This package contains the Desktop source and a Windows build/installer recipe.
The actual EXE and Setup must be built on Windows (PyInstaller cannot produce a
native Windows executable from this Linux build environment).

1) Install Python 3.11 or 3.12 x64 on Windows and Inno Setup 6.
2) Extract this folder to a short path, e.g. C:\Projects\Quadra.
3) Double-click build_windows.bat and wait for completion.
4) Run dist\Quadra\Quadra.exe once and test every solver, plots, and theme toggle.
5) Open Quadra.iss in Inno Setup 6 and click Compile.
6) Installer output: Release\Quadra-Setup.exe

The build uses PyInstaller onedir, which avoids unpacking a one-file bundle at
every launch and is generally faster to start. Keep all files inside dist\Quadra;
do not distribute Quadra.exe by itself.

If the installed app fails to launch, run dist\Quadra\Quadra.exe from CMD after
temporarily setting console=True in Quadra.spec, then rebuild to inspect errors.
