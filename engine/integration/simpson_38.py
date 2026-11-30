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
