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