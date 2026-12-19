package com.quadra.numerical.engine.interpolation

import com.quadra.numerical.engine.core.InvalidInputError
import com.quadra.numerical.engine.core.formatFixed
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.round

fun validatePoints(xs: List<Double>, ys: List<Double>) {
    if (xs.size != ys.size) {
        throw InvalidInputError("Number of x values (${xs.size}) must equal number of y values (${ys.size})")
    }
    if (xs.size < 2) {
        throw InvalidInputError("Enter at least 2 points")
    }
    if (xs.toSet().size != xs.size) {
        throw InvalidInputError("x values must be distinct")
    }
}

fun polyAdd(a: List<Double>, b: List<Double>): List<Double> {
    val len = max(a.size, b.size)
    return List(len) { i -> a.getOrElse(i) { 0.0 } + b.getOrElse(i) { 0.0 } }
}

fun polyMul(a: List<Double>, b: List<Double>): List<Double> {
    val out = DoubleArray(a.size + b.size - 1)
    for (i in a.indices) {
        for (j in b.indices) {
            out[i + j] += a[i] * b[j]
        }
    }
    return out.toList()
}

fun evalPowerPoly(coeffsAsc: List<Double>, x: Double): Double {
    var result = 0.0
    for (i in coeffsAsc.indices.reversed()) {
        result = result * x + coeffsAsc[i]
    }
    return result
}

private fun cleanCoeff(a: Double): Double {
    val r = round(a * 1e6) / 1e6
    return if (abs(r) < 1e-12) 0.0 else r
}

data class FormattedPolynomial(
    val polynomial: String,
    val func: (Double) -> Double
)

fun formatPolynomial(coeffsAsc: List<Double>): FormattedPolynomial {
    val cleaned = coeffsAsc.map(::cleanCoeff)
    val parts = mutableListOf<String>()

    for (deg in cleaned.indices.reversed()) {
        val c = cleaned[deg]
        if (c == 0.0) continue
        val absC = abs(c)
        val sign = when {
            parts.isEmpty() && c < 0.0 -> "-"
            parts.isEmpty() -> ""
            c < 0.0 -> " - "
            else -> " + "
        }
        val numStr = if (absC == floor(absC)) {
            absC.toLong().toString()
        } else {
            formatFixed(absC, 6).trimEnd('0').trimEnd('.')
        }

        when (deg) {
            0 -> parts.add("$sign$numStr")
            1 -> parts.add("$sign${if (absC == 1.0) "" else "$numStr·"}x")
            else -> parts.add("$sign${if (absC == 1.0) "" else "$numStr·"}x^$deg")
        }
    }

    return FormattedPolynomial(
        polynomial = if (parts.isNotEmpty()) parts.joinToString("") else "0",
        func = { x -> evalPowerPoly(coeffsAsc, x) }
    )
}
