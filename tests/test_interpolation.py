import pytest
from engine.interpolation.newton_divided import newton_divided
from engine.interpolation.lagrange import lagrange


def test_known_value():
    xs, ys = [0, 1, 2, 4], [1, 1, 2, 5]
    assert abs(newton_divided(xs, ys, 3).value - 3.5) < 1e-9
    assert abs(lagrange(xs, ys, 3).value - 3.5) < 1e-9


def test_exact_for_parabola():
    # points of y = x^2, so P(2.5) must be 6.25
    assert abs(newton_divided([1, 2, 3], [1, 4, 9], 2.5).value - 6.25) < 1e-9
    assert abs(lagrange([1, 2, 3], [1, 4, 9], 2.5).value - 6.25) < 1e-9


def test_duplicate_x():
    with pytest.raises(ValueError):
        newton_divided([1, 1, 2], [3, 4, 5])


def test_length_mismatch():
    with pytest.raises(ValueError):
        lagrange([1, 2, 3], [1, 2])