# PyInstaller spec for Quadra Desktop (run from project root on Windows)
from PyInstaller.utils.hooks import collect_all
from pathlib import Path

root = Path(SPECPATH)
datas = [(str(root / 'assets'), 'assets')]
binaries = []
hiddenimports = []
for package in ('customtkinter', 'matplotlib', 'sympy', 'PIL'):
    d, b, h = collect_all(package)
    datas += d
    binaries += b
    hiddenimports += h

# Matplotlib's Tk backend is required by the embedded plot widget.
hiddenimports += ['matplotlib.backends.backend_tkagg', 'tkinter', 'tkinter.ttk']

a = Analysis(
    ['desktop/main.py'], pathex=[str(root)], binaries=binaries, datas=datas,
    hiddenimports=hiddenimports, hookspath=[], hooksconfig={}, runtime_hooks=[],
    excludes=['pytest'], noarchive=False, optimize=0,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, [], exclude_binaries=True, name='Quadra',
    debug=False, bootloader_ignore_signals=False, strip=False, upx=False,
    console=False, disable_windowed_traceback=False, icon=str(root / 'assets' / 'quadra.ico'),
)
coll = COLLECT(
    exe, a.binaries, a.datas, strip=False, upx=False, name='Quadra',
)
