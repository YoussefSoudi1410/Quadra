# Numerical Methods Solver

BSE201 - Numerical Analysis project (Ahram Canadian University, Fall 2026).

## Methods
| Group         | Methods                                              |
| ------------- | ---------------------------------------------------- |
| Root finding  | Bisection, Newton-Raphson, Secant, Fixed Point       |
| Interpolation | Newton Divided Difference, Lagrange                  |
| Integration   | Simpson (picks 1/3, 3/8 or both from n), Trapezoidal |
| ODE           | Runge-Kutta 4                                        |

## Structure
- `engine/`  : the numerical methods (pure Python, no UI)
- `desktop/` : customtkinter GUI (`main.py`) and the plot widget
- `backend/` : `service.py` (one `solve()` for every method) + `local_server.py` (offline server used by the mobile app)
- `mobile/`  : Flutter app, runs this same engine on the phone (see `mobile/README.md`)
- `tests/`   : engine tests
- `docs/`    : report, screenshots, flowcharts

## Run
```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m desktop.main
```

## Tests
```
pytest
```

## Windows Installer

From PowerShell on Windows:

```powershell
.\build_windows.ps1
```

The executable will be created at `dist/Numerical Solver.exe`.

For a full Windows setup wizard, install [Inno Setup 6](https://jrsoftware.org/isdl.php), then run the build script again. The installer will be created in `dist/installer/Numerical-Solver-Setup-1.0.exe`.
