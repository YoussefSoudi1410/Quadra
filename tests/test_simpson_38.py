"""Tests for the composite Simpson 3/8 rule."""
import math
import unittest

from engine.core.parser import parse_function
from engine.core.result import SolverResult
from engine.integration.simpson_38 import simpson_38


class TestSimpson38Values(unittest.TestCase):
    def test_x_squared_0_to_2(self):
        r = simpson_38(parse_function("x**2"), 0, 2, 3)
        self.assertAlmostEqual(r.value, 8 / 3, places=12)

    def test_x_cubed_0_to_3(self):
        # Simpson 3/8 is exact for polynomials up to degree 3
        r = simpson_38(parse_function("x**3"), 0, 3, 3)
        self.assertAlmostEqual(r.value, 81 / 4, places=12)

    def test_sin_0_to_pi(self):
        r = simpson_38(parse_function("sin(x)"), 0, math.pi, 99)
        self.assertAlmostEqual(r.value, 2.0, delta=1e-6)

    def test_hand_calculated_value(self):
        # n = 3, h = 1 on [0, 3]: (3/8) * (0 + 3*1 + 3*8 + 27) = 20.25
        r = simpson_38(parse_function("x**3"), 0, 3, 3)
        self.assertAlmostEqual(r.value, 20.25, places=12)

    def test_exact_polynomials_for_any_multiple_of_three(self):
        for n in (3, 6, 9, 30, 99):
            with self.subTest(n=n):
                self.assertAlmostEqual(simpson_38(parse_function("x**2"), 0, 2, n).value, 8 / 3, places=10)
                self.assertAlmostEqual(simpson_38(parse_function("x**3"), 0, 3, n).value, 81 / 4, places=10)

    def test_not_exact_for_degree_four(self):
        # integral of x^4 on [0, 3] is 243/5 = 48.6; one 3/8 panel gives 3/8 * (0 + 3 + 48 + 81) = 49.5
        r = simpson_38(parse_function("x**4"), 0, 3, 3)
        self.assertAlmostEqual(r.value, 49.5, places=12)
        self.assertNotAlmostEqual(r.value, 48.6, places=3)

    def test_constant_function(self):
        r = simpson_38(parse_function("5"), 0, 4, 3)
        self.assertAlmostEqual(r.value, 20.0, places=12)

    def test_negative_limits(self):
        r = simpson_38(parse_function("x**2"), -1, 1, 3)
        self.assertAlmostEqual(r.value, 2 / 3, places=12)

    def test_odd_function_on_symmetric_interval_is_zero(self):
        r = simpson_38(parse_function("x**3"), -3, 3, 6)
        self.assertAlmostEqual(r.value, 0.0, places=12)

    def test_error_shrinks_by_sixteen_when_n_doubles(self):
        f = parse_function("sin(x)")
        e1 = abs(simpson_38(f, 0, math.pi, 12).value - 2)
        e2 = abs(simpson_38(f, 0, math.pi, 24).value - 2)
        self.assertAlmostEqual(e1 / e2, 16.0, delta=0.5)   # fourth-order method

    def test_accepts_integral_float_n(self):
        r = simpson_38(parse_function("x**2"), 0, 2, 6.0)
        self.assertAlmostEqual(r.value, 8 / 3, places=12)


class TestSimpson38ResultStructure(unittest.TestCase):
    def test_returns_solver_result(self):
        r = simpson_38(parse_function("x**2"), 0, 2, 3)
        self.assertIsInstance(r, SolverResult)
        self.assertTrue(r.converged)
        self.assertIn("Simpson 3/8", r.message)

    def test_one_step_per_node(self):
        r = simpson_38(parse_function("x**2"), 0, 6, 6)
        self.assertEqual(len(r.steps), 7)
        self.assertEqual([s["x"] for s in r.steps], [0, 1, 2, 3, 4, 5, 6])

    def test_coefficients_n6(self):
        r = simpson_38(parse_function("x**2"), 0, 6, 6)
        self.assertEqual([s["coeff"] for s in r.steps], [1, 3, 3, 2, 3, 3, 1])

    def test_coefficients_n9(self):
        r = simpson_38(parse_function("x**2"), 0, 9, 9)
        self.assertEqual([s["coeff"] for s in r.steps], [1, 3, 3, 2, 3, 3, 2, 3, 3, 1])

    def test_steps_are_consistent_with_value(self):
        r = simpson_38(parse_function("x**2"), 0, 6, 6)
        h = 1.0
        self.assertAlmostEqual(r.value, 3 * h / 8 * sum(s["term"] for s in r.steps))

    def test_function_is_evaluated_once_per_node(self):
        calls = []
        simpson_38(lambda x: calls.append(x) or x, 0, 1, 9)
        self.assertEqual(len(calls), 10)


class TestSimpson38InvalidInput(unittest.TestCase):
    f = staticmethod(parse_function("x**2"))

    def test_n_not_divisible_by_three(self):
        for n in (1, 2, 4, 5, 7, 100):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "divisible by 3"):
                simpson_38(self.f, 0, 2, n)

    def test_non_multiple_float_n_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "divisible by 3"):
            simpson_38(self.f, 0, 2, 4.0)

    def test_a_not_less_than_b(self):
        for a, b in ((1, 1), (2, 0)):
            with self.subTest(a=a, b=b), self.assertRaisesRegex(ValueError, "a must be less than b"):
                simpson_38(self.f, a, b, 3)

    def test_n_zero_or_negative(self):
        for n in (0, -3):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "at least 1"):
                simpson_38(self.f, 0, 2, n)

    def test_n_not_an_integer(self):
        for n in (1.5, "3", None, True, math.nan):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "n must be an integer"):
                simpson_38(self.f, 0, 2, n)

    def test_limits_not_finite_numbers(self):
        for a, b in ((math.nan, 1), (0, math.inf), ("0", 1)):
            with self.subTest(a=a, b=b), self.assertRaisesRegex(ValueError, "finite number"):
                simpson_38(self.f, a, b, 3)

    def test_f_undefined_at_a_node(self):
        with self.assertRaisesRegex(ValueError, r"x = 0"):
            simpson_38(parse_function("1/x"), 0, 1, 3)
        with self.assertRaisesRegex(ValueError, "cannot be evaluated"):
            simpson_38(parse_function("log(x)"), -1, 1, 3)

    def test_f_returns_inf(self):
        with self.assertRaisesRegex(ValueError, "not finite"):
            simpson_38(lambda x: math.inf, 0, 1, 3)


if __name__ == "__main__":
    unittest.main()
