import json
import math

import pytest

from backend.service import solve_integration
from engine.core.parser import parse_function
from engine.integration.simpson import choose_rule, simpson
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38


@pytest.mark.parametrize("n, expected", [
    (2, "1/3"), (3, "3/8"), (4, "1/3"), (5, "1/3 + 3/8"), (6, "1/3"),
    (7, "1/3 + 3/8"), (9, "3/8"), (11, "1/3 + 3/8"), (15, "3/8"),
])
def test_choose_rule(n, expected):
    assert choose_rule(n) == expected


def test_even_n_is_plain_simpson_13():
    f = parse_function("sin(x)")
    res, ref = simpson(f, 0, math.pi, 4), simpson_13(f, 0, math.pi, 4)
    assert res.value == ref.value
    assert res.extra["rule"] == "1/3"
    assert {s["rule"] for s in res.steps} == {"1/3"}
    assert len(res.steps) == 5


def test_odd_multiple_of_3_is_plain_simpson_38():
    f = parse_function("sin(x)")
    res, ref = simpson(f, 0, math.pi, 9), simpson_38(f, 0, math.pi, 9)
    assert res.value == ref.value
    assert {s["rule"] for s in res.steps} == {"3/8"}


def test_n5_uses_both_rules_by_hand():
    # x^2 on [0, 5], n = 5, h = 1: 1/3 on x0..x2, 3/8 on x2..x5
    f = parse_function("x**2")
    res = simpson(f, 0, 5, 5)
    part_13 = 1 / 3 * (0 + 4 * 1 + 4)                  # = 8/3
    part_38 = 3 / 8 * (4 + 3 * 9 + 3 * 16 + 25)        # = 3/8 * 104 = 39
    assert res.value == pytest.approx(part_13 + part_38)
    assert res.value == pytest.approx(125 / 3)          # exact for x^2
    assert [p["rule"] for p in res.extra["parts"]] == ["1/3", "3/8"]
    assert res.extra["parts"][0]["value"] == pytest.approx(part_13)
    assert res.extra["parts"][1]["value"] == pytest.approx(part_38)


def test_mixed_steps_layout():
    res = simpson(parse_function("x**2"), 0, 5, 5)
    # 3 nodes for the 1/3 part, 4 for the 3/8 part; node x2 shows up in both
    assert [(s["rule"], s["i"]) for s in res.steps] == [
        ("1/3", 0), ("1/3", 1), ("1/3", 2),
        ("3/8", 2), ("3/8", 3), ("3/8", 4), ("3/8", 5)]
    assert [s["coeff"] for s in res.steps] == [1, 4, 1, 1, 3, 3, 1]
    assert res.steps[2]["x"] == res.steps[3]["x"] == 2


@pytest.mark.parametrize("n", [5, 7, 11, 13])
def test_exact_for_cubics(n):
    # both Simpson rules are exact for cubic polynomials
    res = simpson(parse_function("x**3 - 2*x**2 + x"), 0, 3, n)
    assert res.value == pytest.approx(3**4 / 4 - 2 * 3**3 / 3 + 3**2 / 2, abs=1e-10)


def test_mixed_converges_to_the_integral():
    f = parse_function("sin(x)")
    assert abs(simpson(f, 0, math.pi, 7).value - 2) < 1e-3
    assert abs(simpson(f, 0, math.pi, 101).value - 2) < 1e-7


def test_invalid_inputs():
    f = parse_function("x")
    with pytest.raises(ValueError, match="at least 2"):
        simpson(f, 0, 1, 1)
    with pytest.raises(ValueError, match="integer"):
        simpson(f, 0, 1, 2.5)
    with pytest.raises(ValueError, match="less than b"):
        simpson(f, 1, 1, 4)
    with pytest.raises(ValueError, match="at least 1"):
        simpson(f, 0, 1, 0)


def test_function_error_is_reported():
    with pytest.raises(ValueError, match="cannot be evaluated"):
        simpson(parse_function("ln(x)"), -1, 2, 5)


def test_through_the_service():
    r = solve_integration("simpson", "x**2", 0, 2, 5)
    assert r["value"] == pytest.approx(8 / 3)
    assert set(r) == {"method", "value", "steps", "converged", "message"}
    json.dumps(r)
