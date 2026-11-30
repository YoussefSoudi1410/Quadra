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