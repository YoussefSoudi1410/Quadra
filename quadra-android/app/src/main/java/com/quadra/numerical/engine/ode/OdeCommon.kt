package com.quadra.numerical.engine.ode

import com.quadra.numerical.engine.core.InvalidInputError
import com.quadra.numerical.engine.core.formatCompact
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.round

const val MAX_ODE_STEPS = 10_000

fun validateOdeInputs(x0: Double, h: Double, xEnd: Double): Int {
    if (h <= 0.0) throw InvalidInputError("Step size h must be greater than zero")
    if (xEnd <= x0) throw InvalidInputError("x end must be greater than x0")

    val nFloat = (xEnd - x0) / h
    val n = round(nFloat).toInt()
    if (n < 1 || abs(nFloat - n) > 1e-9 * max(1.0, nFloat)) {
        throw InvalidInputError(
            "(x end - x0) must be a whole multiple of h (${formatCompact(xEnd - x0)} / ${formatCompact(h)} = ${formatCompact(nFloat)})"
        )
    }
    if (n > MAX_ODE_STEPS) {
        throw InvalidInputError("Too many steps ($n). Use a larger h (max $MAX_ODE_STEPS steps)")
    }
    return n
}
