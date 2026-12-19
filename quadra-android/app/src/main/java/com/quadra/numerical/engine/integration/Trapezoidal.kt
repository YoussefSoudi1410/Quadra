package com.quadra.numerical.engine.integration

import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.evaluate
import com.quadra.numerical.engine.core.formatCompact
import com.quadra.numerical.engine.core.validateIntegrationInputs
import kotlin.math.abs

/** Neumaier compensated summation matching Python math.fsum accuracy. */
fun fsum(values: List<Double>): Double {
    var sum = 0.0
    var c = 0.0
    for (v in values) {
        val t = sum + v
        c += if (abs(sum) >= abs(v)) {
            (sum - t) + v
        } else {
            (v - t) + sum
        }
        sum = t
    }
    return sum + c
}

fun trapezoidal(
    f: (Double) -> Double,
    a: Double,
    b: Double,
    n: Int
): SolverResult {
    val validN = validateIntegrationInputs(a, b, n)
    val h = (b - a) / validN

    val steps = mutableListOf<Map<String, Any?>>()
    val terms = mutableListOf<Double>()
    for (i in 0..validN) {
        val x = if (i == validN) b else a + i * h
        val fx = evaluate(f, x)
        val coeff = if (i == 0 || i == validN) 1 else 2
        val term = coeff * fx
        terms.add(term)
        steps.add(mapOf("i" to i, "x" to x, "f(x)" to fx, "coeff" to coeff, "term" to term))
    }

    val value = (h / 2.0) * fsum(terms)
    return SolverResult(
        value,
        steps,
        true,
        "Trapezoidal rule, n = $validN intervals, h = ${formatCompact(h, 6)}",
        SolverExtra(h = h, n = validN)
    )
}
