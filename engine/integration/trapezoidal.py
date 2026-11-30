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
