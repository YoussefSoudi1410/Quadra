"""Tests that the registry and the backend service can call all three integration methods."""
import json
import math
import unittest

from backend.service import solve_integration
from engine.integration.simpson import simpson
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38
from engine.integration.trapezoidal import trapezoidal
from engine.registry import INTEGRATION, REGISTRY, get_method

# (method, n that satisfies that method's rule, tolerance for sin on [0, pi])
METHODS = [("trapezoidal", 1000, 1e-5), ("simpson_13", 100, 1e-6), ("simpson_38", 99, 1e-6)]


class TestRegistry(unittest.TestCase):
    def test_all_methods_are_registered(self):
        self.assertEqual(set(INTEGRATION),
                         {"trapezoidal", "simpson", "simpson_13", "simpson_38"})
        self.assertTrue(set(INTEGRATION) <= set(REGISTRY))

    def test_get_method_returns_the_solver_functions(self):
        self.assertIs(get_method("trapezoidal"), trapezoidal)
        self.assertIs(get_method("simpson_13"), simpson_13)
        self.assertIs(get_method("simpson_38"), simpson_38)
        self.assertIs(get_method("simpson"), simpson)

    def test_unknown_method(self):
        with self.assertRaisesRegex(ValueError, "Unknown method 'romberg'"):
            get_method("romberg")


class TestService(unittest.TestCase):
    def test_required_examples_through_the_service(self):
        for method, n, tol in METHODS:
            with self.subTest(method=method):
                r = solve_integration(method, "x**2", 0, 2, n)
                self.assertAlmostEqual(r["value"], 8 / 3, delta=1e-5)
                r = solve_integration(method, "x**3", 0, 3, n)
                self.assertAlmostEqual(r["value"], 81 / 4, delta=1e-3)
                r = solve_integration(method, "sin(x)", 0, math.pi, n)
                self.assertAlmostEqual(r["value"], 2.0, delta=tol)

    def test_limits_may_be_text(self):
        r = solve_integration("simpson_13", "sin(x)", "0", "pi", 100)
        self.assertAlmostEqual(r["value"], 2.0, delta=1e-6)

    def test_caret_power_is_understood_by_the_parser(self):
        r = solve_integration("simpson_13", "x^2", 0, 2, 2)
        self.assertAlmostEqual(r["value"], 8 / 3, places=12)

    def test_response_is_json_serialisable_and_has_expected_keys(self):
        for method, n, _ in METHODS:
            with self.subTest(method=method):
                r = solve_integration(method, "x**2", 0, 2, n)
                self.assertEqual(set(r), {"method", "value", "steps", "converged", "message"})
                self.assertEqual(r["method"], method)
                self.assertEqual(len(r["steps"]), n + 1)
                json.dumps(r)   # must not raise

    def test_invalid_n_is_reported_as_value_error(self):
        with self.assertRaisesRegex(ValueError, "n must be even"):
            solve_integration("simpson_13", "x**2", 0, 2, 3)
        with self.assertRaisesRegex(ValueError, "divisible by 3"):
            solve_integration("simpson_38", "x**2", 0, 2, 4)

    def test_unknown_method(self):
        with self.assertRaisesRegex(ValueError, "not an integration method"):
            solve_integration("bisection", "x**2", 0, 2, 4)

    def test_invalid_function_text(self):
        with self.assertRaisesRegex(ValueError, "Invalid function"):
            solve_integration("trapezoidal", "x +* 2", 0, 2, 4)

    def test_unknown_symbol_in_function(self):
        # the parser now rejects unknown variables up front, with a clear message
        with self.assertRaisesRegex(ValueError, "Unknown variable"):
            solve_integration("trapezoidal", "y + x", 0, 2, 4)

    def test_invalid_limit_text(self):
        with self.assertRaisesRegex(ValueError, "not a valid number"):
            solve_integration("trapezoidal", "x**2", "abc", 2, 4)


if __name__ == "__main__":
    unittest.main()
