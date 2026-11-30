"""Input validation and per-method conditions."""
import math
from numbers import Real

# Every integration step is stored in SolverResult.steps (one dict per node),
# so very large n would exhaust memory. This keeps a single call bounded.
MAX_INTERVALS = 100_000


def validate_integration_inputs(f, a, b, n, multiple_of=1) -> int:
    """Check the inputs of a composite integration rule and return n as an int.

    multiple_of: n must be a multiple of this number
                 (2 for Simpson 1/3, 3 for Simpson 3/8, 1 for no restriction).
    Raises ValueError with a short message when something is invalid,
    the same convention bisection uses.
    """
    if not callable(f):
        raise ValueError("f must be a function")

    # limits: real, finite numbers (bool is an int subclass, so reject it explicitly)
    for name, value in (("a", a), ("b", b)):
        if isinstance(value, bool) or not isinstance(value, Real) or not math.isfinite(value):
            raise ValueError(f"{name} must be a finite number")
    if a >= b:
        raise ValueError("a must be less than b")

    # n: a whole number (4 and 4.0 are fine, 2.5 and "4" are not)
    if isinstance(n, bool) or not isinstance(n, Real) or not float(n).is_integer():
        raise ValueError("n must be an integer")
    n = int(n)
    if n < 1:
        raise ValueError("n must be at least 1")
    if n > MAX_INTERVALS:
        raise ValueError(f"n must not exceed {MAX_INTERVALS}")
    if n % multiple_of:
        need = "even" if multiple_of == 2 else f"divisible by {multiple_of}"
        raise ValueError(f"n must be {need}")
    return n


def evaluate(f, x) -> float:
    """f(x) as a finite float; any failure becomes a ValueError that names x."""
    try:
        y = float(f(x))
    except Exception as e:  # ZeroDivisionError, math domain error, complex result...
        raise ValueError(f"f(x) cannot be evaluated at x = {x}: {e}") from e
    if not math.isfinite(y):
        raise ValueError(f"f(x) is not finite at x = {x}")
    return y
