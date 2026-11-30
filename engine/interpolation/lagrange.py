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