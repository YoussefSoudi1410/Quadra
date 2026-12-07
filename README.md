# Numerical Methods Solver

[![Build Android APK](https://github.com/YoussefSoudi1410/numerical-solver/actions/workflows/android-apk.yml/badge.svg)](https://github.com/YoussefSoudi1410/numerical-solver/actions/workflows/android-apk.yml)

A calculator for the core numerical analysis methods, for **Windows** and **Android**. Type a function, pick a method, and get the answer, the full step-by-step table, and a plot.

Built for **BSE201 – Numerical Analysis**, Ahram Canadian University, Fall 2026.

## Contents

- [Download](#download)
- [Supported methods](#supported-methods)
- [Quick start](#quick-start)
- [Using the app](#using-the-app)
- [How it works](#how-it-works)
- [The methods in detail](#the-methods-in-detail)
- [Mobile app (Flutter)](#mobile-app-flutter)
- [Backend API](#backend-api)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Building the Windows installer](#building-the-windows-installer)
- [Adding a new method](#adding-a-new-method)
- [License](#license)

## Download

| Platform | Get it |
| --- | --- |
| Windows (installer) | [Numerical-Solver-Setup (Google Drive)](https://drive.google.com/file/d/1qgipoKPPY2gTfCeA8PQBQ0J-B7RMyX2T/view?usp=drive_link) |
| Android (APK) | [numerical-solver.apk (Google Drive)](https://drive.google.com/file/d/1PGWUBb_tfbrvCG2JqsD3HMOzEA1mJEeR/view?usp=drive_link) |

To install the APK, open it on your phone and allow **Install unknown apps** when Android asks. The app works fully offline.

You can also build the APK yourself: open the **Actions** tab, pick the latest **Build Android APK** run, and download the `numerical-solver-release-apks` artifact. Inside, `app-arm64-v8a-release.apk` is the small build for almost every modern phone, and `app-release.apk` works on any phone.

## Supported methods

| Group         | Methods                                                              |
| ------------- | -------------------------------------------------------------------- |
| Root finding  | Bisection, Newton-Raphson, Secant, Fixed Point                       |
| Interpolation | Newton Divided Difference, Lagrange                                  |
| Integration   | Trapezoidal, Simpson (automatically picks 1/3, 3/8 or both from `n`) |
| ODE           | Euler, Modified Euler (Heun), Runge-Kutta 4                          |

The desktop and the mobile app offer the same methods and give the same results.

## Quick start

### Desktop (Python)

Requires Python 3.10+ (the code uses `float | None` type hints).

```bash
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
python -m desktop.main
```

Dependencies: `customtkinter` (GUI), `matplotlib` (plots), `sympy` (parsing, symbolic derivatives, polynomials), `Pillow` (icon generation), `pytest` (tests).

### Mobile (Flutter)

Requires the [Flutter SDK](https://docs.flutter.dev/get-started/install) (3.38.5 is what CI uses).

```bash
cd mobile/More
flutter pub get
flutter run            # pick a phone, an emulator, or Edge / Chrome
```

## Using the app

1. Choose a method (a drop-down on the desktop, chips on the phone).
2. Fill in the input fields. Only the fields that method needs are shown, pre-filled with a working example.
3. Press **Solve**. On the desktop you can also hit Enter in any field, and the button stays disabled while a required field is empty.
4. Read the results:
   - **Summary**: the final value, the number of iterations, the final error and the status.
   - **Steps table**: one row per iteration / node / step.
   - **Plot**: the function with the iterations, root, nodes, interpolation points, or ODE curve drawn on it.
5. Desktop only: **Copy** copies the final value, **Export CSV** saves the steps table, **Reset** restores the method's defaults, and the theme button switches between dark and light (your choice is remembered in `~/.numerical_solver_settings.json`). The phone app follows the system theme.

### Writing functions and numbers

| You type                    | Meaning                                        |
| --------------------------- | ---------------------------------------------- |
| `x**3 - x - 2`              | powers with `**` or `^`                        |
| `5x`, `2(x+1)`              | implicit multiplication is understood          |
| `sin(x)`, `exp(x)`, `ln(x)` | standard functions (`ln` = natural log)        |
| `e`, `pi`                   | constants                                      |
| `x + y`                     | ODEs use both `x` and `y` for `y' = f(x, y)`   |

Numeric fields (limits, tolerance, step size…) accept expressions too: `pi`, `2*pi`, `1/3`, `1e-6`.
Lists (for interpolation) are separated by commas, semicolons or spaces: `0, 1, 2, 4`.

## How it works

The math is written once in Python (`engine/`) and once in Dart (`mobile/More/lib/engine/`), so the phone app needs no server and no Python. A test suite checks that the two give the same results.

```mermaid
flowchart TD
    D["desktop/main.py<br/>customtkinter GUI"] --> E["engine/<br/>pure Python numerical methods"]
    S["backend/service.py<br/>solve(method, inputs)"] --> E
    M["mobile/More<br/>Flutter screens"] --> DS["lib/engine/solver_service.dart<br/>solve(method, inputs)"]
    DS --> DE["lib/engine/<br/>Dart port of the engine"]
    DE -.->|"same results (golden tests)"| E
```

**1. `engine/` — the math.** Every method is a plain function that takes Python numbers and callables and returns a `SolverResult`:

```python
@dataclass
class SolverResult:
    value: float | None      # the answer (root, integral, y(x_end), P(x_eval))
    steps: list[dict]        # one dict per row of the steps table
    converged: bool
    message: str             # human-readable summary or failure reason
    extra: dict              # method-specific data (polynomial text, xs/ys for plots, ...)
```

Because every method returns the same shape, the GUI can render any of them with the same table and summary code. The engine has no UI code and no I/O.

**2. `engine/core/` — shared helpers.**

- `parser.py` turns text such as `"x**3 - x - 2"` into a Python function using sympy (`parse_function`). `parse_function_and_derivative` also differentiates it symbolically (used by Newton-Raphson and the Fixed Point convergence warning), and `parse_function_xy` handles `f(x, y)` for ODEs. Unknown variables are rejected with a clear message.
- `validators.py` checks integration inputs (finite limits, `a < b`, integer `n`, `n` a multiple of 2 or 3 where required, `n ≤ 100 000`) and `evaluate()` turns any failure of `f(x)` (division by zero, domain error, infinity) into a readable `ValueError`.
- `result.py` defines `SolverResult`.

**3. `desktop/` — the GUI.** `main.py` reads the text fields, parses them with the engine's parser, calls the right engine function, then fills the table, summary cards and plot (`widgets/plot_widget.py`, matplotlib embedded in Tk). All errors are caught and shown in red instead of crashing.

**4. `backend/` — one entry point for every front end.** `service.solve(method, inputs)` accepts a method name and a dict of text/number inputs, runs the matching engine function, and returns a JSON-safe dict that already contains the table columns, a headline, and ready-to-draw plot data. It never raises: failures come back as `{"ok": false, "error": "..."}`. The Dart port in the mobile app has the same `solve()` with the same input names and the same values; the only difference is that the steps table comes back compactly as `columns` plus `rows` (lists of values) instead of one dict per row.

## The methods in detail

### Root finding

All of these stop when the change between two iterations (`error`) drops below the tolerance, and give up after 100 iterations by default.

| Method         | Iteration                                                | Needs                                     | Notes |
| -------------- | -------------------------------------------------------- | ----------------------------------------- | ----- |
| Bisection      | `c = (a + b) / 2`, keep the half where the sign changes  | `a`, `b` with `f(a)·f(b) < 0`             | Always converges when the sign condition holds. Error is `\|c − c_old\|`, so the first row has no error. |
| Newton-Raphson | `x_new = x − f(x) / f'(x)`                               | `x0`                                      | `f'` is computed symbolically. Stops with a message if `f'(x) = 0`. |
| Secant         | `x2 = x1 − f(x1)(x1 − x0) / (f(x1) − f(x0))`             | `x0`, `x1`                                | Like Newton without a derivative. Stops if `f(x0) = f(x1)`. |
| Fixed Point    | `x_new = g(x)`                                           | `g(x)`, `x0`, tolerance and/or iterations | Warns if `\|g'(x0)\| ≥ 1`; stops as diverged if `\|x\|` exceeds `1e12`. With only an iteration count it runs exactly that many steps. |

For Fixed Point the plot shows `g(x) − x`, because the fixed point is where that curve crosses zero.

### Interpolation

Both methods return the interpolating polynomial as expanded text (`result.extra["polynomial"]`) and, when you give an `x` to evaluate, the value there.

- **Newton Divided Difference** builds the divided-difference table (column `order k` holds the k-th differences), takes the top row as coefficients, and evaluates with nested multiplication.
- **Lagrange** shows each basis polynomial `L_i(x)` and, if you evaluate at a point, `L_i(x)` and `y_i · L_i(x)` per row.

x values must be distinct and you need at least 2 points.

### Integration

All rules split `[a, b]` into `n` equal intervals of width `h = (b − a) / n` and list every node with its coefficient and term.

| Rule        | Formula                                          | `n` must be      |
| ----------- | ------------------------------------------------ | ---------------- |
| Trapezoidal | `h/2 · [f₀ + 2f₁ + … + 2fₙ₋₁ + fₙ]`              | any integer ≥ 1  |
| Simpson 1/3 | `h/3 · [f₀ + 4f₁ + 2f₂ + 4f₃ + … + fₙ]`          | even             |
| Simpson 3/8 | `3h/8 · [f₀ + 3f₁ + 3f₂ + 2f₃ + 3f₄ + … + fₙ]`   | a multiple of 3  |

The **Simpson** option in the app chooses for you:

- `n` even → Simpson 1/3
- `n` odd and a multiple of 3 → Simpson 3/8
- any other odd `n` → 1/3 on the first `n − 3` intervals plus 3/8 on the last 3 (for example `n = 5` uses 1/3 on 2 intervals and 3/8 on 3)

The app version (`simpson_report`) also explains, for each rule, whether it applies to your `n` and why. When both fit (for example `n = 6`) it shows both results.

### Differential equations: `y' = f(x, y)`

Give `f(x, y)`, the starting point `x0`, `y0`, the step `h`, and `x end`. Optionally add the exact solution `y(x)` and the table will show the exact value and the error at every step.

| Method                | Step |
| --------------------- | ---- |
| Euler                 | `y_next = y + h·f(x, y)` |
| Modified Euler (Heun) | predict `y* = y + h·k1`, then `y_next = y + h/2·(k1 + k2)` with `k2 = f(x + h, y*)` |
| Runge-Kutta 4         | `y_next = y + h/6·(k1 + 2k2 + 2k3 + k4)` |

`(x end − x0)` must be a whole multiple of `h`, with at most 10 000 steps. If the solution overflows, the run stops with a "try a smaller h" message and keeps the steps computed so far.

### Example

With the default inputs the app reproduces these results:

| Problem                                                      | Result |
| ------------------------------------------------------------ | ------ |
| Bisection, `x**3 - x - 2` on [1, 2], tol `1e-6`              | root ≈ 1.52138042 in 20 iterations |
| Newton-Raphson, same function, `x0 = 1.5`                    | root ≈ 1.52137971 in 3 iterations |
| Simpson, `sin(x)` on [0, π], `n = 5`                         | ≈ 2.00344119 (1/3 on 2 intervals + 3/8 on 3) |
| RK4, `y' = x + y`, `y(0) = 1`, `h = 0.1`, to `x = 0.5`      | y(0.5) ≈ 1.79744128, error vs exact ≈ 1.26e-6 |
| Lagrange through (0,1) (1,1) (2,2) (4,5) at `x = 3`          | P(3) = 3.5 |

## Mobile app (Flutter)

The Android app lives in `mobile/More/`. It runs **fully offline**: the numerical methods are a Dart port of the Python engine, so there is no server and no Python on the phone.

```text
mobile/More/
├── lib/
│   ├── engine/            pure Dart, no Flutter imports
│   │   ├── expression.dart       text -> function, with symbolic derivatives
│   │   ├── root_finding.dart     bisection, newton_raphson, secant, fixed_point
│   │   ├── interpolation.dart    newton_divided, lagrange
│   │   ├── integration.dart      trapezoidal, simpson_13, simpson_38, simpson
│   │   ├── ode.dart              euler, modified_euler, runge_kutta4
│   │   └── solver_service.dart   solve(method, inputs), same as backend/service.py
│   └── features/          home screen, one screen per method group, result table and plot
├── test/                  golden tests against the Python engine + widget tests
└── tool/                  gen_golden.py, verify.dart
```

**Screens.** The home screen lists the four groups. Each group screen has chips to pick the method, the input fields, a **Solve** button, and below it the result: headline, message, plot, and the steps table. The table shows every row and loads them lazily while you scroll, so even 100 000 rows stay smooth, and **Copy CSV** puts all rows on the clipboard. The calculation runs in a background isolate, so the screen never freezes. Errors appear in a red card with the same messages as the desktop app. The plot is drawn with Flutter's `CustomPaint`, so the app has no third-party dependencies.

**Keeping Dart equal to Python.** `test/golden_cases.json` holds 58 cases produced by the Python engine (`tool/gen_golden.py`). `flutter test` checks that the Dart engine returns the same values, messages, table columns and rows. If you change a method in Python, regenerate the cases from the repository root and make the Dart side pass again:

```bash
python mobile/More/tool/gen_golden.py
```

**Android build in CI.** `.github/workflows/android-apk.yml` runs on every push to `main`: `flutter pub get`, `flutter analyze`, `flutter test`, then builds release APKs (one universal APK and one per CPU type with `--split-per-abi`) and uploads them as the `numerical-solver-release-apks` artifact. The release APKs are currently signed with the debug key; before the first public release they will be signed with a private release key.

## Backend API

Every method is available through one function:

```python
from backend.service import solve

result = solve("bisection", {"function": "x**3 - x - 2", "a": 1, "b": 2, "tol": "1e-6"})
print(result["ok"], result["headline"])      # True  Root ≈ 1.52138042
```

Success returns `ok`, `method`, `value`, `headline`, `message`, `converged`, `columns`, `steps`, `plot`, `elapsed_ms` (and `polynomial` for interpolation). Failure returns `{"ok": false, "method": ..., "error": "..."}`.

### Method names and their inputs

| `method`                                              | `inputs` keys |
| ----------------------------------------------------- | ------------- |
| `bisection`                                           | `function`, `a`, `b`, `tol` |
| `newton_raphson`                                      | `function`, `x0`, `tol` |
| `secant`                                              | `function`, `x0`, `x1`, `tol` |
| `fixed_point`                                         | `function` (g), `x0`, `tol` and/or `max_iter` |
| `newton_divided`, `lagrange`                          | `xs`, `ys`, optional `x_eval` |
| `trapezoidal`, `simpson`, `simpson_13`, `simpson_38`  | `function`, `a`, `b`, `n` |
| `euler`, `modified_euler`, `runge_kutta4`             | `function`, `x0`, `y0`, `h`, `x_end`, optional `exact` |

Values can be numbers or text (`"pi"`, `"1e-6"`). The Dart `solve()` in the mobile app accepts the same method names and keys.

### Optional local HTTP server

`backend/local_server.py` wraps `solve()` in a tiny HTTP server that uses only the Python standard library and listens on `127.0.0.1`. The mobile app no longer needs it, but it is handy for trying the API from other tools.

| Request                                                    | Response |
| ---------------------------------------------------------- | -------- |
| `GET /health`                                              | `{"ok": true, "methods": [...]}` |
| `POST /solve` with `{"method": "...", "inputs": {...}}`    | the same dict as `solve()` |

```python
from backend.local_server import serve
serve(8765)        # blocks; then call http://127.0.0.1:8765
```

`backend/main.py`, `backend/schemas.py`, `backend/routes/` and `desktop/client.py` are placeholders for a future FastAPI service; they are not used yet.

## Project structure

```text
numerical-solver/
├── engine/                  pure-Python numerical methods (no UI)
│   ├── core/                parser, validators, SolverResult, errors
│   ├── root_finding/        bisection, newton_raphson, secant, fixed_point
│   ├── interpolation/       newton_divided, lagrange, common
│   ├── integration/         trapezoidal, simpson (+ simpson_13, simpson_38)
│   ├── ode/                 euler, modified_euler, runge_kutta4
│   └── registry.py          name -> function lookup for integration solvers
├── backend/
│   ├── service.py           solve(method, inputs) for every method
│   └── local_server.py      optional local HTTP server
├── desktop/
│   ├── main.py              customtkinter GUI
│   └── widgets/plot_widget.py   matplotlib plot widget
├── mobile/More/             Flutter app (offline, Dart port of the engine)
├── tests/                   pytest tests for the engine and the service
├── assets/                  application icon
├── docs/                    report, screenshots, flowcharts
├── .github/workflows/       android-apk.yml (builds the APK)
├── create_icon.py           generates the icon files
├── build_windows.ps1        builds the .exe and the installer
├── numerical_solver.spec    PyInstaller configuration
├── numerical_solver.iss     Inno Setup installer script
└── requirements.txt
```

## Testing

Python (engine, parser and `backend.service.solve()`):

```bash
pytest
```

The tests cover the parser, every integration rule, the Simpson rule-selection logic, interpolation, Fixed Point, Secant, the three ODE solvers, and `backend.service.solve()`.

Dart (mobile app):

```bash
cd mobile/More
flutter test                  # golden tests against Python + widget tests
dart run tool/verify.dart     # only the engine checks, no Flutter needed
```

## Building the Windows installer

From PowerShell on Windows:

```powershell
.\build_windows.ps1
```

The script installs the dependencies and PyInstaller, generates the icon with `create_icon.py`, and builds a single windowed executable from `numerical_solver.spec`. The result is `dist/Numerical Solver.exe`.

For a full setup wizard, install [Inno Setup 6](https://jrsoftware.org/isdl.php) and run the script again. It will find `ISCC.exe` and create `dist/installer/Numerical-Solver-Setup-1.0.exe` from `numerical_solver.iss` (per-user install, optional desktop shortcut).

## Adding a new method

1. Write the solver in `engine/<group>/your_method.py`. Validate inputs by raising `ValueError` with a short message, and return a `SolverResult` whose `steps` are dicts with the same keys on every row.
2. Add a runner in `backend/service.py` and register it in `_RUNNERS`. It should read the inputs, call your solver, and return `value`, `converged`, `message`, `headline`, `columns`, `steps` and `plot`.
3. Add an entry to `METHODS` in `desktop/main.py` (label, default inputs, table columns) and, if it needs a new kind of input form, a `solve_...` function.
4. Add `tests/test_your_method.py`.
5. Port it to the phone app: add the method in `mobile/More/lib/engine/`, register it in `solver_service.dart`, add its fields in `lib/features/solver/method_specs.dart`, add a case to `tool/gen_golden.py`, and run it to refresh `test/golden_cases.json`.

## License

Quadra is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for the copyright notice.

Copyright 2026 Youssef Soudi.

The name "Quadra" and the logo are not covered by this license (see Section 6 of the license). Forks and redistributions should use a different name and logo.
