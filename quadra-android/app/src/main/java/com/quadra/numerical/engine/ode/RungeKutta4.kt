package com.quadra.numerical.engine.ode

import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatCompact
import com.quadra.numerical.engine.core.formatSci
import kotlin.math.abs

fun rungeKutta4(
    f: (Double, Double) -> Double,
    x0: Double,
    y0: Double,
    h: Double,
    xEnd: Double,
    exact: ((Double) -> Double)? = null
): SolverResult {
    val n = validateOdeInputs(x0, h, xEnd)

    val xs = mutableListOf(x0)
    val ys = mutableListOf(y0)
    val steps = mutableListOf<Map<String, Any?>>()
    var x = x0
    var y = y0

    for (i in 0 until n) {
        val k1: Double
        val k2: Double
        val k3: Double
        val k4: Double
        try {
            k1 = f(x, y)
            k2 = f(x + h / 2.0, y + (h / 2.0) * k1)
            k3 = f(x + h / 2.0, y + (h / 2.0) * k2)
            k4 = f(x + h, y + h * k3)
            if (!k1.isFinite() || !k2.isFinite() || !k3.isFinite() || !k4.isFinite()) {
                throw ArithmeticException("overflow")
            }
        } catch (e: Exception) {
            return SolverResult(
                y,
                steps,
                false,
                "f(x, y) could not be evaluated at step ${i + 1}: ${e.message}",
                SolverExtra(xs = xs, ys = ys)
            )
        }

        val yNext = y + (h / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4)
        val xNext = x0 + (i + 1) * h
        val row = linkedMapOf<String, Any?>(
            "i" to i,
            "x" to x,
            "y" to y,
            "k1" to k1,
            "k2" to k2,
            "k3" to k3,
            "k4" to k4,
            "y_next" to yNext
        )

        if (exact != null) {
            runCatching {
                val tv = exact(xNext)
                row["exact"] = tv
                row["error"] = abs(yNext - tv)
            }.onFailure {
                row["exact"] = null
                row["error"] = null
            }
        }
        steps.add(row)

        if (!yNext.isFinite()) {
            return SolverResult(
                yNext,
                steps,
                false,
                "Solution blew up at step ${i + 1}: try a smaller h",
                SolverExtra(xs = xs, ys = ys)
            )
        }
        xs.add(xNext)
        ys.add(yNext)
        x = xNext
        y = yNext
    }

    var message = "RK4, $n steps, h = ${formatCompact(h)}"
    val lastErr = steps.lastOrNull()?.get("error") as? Double
    if (exact != null && lastErr != null) {
        message += ", error vs exact = ${formatSci(lastErr, 3)}"
    }
    return SolverResult(y, steps, true, message, SolverExtra(xs = xs, ys = ys, h = h, n = n))
}
