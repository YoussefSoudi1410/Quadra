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