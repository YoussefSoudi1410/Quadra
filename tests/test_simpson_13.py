"""Tests for the composite Simpson 1/3 rule."""
import math
import unittest

from engine.core.parser import parse_function
from engine.core.result import SolverResult
from engine.integration.simpson_13 import simpson_13


class TestSimpson13Values(unittest.TestCase):
    def test_x_squared_0_to_2(self):
        r = simpson_13(parse_function("x**2"), 0, 2, 2)
        self.assertAlmostEqual(r.value, 8 / 3, places=12)

    def test_x_cubed_0_to_3(self):
        # Simpson 1/3 is exact for polynomials up to degree 3
        r = simpson_13(parse_function("x**3"), 0, 3, 2)
        self.assertAlmostEqual(r.value, 81 / 4, places=12)

    def test_sin_0_to_pi(self):
        r = simpson_13(parse_function("sin(x)"), 0, math.pi, 100)
        self.assertAlmostEqual(r.value, 2.0, delta=1e-6)

    def test_hand_calculated_sin_value(self):
        # n = 2: (h/3) * (0 + 4*1 + 0) with h = pi/2  ->  2*pi/3
        r = simpson_13(parse_function("sin(x)"), 0, math.pi, 2)
        self.assertAlmostEqual(r.value, 2 * math.pi / 3, places=12)

    def test_exact_polynomials_for_any_even_n(self):
        for n in (2, 4, 10, 50):
            with self.subTest(n=n):
                self.assertAlmostEqual(simpson_13(parse_function("x**2"), 0, 2, n).value, 8 / 3, places=10)
                self.assertAlmostEqual(simpson_13(parse_function("x**3"), 0, 3, n).value, 81 / 4, places=10)

    def test_not_exact_for_degree_four(self):
        # integral of x^4 on [0, 2] is 32/5 = 6.4; Simpson with n = 2 gives 20/3
        r = simpson_13(parse_function("x**4"), 0, 2, 2)
        self.assertAlmostEqual(r.value, 20 / 3, places=12)
        self.assertNotAlmostEqual(r.value, 6.4, places=3)

    def test_constant_function(self):
        r = simpson_13(parse_function("5"), 0, 4, 2)
        self.assertAlmostEqual(r.value, 20.0, places=12)

    def test_negative_limits(self):
        r = simpson_13(parse_function("x**2"), -1, 1, 2)
        self.assertAlmostEqual(r.value, 2 / 3, places=12)

    def test_odd_function_on_symmetric_interval_is_zero(self):
        r = simpson_13(parse_function("x**3"), -2, 2, 4)
        self.assertAlmostEqual(r.value, 0.0, places=12)

    def test_error_shrinks_by_sixteen_when_n_doubles(self):
        f = parse_function("sin(x)")
        e1 = abs(simpson_13(f, 0, math.pi, 12).value - 2)
        e2 = abs(simpson_13(f, 0, math.pi, 24).value - 2)
        self.assertAlmostEqual(e1 / e2, 16.0, delta=0.5)   # fourth-order method

    def test_accepts_integral_float_n(self):
        r = simpson_13(parse_function("x**2"), 0, 2, 4.0)
        self.assertAlmostEqual(r.value, 8 / 3, places=12)


class TestSimpson13ResultStructure(unittest.TestCase):
    def setUp(self):
        self.r = simpson_13(parse_function("x**2"), 0, 6, 6)

    def test_returns_solver_result(self):
        self.assertIsInstance(self.r, SolverResult)
        self.assertTrue(self.r.converged)
        self.assertIn("Simpson 1/3", self.r.message)

    def test_one_step_per_node(self):
        self.assertEqual(len(self.r.steps), 7)
        self.assertEqual([s["x"] for s in self.r.steps], [0, 1, 2, 3, 4, 5, 6])

    def test_coefficients_are_1_4_2_4_2_4_1(self):
        self.assertEqual([s["coeff"] for s in self.r.steps], [1, 4, 2, 4, 2, 4, 1])

    def test_steps_are_consistent_with_value(self):
        h = 1.0
        self.assertAlmostEqual(self.r.value, h / 3 * sum(s["term"] for s in self.r.steps))

    def test_function_is_evaluated_once_per_node(self):
        calls = []
        simpson_13(lambda x: calls.append(x) or x, 0, 1, 10)
        self.assertEqual(len(calls), 11)


class TestSimpson13InvalidInput(unittest.TestCase):
    f = staticmethod(parse_function("x**2"))

    def test_odd_n_is_rejected(self):
        for n in (1, 3, 5, 99):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "n must be even"):
                simpson_13(self.f, 0, 2, n)

    def test_odd_float_n_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "n must be even"):
            simpson_13(self.f, 0, 2, 3.0)

    def test_a_not_less_than_b(self):
        for a, b in ((1, 1), (2, 0)):
            with self.subTest(a=a, b=b), self.assertRaisesRegex(ValueError, "a must be less than b"):
                simpson_13(self.f, a, b, 4)

    def test_n_zero_or_negative(self):
        for n in (0, -2):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "at least 1"):
                simpson_13(self.f, 0, 2, n)

    def test_n_not_an_integer(self):
        for n in (2.5, "4", None, True, math.nan):
            with self.subTest(n=n), self.assertRaisesRegex(ValueError, "n must be an integer"):
                simpson_13(self.f, 0, 2, n)

    def test_limits_not_finite_numbers(self):
        for a, b in ((math.nan, 1), (0, math.inf), ("0", 1)):
            with self.subTest(a=a, b=b), self.assertRaisesRegex(ValueError, "finite number"):
                simpson_13(self.f, a, b, 4)

    def test_f_undefined_at_a_node(self):
        with self.assertRaisesRegex(ValueError, r"x = 0"):
            simpson_13(parse_function("1/x"), 0, 1, 4)
        with self.assertRaisesRegex(ValueError, "cannot be evaluated"):
            simpson_13(parse_function("sqrt(x)"), -1, 1, 4)

    def test_f_returns_nan(self):
        with self.assertRaisesRegex(ValueError, "not finite"):
            simpson_13(lambda x: math.nan, 0, 1, 4)


if __name__ == "__main__":
    unittest.main()
