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