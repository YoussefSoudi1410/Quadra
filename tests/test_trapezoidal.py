"""Tests for the composite trapezoidal rule."""
import math
import unittest

from engine.core.parser import parse_function
from engine.core.result import SolverResult
from engine.integration.trapezoidal import trapezoidal


class TestTrapezoidalValues(unittest.TestCase):
    def test_x_squared_0_to_2(self):
        r = trapezoidal(parse_function("x**2"), 0, 2, 1000)
        self.assertAlmostEqual(r.value, 8 / 3, delta=1e-5)

    def test_x_cubed_0_to_3(self):
        r = trapezoidal(parse_function("x**3"), 0, 3, 1000)
        self.assertAlmostEqual(r.value, 81 / 4, delta=1e-3)

    def test_sin_0_to_pi(self):
        r = trapezoidal(parse_function("sin(x)"), 0, math.pi, 1000)
        self.assertAlmostEqual(r.value, 2.0, delta=1e-5)

    def test_hand_calculated_value(self):
        # h = 0.5, nodes 0, .5, 1, 1.5, 2 -> 0.25 * (0 + 2*.25 + 2*1 + 2*2.25 + 4) = 2.75
        r = trapezoidal(parse_function("x**2"), 0, 2, 4)
        self.assertAlmostEqual(r.value, 2.75, places=12)

    def test_exact_for_linear_function_with_one_interval(self):
        r = trapezoidal(parse_function("2*x + 1"), 0, 3, 1)
        self.assertAlmostEqual(r.value, 12.0, places=12)

    def test_constant_function(self):
        # parse_function("5") returns the int 5, which must still work
        r = trapezoidal(parse_function("5"), 0, 4, 3)
        self.assertAlmostEqual(r.value, 20.0, places=12)

    def test_negative_limits(self):
        r = trapezoidal(parse_function("x**2"), -1, 1, 1000)
        self.assertAlmostEqual(r.value, 2 / 3, delta=1e-5)

    def test_odd_function_on_symmetric_interval_is_zero(self):
        r = trapezoidal(parse_function("x**3"), -2, 2, 4)
        self.assertAlmostEqual(r.value, 0.0, places=12)

    def test_error_shrinks_by_four_when_n_doubles(self):
        f = parse_function("sin(x)")
        e1 = abs(trapezoidal(f, 0, math.pi, 12).value - 2)
        e2 = abs(trapezoidal(f, 0, math.pi, 24).value - 2)
        self.assertAlmostEqual(e1 / e2, 4.0, delta=0.1)   # second-order method

    def test_accepts_python_lambda_and_float_limits(self):
        r = trapezoidal(lambda x: x * x, 0.0, 2.0, 1000)
        self.assertAlmostEqual(r.value, 8 / 3, delta=1e-5)

    def test_accepts_integral_float_n(self):
        r = trapezoidal(parse_function("x**2"), 0, 2, 4.0)
        self.assertAlmostEqual(r.value, 2.75, places=12)


class TestTrapezoidalResultStructure(unittest.TestCase):
    def setUp(self):
        self.r = trapezoidal(parse_function("x**2"), 0, 2, 4)

    def test_returns_solver_result(self):
        self.assertIsInstance(self.r, SolverResult)
        self.assertTrue(self.r.converged)
        self.assertIn("Trapezoidal", self.r.message)

    def test_one_step_per_node(self):
        self.assertEqual(len(self.r.steps), 5)
        self.assertEqual([s["i"] for s in self.r.steps], [0, 1, 2, 3, 4])
        self.assertEqual([s["x"] for s in self.r.steps], [0, 0.5, 1.0, 1.5, 2])

    def test_coefficients_are_1_2_2_2_1(self):
        self.assertEqual([s["coeff"] for s in self.r.steps], [1, 2, 2, 2, 1])

    def test_steps_are_consistent_with_value(self):
        h = 0.5
        self.assertAlmostEqual(self.r.value, h / 2 * sum(s["term"] for s in self.r.steps))
        for s in self.r.steps:
            self.assertAlmostEqual(s["term"], s["coeff"] * s["f(x)"])

    def test_function_is_evaluated_once_per_node(self):
        calls = []
        trapezoidal(lambda x: calls.append(x) or x, 0, 1, 10)
        self.assertEqual(len(calls), 11)


class TestTrapezoidalInvalidInput(unittest.TestCase):
    f = staticmethod(parse_function("x**2"))

    def test_a_equal_to_b(self):
        with self.assertRaisesRegex(ValueError, "a must be less than b"):
            trapezoidal(self.f, 1, 1, 4)

    def test_a_greater_than_b(self):
        with self.assertRaisesRegex(ValueError, "a must be less than b"):
            trapezoidal(self.f, 2, 0, 4)

    def test_n_zero_or_negative(self):
        for n in (0, -4):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "at least 1"):
                trapezoidal(self.f, 0, 2, n)

    def test_n_not_an_integer(self):
        for n in (2.5, "4", None, True, math.nan, math.inf):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "n must be an integer"):
                trapezoidal(self.f, 0, 2, n)

    def test_n_too_large(self):
        with self.assertRaisesRegex(ValueError, "must not exceed"):
            trapezoidal(self.f, 0, 2, 10**7)

    def test_limits_not_finite_numbers(self):
        for a, b in ((math.nan, 1), (0, math.inf), ("0", 1), (0, None), (False, 1)):
            with self.subTest(a=a, b=b), self.assertRaisesRegex(ValueError, "finite number"):
                trapezoidal(self.f, a, b, 4)

    def test_f_not_callable(self):
        with self.assertRaisesRegex(ValueError, "must be a function"):
            trapezoidal("x**2", 0, 2, 4)

    def test_f_undefined_at_a_node(self):
        with self.assertRaisesRegex(ValueError, r"x = 0"):
            trapezoidal(parse_function("1/x"), 0, 1, 4)          # ZeroDivisionError
        with self.assertRaisesRegex(ValueError, "cannot be evaluated"):
            trapezoidal(parse_function("log(x)"), -1, 1, 4)      # math domain error

    def test_f_returns_nan_or_inf(self):
        with self.assertRaisesRegex(ValueError, "not finite"):
            trapezoidal(lambda x: math.nan, 0, 1, 4)
        with self.assertRaisesRegex(ValueError, "not finite"):
            trapezoidal(lambda x: math.inf, 0, 1, 4)


if __name__ == "__main__":
    unittest.main()
