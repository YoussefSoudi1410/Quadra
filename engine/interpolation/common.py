import sympy as sp

X = sp.symbols("x")


def validate_points(xs, ys):
    if len(xs) != len(ys):
        raise ValueError(f"Number of x values ({len(xs)}) must equal number of y values ({len(ys)})")
    if len(xs) < 2:
        raise ValueError("Enter at least 2 points")
    if len(set(xs)) != len(xs):
        raise ValueError("x values must be distinct")


def _clean(a):
    r = round(float(a), 6)
    return sp.Integer(int(r)) if r == int(r) else sp.Float(r)


def polynomial_info(expr):
    """Expanded polynomial as text + a callable for plotting."""
    e = sp.expand(expr)
    e = e.xreplace({a: _clean(a) for a in e.atoms(sp.Float)})
    return {"polynomial": str(e).replace("**", "^").replace("*", "·"),
            "func": sp.lambdify(X, sp.expand(expr), "math")}