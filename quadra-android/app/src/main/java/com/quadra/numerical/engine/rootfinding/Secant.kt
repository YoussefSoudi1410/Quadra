package com.quadra.numerical.engine.rootfinding

import com.quadra.numerical.engine.core.SolverResult
import kotlin.math.abs

fun secant(
    f: (Double) -> Double,
    x0: Double,
    x1: Double,
    tol: Double = 1e-6,
    maxIter: Int = 100
): SolverResult {
    val steps = mutableListOf<Map<String, Any?>>()
    var cur0 = x0
    var cur1 = x1

    for (n in 1..maxIter) {
        val f0 = f(cur0)
        val f1 = f(cur1)

        if (f1 == f0) {
            return SolverResult(
                cur1,
                steps,
                false,
                "f(x1) = f(x0) at iteration $n: cannot divide by zero"
            )
        }

        val x2 = cur1 - (f1 * (cur1 - cur0)) / (f1 - f0)
        if (!x2.isFinite()) {
            return SolverResult(cur1, steps, false, "Numerical overflow at iteration $n")
        }

        val error = abs(x2 - cur1)
        steps.add(
            mapOf(
                "n" to n,
                "x0" to cur0,
                "x1" to cur1,
                "f(x0)" to f0,
                "f(x1)" to f1,
                "x2" to x2,
                "error" to error
            )
        )

        if (error < tol) {
            return SolverResult(x2, steps, true, "Converged in $n iterations")
        }
        cur0 = cur1
        cur1 = x2
    }

    return SolverResult(cur1, steps, false, "Reached $maxIter iterations without converging")
}
