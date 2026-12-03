# Numerical Methods Solver

A desktop (and mobile-ready) calculator for the core numerical analysis methods. Type a function, pick a method, and get the answer, the full step-by-step table, and a plot.

Built for **BSE201 – Numerical Analysis**, Ahram Canadian University, Fall 2026.

## Contents

- [Supported methods](#supported-methods)
- [Quick start](#quick-start)
- [Using the app](#using-the-app)
- [How it works](#how-it-works)
- [The methods in detail](#the-methods-in-detail)
- [Backend API](#backend-api)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Building the Windows installer](#building-the-windows-installer)
- [Adding a new method](#adding-a-new-method)

## Supported methods

| Group         | Methods                                                         |
| ------------- | --------------------------------------------------------------- |
| Root finding  | Bisection, Newton-Raphson, Secant, Fixed Point                  |
| Interpolation | Newton Divided Difference, Lagrange                             |
| Integration   | Trapezoidal, Simpson (automatically picks 1/3, 3/8 or both from `n`) |
| ODE           | Euler, Modified Euler (Heun), Runge-Kutta 4                     |

## Quick start

Requires Python 3.10+ (the code uses `float | None` type hints).

```bash
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
python -m desktop.main
```

Dependencies: `customtkinter` (GUI), `matplotlib` (plots), `sympy` (parsing, symbolic derivatives, polynomials), `Pillow` (icon generation), `pytest` (tests).

## Using the app

1. Choose a method from the drop-down in the header.
2. Fill in the **Problem setup** panel on the left. Only the fields that method needs are shown, pre-filled with a working example.
3. Press **Solve →** (or hit Enter in any field). The button stays disabled while a required field is empty.
4. Read the results on the right:
   - **Summary cards**: final value, number of iterations, final error, status.
   - **Steps tab**: one table row per iteration / node / step.
   - **Plot tab**: the function with the iterations, root, nodes, interpolation points, or ODE curve drawn on it.
5. **Copy** copies the final value, **Export CSV** saves the steps table, **Reset** restores the method's defaults, and the theme button switches between dark and light (your choice is remembered in `~/.numerical_solver_settings.json`).

### Writing functions and numbers

| You type            | Meaning                                        |
| ------------------- | ---------------------------------------------- |
| `x**3 - x - 2`      | powers with `**` or `^`                        |
| `5x`, `2(x+1)`      | implicit multiplication is understood          |
| `sin(x)`, `exp(x)`, `ln(x)` | standard functions (`ln` = natural log) |
| `e`, `pi`           | constants                                      |
| `x + y`             | ODEs use both `x` and `y` for `y' = f(x, y)`   |

Numeric fields (limits, tolerance, step size…) accept expressions too: `pi`, `2*pi`, `1/3`, `1e-6`.
Lists (for interpolation) are separated by commas, semicolons or spaces: `0, 1, 2, 4`.

## How it works

The project is split into three layers. Each layer only talks to the one below it, so the same math runs on the desktop app and on the phone.

```mermaid
flowchart TD
    D["desktop/main.py<br/>customtkinter GUI"] --> E
    M["mobile app (Flutter)"] -->|"HTTP on 127.0.0.1"| L["backend/local_server.py"]
    L --> S["backend/service.py<br/>solve(method, inputs)"]
    S --> E["engine/<br/>pure Python numerical methods"]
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

**`backend/` — one entry point for every front end.** `service.solve(method, inputs)` accepts a method name and a dict of text/number inputs, runs the matching engine function, and returns a JSON-safe dict that already contains the table columns, a headline, and ready-to-draw plot data. It never raises: failures come back as `{"ok": false, "error": "..."}`. `local_server.py` wraps it in a tiny standard-library HTTP server so the mobile app can call it offline.

## The methods in detail

### Root finding

All of these stop when the change between two iterations (`error`) drops below the tolerance, and give up after 100 iterations by default.

| Method | Iteration | Needs | Notes |
| ------ | --------- | ----- | ----- |
| Bisection | `c = (a + b) / 2`, keep the half where the sign changes | `a`, `b` with `f(a)·f(b) < 0` | Always converges when the sign condition holds. Error is `\|c − c_old\|`, so the first row has no error. |
| Newton-Raphson | `x_new = x − f(x) / f'(x)` | `x0` | `f'` is computed symbolically. Stops with a message if `f'(x) = 0`. |
| Secant | `x2 = x1 − f(x1)(x1 − x0) / (f(x1) − f(x0))` | `x0`, `x1` | Like Newton without a derivative. Stops if `f(x0) = f(x1)`. |
| Fixed Point | `x_new = g(x)` | `g(x)`, `x0`, tolerance and/or iterations | Warns if `\|g'(x0)\| ≥ 1`; stops as diverged if `\|x\|` exceeds `1e12`. With only an iteration count it runs exactly that many steps. |

For Fixed Point the plot shows `g(x) − x`, because the fixed point is where that curve crosses zero.

### Interpolation

Both methods return the interpolating polynomial as expanded text (`result.extra["polynomial"]`) and, when you give an `x` to evaluate, the value there.

- **Newton Divided Difference** builds the divided-difference table (column `order k` holds the k-th differences), takes the top row as coefficients, and evaluates with nested multiplication.
- **Lagrange** shows each basis polynomial `L_i(x)` and, if you evaluate at a point, `L_i(x)` and `y_i · L_i(x)` per row.

x values must be distinct and you need at least 2 points.

### Integration

All rules split `[a, b]` into `n` equal intervals of width `h = (b − a) / n` and list every node with its coefficient and term.

| Rule | Formula | `n` must be |
| ---- | ------- | ----------- |
| Trapezoidal | `h/2 · [f₀ + 2f₁ + … + 2fₙ₋₁ + fₙ]` | any integer ≥ 1 |
| Simpson 1/3 | `h/3 · [f₀ + 4f₁ + 2f₂ + 4f₃ + … + fₙ]` | even |
| Simpson 3/8 | `3h/8 · [f₀ + 3f₁ + 3f₂ + 2f₃ + 3f₄ + … + fₙ]` | a multiple of 3 |

The **Simpson** option in the app chooses for you:

- `n` even → Simpson 1/3
- `n` odd and a multiple of 3 → Simpson 3/8
- any other odd `n` → 1/3 on the first `n − 3` intervals plus 3/8 on the last 3 (for example `n = 5` uses 1/3 on 2 intervals and 3/8 on 3)

The GUI version (`simpson_report`) also explains, for each rule, whether it applies to your `n` and why. When both fit (for example `n = 6`) it shows both results.

### Differential equations: `y' = f(x, y)`

Give `f(x, y)`, the starting point `x0`, `y0`, the step `h`, and `x end`. Optionally add the exact solution `y(x)` and the table will show the exact value and the error at every step.

| Method | Step |
| ------ | ---- |
| Euler | `y_next = y + h·f(x, y)` |
| Modified Euler (Heun) | predict `y* = y + h·k1`, then `y_next = y + h/2·(k1 + k2)` with `k2 = f(x + h, y*)` |
| Runge-Kutta 4 | `y_next = y + h/6·(k1 + 2k2 + 2k3 + k4)` |

`(x end − x0)` must be a whole multiple of `h`, with at most 10 000 steps. If the solution overflows, the run stops with a "try a smaller h" message and keeps the steps computed so far.

### Example

With the default inputs the app reproduces these results:

| Problem | Result |
| ------- | ------ |
| Bisection, `x**3 - x - 2` on [1, 2], tol `1e-6` | root ≈ 1.52138042 in 20 iterations |
| Newton-Raphson, same function, `x0 = 1.5` | root ≈ 1.52137971 in 3 iterations |
| Simpson, `sin(x)` on [0, π], `n = 5` | ≈ 2.00344119 (1/3 on 2 intervals + 3/8 on 3) |
| RK4, `y' = x + y`, `y(0) = 1`, `h = 0.1`, to `x = 0.5` | y(0.5) ≈ 1.79744128, error vs exact ≈ 1.26e-6 |
| Lagrange through (0,1) (1,1) (2,2) (4,5) at `x = 3` | P(3) = 3.5 |

## Backend API

Every method is available through one function:

```python
from backend.service import solve

result = solve("bisection", {"function": "x**3 - x - 2", "a": 1, "b": 2, "tol": "1e-6"})
print(result["ok"], result["headline"])      # True  Root ≈ 1.52138042
```

Success returns `ok`, `method`, `value`, `headline`, `message`, `converged`, `columns`, `steps`, `plot`, `elapsed_ms` (and `polynomial` for interpolation). Failure returns `{"ok": false, "method": ..., "error": "..."}`.

### Method names and their inputs

| `method`                          | `inputs` keys |
| --------------------------------- | ------------- |
| `bisection`                       | `function`, `a`, `b`, `tol` |
| `newton_raphson`                  | `function`, `x0`, `tol` |
| `secant`                          | `function`, `x0`, `x1`, `tol` |
| `fixed_point`                     | `function` (g), `x0`, `tol` and/or `max_iter` |
| `newton_divided`, `lagrange`      | `xs`, `ys`, optional `x_eval` |
| `trapezoidal`, `simpson`, `simpson_13`, `simpson_38` | `function`, `a`, `b`, `n` |
| `euler`, `modified_euler`, `runge_kutta4` | `function`, `x0`, `y0`, `h`, `x_end`, optional `exact` |

Values can be numbers or text (`"pi"`, `"1e-6"`). `solve()` is the same function the offline server calls.

### Offline HTTP server (for the mobile app)

`backend/local_server.py` uses only the Python standard library, so there is nothing compiled to ship inside a mobile app. It listens on `127.0.0.1`, so nothing leaves the device.

| Request | Response |
| ------- | -------- |
| `GET /health` | `{"ok": true, "methods": [...]}` |
| `POST /solve` with `{"method": "...", "inputs": {...}}` | the same dict as `solve()` |

```python
from backend.local_server import serve
serve(8765)        # blocks; the Flutter side talks to http://127.0.0.1:8765
```

`backend/main.py`, `backend/schemas.py`, `backend/routes/` and `desktop/client.py` are placeholders for a future FastAPI service; they are not used yet.

## Project structure

```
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
│   └── local_server.py      offline HTTP server used by the mobile app
├── desktop/
│   ├── main.py              customtkinter GUI
│   └── widgets/plot_widget.py   matplotlib plot widget
├── tests/                   pytest tests for the engine and the service
├── assets/                  application icon
├── docs/                    report, screenshots, flowcharts
├── create_icon.py           generates the icon files
├── build_windows.ps1        builds the .exe and the installer
├── numerical_solver.spec    PyInstaller configuration
├── numerical_solver.iss     Inno Setup installer script
└── requirements.txt
```

The Flutter app lives in `mobile/` and runs this same engine on the phone through `backend/local_server.py`. See `mobile/README.md` for its setup.

## Testing

```bash
pytest
```

The tests cover the parser, every integration rule, the Simpson rule-selection logic, interpolation, Fixed Point, Secant, the three ODE solvers, and `backend.service.solve()`.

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
