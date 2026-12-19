package com.quadra.numerical.engine.interpolation

import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatCompact

fun lagrange(
    xs: List<Double>,
    ys: List<Double>,
    xEval: Double? = null
): SolverResult {
    validatePoints(xs, ys)
    val n = xs.size

    val steps = mutableListOf<Map<String, Any?>>()
    var total = 0.0
    var polyAsc = listOf(0.0)

    for (i in 0 until n) {
        val others = xs.filterIndexed { j, _ -> j != i }
        var denom = 1.0
        for (xj in others) denom *= (xs[i] - xj)

        val numeratorText = others.joinToString("") { xj -> "(x - ${formatCompact(xj, 6)})" }
        val row = linkedMapOf<String, Any?>(
            "i" to i,
            "xi" to xs[i],
            "yi" to ys[i],
            "L_i(x)" to "$numeratorText / ${formatCompact(denom, 6)}"
        )

        if (xEval != null) {
            var li = 1.0
            for (xj in others) li *= (xEval - xj) / (xs[i] - xj)
            row["L_i(x_eval)"] = li
            row["yi*L_i"] = ys[i] * li
            total += ys[i] * li
        }
        steps.add(row)

        var term = listOf(ys[i] / denom)
        for (xj in others) {
            term = polyMul(term, listOf(-xj, 1.0))
        }
        polyAsc = polyAdd(polyAsc, term)
    }

    val info = formatPolynomial(polyAsc)
    return SolverResult(
        value = if (xEval != null) total else null,
        steps = steps,
        converged = true,
        message = "Degree ${n - 1} polynomial through $n points",
        extra = SolverExtra(
            polynomial = info.polynomial,
            func = info.func,
            xs = xs.toList(),
            ys = ys.toList(),
            xEval = xEval
        )
    )
}
