package com.quadra.numerical.engine.rootfinding

import com.quadra.numerical.engine.core.InvalidInputError
import com.quadra.numerical.engine.core.SolverExtra
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatCompact
import kotlin.math.abs

const val DIVERGENCE_LIMIT = 1e12

fun fixedPoint(
    g: (Double) -> Double,
    x0: Double,
    tol: Double? = null,
    maxIter: Int? = null,
    dg: ((Double) -> Double)? = null
): SolverResult {
    if (tol == null && maxIter == null) {
        throw InvalidInputError("Enter a tolerance or a number of iterations (at least one)")
    }
    val limitIter = maxIter ?: 100

    var warning = ""
    var initialSlope: Double? = null
    if (dg != null) {
        runCatching {
            val slope = abs(dg(x0))
            initialSlope = slope
            if (slope.isFinite() && slope >= 1.0) {
                warning = "  (warning: |g'(x0)| = ${formatCompact(slope, 4)} >= 1, convergence not guaranteed)"
            }
        }
    }

    val steps = mutableListOf<Map<String, Any?>>()
    var x = x0

    for (n in 1..limitIter) {
        val xNew = try {
            val v = g(x)
            if (!v.isFinite()) throw ArithmeticException("non-finite result")
            v
        } catch (e: Exception) {
            return SolverResult(
                x,
                steps,
                false,
                "g(x) failed at iteration $n: ${e.message}$warning",
                SolverExtra(initialSlope = initialSlope)
            )
        }

        val error = abs(xNew - x)
        steps.add(mapOf("n" to n, "x" to x, "g(x)" to xNew, "error" to error))

        if (abs(xNew) > DIVERGENCE_LIMIT) {
            return SolverResult(
                xNew,
                steps,
                false,
                "Diverged: |x| exceeded 1e+12 at iteration $n$warning",
                SolverExtra(initialSlope = initialSlope)
            )
        }

        if (tol != null && error < tol) {
            return SolverResult(
                xNew,
                steps,
                true,
                "Converged in $n iterations$warning",
                SolverExtra(initialSlope = initialSlope)
            )
        }
        x = xNew
    }

    return if (tol == null) {
        SolverResult(x, steps, true, "Completed $limitIter iterations$warning", SolverExtra(initialSlope = initialSlope))
    } else {
        SolverResult(x, steps, false, "Reached $limitIter iterations without converging$warning", SolverExtra(initialSlope = initialSlope))
    }
}
