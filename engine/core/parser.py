import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr, standard_transformations,
    implicit_multiplication_application, convert_xor,
)

_TRANSFORMS = standard_transformations + (
    implicit_multiplication_application, convert_xor,
)
_X, _Y = sp.symbols("x y")


def _to_expr(text: str, allowed: set):
    """Text -> sympy expression, using only the allowed variables."""
    if not text.strip():
        raise ValueError("Enter a function")
    try:
        expr = parse_expr(
            text,
            local_dict={"x": _X, "X": _X, "y": _Y, "Y": _Y, "e": sp.E, "ln": sp.log},
            transformations=_TRANSFORMS,
        )
    except Exception as e:
        raise ValueError(
            "Cannot read the function. Use * for multiplication (5*x) "
            "and ** or ^ for powers"
        ) from e

    unknown = expr.free_symbols - allowed
    if unknown:
        names = ", ".join(sorted(str(s) for s in unknown))
        only = " and ".join(sorted(str(s) for s in allowed))
        raise ValueError(f"Unknown variable: {names}. Use only {only}")
    return expr


def parse_function(text: str):
    """'x**3 - x - 2' -> f(x)"""
    return sp.lambdify(_X, _to_expr(text, {_X}), "math")


def parse_function_and_derivative(text: str):
    """Returns (f, f') where f' is computed symbolically by sympy."""
    expr = _to_expr(text, {_X})
    return (sp.lambdify(_X, expr, "math"),
            sp.lambdify(_X, sp.diff(expr, _X), "math"))


def parse_function_xy(text: str):
    """'x + y' -> f(x, y)   (for differential equations y' = f(x, y))"""
    return sp.lambdify((_X, _Y), _to_expr(text, {_X, _Y}), "math")
