package com.quadra.numerical.engine.core

import java.util.Locale

const val MAX_INTERVALS = 100_000

fun validateIntegrationInputs(
    a: Double,
    b: Double,
    n: Int,
    multipleOf: Int = 1
): Int {
    if (!a.isFinite()) throw InvalidInputError("a must be a finite number")
    if (!b.isFinite()) throw InvalidInputError("b must be a finite number")
    if (a >= b) throw InvalidInputError("a must be less than b")
    if (n < 1) throw InvalidInputError("n must be at least 1")
    if (n > MAX_INTERVALS) throw InvalidInputError("n must not exceed $MAX_INTERVALS")
    if (n % multipleOf != 0) {
        val need = if (multipleOf == 2) "even" else "divisible by $multipleOf"
        throw InvalidInputError("n must be $need")
    }
    return n
}

fun evaluate(f: (Double) -> Double, x: Double): Double {
    val y = try {
        f(x)
    } catch (e: Exception) {
        throw InvalidInputError("f(x) cannot be evaluated at x = ${formatCompact(x)}: ${e.message}")
    }
    if (!y.isFinite()) {
        throw InvalidInputError("f(x) is not finite at x = ${formatCompact(x)}")
    }
    return y
}

fun formatCompact(value: Double, sigDigits: Int = 6): String {
    if (!value.isFinite()) return value.toString()
    if (value == 0.0) return "0"
    val formatted = String.format(Locale.US, "%.${sigDigits}g", value)
    return if (formatted.contains('.') && !formatted.contains('e', ignoreCase = true)) {
        formatted.trimEnd('0').trimEnd('.')
    } else {
        formatted
    }
}

fun formatFixed(value: Double, decimals: Int = 6): String {
    if (!value.isFinite()) return value.toString()
    return String.format(Locale.US, "%.${decimals}f", value)
}

fun formatSci(value: Double, decimals: Int = 3): String {
    if (!value.isFinite()) return value.toString()
    return String.format(Locale.US, "%.${decimals}e", value)
}
