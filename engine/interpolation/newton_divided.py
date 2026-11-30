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