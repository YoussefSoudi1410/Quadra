from engine.core.parser import parse_function
from engine.root_finding.secant import secant


def test_cubic_root():
    f = parse_function("x**3 - x - 2")
    res = secant(f, 1, 2)
    assert res.converged
    assert abs(res.value - 1.5213797) < 1e-5


def test_equal_function_values():
    f = parse_function("x**2 - 4")
    res = secant(f, -1, 1)          # f(-1) = f(1) = -3
    assert not res.converged