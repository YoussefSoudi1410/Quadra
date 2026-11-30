"""Calls the engine registry and returns JSON."""
import sympy as sp

from engine.core.parser import parse_function
from engine.registry import INTEGRATION, get_method


def _to_number(value):
    """Numbers pass through; text such as 'pi', '2*pi' or '1/3' is evaluated with sympy."""
    if not isinstance(value, str):
        return value
    try:
        return float(sp.sympify(value.replace("^", "**")))
    except Exception as e:
        raise ValueError(f"'{value}' is not a valid number") from e


def solve_integration(method: str, function: str, a, b, n) -> dict:
    """Run one integration method and return a JSON-serialisable dict.

    method:   'trapezoidal', 'simpson_13' or 'simpson_38'
    function: text such as 'x**2' or 'sin(x)'
    a, b:     limits, as numbers or text ('pi')
    n:        number of intervals
    Invalid input raises ValueError (the caller decides how to report it).
    """
    if method not in INTEGRATION:
        raise ValueError(
            f"'{method}' is not an integration method. "
            f"Available: {', '.join(sorted(INTEGRATION))}"
        )
    try:
        f = parse_function(function)
    except Exception as e:
        raise ValueError(f"Invalid function '{function}': {e}") from e

    solver = get_method(method)
    result = solver(f, _to_number(a), _to_number(b), n)
    # explicit keys on purpose: SolverResult.extra can hold non-JSON things (e.g. a plot function)
    return {
        "method": method,
        "value": result.value,
        "steps": result.steps,
        "converged": result.converged,
        "message": result.message,
    }
