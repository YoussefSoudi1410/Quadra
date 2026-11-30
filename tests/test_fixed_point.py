from engine.core.parser import parse_function_and_derivative
from engine.root_finding.fixed_point import fixed_point
import pytest


def test_converges():
    g, dg = parse_function_and_derivative("(x + 2)**(1/3)")
    res = fixed_point(g, 1.5, tol=1e-6, dg=dg)
    assert res.converged
    assert abs(res.value - 1.5213797) < 1e-5


def test_diverges():
    g, dg = parse_function_and_derivative("x**3 - 2")
    res = fixed_point(g, 1.5, tol=1e-6, dg=dg)
    assert not res.converged


def test_iterations_only():
    g, _ = parse_function_and_derivative("(x + 2)**(1/3)")
    res = fixed_point(g, 1.5, max_iter=5)
    assert res.converged
    assert len(res.steps) == 5


def test_both_missing():
    g, _ = parse_function_and_derivative("(x + 2)**(1/3)")
    with pytest.raises(ValueError):
        fixed_point(g, 1.5)