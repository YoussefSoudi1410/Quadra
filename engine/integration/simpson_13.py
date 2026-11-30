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
