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
