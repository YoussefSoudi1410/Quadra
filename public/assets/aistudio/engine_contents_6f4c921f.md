# محتويات ملف engine.zip

## هيكل المشروع

```text
engine/
├── __init__.py
├── core/
│   ├── __init__.py
│   ├── errors.py
│   ├── parser.py
│   ├── result.py
│   └── validators.py
├── integration/
│   ├── __init__.py
│   ├── simpson.py
│   ├── simpson_13.py
│   ├── simpson_38.py
│   └── trapezoidal.py
├── interpolation/
│   ├── __init__.py
│   ├── common.py
│   ├── lagrange.py
│   └── newton_divided.py
├── ode/
│   ├── __init__.py
│   ├── euler.py
│   ├── modified_euler.py
│   └── runge_kutta4.py
├── registry.py
└── root_finding/
    ├── __init__.py
    ├── bisection.py
    ├── fixed_point.py
    ├── newton_raphson.py
    └── secant.py
```

> تم استبعاد مجلدات `__pycache__` وملفات `.pyc` لأنها ملفات مترجمة تلقائيًا.

## الملفات

### `engine/__init__.py`

_ملف فارغ_

### `engine/core/__init__.py`

_ملف فارغ_

### `engine/core/errors.py`

```python
"""Custom errors: NoConvergenceError, DivisionByZeroError, InvalidInputError."""
```

### `engine/core/parser.py`

```python
import math
import re

import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr, standard_transformations,
    implicit_multiplication_application, convert_xor,
)

_TRANSFORMS = standard_transformations + (
    implicit_multiplication_application, convert_xor,
)
_X, _Y = sp.symbols("x y")

# ---------------------------------------------------------------------------
# Safety: sympy's parse_expr() runs eval() on the text, so the text must be
# checked BEFORE it gets there. Only digits, letters, + - * / ^ ( ) , . and
# spaces are allowed, and every word must be a known variable, constant or
# function. Huge powers are refused so "9**9**9" cannot freeze the app.
# ---------------------------------------------------------------------------
_FUNCTIONS = {
    "sin", "cos", "tan", "cot", "sec", "csc", "asin", "acos", "atan",
    "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
    "exp", "ln", "log", "sqrt", "cbrt", "abs", "Abs", "floor", "ceiling", "sign",
}
_CONSTANTS = {"e", "pi"}
_ALLOWED_CHARS = re.compile(r"^[0-9A-Za-z+\-*/^().,\s]*$")
_SCI_NUMBER = re.compile(r"\d*\.?\d+[eE][+-]?\d+")        # 1e-6, 2.5E3
_WORD = re.compile(r"[A-Za-z]+")
_ATTRIBUTE = re.compile(r"\.\s*[A-Za-z]")                   # x.real, (1).conjugate

MAX_TEXT_LENGTH = 300
MAX_POWER = 1000          # largest numeric exponent accepted, e.g. x**1000
MAX_RESULT_BITS = 1_000_000   # a constant like 2**1000000 is still fine; bigger is not


def _splits_into(word: str, names: set) -> bool:
    """'xy' -> x*y and 'pix' -> pi*x are fine (implicit multiplication)."""
    ok = [True] + [False] * len(word)
    for i in range(1, len(word) + 1):
        ok[i] = any(ok[i - len(n)] and word.endswith(n, 0, i)
                    for n in names if len(n) <= i)
    return ok[len(word)]


def _check_text(text: str, variables: set) -> None:
    """Reject anything that is not plain math, before sympy sees it."""
    if len(text) > MAX_TEXT_LENGTH:
        raise ValueError(f"The expression is too long (max {MAX_TEXT_LENGTH} characters)")
    bad = sorted({c for c in text if not _ALLOWED_CHARS.match(c)})
    if bad:
        raise ValueError("Unsupported character: " + " ".join(repr(c) for c in bad)
                         + ". Use only numbers, letters, + - * / ^ ( ) and ,")
    if _ATTRIBUTE.search(text):
        raise ValueError("Cannot read the function (a '.' must be inside a number)")

    names = set(_FUNCTIONS) | _CONSTANTS | set(variables)
    names |= {v.upper() for v in variables}                    # X and Y are accepted too
    unknown = set()
    for word in _WORD.findall(_SCI_NUMBER.sub("0", text)):
        if word not in names and not _splits_into(word, names):
            unknown.add(word)
    if unknown:
        only = " and ".join(sorted(variables)) or "numbers"
        raise ValueError(f"Unknown variable: {', '.join(sorted(unknown))}. Use only {only}")


def _check_powers(expr) -> None:
    """Refuse constant powers that would take forever or eat all the memory."""
    for node in sp.preorder_traversal(expr):
        if not isinstance(node, sp.Pow) or not node.exp.is_number:
            continue
        try:
            exponent = float(node.exp)
            if abs(exponent) > MAX_POWER:
                raise ValueError(f"Exponent too large (max {MAX_POWER})")
            if node.base.is_number:
                base = abs(float(node.base))
                if exponent * math.log2(max(base, 2.0)) > MAX_RESULT_BITS:
                    raise ValueError("The number is too large to calculate")
        except (TypeError, OverflowError):
            raise ValueError("The number is too large to calculate") from None


def _to_expr(text: str, allowed: set):
    """Text -> sympy expression, using only the allowed variables."""
    if not text.strip():
        raise ValueError("Enter a function")
    _check_text(text, {str(v) for v in allowed})
    try:
        # evaluate=False: build the tree first, check it, only then let sympy calculate
        expr = parse_expr(
            text,
            local_dict={"x": _X, "X": _X, "y": _Y, "Y": _Y, "e": sp.E, "ln": sp.log},
            transformations=_TRANSFORMS,
            evaluate=False,
        )
        _check_powers(expr)
        expr = expr.doit()
    except ValueError:
        raise
    except Exception as e:
        raise ValueError(
            "Cannot read the function. Use * for multiplication (5*x) "
            "and ** or ^ for powers"
        ) from e

    unknown = expr.free_symbols - allowed
    if unknown:
        names = ", ".join(sorted(str(s) for s in unknown))
        only = " and ".join(sorted(str(s) for s in allowed))
        raise ValueError(f"Unknown variable: {names}. Use only {only}")
    return expr


def parse_function(text: str):
    """'x**3 - x - 2' -> f(x)"""
    return sp.lambdify(_X, _to_expr(text, {_X}), "math")


def parse_function_and_derivative(text: str):
    """Returns (f, f') where f' is computed symbolically by sympy."""
    expr = _to_expr(text, {_X})
    return (sp.lambdify(_X, expr, "math"),
            sp.lambdify(_X, sp.diff(expr, _X), "math"))


def parse_function_xy(text: str):
    """'x + y' -> f(x, y)   (for differential equations y' = f(x, y))"""
    return sp.lambdify((_X, _Y), _to_expr(text, {_X, _Y}), "math")



def parse_number(text) -> float:
    """'pi', '2*pi', '1/3', '1e-6' -> float, with the same safety checks as functions."""
    if isinstance(text, bool):
        raise ValueError("Enter a number")
    if isinstance(text, (int, float)):
        return float(text)
    shown = str(text).strip()
    if not shown:
        raise ValueError("Enter a number")
    try:
        return float(_to_expr(shown, set()))
    except Exception as e:
        raise ValueError(f"'{shown}' is not a valid number") from e
```

### `engine/core/result.py`

```python
from dataclasses import dataclass, field


@dataclass
class SolverResult:
    value: float | None
    steps: list[dict] = field(default_factory=list)
    converged: bool = False
    message: str = ""
    extra: dict = field(default_factory=dict)   # method-specific extras (e.g. polynomial text)
```

### `engine/core/validators.py`

```python
"""Input validation and per-method conditions."""
import math
from numbers import Real

# Every integration step is stored in SolverResult.steps (one dict per node),
# so very large n would exhaust memory. This keeps a single call bounded.
MAX_INTERVALS = 100_000


def validate_integration_inputs(f, a, b, n, multiple_of=1) -> int:
    """Check the inputs of a composite integration rule and return n as an int.

    multiple_of: n must be a multiple of this number
                 (2 for Simpson 1/3, 3 for Simpson 3/8, 1 for no restriction).
    Raises ValueError with a short message when something is invalid,
    the same convention bisection uses.
    """
    if not callable(f):
        raise ValueError("f must be a function")

    # limits: real, finite numbers (bool is an int subclass, so reject it explicitly)
    for name, value in (("a", a), ("b", b)):
        if isinstance(value, bool) or not isinstance(value, Real) or not math.isfinite(value):
            raise ValueError(f"{name} must be a finite number")
    if a >= b:
        raise ValueError("a must be less than b")

    # n: a whole number (4 and 4.0 are fine, 2.5 and "4" are not)
    if isinstance(n, bool) or not isinstance(n, Real) or not float(n).is_integer():
        raise ValueError("n must be an integer")
    n = int(n)
    if n < 1:
        raise ValueError("n must be at least 1")
    if n > MAX_INTERVALS:
        raise ValueError(f"n must not exceed {MAX_INTERVALS}")
    if n % multiple_of:
        need = "even" if multiple_of == 2 else f"divisible by {multiple_of}"
        raise ValueError(f"n must be {need}")
    return n


def evaluate(f, x) -> float:
    """f(x) as a finite float; any failure becomes a ValueError that names x."""
    try:
        y = float(f(x))
    except Exception as e:  # ZeroDivisionError, math domain error, complex result...
        raise ValueError(f"f(x) cannot be evaluated at x = {x}: {e}") from e
    if not math.isfinite(y):
        raise ValueError(f"f(x) is not finite at x = {x}")
    return y
```

### `engine/integration/__init__.py`

_ملف فارغ_

### `engine/integration/simpson.py`

```python
"""Simpson's rule: picks 1/3, 3/8 or a mix of both, depending on n."""
from engine.core.result import SolverResult
from engine.core.validators import validate_integration_inputs
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38


def choose_rule(n: int) -> str:
    """Which rule fits n intervals.

    even n                 -> "1/3"        (1/3 needs an even number of intervals)
    odd n, multiple of 3   -> "3/8"        (3/8 needs a multiple of 3)
    any other odd n        -> "1/3 + 3/8"  (neither works alone, so use both)
    """
    if n % 2 == 0:
        return "1/3"
    if n % 3 == 0:
        return "3/8"
    return "1/3 + 3/8"


def _tag(steps, rule, shift=0):
    return [{"rule": rule, **s, "i": s["i"] + shift} for s in steps]


def simpson(f, a, b, n) -> SolverResult:
    """Composite Simpson rule for any n >= 2.

    n even                    -> Simpson 1/3 on all n intervals
    n odd and multiple of 3   -> Simpson 3/8 on all n intervals
    n odd, not multiple of 3  -> Simpson 1/3 on the first n-3 intervals (an even
                                 number) plus Simpson 3/8 on the last 3 intervals
                                 (e.g. n = 5: x0..x2 with 1/3, x2..x5 with 3/8)
    """
    n = validate_integration_inputs(f, a, b, n)
    if n < 2:
        raise ValueError("Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)")

    rule = choose_rule(n)
    h = (b - a) / n

    if rule == "1/3":
        res = simpson_13(f, a, b, n)
        res.steps = _tag(res.steps, "1/3")
        res.extra = {"rule": rule,
                     "parts": [{"rule": "1/3", "from": a, "to": b, "n": n, "value": res.value}]}
        return res

    if rule == "3/8":
        res = simpson_38(f, a, b, n)
        res.steps = _tag(res.steps, "3/8")
        res.extra = {"rule": rule,
                     "parts": [{"rule": "3/8", "from": a, "to": b, "n": n, "value": res.value}]}
        return res

    # mixed: 1/3 on [a, m] with n-3 intervals, 3/8 on [m, b] with 3 intervals
    m = a + (n - 3) * h
    first = simpson_13(f, a, m, n - 3)
    last = simpson_38(f, m, b, 3)
    value = first.value + last.value

    steps = _tag(first.steps, "1/3") + _tag(last.steps, "3/8", shift=n - 3)
    parts = [
        {"rule": "1/3", "from": a, "to": m, "n": n - 3, "value": first.value},
        {"rule": "3/8", "from": m, "to": b, "n": 3, "value": last.value},
    ]
    message = (f"n = {n} is odd and not a multiple of 3, so both rules are used:  "
               f"1/3 on [{a:g}, {m:.6g}] ({n - 3} intervals) = {first.value:.8f}   +   "
               f"3/8 on [{m:.6g}, {b:g}] (3 intervals) = {last.value:.8f}")
    return SolverResult(value, steps, True, message, {"rule": rule, "parts": parts})


# ---------------------------------------------------------------------------
# Report version: solves with 1/3 AND 3/8, and explains when each one works
# ---------------------------------------------------------------------------

def _verdict_13(n):
    if n % 2 == 0:
        return True, (f"n = {n} is even: Simpson 1/3 fits one parabola through every 2 intervals, "
                      f"so the {n} intervals make {n // 2} parabola(s).")
    return False, (f"n = {n} is odd: Simpson 1/3 fits one parabola through every 2 intervals, "
                   f"so the intervals must come in pairs, and 1 interval would be left over.")


def _verdict_38(n):
    if n % 3 == 0:
        return True, (f"n = {n} is a multiple of 3: Simpson 3/8 fits one cubic through every "
                      f"3 intervals, so the {n} intervals make {n // 3} cubic(s).")
    if n < 3:
        return False, f"n = {n} is smaller than 3: Simpson 3/8 needs at least 3 intervals."
    left = n % 3
    return False, (f"n = {n} is not a multiple of 3 ({n} = 3 × {n // 3} + {left}): Simpson 3/8 fits "
                   f"one cubic through every 3 intervals, so {left} interval(s) would be left over.")


def simpson_report(f, a, b, n) -> SolverResult:
    """Solve with Simpson 1/3 and with Simpson 3/8, and say why each one can or cannot be used.

    - a rule that fits n is applied and its result is shown
    - a rule that does not fit is not applied, and the reason is written
    - when neither fits alone (n odd and not a multiple of 3), the intervals are split:
      1/3 on the first n-3 intervals and 3/8 on the last 3, and the reason is written
    """
    n = validate_integration_inputs(f, a, b, n)
    if n < 2:
        raise ValueError("Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)")

    ok13, why13 = _verdict_13(n)
    ok38, why38 = _verdict_38(n)

    steps, verdicts, results = [], [], {}
    for rule, ok, why, solver in (("1/3", ok13, why13, simpson_13),
                                  ("3/8", ok38, why38, simpson_38)):
        value = None
        if ok:
            r = solver(f, a, b, n)
            value = r.value
            results[rule] = value
            steps += _tag(r.steps, rule)
        verdicts.append({"rule": rule, "applies": ok, "reason": why, "value": value})

    lines = []
    if results:
        first = "1/3" if "1/3" in results else "3/8"
        value = results[first]
        parts = [{"rule": first, "from": a, "to": b, "n": n, "value": value}]
        if len(results) == 2:
            lines.append(f"Simpson 1/3 ≈ {results['1/3']:.8f}     |     "
                         f"Simpson 3/8 ≈ {results['3/8']:.8f}")
        else:
            lines.append(f"Integral ≈ {value:.8f}     (Simpson {first})")
    else:
        mixed = simpson(f, a, b, n)
        value, steps, parts = mixed.value, mixed.steps, mixed.extra["parts"]
        p1, p2 = parts
        lines.append(f"Integral ≈ {value:.8f}     (Simpson 1/3 and 3/8 together)")
        lines.append(f"1/3 on [{p1['from']:g}, {p1['to']:.6g}] ({p1['n']} intervals) = {p1['value']:.8f}"
                     f"   +   3/8 on [{p2['from']:.6g}, {p2['to']:.6g}] (3 intervals) = {p2['value']:.8f}")

    for v in verdicts:
        mark = "✔" if v["applies"] else "✘"
        status = "applies" if v["applies"] else "does not apply"
        lines.append(f"{mark} Simpson {v['rule']} {status} — {v['reason']}")

    if not results:
        split_reason = (f"n = {n} is odd and not a multiple of 3, so neither rule fits alone. "
                        f"Split it as {n - 3} + 3: the first {n - 3} intervals (an even number) use 1/3 "
                        f"and the last 3 intervals use 3/8.")
        verdicts.append({"rule": "1/3 + 3/8", "applies": True, "reason": split_reason, "value": value})
        lines.append(f"✔ Split into both rules — {split_reason}")

    return SolverResult(value, steps, True, "\n".join(lines),
                        {"verdicts": verdicts, "parts": parts})
```

### `engine/integration/simpson_13.py`

```python
"""Simpson 1/3 rule."""
import math

from engine.core.result import SolverResult
from engine.core.validators import evaluate, validate_integration_inputs


def simpson_13(f, a, b, n) -> SolverResult:
    """Composite Simpson 1/3 rule; n must be even.

        h = (b - a) / n
        integral ~ (h / 3) * [ f(x0) + 4 f(x1) + 2 f(x2) + 4 f(x3) + ... + 4 f(x_{n-1}) + f(xn) ]
    """
    n = validate_integration_inputs(f, a, b, n, multiple_of=2)
    h = (b - a) / n

    steps = []
    for i in range(n + 1):
        x = b if i == n else a + i * h        # land exactly on b at the last node
        fx = evaluate(f, x)
        if i in (0, n):
            coeff = 1                         # end points
        elif i % 2 == 1:
            coeff = 4                         # odd nodes
        else:
            coeff = 2                         # even inner nodes
        steps.append({"i": i, "x": x, "f(x)": fx, "coeff": coeff, "term": coeff * fx})

    value = h / 3 * math.fsum(s["term"] for s in steps)
    return SolverResult(value, steps, True,
                        f"Simpson 1/3 rule, n = {n} intervals, h = {h:.6g}")
```

### `engine/integration/simpson_38.py`

```python
"""Simpson 3/8 rule."""
import math

from engine.core.result import SolverResult
from engine.core.validators import evaluate, validate_integration_inputs


def simpson_38(f, a, b, n) -> SolverResult:
    """Composite Simpson 3/8 rule; n must be divisible by 3.

        h = (b - a) / n
        integral ~ (3h / 8) * [ f(x0) + 3 f(x1) + 3 f(x2) + 2 f(x3) + 3 f(x4) + 3 f(x5)
                                + 2 f(x6) + ... + 3 f(x_{n-1}) + f(xn) ]
    """
    n = validate_integration_inputs(f, a, b, n, multiple_of=3)
    h = (b - a) / n

    steps = []
    for i in range(n + 1):
        x = b if i == n else a + i * h        # land exactly on b at the last node
        fx = evaluate(f, x)
        if i in (0, n):
            coeff = 1                         # end points
        elif i % 3 == 0:
            coeff = 2                         # nodes shared by two 3-interval blocks
        else:
            coeff = 3                         # the other inner nodes
        steps.append({"i": i, "x": x, "f(x)": fx, "coeff": coeff, "term": coeff * fx})

    value = 3 * h / 8 * math.fsum(s["term"] for s in steps)
    return SolverResult(value, steps, True,
                        f"Simpson 3/8 rule, n = {n} intervals, h = {h:.6g}")
```

### `engine/integration/trapezoidal.py`

```python
"""Trapezoidal rule."""
import math

from engine.core.result import SolverResult
from engine.core.validators import evaluate, validate_integration_inputs


def trapezoidal(f, a, b, n) -> SolverResult:
    """Composite trapezoidal rule with n equal intervals.

        h = (b - a) / n
        integral ~ (h / 2) * [ f(x0) + 2 f(x1) + ... + 2 f(x_{n-1}) + f(xn) ]
    """
    n = validate_integration_inputs(f, a, b, n)
    h = (b - a) / n

    steps = []
    for i in range(n + 1):
        x = b if i == n else a + i * h        # land exactly on b at the last node
        fx = evaluate(f, x)
        coeff = 1 if i in (0, n) else 2       # end points once, inner points twice
        steps.append({"i": i, "x": x, "f(x)": fx, "coeff": coeff, "term": coeff * fx})

    value = h / 2 * math.fsum(s["term"] for s in steps)
    return SolverResult(value, steps, True,
                        f"Trapezoidal rule, n = {n} intervals, h = {h:.6g}")
```

### `engine/interpolation/__init__.py`

_ملف فارغ_

### `engine/interpolation/common.py`

```python
import sympy as sp

X = sp.symbols("x")


def validate_points(xs, ys):
    if len(xs) != len(ys):
        raise ValueError(f"Number of x values ({len(xs)}) must equal number of y values ({len(ys)})")
    if len(xs) < 2:
        raise ValueError("Enter at least 2 points")
    if len(set(xs)) != len(xs):
        raise ValueError("x values must be distinct")


def _clean(a):
    r = round(float(a), 6)
    return sp.Integer(int(r)) if r == int(r) else sp.Float(r)


def polynomial_info(expr):
    """Expanded polynomial as text + a callable for plotting."""
    e = sp.expand(expr)
    e = e.xreplace({a: _clean(a) for a in e.atoms(sp.Float)})
    return {"polynomial": str(e).replace("**", "^").replace("*", "·"),
            "func": sp.lambdify(X, sp.expand(expr), "math")}
```

### `engine/interpolation/lagrange.py`

```python
import sympy as sp

from engine.core.result import SolverResult
from engine.interpolation.common import X, validate_points, polynomial_info


def _g(v):
    return f"{v:g}"


def lagrange(xs, ys, x_eval=None) -> SolverResult:
    validate_points(xs, ys)
    n = len(xs)

    steps, total, expr = [], 0.0, 0
    for i in range(n):
        others = [xs[j] for j in range(n) if j != i]
        denom = 1.0
        for xj in others:
            denom *= (xs[i] - xj)

        numerator_text = "".join(f"(x - {_g(xj)})" for xj in others)
        row = {"i": i, "xi": xs[i], "yi": ys[i], "L_i(x)": f"{numerator_text} / {_g(denom)}"}

        if x_eval is not None:
            li = 1.0
            for xj in others:
                li *= (x_eval - xj) / (xs[i] - xj)
            row["L_i(x_eval)"] = li
            row["yi*L_i"] = ys[i] * li
            total += ys[i] * li
        steps.append(row)

        term = sp.Float(ys[i])
        for xj in others:
            term *= (X - sp.Float(xj)) / sp.Float(xs[i] - xj)
        expr += term

    extra = polynomial_info(expr)
    value = total if x_eval is not None else None
    return SolverResult(value, steps, True,
                        f"Degree {n - 1} polynomial through {n} points", extra)
```

### `engine/interpolation/newton_divided.py`

```python
import sympy as sp

from engine.core.result import SolverResult
from engine.interpolation.common import X, validate_points, polynomial_info


def newton_divided(xs, ys, x_eval=None) -> SolverResult:
    validate_points(xs, ys)
    n = len(xs)

    # column 0 = y values, column k = k-th order divided differences
    table = [[float(y) for y in ys]]
    for k in range(1, n):
        prev = table[-1]
        table.append([(prev[i + 1] - prev[i]) / (xs[i + k] - xs[i]) for i in range(n - k)])

    steps = []
    for i in range(n):
        row = {"i": i, "x": xs[i], "f[x]": table[0][i]}
        for k in range(1, n):
            row[f"order {k}"] = table[k][i] if i < n - k else None
        steps.append(row)

    coeffs = [table[k][0] for k in range(n)]      # top edge of the table

    expr, product = 0, 1
    for k in range(n):
        expr += sp.Float(coeffs[k]) * product
        product *= (X - sp.Float(xs[k]))

    value = None
    if x_eval is not None:
        value = coeffs[-1]
        for k in range(n - 2, -1, -1):             # nested evaluation
            value = value * (x_eval - xs[k]) + coeffs[k]

    extra = polynomial_info(expr)
    extra["coefficients"] = coeffs
    return SolverResult(value, steps, True,
                        f"Degree {n - 1} polynomial through {n} points", extra)
```

### `engine/ode/__init__.py`

_ملف فارغ_

### `engine/ode/euler.py`

```python
"""Euler's method for y' = f(x, y)."""
import math

from engine.core.result import SolverResult

MAX_STEPS = 10000


def euler(f, x0, y0, h, x_end, exact=None) -> SolverResult:
    """Solve y' = f(x, y), y(x0) = y0 and return y(x_end)."""
    if h <= 0:
        raise ValueError("Step size h must be greater than zero")
    if x_end <= x0:
        raise ValueError("x end must be greater than x0")

    n_float = (x_end - x0) / h
    n = round(n_float)
    if n < 1 or abs(n_float - n) > 1e-9 * max(1.0, n_float):
        raise ValueError(f"(x end - x0) must be a whole multiple of h "
                         f"({x_end - x0:g} / {h:g} = {n_float:.6g})")
    if n > MAX_STEPS:
        raise ValueError(f"Too many steps ({n}). Use a larger h (max {MAX_STEPS} steps)")

    xs, ys, steps = [x0], [y0], []
    x, y = x0, y0
    for i in range(n):
        try:
            slope = f(x, y)
        except OverflowError:
            return SolverResult(y, steps, False,
                                f"Solution blew up at step {i + 1} (overflow): try a smaller h",
                                {"xs": xs, "ys": ys})
        except (ZeroDivisionError, ValueError) as e:
            return SolverResult(y, steps, False,
                                f"f(x, y) could not be evaluated at step {i + 1}: {e}",
                                {"xs": xs, "ys": ys})

        y_next = y + h * slope
        x_next = x0 + (i + 1) * h
        row = {"i": i, "x": x, "y": y, "f(x,y)": slope, "y_next": y_next}
        if exact is not None:
            try:
                true_value = exact(x_next)
                row["exact"] = true_value
                row["error"] = abs(y_next - true_value)
            except (ZeroDivisionError, ValueError, OverflowError):
                row["exact"], row["error"] = None, None
        steps.append(row)

        if not math.isfinite(y_next):
            return SolverResult(y_next, steps, False,
                                f"Solution blew up at step {i + 1}: try a smaller h",
                                {"xs": xs, "ys": ys})
        xs.append(x_next)
        ys.append(y_next)
        x, y = x_next, y_next

    message = f"Euler, {n} steps, h = {h:g}"
    if exact is not None and steps and steps[-1].get("error") is not None:
        message += f", error vs exact = {steps[-1]['error']:.3e}"
    return SolverResult(y, steps, True, message, {"xs": xs, "ys": ys})
```

### `engine/ode/modified_euler.py`

```python
"""Modified Euler (Heun) method for y' = f(x, y)."""
import math

from engine.core.result import SolverResult

MAX_STEPS = 10000


def modified_euler(f, x0, y0, h, x_end, exact=None) -> SolverResult:
    """Solve y' = f(x, y), y(x0) = y0 using the predictor-corrector Heun method."""
    if h <= 0:
        raise ValueError("Step size h must be greater than zero")
    if x_end <= x0:
        raise ValueError("x end must be greater than x0")

    n_float = (x_end - x0) / h
    n = round(n_float)
    if n < 1 or abs(n_float - n) > 1e-9 * max(1.0, n_float):
        raise ValueError(f"(x end - x0) must be a whole multiple of h "
                         f"({x_end - x0:g} / {h:g} = {n_float:.6g})")
    if n > MAX_STEPS:
        raise ValueError(f"Too many steps ({n}). Use a larger h (max {MAX_STEPS} steps)")

    xs, ys, steps = [x0], [y0], []
    x, y = x0, y0
    for i in range(n):
        x_next = x0 + (i + 1) * h
        try:
            k1 = f(x, y)
            y_predict = y + h * k1
            k2 = f(x_next, y_predict)
        except OverflowError:
            return SolverResult(y, steps, False,
                                f"Solution blew up at step {i + 1} (overflow): try a smaller h",
                                {"xs": xs, "ys": ys})
        except (ZeroDivisionError, ValueError) as e:
            return SolverResult(y, steps, False,
                                f"f(x, y) could not be evaluated at step {i + 1}: {e}",
                                {"xs": xs, "ys": ys})

        y_next = y + h / 2 * (k1 + k2)
        row = {"i": i, "x": x, "y": y, "k1": k1,
               "y_predict": y_predict, "k2": k2, "y_next": y_next}
        if exact is not None:
            try:
                true_value = exact(x_next)
                row["exact"] = true_value
                row["error"] = abs(y_next - true_value)
            except (ZeroDivisionError, ValueError, OverflowError):
                row["exact"], row["error"] = None, None
        steps.append(row)

        if not math.isfinite(y_next):
            return SolverResult(y_next, steps, False,
                                f"Solution blew up at step {i + 1}: try a smaller h",
                                {"xs": xs, "ys": ys})
        xs.append(x_next)
        ys.append(y_next)
        x, y = x_next, y_next

    message = f"Modified Euler, {n} steps, h = {h:g}"
    if exact is not None and steps and steps[-1].get("error") is not None:
        message += f", error vs exact = {steps[-1]['error']:.3e}"
    return SolverResult(y, steps, True, message, {"xs": xs, "ys": ys})
```

### `engine/ode/runge_kutta4.py`

```python
"""4th-order Runge-Kutta (RK4) for y' = f(x, y)."""
import math

from engine.core.result import SolverResult

MAX_STEPS = 10000


def runge_kutta4(f, x0, y0, h, x_end, exact=None) -> SolverResult:
    """Solve y' = f(x, y), y(x0) = y0 and return y(x_end).

    exact (optional): the true solution y(x). When given, the table also shows
    the exact value and the error at every step.
    """
    if h <= 0:
        raise ValueError("Step size h must be greater than zero")
    if x_end <= x0:
        raise ValueError("x end must be greater than x0")

    n_float = (x_end - x0) / h
    n = round(n_float)
    if n < 1 or abs(n_float - n) > 1e-9 * max(1.0, n_float):
        raise ValueError(f"(x end - x0) must be a whole multiple of h "
                         f"({x_end - x0:g} / {h:g} = {n_float:.6g})")
    if n > MAX_STEPS:
        raise ValueError(f"Too many steps ({n}). Use a larger h (max {MAX_STEPS} steps)")

    xs, ys, steps = [x0], [y0], []
    x, y = x0, y0
    for i in range(n):
        try:
            k1 = f(x, y)
            k2 = f(x + h / 2, y + h / 2 * k1)
            k3 = f(x + h / 2, y + h / 2 * k2)
            k4 = f(x + h, y + h * k3)
        except OverflowError:
            return SolverResult(y, steps, False,
                                f"Solution blew up at step {i + 1} (overflow): try a smaller h",
                                {"xs": xs, "ys": ys})
        except (ZeroDivisionError, ValueError) as e:
            return SolverResult(y, steps, False,
                                f"f(x, y) could not be evaluated at step {i + 1}: {e}",
                                {"xs": xs, "ys": ys})

        y_next = y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        x_next = x0 + (i + 1) * h          # not x + h, so rounding errors don't pile up

        row = {"i": i, "x": x, "y": y, "k1": k1, "k2": k2, "k3": k3, "k4": k4,
               "y_next": y_next}
        if exact is not None:
            try:
                true_value = exact(x_next)
                row["exact"] = true_value
                row["error"] = abs(y_next - true_value)
            except (ZeroDivisionError, ValueError, OverflowError):
                row["exact"], row["error"] = None, None
        steps.append(row)

        if not math.isfinite(y_next):
            return SolverResult(y_next, steps, False,
                                f"Solution blew up at step {i + 1}: try a smaller h",
                                {"xs": xs, "ys": ys})
        xs.append(x_next)
        ys.append(y_next)
        x, y = x_next, y_next

    message = f"RK4, {n} steps, h = {h:g}"
    if exact is not None and steps[-1].get("error") is not None:
        message += f", error vs exact = {steps[-1]['error']:.3e}"
    return SolverResult(y, steps, True, message, {"xs": xs, "ys": ys})
```

### `engine/registry.py`

```python
"""Registry: method name -> solver function."""
from engine.integration.simpson import simpson
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38
from engine.integration.trapezoidal import trapezoidal

# Integration solvers all share the signature  solver(f, a, b, n) -> SolverResult
INTEGRATION = {
    "trapezoidal": trapezoidal,
    "simpson": simpson,                 # picks 1/3, 3/8 or both from n
    "simpson_13": simpson_13,
    "simpson_38": simpson_38,
}

REGISTRY = {**INTEGRATION}


def get_method(name: str):
    """Look up a solver by name; unknown names raise ValueError."""
    try:
        return REGISTRY[name]
    except KeyError:
        raise ValueError(
            f"Unknown method '{name}'. Available: {', '.join(sorted(REGISTRY))}"
        ) from None
```

### `engine/root_finding/__init__.py`

_ملف فارغ_

### `engine/root_finding/bisection.py`

```python
from engine.core.result import SolverResult

def bisection(f, a, b, tol=1e-6, max_iter=100) -> SolverResult:
    if a >= b:
        raise ValueError("a must be less than b")
    if f(a) * f(b) > 0:
        raise ValueError("f(a) and f(b) must have opposite signs")

    steps = []
    c_old = None
    for n in range(1, max_iter + 1):
        c = (a + b) / 2
        fc = f(c)
        error = abs(c - c_old) if c_old is not None else None
        steps.append({"n": n, "a": a, "b": b, "c": c, "f(c)": fc, "error": error})

        if fc == 0 or (error is not None and error < tol):
            return SolverResult(c, steps, True, f"Converged in {n} iterations")

        if f(a) * fc < 0:
            b = c
        else:
            a = c
        c_old = c

    return SolverResult(c, steps, False, f"Reached {max_iter} iterations without converging")
```

### `engine/root_finding/fixed_point.py`

```python
from engine.core.result import SolverResult

DIVERGENCE_LIMIT = 1e12


def fixed_point(g, x0, tol=None, max_iter=None, dg=None) -> SolverResult:
    """Iterate x_{n+1} = g(x_n).

    tol only         -> stop when error < tol (max 100 iterations)
    max_iter only    -> run exactly max_iter iterations
    both             -> stop at whichever comes first
    dg (optional) is used only for the convergence warning.
    """
    if tol is None and max_iter is None:
        raise ValueError("Enter a tolerance or a number of iterations (at least one)")
    if max_iter is None:
        max_iter = 100

    warning = ""
    if dg is not None:
        try:
            slope = abs(dg(x0))
            if slope >= 1:
                warning = f"  (warning: |g'(x0)| = {slope:.4g} >= 1, convergence not guaranteed)"
        except Exception:
            pass

    steps = []
    x = x0
    for n in range(1, max_iter + 1):
        try:
            x_new = g(x)
        except (OverflowError, ValueError, ZeroDivisionError) as e:
            return SolverResult(x, steps, False, f"g(x) failed at iteration {n}: {e}{warning}")

        error = abs(x_new - x)
        steps.append({"n": n, "x": x, "g(x)": x_new, "error": error})

        if abs(x_new) > DIVERGENCE_LIMIT:
            return SolverResult(x_new, steps, False,
                                f"Diverged: |x| exceeded {DIVERGENCE_LIMIT:.0e} at iteration {n}{warning}")
        if tol is not None and error < tol:
            return SolverResult(x_new, steps, True, f"Converged in {n} iterations{warning}")
        x = x_new

    if tol is None:
        return SolverResult(x, steps, True, f"Completed {max_iter} iterations{warning}")
    return SolverResult(x, steps, False,
                        f"Reached {max_iter} iterations without converging{warning}")
```

### `engine/root_finding/newton_raphson.py`

```python
from engine.core.result import SolverResult


def newton_raphson(f, df, x0, tol=1e-6, max_iter=100) -> SolverResult:
    steps = []
    x = x0
    for n in range(1, max_iter + 1):
        fx, dfx = f(x), df(x)

        if dfx == 0:
            return SolverResult(x, steps, False,
                                f"f'(x) = 0 at x = {x:.6f}: cannot divide by zero")

        x_new = x - fx / dfx
        error = abs(x_new - x)
        steps.append({"n": n, "x": x, "f(x)": fx, "f'(x)": dfx,
                      "x_new": x_new, "error": error})

        if error < tol:
            return SolverResult(x_new, steps, True, f"Converged in {n} iterations")
        x = x_new

    return SolverResult(x, steps, False,
                        f"Reached {max_iter} iterations without converging")
```

### `engine/root_finding/secant.py`

```python
from engine.core.result import SolverResult


def secant(f, x0, x1, tol=1e-6, max_iter=100) -> SolverResult:
    steps = []
    for n in range(1, max_iter + 1):
        f0, f1 = f(x0), f(x1)

        if f1 == f0:
            return SolverResult(x1, steps, False,
                                f"f(x1) = f(x0) at iteration {n}: cannot divide by zero")

        x2 = x1 - f1 * (x1 - x0) / (f1 - f0)
        error = abs(x2 - x1)
        steps.append({"n": n, "x0": x0, "x1": x1, "f(x0)": f0, "f(x1)": f1,
                      "x2": x2, "error": error})

        if error < tol:
            return SolverResult(x2, steps, True, f"Converged in {n} iterations")
        x0, x1 = x1, x2

    return SolverResult(x1, steps, False,
                        f"Reached {max_iter} iterations without converging")
```
