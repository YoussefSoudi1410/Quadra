package com.quadra.numerical.engine.rootfinding

import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatFixed
import kotlin.math.abs

fun newtonRaphson(
    f: (Double) -> Double,
    df: (Double) -> Double,
    x0: Double,
    tol: Double = 1e-6,
    maxIter: Int = 100
): SolverResult {
    val steps = mutableListOf<Map<String, Any?>>()
    var x = x0

    for (n in 1..maxIter) {
        val fx = f(x)
        val dfx = df(x)

        if (dfx == 0.0) {
            return SolverResult(
                x,
                steps,
                false,
                "f'(x) = 0 at x = ${formatFixed(x, 6)}: cannot divide by zero"
            )
        }

        val xNew = x - fx / dfx
        if (!xNew.isFinite()) {
            return SolverResult(x, steps, false, "Numerical overflow at iteration $n")
        }

        val error = abs(xNew - x)
        steps.add(
            mapOf(
                "n" to n,
                "x" to x,
                "f(x)" to fx,
                "f'(x)" to dfx,
                "x_new" to xNew,
                "error" to error
            )
        )

        if (error < tol) {
            return SolverResult(xNew, steps, true, "Converged in $n iterations")
        }
        x = xNew
    }

    return SolverResult(x, steps, false, "Reached $maxIter iterations without converging")
}
