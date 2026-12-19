package com.quadra.numerical.engine.interpolation

import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult

fun newtonDivided(
    xs: List<Double>,
    ys: List<Double>,
    xEval: Double? = null
): SolverResult {
    validatePoints(xs, ys)
    val n = xs.size

    val table = mutableListOf(ys.toMutableList())
    for (k in 1 until n) {
        val prev = table.last()
        val col = MutableList(n - k) { i ->
            (prev[i + 1] - prev[i]) / (xs[i + k] - xs[i])
        }
        table.add(col)
    }

    val steps = mutableListOf<Map<String, Any?>>()
    for (i in 0 until n) {
        val row = linkedMapOf<String, Any?>(
            "i" to i,
            "x" to xs[i],
            "f[x]" to table[0][i]
        )
        for (k in 1 until n) {
            row["order $k"] = if (i < n - k) table[k][i] else null
        }
        steps.add(row)
    }

    val coeffs = List(n) { k -> table[k][0] }
    var polyAsc = listOf(0.0)
    var product = listOf(1.0)
    for (k in 0 until n) {
        polyAsc = polyAdd(polyAsc, product.map { it * coeffs[k] })
        product = polyMul(product, listOf(-xs[k], 1.0))
    }

    val value = if (xEval != null) {
        var acc = coeffs[n - 1]
        for (k in (n - 2) downTo 0) {
            acc = acc * (xEval - xs[k]) + coeffs[k]
        }
        acc
    } else null

    val info = formatPolynomial(polyAsc)
    return SolverResult(
        value = value,
        steps = steps,
        converged = true,
        message = "Degree ${n - 1} polynomial through $n points",
        extra = SolverExtra(
            polynomial = info.polynomial,
            func = info.func,
            coefficients = coeffs,
            xs = xs.toList(),
            ys = ys.toList(),
            xEval = xEval
        )
    )
}
