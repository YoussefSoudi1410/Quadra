package com.quadra.numerical.engine.integration

import com.quadra.numerical.engine.core.InvalidInputError
import com.quadra.numerical.engine.core.SimpsonPart
import com.quadra.numerical.engine.core.SimpsonVerdict
import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatCompact
import com.quadra.numerical.engine.core.formatFixed
import com.quadra.numerical.engine.core.validateIntegrationInputs

fun chooseRule(n: Int): String = when {
    n % 2 == 0 -> "1/3"
    n % 3 == 0 -> "3/8"
    else -> "1/3 + 3/8"
}

private fun tag(steps: List<Map<String, Any?>>, rule: String, shift: Int = 0): List<Map<String, Any?>> {
    return steps.map { row ->
        val out = linkedMapOf<String, Any?>("rule" to rule)
        row.forEach { (k, v) -> out[k] = if (k == "i" && v is Int) v + shift else v }
        out
    }
}

fun simpson(
    f: (Double) -> Double,
    a: Double,
    b: Double,
    n: Int
): SolverResult {
    val validN = validateIntegrationInputs(a, b, n)
    if (validN < 2) {
        throw InvalidInputError("Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)")
    }

    val rule = chooseRule(validN)
    val h = (b - a) / validN

    if (rule == "1/3") {
        val res = simpson13(f, a, b, validN)
        val v = res.value!!
        return res.copy(
            steps = tag(res.steps, "1/3"),
            extra = res.extra.copy(rule = rule, parts = listOf(SimpsonPart("1/3", a, b, validN, v)))
        )
    }

    if (rule == "3/8") {
        val res = simpson38(f, a, b, validN)
        val v = res.value!!
        return res.copy(
            steps = tag(res.steps, "3/8"),
            extra = res.extra.copy(rule = rule, parts = listOf(SimpsonPart("3/8", a, b, validN, v)))
        )
    }

    val m = a + (validN - 3) * h
    val first = simpson13(f, a, m, validN - 3)
    val last = simpson38(f, m, b, 3)
    val v1 = first.value!!
    val v2 = last.value!!
    val value = v1 + v2

    val steps = tag(first.steps, "1/3") + tag(last.steps, "3/8", validN - 3)
    val parts = listOf(
        SimpsonPart("1/3", a, m, validN - 3, v1),
        SimpsonPart("3/8", m, b, 3, v2)
    )
    val message = "n = $validN is odd and not a multiple of 3, so both rules are used: " +
        "1/3 on [${formatCompact(a)}, ${formatCompact(m)}] (${validN - 3} intervals) = ${formatFixed(v1, 8)} + " +
        "3/8 on [${formatCompact(m)}, ${formatCompact(b)}] (3 intervals) = ${formatFixed(v2, 8)}"

    return SolverResult(value, steps, true, message, SolverExtra(rule = rule, parts = parts, h = h, n = validN))
}

private fun verdict13(n: Int): Pair<Boolean, String> =
    if (n % 2 == 0) {
        true to "n = $n is even: Simpson 1/3 fits one parabola through every 2 intervals (${n / 2} parabola(s))."
    } else {
        false to "n = $n is odd: Simpson 1/3 needs pairs of intervals, so 1 interval would be left over."
    }

private fun verdict38(n: Int): Pair<Boolean, String> = when {
    n % 3 == 0 -> true to "n = $n is a multiple of 3: Simpson 3/8 fits one cubic through every 3 intervals (${n / 3} cubic(s))."
    n < 3 -> false to "n = $n is smaller than 3: Simpson 3/8 needs at least 3 intervals."
    else -> {
        val left = n % 3
        false to "n = $n is not a multiple of 3 ($n = 3×${n / 3} + $left): $left interval(s) would be left over."
    }
}

fun simpsonReport(
    f: (Double) -> Double,
    a: Double,
    b: Double,
    n: Int
): SolverResult {
    val validN = validateIntegrationInputs(a, b, n)
    if (validN < 2) {
        throw InvalidInputError("Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)")
    }

    val (ok13, why13) = verdict13(validN)
    val (ok38, why38) = verdict38(validN)
    val h = (b - a) / validN

    var steps = listOf<Map<String, Any?>>()
    val verdicts = mutableListOf<SimpsonVerdict>()
    val results = mutableMapOf<String, Double>()

    for ((rule, ok, why) in listOf(Triple("1/3", ok13, why13), Triple("3/8", ok38, why38))) {
        var value: Double? = null
        if (ok) {
            val r = if (rule == "1/3") simpson13(f, a, b, validN) else simpson38(f, a, b, validN)
            value = r.value
            if (value != null) results[rule] = value
            steps = steps + tag(r.steps, rule)
        }
        verdicts.add(SimpsonVerdict(rule, ok, why, value))
    }

    val lines = mutableListOf<String>()
    val finalValue: Double
    val parts: List<SimpsonPart>
    val chosenRule: String

    if (results.containsKey("1/3") || results.containsKey("3/8")) {
        chosenRule = if (results.containsKey("1/3")) "1/3" else "3/8"
        finalValue = results[chosenRule]!!
        parts = listOf(SimpsonPart(chosenRule, a, b, validN, finalValue))
        if (results.containsKey("1/3") && results.containsKey("3/8")) {
            lines.add("Simpson 1/3 ≈ ${formatFixed(results["1/3"]!!, 8)}  |  Simpson 3/8 ≈ ${formatFixed(results["3/8"]!!, 8)}")
        } else {
            lines.add("Integral ≈ ${formatFixed(finalValue, 8)}  (Simpson $chosenRule)")
        }
    } else {
        val mixed = simpson(f, a, b, validN)
        finalValue = mixed.value!!
        steps = mixed.steps
        parts = mixed.extra.parts
        chosenRule = "1/3 + 3/8"
        val p1 = parts[0]
        val p2 = parts[1]
        lines.add("Integral ≈ ${formatFixed(finalValue, 8)}  (Simpson 1/3 + 3/8)")
        lines.add(
            "1/3 on [${formatCompact(p1.from)}, ${formatCompact(p1.to)}] (${p1.n} intervals) = ${formatFixed(p1.value, 8)} + " +
                "3/8 on [${formatCompact(p2.from)}, ${formatCompact(p2.to)}] (3 intervals) = ${formatFixed(p2.value, 8)}"
        )
    }

    verdicts.forEach { v ->
        val mark = if (v.applies) "✔" else "✘"
        val status = if (v.applies) "applies" else "does not apply"
        lines.add("$mark Simpson ${v.rule} $status — ${v.reason}")
    }

    if (!results.containsKey("1/3") && !results.containsKey("3/8")) {
        val splitReason = "n = $validN is odd and not a multiple of 3. Split as ${validN - 3} + 3: 1/3 on first ${validN - 3} intervals, 3/8 on last 3."
        verdicts.add(SimpsonVerdict("1/3 + 3/8", true, splitReason, finalValue))
        lines.add("✔ Split into both rules — $splitReason")
    }

    return SolverResult(
        finalValue,
        steps,
        true,
        lines.joinToString("\n"),
        SolverExtra(verdicts = verdicts, parts = parts, rule = chosenRule, h = h, n = validN)
    )
}
