import json
import threading
import urllib.request

import pytest

from backend.local_server import make_server
from backend.service import solve


def test_bisection():
    r = solve("bisection", {"function": "x**3 - x - 2", "a": "1", "b": "2", "tol": "1e-6"})
    assert r["ok"] and r["converged"]
    assert r["value"] == pytest.approx(1.5213797, abs=1e-5)
    assert r["columns"] == ["n", "a", "b", "c", "f(c)", "error"]
    assert r["headline"].startswith("Root ≈ 1.52138")
    assert r["plot"]["curves"][0]["role"] == "main"


def test_newton_secant_fixed_point():
    base = {"function": "x**3 - x - 2", "tol": "1e-8"}
    newton = solve("newton_raphson", {**base, "x0": "1.5"})
    secant = solve("secant", {**base, "x0": "1", "x1": "2"})
    fixed = solve("fixed_point", {"function": "(x + 2)**(1/3)", "x0": "1.5", "tol": "1e-8"})
    for r in (newton, secant, fixed):
        assert r["ok"] and r["converged"]
        assert r["value"] == pytest.approx(1.5213797, abs=1e-6)


def test_fixed_point_needs_tol_or_iterations():
    r = solve("fixed_point", {"function": "(x + 2)**(1/3)", "x0": "1.5"})
    assert not r["ok"] and "tolerance" in r["error"].lower()


def test_interpolation_methods_agree():
    inputs = {"xs": "0, 1, 2, 4", "ys": "1, 1, 2, 5", "x_eval": "3"}
    a, b = solve("newton_divided", inputs), solve("lagrange", inputs)
    assert a["ok"] and b["ok"]
    assert a["value"] == pytest.approx(b["value"])
    assert "x" in a["polynomial"]
    assert any(p["role"] == "eval" for p in a["plot"]["points"])


def test_integration_with_text_limits():
    r = solve("simpson", {"function": "sin(x)", "a": "0", "b": "pi", "n": "4"})
    assert r["ok"] and r["value"] == pytest.approx(2.0045598, abs=1e-6)
    t = solve("trapezoidal", {"function": "sin(x)", "a": "0", "b": "pi", "n": "4"})
    assert t["value"] == pytest.approx(1.8961189, abs=1e-6)


def test_simpson_mixed_rules_has_two_filled_areas():
    r = solve("simpson", {"function": "x**2", "a": "0", "b": "1", "n": "5"})
    assert r["ok"] and r["value"] == pytest.approx(1 / 3, abs=1e-9)
    assert [c["role"] for c in r["plot"]["curves"]] == ["main", "fill", "fill2"]


@pytest.mark.parametrize("method", ["euler", "modified_euler", "runge_kutta4"])
def test_ode_methods(method):
    r = solve(method, {"function": "x + y", "x0": "0", "y0": "1", "h": "0.1",
                       "x_end": "0.5", "exact": "2*exp(x) - x - 1"})
    assert r["ok"] and r["converged"]
    assert [c["role"] for c in r["plot"]["curves"]] == ["exact", "main"]
    assert "error" in r["columns"]


def test_rk4_accuracy():
    r = solve("runge_kutta4", {"function": "x + y", "x0": "0", "y0": "1", "h": "0.1",
                               "x_end": "0.5"})
    assert r["value"] == pytest.approx(2 * 2.718281828459045 ** 0.5 - 1.5, abs=1e-5)


def test_errors_are_returned_not_raised():
    assert not solve("bisection", {"function": "x**2 + 1", "a": "0", "b": "1",
                                   "tol": "1e-6"})["ok"]
    assert not solve("nope", {})["ok"]
    assert not solve("simpson", {"function": "x", "a": "0", "b": "1", "n": "abc"})["ok"]


def test_output_is_strict_json():
    # 1/x blows up near 0: the plot must carry null, never NaN/Infinity
    r = solve("bisection", {"function": "1/x", "a": "-1", "b": "2", "tol": "1e-3"})
    json.dumps(r, allow_nan=False)


def test_local_server_round_trip():
    server = make_server(0)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        health = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/health"))
        assert health["ok"] and "bisection" in health["methods"]

        body = json.dumps({"method": "simpson", "inputs": {
            "function": "sin(x)", "a": "0", "b": "pi", "n": "4"}}).encode()
        req = urllib.request.Request(f"http://127.0.0.1:{port}/solve", data=body,
                                     headers={"Content-Type": "application/json"})
        result = json.load(urllib.request.urlopen(req))
        assert result["ok"] and result["value"] == pytest.approx(2.0045598, abs=1e-6)
    finally:
        server.shutdown()
