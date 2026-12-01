"""Calls the engine and returns JSON-safe dicts.

One entry point, solve(method, inputs), is shared by every front end:
the Flutter app (through backend/local_server.py, fully offline) and any
future HTTP API. The engine itself is never changed here.
"""
import math
import re
import time

import sympy as sp

from engine.core.parser import (
    parse_function, parse_function_and_derivative, parse_function_xy,
)
from engine.integration.simpson import simpson_report
from engine.integration.trapezoidal import trapezoidal
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38
from engine.interpolation.lagrange import lagrange
from engine.interpolation.newton_divided import newton_divided
from engine.ode.euler import euler
from engine.ode.modified_euler import modified_euler
from engine.ode.runge_kutta4 import runge_kutta4
from engine.registry import INTEGRATION, get_method
from engine.root_finding.bisection import bisection
from engine.root_finding.fixed_point import fixed_point
from engine.root_finding.newton_raphson import newton_raphson
from engine.root_finding.secant import secant


# ---------------------------------------------------------------------------
# Older integration-only helper (kept so existing callers keep working)
# ---------------------------------------------------------------------------

def _to_number(value):
    """Numbers pass through; text such as 'pi', '2*pi' or '1/3' is evaluated with sympy."""
    if not isinstance(value, str):
        return value
    try:
        return float(sp.sympify(value.replace("^", "**")))
    except Exception as e:
        raise ValueError(f"'{value}' is not a valid number") from e


def solve_integration(method: str, function: str, a, b, n) -> dict:
    """Run one integration method and return a JSON-serialisable dict.

    method:   'trapezoidal', 'simpson_13' or 'simpson_38'
    function: text such as 'x**2' or 'sin(x)'
    a, b:     limits, as numbers or text ('pi')
    n:        number of intervals
    Invalid input raises ValueError (the caller decides how to report it).
    """
    if method not in INTEGRATION:
        raise ValueError(
            f"'{method}' is not an integration method. "
            f"Available: {', '.join(sorted(INTEGRATION))}"
        )
    try:
        f = parse_function(function)
    except Exception as e:
        raise ValueError(f"Invalid function '{function}': {e}") from e

    solver = get_method(method)
    result = solver(f, _to_number(a), _to_number(b), n)
    # explicit keys on purpose: SolverResult.extra can hold non-JSON things (e.g. a plot function)
    return {
        "method": method,
        "value": result.value,
        "steps": result.steps,
        "converged": result.converged,
        "message": result.message,
    }


# ---------------------------------------------------------------------------
# Reading inputs (all values arrive as text or numbers from the app)
# ---------------------------------------------------------------------------

def _blank(value) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _number(value, name):
    if _blank(value):
        raise ValueError(f"{name} is required")
    if isinstance(value, bool):
        raise ValueError(f"{name} must be a number")
    if isinstance(value, (int, float)):
        return value
    text = str(value).strip()
    try:
        return float(sp.sympify(text.replace("^", "**")))
    except Exception as e:
        raise ValueError(f"'{text}' is not a valid number ({name})") from e


def _optional_number(inputs, key, name):
    value = inputs.get(key)
    return None if _blank(value) else _number(value, name)


def _function_text(inputs, label="function"):
    text = inputs.get("function")
    if _blank(text):
        raise ValueError(f"Enter {label}")
    return str(text)


def _number_list(value, name):
    if isinstance(value, (list, tuple)):
        parts = [str(p) for p in value]
    else:
        parts = [p for p in re.split(r"[,;\s]+", str(value or "").strip()) if p]
    if not parts:
        raise ValueError(f"Enter the {name} separated by commas")
    return [_number(p, name) for p in parts]


def _stop_conditions(inputs, allow_iterations):
    """Returns (tol, max_iter), same rules as the desktop app."""
    tol_blank = _blank(inputs.get("tol"))
    iter_blank = _blank(inputs.get("max_iter")) if allow_iterations else True

    if allow_iterations and tol_blank and iter_blank:
        raise ValueError("Enter a tolerance or a number of iterations (at least one)")
    if not allow_iterations and tol_blank:
        raise ValueError("Tolerance is required")

    tol = None if tol_blank else _number(inputs["tol"], "tolerance")
    if tol is not None and tol <= 0:
        raise ValueError("Tolerance must be greater than zero")

    max_iter = None
    if not iter_blank:
        value = _number(inputs["max_iter"], "iterations")
        if value < 1 or value != int(value):
            raise ValueError("Iterations must be a positive whole number")
        max_iter = int(value)
    return tol, max_iter


# ---------------------------------------------------------------------------
# Making output JSON-safe and building plot data
# ---------------------------------------------------------------------------

def _clean(obj):
    """Recursively turn anything into plain JSON types (nan/inf -> None, callables dropped)."""
    if obj is None or isinstance(obj, (bool, str)):
        return obj
    if isinstance(obj, int):
        return obj
    if isinstance(obj, float):
        return obj if math.isfinite(obj) else None
    if isinstance(obj, dict):
        return {str(k): _clean(v) for k, v in obj.items() if not callable(v)}
    if isinstance(obj, (list, tuple)):
        return [_clean(v) for v in obj]
    if callable(obj):
        return None
    return str(obj)


def _safe(f, x):
    try:
        y = float(f(x))
    except Exception:
        return math.nan
    return y


def _curve(f, lo, hi, n):
    xs = [lo + (hi - lo) * i / (n - 1) for i in range(n)]
    return xs, [_safe(f, x) for x in xs]


def _limit_y(ys):
    """y-limits from the bulk of the curve so asymptotes don't flatten it.

    Returns (ylim or None, ys with out-of-range values replaced by nan).
    """
    finite = sorted(y for y in ys if math.isfinite(y))
    if not finite:
        return None, ys
    y_lo = min(finite[int(0.05 * (len(finite) - 1))], 0)
    y_hi = max(finite[int(0.95 * (len(finite) - 1))], 0)
    span = (y_hi - y_lo) or 1
    y_lo, y_hi = y_lo - 0.3 * span, y_hi + 0.3 * span
    return [y_lo, y_hi], [y if y_lo <= y <= y_hi else math.nan for y in ys]


def _points(role, label, f, xs):
    pts = [(x, _safe(f, x)) for x in xs]
    pts = [(x, y) for x, y in pts if math.isfinite(y)]
    return {"role": role, "label": label,
            "xs": [p[0] for p in pts], "ys": [p[1] for p in pts]}


def _plot(curves, points, ylim=None, xlabel="x", ylabel="y"):
    return {"curves": curves, "points": points, "ylim": ylim,
            "xlabel": xlabel, "ylabel": ylabel}


# ---------------------------------------------------------------------------
# Root finding
# ---------------------------------------------------------------------------

_ROOT_COLUMNS = {
    "bisection": ["n", "a", "b", "c", "f(c)", "error"],
    "newton_raphson": ["n", "x", "f(x)", "f'(x)", "x_new", "error"],
    "secant": ["n", "x0", "x1", "f(x0)", "f(x1)", "x2", "error"],
    "fixed_point": ["n", "x", "g(x)", "error"],
}


def _root_output(method, res, tol, f_plot, markers, extra):
    prefix = "Root" if tol is not None else "x"
    headline = f"{prefix} ≈ {res.value:.8f}" if res.converged else None

    if not res.converged:
        markers = [m for m in markers[:10] if abs(m) <= 50]
    markers = markers[:40]
    if not markers and not extra:
        markers = [0.0]
    root = res.value if (res.converged and tol is not None) else None

    all_x = list(markers) + list(extra) + ([root] if root is not None else [])
    lo, hi = min(all_x), max(all_x)
    pad = max((hi - lo) * 0.5, 0.5)
    xs, ys = _curve(f_plot, lo - pad, hi + pad, 300)
    ylim, ys = _limit_y(ys)

    points = []
    if markers:
        points.append(_points("iterations", "iterations", f_plot, markers))
    if root is not None:
        points.append({"role": "root", "label": f"root ≈ {root:.6f}",
                       "xs": [root], "ys": [0.0]})

    return {
        "value": res.value, "converged": res.converged, "message": res.message,
        "headline": headline, "columns": _ROOT_COLUMNS[method], "steps": res.steps,
        "plot": _plot([{"role": "main", "label": "f(x)", "xs": xs, "ys": ys}],
                      points, ylim, "x", "f(x)"),
    }


def _run_bisection(i):
    f = parse_function(_function_text(i, "f(x)"))
    a, b = _number(i.get("a"), "a"), _number(i.get("b"), "b")
    tol, _ = _stop_conditions(i, allow_iterations=False)
    res = bisection(f, a, b, tol)
    return _root_output("bisection", res, tol, f, [s["c"] for s in res.steps], [a, b])


def _run_newton_raphson(i):
    f, df = parse_function_and_derivative(_function_text(i, "f(x)"))
    x0 = _number(i.get("x0"), "x0")
    tol, _ = _stop_conditions(i, allow_iterations=False)
    res = newton_raphson(f, df, x0, tol)
    markers = [s["x"] for s in res.steps] or [x0]
    if res.steps:
        markers.append(res.steps[-1]["x_new"])
    return _root_output("newton_raphson", res, tol, f, markers, [])


def _run_secant(i):
    f = parse_function(_function_text(i, "f(x)"))
    x0, x1 = _number(i.get("x0"), "x0"), _number(i.get("x1"), "x1")
    tol, _ = _stop_conditions(i, allow_iterations=False)
    res = secant(f, x0, x1, tol)
    return _root_output("secant", res, tol, f, [x0, x1] + [s["x2"] for s in res.steps], [])


def _run_fixed_point(i):
    g, dg = parse_function_and_derivative(_function_text(i, "g(x)"))
    x0 = _number(i.get("x0"), "x0")
    tol, max_iter = _stop_conditions(i, allow_iterations=True)
    res = fixed_point(g, x0, tol, max_iter, dg=dg)

    def f_plot(x):                       # the root of x = g(x) is where g(x) - x crosses zero
        return g(x) - x

    return _root_output("fixed_point", res, tol, f_plot,
                        [x0] + [s["g(x)"] for s in res.steps], [])


# ---------------------------------------------------------------------------
# Interpolation
# ---------------------------------------------------------------------------

def _g(v):
    return f"{v:.8g}"


def _run_interpolation(solver):
    def run(i):
        xs = _number_list(i.get("xs"), "x values")
        ys = _number_list(i.get("ys"), "y values")
        x_eval = _optional_number(i, "x_eval", "evaluate at x")
        res = solver(xs, ys, x_eval)

        poly = res.extra["func"]
        lo, hi = min(xs), max(xs)
        if x_eval is not None:
            lo, hi = min(lo, x_eval), max(hi, x_eval)
        pad = (hi - lo) * 0.15 or 1
        gx, gy = _curve(poly, lo - pad, hi + pad, 300)

        points = [{"role": "data", "label": "data points", "xs": xs, "ys": ys}]
        y_lo, y_hi = min(ys), max(ys)
        if x_eval is not None and res.value is not None:
            points.append({"role": "eval", "label": f"P({x_eval:g}) = {res.value:.6g}",
                           "xs": [x_eval], "ys": [res.value]})
            y_lo, y_hi = min(y_lo, res.value), max(y_hi, res.value)
        span = (y_hi - y_lo) or 1
        ylim = [y_lo - 0.6 * span, y_hi + 0.6 * span]
        gy = [y if ylim[0] <= y <= ylim[1] else math.nan for y in gy]

        headline = (f"P({_g(x_eval)}) = {_g(res.value)}" if x_eval is not None
                    else "Interpolating polynomial")
        columns = list(res.steps[0].keys()) if res.steps else []
        return {
            "value": res.value, "converged": res.converged, "message": res.message,
            "headline": headline, "polynomial": res.extra["polynomial"],
            "columns": columns, "steps": res.steps,
            "plot": _plot([{"role": "main", "label": "P(x)", "xs": gx, "ys": gy}],
                          points, ylim, "x", "y"),
        }
    return run


# ---------------------------------------------------------------------------
# Integration
# ---------------------------------------------------------------------------

def _run_integration(solver, columns):
    def run(i):
        f = parse_function(_function_text(i, "f(x)"))
        a, b = _number(i.get("a"), "a"), _number(i.get("b"), "b")
        n = _number(i.get("n"), "n")
        res = solver(f, a, b, n)

        pad = (b - a) * 0.1
        gx, gy = _curve(f, a - pad, b + pad, 300)
        curves = [{"role": "main", "label": "f(x)", "xs": gx, "ys": gy}]

        parts = res.extra.get("parts") or [{"rule": None, "from": a, "to": b}]
        roles = {"1/3": "fill", "3/8": "fill2"}
        for part in parts:
            p_from, p_to = part["from"], part["to"]
            px = [p_from] + [x for x in gx if p_from < x < p_to] + [p_to]
            label = (f"Simpson {part['rule']}, x from {p_from:.4g} to {p_to:.4g}"
                     if len(parts) > 1 else f"area, x from {a:g} to {b:g}")
            curves.append({"role": roles.get(part["rule"], "fill"), "label": label,
                           "xs": px, "ys": [_safe(f, x) for x in px]})

        nodes = _points("nodes", "nodes", f, [s["x"] for s in res.steps])
        return {
            "value": res.value, "converged": res.converged, "message": res.message,
            "headline": f"Integral ≈ {res.value:.8f}", "columns": columns,
            "steps": res.steps,
            "plot": _plot(curves, [nodes], None, "x", "f(x)"),
        }
    return run


# ---------------------------------------------------------------------------
# Differential equations  y' = f(x, y)
# ---------------------------------------------------------------------------

def _run_ode(solver, title):
    def run(i):
        f = parse_function_xy(_function_text(i, "f(x, y)"))
        x0, y0 = _number(i.get("x0"), "x0"), _number(i.get("y0"), "y0")
        h, x_end = _number(i.get("h"), "h"), _number(i.get("x_end"), "x end")
        exact = None if _blank(i.get("exact")) else parse_function(str(i["exact"]))
        res = solver(f, x0, y0, h, x_end, exact)

        xs, ys = res.extra["xs"], res.extra["ys"]
        curves = []
        if exact is not None:
            ex, ey = _curve(exact, min(xs), max(xs), 300)
            curves.append({"role": "exact", "label": "exact y(x)", "xs": ex, "ys": ey})
        curves.append({"role": "main", "label": title, "xs": xs, "ys": ys})

        columns = list(res.steps[0].keys()) if res.steps else []
        headline = f"y({x_end:g}) ≈ {res.value:.8f}" if res.converged else None
        return {
            "value": res.value, "converged": res.converged, "message": res.message,
            "headline": headline, "columns": columns, "steps": res.steps,
            "plot": _plot(curves, [], None, "x", "y"),
        }
    return run


# ---------------------------------------------------------------------------
# Dispatch
# ---------------------------------------------------------------------------

_RUNNERS = {
    "bisection": _run_bisection,
    "newton_raphson": _run_newton_raphson,
    "secant": _run_secant,
    "fixed_point": _run_fixed_point,
    "newton_divided": _run_interpolation(newton_divided),
    "lagrange": _run_interpolation(lagrange),
    "trapezoidal": _run_integration(trapezoidal, ["i", "x", "f(x)", "coeff", "term"]),
    "simpson": _run_integration(simpson_report,
                                ["rule", "i", "x", "f(x)", "coeff", "term"]),
    "simpson_13": _run_integration(simpson_13, ["i", "x", "f(x)", "coeff", "term"]),
    "simpson_38": _run_integration(simpson_38, ["i", "x", "f(x)", "coeff", "term"]),
    "euler": _run_ode(euler, "Euler"),
    "modified_euler": _run_ode(modified_euler, "Modified Euler"),
    "runge_kutta4": _run_ode(runge_kutta4, "RK4"),
}


def available_methods() -> list:
    return sorted(_RUNNERS)


def solve(method: str, inputs: dict) -> dict:
    """Run any method. Always returns a JSON-safe dict, never raises.

    Success: {"ok": True, "method", "value", "headline", "message", "converged",
              "columns", "steps", "polynomial"?, "plot", "elapsed_ms"}
    Failure: {"ok": False, "method", "error"}
    """
    started = time.perf_counter()
    try:
        runner = _RUNNERS.get(method)
        if runner is None:
            raise ValueError(
                f"Unknown method '{method}'. Available: {', '.join(available_methods())}")
        out = runner(inputs or {})
        out.update(ok=True, method=method,
                   elapsed_ms=round((time.perf_counter() - started) * 1000, 2))
        return _clean(out)
    except ValueError as e:
        return {"ok": False, "method": method, "error": str(e)}
    except Exception as e:  # anything unexpected must not kill the server
        return {"ok": False, "method": method, "error": f"{type(e).__name__}: {e}"}
