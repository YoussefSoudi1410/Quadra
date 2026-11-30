import pytest

from engine.core.parser import parse_function, parse_function_and_derivative, parse_function_xy


def test_capital_x_is_accepted():
    assert parse_function("X**2")(3) == 9


def test_implicit_multiplication_and_caret():
    assert parse_function("5x + x^2")(2) == 14


def test_ln_and_e():
    assert parse_function("ln(x) - 1")(2.718281828459045) == pytest.approx(0, abs=1e-12)
    assert parse_function("e^x")(0) == 1


def test_unknown_variable_message():
    with pytest.raises(ValueError, match="Unknown variable: t"):
        parse_function("t + 1")


def test_y_is_not_allowed_in_single_variable_function():
    with pytest.raises(ValueError, match="Unknown variable: y"):
        parse_function("x + y")


def test_garbage_gives_a_readable_error():
    with pytest.raises(ValueError, match="Cannot read the function"):
        parse_function("x +* 2")


def test_empty():
    with pytest.raises(ValueError):
        parse_function("   ")


def test_derivative():
    f, df = parse_function_and_derivative("x**3")
    assert df(2) == 12


def test_xy():
    assert parse_function_xy("x + y")(1, 2) == 3
