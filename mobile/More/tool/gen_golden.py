"""Regenerates test/golden_cases.json from the Python engine.

Run from the repository root:   python mobile/More/tool/gen_golden.py
The Dart engine (lib/engine) must reproduce these results.
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from backend.service import solve  # noqa: E402

F = "x**3 - x - 2"
EXACT = "2*exp(x) - x - 1"
ODE = {"function": "x + y", "x0": "0", "y0": "1", "h": "0.1", "x_end": "0.5"}

CASES = [
    # --- root finding
    ("bisection", {"function": F, "a": "1", "b": "2", "tol": "1e-6"}),
    ("bisection", {"function": "cos(x) - x", "a": "0", "b": "1", "tol": "1e-10"}),
    ("bisection", {"function": "x**2 + 1", "a": "0", "b": "1", "tol": "1e-6"}),
    ("bisection", {"function": F, "a": "2", "b": "1", "tol": "1e-6"}),
    ("bisection", {"function": F, "a": "1", "b": "2", "tol": ""}),
    ("bisection", {"function": "2x^3 - 2x - 4", "a": "1", "b": "2", "tol": "0.001"}),
    ("newton_raphson", {"function": F, "x0": "1.5", "tol": "1e-6"}),
    ("newton_raphson", {"function": "exp(x) - 3*x", "x0": "0.5", "tol": "1e-8"}),
    ("newton_raphson", {"function": "x*sin(x) - 1", "x0": "1", "tol": "1e-8"}),
    ("newton_raphson", {"function": "x**2 + 1", "x0": "0", "tol": "1e-6"}),
    ("newton_raphson", {"function": "log(x) + x - 2", "x0": "1", "tol": "1e-9"}),
    ("newton_raphson", {"function": "x/(1+x**2) - 0.2", "x0": "0.5", "tol": "1e-9"}),
    ("secant", {"function": F, "x0": "1", "x1": "2", "tol": "1e-6"}),
    ("secant", {"function": "x**2 - 2", "x0": "1", "x1": "2", "tol": "1e-10"}),
    ("secant", {"function": "x**2 - 1", "x0": "-1", "x1": "1", "tol": "1e-6"}),
    ("fixed_point", {"function": "cos(x)", "x0": "1", "tol": "1e-6"}),
    ("fixed_point", {"function": "sqrt(x + 2)", "x0": "1", "max_iter": "5"}),
    ("fixed_point", {"function": "x**2", "x0": "2", "tol": "1e-6", "max_iter": "10"}),
    ("fixed_point", {"function": "2*x + 1", "x0": "1", "tol": "1e-6"}),
    ("fixed_point", {"function": "(x + 2)^(1/3)", "x0": "1", "tol": "1e-8"}),
    ("fixed_point", {"function": "cos(x)", "x0": "1", "tol": "", "max_iter": ""}),
    # --- interpolation
    ("newton_divided", {"xs": "0,1,2,4", "ys": "1,1,2,5", "x_eval": "3"}),
    ("newton_divided", {"xs": "0,1,2,4", "ys": "1,1,2,5", "x_eval": ""}),
    ("lagrange", {"xs": "0,1,2,4", "ys": "1,1,2,5", "x_eval": "3"}),
    ("lagrange", {"xs": "-1, 0, 1", "ys": "1, 0, 1", "x_eval": "0.5"}),
    ("lagrange", {"xs": "0 1 2 3", "ys": "0 1 8 27", "x_eval": "2.5"}),
    ("newton_divided", {"xs": "1,2,3,5", "ys": "0.5,0.25,0.3333,0.2", "x_eval": "4"}),
    ("lagrange", {"xs": "1,1", "ys": "2,3", "x_eval": ""}),
    ("lagrange", {"xs": "1", "ys": "2", "x_eval": ""}),
    ("newton_divided", {"xs": "1,2,3", "ys": "1,2", "x_eval": ""}),
    # --- integration
    ("trapezoidal", {"function": "sin(x)", "a": "0", "b": "pi", "n": "4"}),
    ("trapezoidal", {"function": "x**2", "a": "0", "b": "2", "n": "1"}),
    ("simpson_13", {"function": "x**2", "a": "0", "b": "2", "n": "4"}),
    ("simpson_13", {"function": "x**2", "a": "0", "b": "2", "n": "5"}),
    ("simpson_38", {"function": "exp(x)", "a": "0", "b": "1", "n": "6"}),
    ("simpson_38", {"function": "exp(x)", "a": "0", "b": "1", "n": "4"}),
    ("simpson", {"function": "sin(x)", "a": "0", "b": "pi", "n": "5"}),
    ("simpson", {"function": "sin(x)", "a": "0", "b": "pi", "n": "6"}),
    ("simpson", {"function": "sin(x)", "a": "0", "b": "pi", "n": "4"}),
    ("simpson", {"function": "sin(x)", "a": "0", "b": "pi", "n": "9"}),
    ("simpson", {"function": "1/x", "a": "1", "b": "2", "n": "7"}),
    ("simpson", {"function": "sin(x)", "a": "0", "b": "pi", "n": "1"}),
    ("trapezoidal", {"function": "1/x", "a": "-1", "b": "1", "n": "4"}),
    ("trapezoidal", {"function": "x**2", "a": "3", "b": "1", "n": "4"}),
    ("trapezoidal", {"function": "x**2", "a": "0", "b": "1", "n": "2.5"}),
    ("trapezoidal", {"function": "x**2 + z", "a": "0", "b": "1", "n": "2"}),
    # --- differential equations
    ("euler", {**ODE, "exact": EXACT}),
    ("modified_euler", {**ODE, "exact": EXACT}),
    ("runge_kutta4", {**ODE, "exact": EXACT}),
    ("runge_kutta4", {**ODE}),
    ("euler", {"function": "y", "x0": "0", "y0": "1", "h": "0.25", "x_end": "1", "exact": "exp(x)"}),
    ("runge_kutta4", {"function": "-2*x*y", "x0": "0", "y0": "1", "h": "0.2", "x_end": "1", "exact": "exp(-x^2)"}),
    ("euler", {"function": "y**2", "x0": "0", "y0": "1", "h": "0.1", "x_end": "0.5"}),
    ("euler", {**ODE, "h": "0.3"}),
    ("euler", {**ODE, "h": "0"}),
    ("euler", {**ODE, "x_end": "-1"}),
    ("modified_euler", {"function": "x*y", "x0": "1", "y0": "2", "h": "0.5", "x_end": "3"}),
    # --- misc
    ("nonsense", {}),
]

out = []
for method, inputs in CASES:
    res = solve(method, inputs)
    res.pop("elapsed_ms", None)
    plot = res.pop("plot", None)
    entry = {"method": method, "inputs": inputs, "expected": res}
    if plot:
        entry["plot_summary"] = {
            "curves": [c["role"] for c in plot["curves"]],
            "points": [p["role"] for p in plot["points"]],
        }
    out.append(entry)

dest = pathlib.Path(__file__).resolve().parents[1] / "test" / "golden_cases.json"
dest.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
print(f"wrote {len(out)} cases to {dest}")
for e in out:
    r = e["expected"]
    print(f"{e['method']:16} ok={r['ok']!s:5} {r.get('headline') or r.get('error') or r.get('message')}"[:150])
