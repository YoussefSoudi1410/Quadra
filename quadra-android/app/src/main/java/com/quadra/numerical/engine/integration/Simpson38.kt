package com.quadra.numerical.engine.integration

import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.evaluate
import com.quadra.numerical.engine.core.formatCompact
import com.quadra.numerical.engine.core.validateIntegrationInputs

fun simpson38(
    f: (Double) -> Double,
    a: Double,
    b: Double,
    n: Int
): SolverResult {
    val validN = validateIntegrationInputs(a, b, n, multipleOf = 3)
    val h = (b - a) / validN

    val steps = mutableListOf<Map<String, Any?>>()
    val terms = mutableListOf<Double>()
    for (i in 0..validN) {
        val x = if (i == validN) b else a + i * h
        val fx = evaluate(f, x)
        val coeff = when {
            i == 0 || i == validN -> 1
            i % 3 == 0 -> 2
            else -> 3
        }
        val term = coeff * fx
        terms.add(term)
        steps.add(mapOf("i" to i, "x" to x, "f(x)" to fx, "coeff" to coeff, "term" to term))
    }

    val value = (3.0 * h / 8.0) * fsum(terms)
    return SolverResult(
        value,
        steps,
        true,
        "Simpson 3/8 rule, n = $validN intervals, h = ${formatCompact(h, 6)}",
        SolverExtra(h = h, n = validN)
    )
}
