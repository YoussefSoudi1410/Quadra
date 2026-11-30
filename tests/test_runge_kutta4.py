import math

import pytest

from engine.core.parser import parse_function, parse_function_xy
from engine.ode.runge_kutta4 import runge_kutta4


def test_first_step_by_hand():
    # y' = x + y, y(0) = 1, h = 0.1:
    # k1 = 1, k2 = 1.1, k3 = 1.105, k4 = 1.2105, y1 = 1.1103417
    f = parse_function_xy("x + y")
    res = runge_kutta4(f, 0, 1, 0.1, 0.1)
    s = res.steps[0]
    assert (s["k1"], s["k2"], s["k3"]) == pytest.approx((1, 1.1, 1.105))
    assert s["k4"] == pytest.approx(1.2105)
    assert res.value == pytest.approx(1.1103417, abs=1e-7)


def test_against_exact_solution():
    f = parse_function_xy("x + y")
    exact = parse_function("2*exp(x) - x - 1")
    res = runge_kutta4(f, 0, 1, 0.1, 0.5, exact)
    assert res.converged
    assert len(res.steps) == 5
    assert res.steps[-1]["error"] < 1e-5


def test_exponential_growth():
    f = parse_function_xy("y")
    res = runge_kutta4(f, 0, 1, 0.1, 1)
    assert res.value == pytest.approx(math.e, abs=1e-5)


def test_h_must_divide_range():
    f = parse_function_xy("y")
    with pytest.raises(ValueError, match="multiple of h"):
        runge_kutta4(f, 0, 1, 0.3, 1)


def test_bad_inputs():
    f = parse_function_xy("y")
    with pytest.raises(ValueError):
        runge_kutta4(f, 0, 1, 0, 1)
    with pytest.raises(ValueError):
        runge_kutta4(f, 1, 1, 0.1, 0.5)


def test_blow_up_is_reported():
    f = parse_function_xy("y**2")          # y' = y^2, y(0) = 1 blows up at x = 1
    res = runge_kutta4(f, 0, 1, 0.5, 5)
    assert not res.converged


def test_overflow_message_is_readable():
    f = parse_function_xy("y**2")
    res = runge_kutta4(f, 0, 1, 0.5, 5)
    assert not res.converged
    assert "blew up" in res.message
