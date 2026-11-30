import pytest

from engine.core.parser import parse_function, parse_function_xy
from engine.ode.modified_euler import modified_euler


def test_first_step_by_hand():
    f = parse_function_xy("x + y")
    res = modified_euler(f, 0, 1, 0.1, 0.1)
    s = res.steps[0]
    assert s["k1"] == pytest.approx(1)
    assert s["y_predict"] == pytest.approx(1.1)
    assert s["k2"] == pytest.approx(1.2)
    assert s["y_next"] == pytest.approx(1.11)


def test_against_exact_solution():
    f = parse_function_xy("x + y")
    exact = parse_function("2*exp(x) - x - 1")
    res = modified_euler(f, 0, 1, 0.1, 0.5, exact)
    assert res.converged
    assert len(res.steps) == 5
    assert res.steps[-1]["error"] < 0.003


def test_h_must_divide_range():
    f = parse_function_xy("y")
    with pytest.raises(ValueError, match="multiple of h"):
        modified_euler(f, 0, 1, 0.3, 1)


def test_bad_inputs():
    f = parse_function_xy("y")
    with pytest.raises(ValueError):
        modified_euler(f, 0, 1, 0, 1)
    with pytest.raises(ValueError):
        modified_euler(f, 1, 1, 0.1, 0.5)


def test_blow_up_is_reported():
    f = parse_function_xy("exp(100*y)")
    res = modified_euler(f, 0, 1, 0.5, 5)
    assert not res.converged
    assert "blew up" in res.message
