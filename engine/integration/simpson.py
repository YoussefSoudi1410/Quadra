"""Simpson's rule: picks 1/3, 3/8 or a mix of both, depending on n."""
from engine.core.result import SolverResult
from engine.core.validators import validate_integration_inputs
from engine.integration.simpson_13 import simpson_13
from engine.integration.simpson_38 import simpson_38


def choose_rule(n: int) -> str:
    """Which rule fits n intervals.

    even n                 -> "1/3"        (1/3 needs an even number of intervals)
    odd n, multiple of 3   -> "3/8"        (3/8 needs a multiple of 3)
    any other odd n        -> "1/3 + 3/8"  (neither works alone, so use both)
    """
    if n % 2 == 0:
        return "1/3"
    if n % 3 == 0:
        return "3/8"
    return "1/3 + 3/8"


def _tag(steps, rule, shift=0):
    return [{"rule": rule, **s, "i": s["i"] + shift} for s in steps]


def simpson(f, a, b, n) -> SolverResult:
    """Composite Simpson rule for any n >= 2.

    n even                    -> Simpson 1/3 on all n intervals
    n odd and multiple of 3   -> Simpson 3/8 on all n intervals
    n odd, not multiple of 3  -> Simpson 1/3 on the first n-3 intervals (an even
                                 number) plus Simpson 3/8 on the last 3 intervals
                                 (e.g. n = 5: x0..x2 with 1/3, x2..x5 with 3/8)
    """
    n = validate_integration_inputs(f, a, b, n)
    if n < 2:
        raise ValueError("Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)")

    rule = choose_rule(n)
    h = (b - a) / n

    if rule == "1/3":
        res = simpson_13(f, a, b, n)
        res.steps = _tag(res.steps, "1/3")
        res.extra = {"rule": rule,
                     "parts": [{"rule": "1/3", "from": a, "to": b, "n": n, "value": res.value}]}
        return res

    if rule == "3/8":
        res = simpson_38(f, a, b, n)
        res.steps = _tag(res.steps, "3/8")
        res.extra = {"rule": rule,
                     "parts": [{"rule": "3/8", "from": a, "to": b, "n": n, "value": res.value}]}
        return res

    # mixed: 1/3 on [a, m] with n-3 intervals, 3/8 on [m, b] with 3 intervals
    m = a + (n - 3) * h
    first = simpson_13(f, a, m, n - 3)
    last = simpson_38(f, m, b, 3)
    value = first.value + last.value

    steps = _tag(first.steps, "1/3") + _tag(last.steps, "3/8", shift=n - 3)
    parts = [
        {"rule": "1/3", "from": a, "to": m, "n": n - 3, "value": first.value},
        {"rule": "3/8", "from": m, "to": b, "n": 3, "value": last.value},
    ]
    message = (f"n = {n} is odd and not a multiple of 3, so both rules are used:  "
               f"1/3 on [{a:g}, {m:.6g}] ({n - 3} intervals) = {first.value:.8f}   +   "
               f"3/8 on [{m:.6g}, {b:g}] (3 intervals) = {last.value:.8f}")
    return SolverResult(value, steps, True, message, {"rule": rule, "parts": parts})


# ---------------------------------------------------------------------------
# Report version: solves with 1/3 AND 3/8, and explains when each one works
# ---------------------------------------------------------------------------

def _verdict_13(n):
    if n % 2 == 0:
        return True, (f"n = {n} is even: Simpson 1/3 fits one parabola through every 2 intervals, "
                      f"so the {n} intervals make {n // 2} parabola(s).")
    return False, (f"n = {n} is odd: Simpson 1/3 fits one parabola through every 2 intervals, "
                   f"so the intervals must come in pairs, and 1 interval would be left over.")


def _verdict_38(n):
    if n % 3 == 0:
        return True, (f"n = {n} is a multiple of 3: Simpson 3/8 fits one cubic through every "
                      f"3 intervals, so the {n} intervals make {n // 3} cubic(s).")
    if n < 3:
        return False, f"n = {n} is smaller than 3: Simpson 3/8 needs at least 3 intervals."
    left = n % 3
    return False, (f"n = {n} is not a multiple of 3 ({n} = 3 × {n // 3} + {left}): Simpson 3/8 fits "
                   f"one cubic through every 3 intervals, so {left} interval(s) would be left over.")


def simpson_report(f, a, b, n) -> SolverResult:
    """Solve with Simpson 1/3 and with Simpson 3/8, and say why each one can or cannot be used.

    - a rule that fits n is applied and its result is shown
    - a rule that does not fit is not applied, and the reason is written
    - when neither fits alone (n odd and not a multiple of 3), the intervals are split:
      1/3 on the first n-3 intervals and 3/8 on the last 3, and the reason is written
    """
    n = validate_integration_inputs(f, a, b, n)
    if n < 2:
        raise ValueError("Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)")

    ok13, why13 = _verdict_13(n)
    ok38, why38 = _verdict_38(n)

    steps, verdicts, results = [], [], {}
    for rule, ok, why, solver in (("1/3", ok13, why13, simpson_13),
                                  ("3/8", ok38, why38, simpson_38)):
        value = None
        if ok:
            r = solver(f, a, b, n)
            value = r.value
            results[rule] = value
            steps += _tag(r.steps, rule)
        verdicts.append({"rule": rule, "applies": ok, "reason": why, "value": value})

    lines = []
    if results:
        first = "1/3" if "1/3" in results else "3/8"
        value = results[first]
        parts = [{"rule": first, "from": a, "to": b, "n": n, "value": value}]
        if len(results) == 2:
            lines.append(f"Simpson 1/3 ≈ {results['1/3']:.8f}     |     "
                         f"Simpson 3/8 ≈ {results['3/8']:.8f}")
        else:
            lines.append(f"Integral ≈ {value:.8f}     (Simpson {first})")
    else:
        mixed = simpson(f, a, b, n)
        value, steps, parts = mixed.value, mixed.steps, mixed.extra["parts"]
        p1, p2 = parts
        lines.append(f"Integral ≈ {value:.8f}     (Simpson 1/3 and 3/8 together)")
        lines.append(f"1/3 on [{p1['from']:g}, {p1['to']:.6g}] ({p1['n']} intervals) = {p1['value']:.8f}"
                     f"   +   3/8 on [{p2['from']:.6g}, {p2['to']:.6g}] (3 intervals) = {p2['value']:.8f}")

    for v in verdicts:
        mark = "✔" if v["applies"] else "✘"
        status = "applies" if v["applies"] else "does not apply"
        lines.append(f"{mark} Simpson {v['rule']} {status} — {v['reason']}")

    if not results:
        split_reason = (f"n = {n} is odd and not a multiple of 3, so neither rule fits alone. "
                        f"Split it as {n - 3} + 3: the first {n - 3} intervals (an even number) use 1/3 "
                        f"and the last 3 intervals use 3/8.")
        verdicts.append({"rule": "1/3 + 3/8", "applies": True, "reason": split_reason, "value": value})
        lines.append(f"✔ Split into both rules — {split_reason}")

    return SolverResult(value, steps, True, "\n".join(lines),
                        {"verdicts": verdicts, "parts": parts})