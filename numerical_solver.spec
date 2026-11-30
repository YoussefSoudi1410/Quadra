# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all

block_cipher = None


def collect(package):
    datas, binaries, hiddenimports = collect_all(package)
    return datas, binaries, hiddenimports

customtkinter_datas, customtkinter_binaries, customtkinter_hiddenimports = collect("customtkinter")
matplotlib_datas, matplotlib_binaries, matplotlib_hiddenimports = collect("matplotlib")
sympy_datas, sympy_binaries, sympy_hiddenimports = collect("sympy")

added_datas = customtkinter_datas + matplotlib_datas + sympy_datas + [
    ("assets/numerical_solver_icon.ico", "assets"),
    ("assets/numerical_solver_icon.png", "assets"),
]
added_binaries = customtkinter_binaries + matplotlib_binaries + sympy_binaries
added_hiddenimports = (
    customtkinter_hiddenimports
    + matplotlib_hiddenimports
    + sympy_hiddenimports
)

analysis = Analysis(
    ["desktop/main.py"],
    pathex=["."],
    binaries=added_binaries,
    datas=added_datas,
    hiddenimports=added_hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)

pyz = PYZ(analysis.pure, analysis.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    analysis.scripts,
    analysis.binaries,
    analysis.datas,
    [],
    name="Numerical Solver",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    icon="assets/numerical_solver_icon.ico",
)
