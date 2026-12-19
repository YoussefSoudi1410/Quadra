package com.quadra.numerical.engine.rootfinding

import com.quadra.numerical.engine.core.InvalidInputError
import com.quadra.numerical.engine.core.SolverResult
import kotlin.math.abs

fun bisection(
    f: (Double) -> Double,
    a: Double,
    b: Double,
    tol: Double = 1e-6,
    maxIter: Int = 100
): SolverResult {
    if (a >= b) throw InvalidInputError("a must be less than b")
    val faInit = f(a)
    val fbInit = f(b)
    if (faInit * fbInit > 0.0) {
        throw InvalidInputError("f(a) and f(b) must have opposite signs")
    }

    var curA = a
    var curB = b
    val steps = mutableListOf<Map<String, Any?>>()
    var cOld: Double? = null
    var c = (curA + curB) / 2.0

    for (n in 1..maxIter) {
        c = (curA + curB) / 2.0
        val fa = f(curA)
        val fb = f(curB)
        val fc = f(c)
        val error = cOld?.let { abs(c - it) }
        val relError = if (cOld != null && abs(c) > 0.0) abs((c - cOld) / c) * 100.0 else null

        steps.add(
            mapOf(
                "n" to n,
                "a" to curA,
                "b" to curB,
                "c" to c,
                "f(a)" to fa,
                "f(b)" to fb,
                "f(c)" to fc,
                "error" to error,
                "rel_error" to relError
            )
        )

        if (fc == 0.0 || (error != null && error < tol)) {
            return SolverResult(c, steps, true, "Converged in $n iterations")
        }

        if (fa * fc < 0.0) {
            curB = c
        } else {
            curA = c
        }
        cOld = c
    }

    return SolverResult(c, steps, false, "Reached $maxIter iterations without converging")
}
