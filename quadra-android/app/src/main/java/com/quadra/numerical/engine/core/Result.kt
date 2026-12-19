package com.quadra.numerical.engine.core

data class SimpsonPart(
    val rule: String,
    val from: Double,
    val to: Double,
    val n: Int,
    val value: Double
)

data class SimpsonVerdict(
    val rule: String,
    val applies: Boolean,
    val reason: String,
    val value: Double?
)

data class SolverExtra(
    val rule: String? = null,
    val parts: List<SimpsonPart> = emptyList(),
    val verdicts: List<SimpsonVerdict> = emptyList(),
    val polynomial: String? = null,
    val func: ((Double) -> Double)? = null,
    val dfunc: ((Double) -> Double)? = null,
    val derivativeText: String? = null,
    val derivativeExpr: Expr? = null,
    val coefficients: List<Double> = emptyList(),
    val xs: List<Double> = emptyList(),
    val ys: List<Double> = emptyList(),
    val xEval: Double? = null,
    val h: Double? = null,
    val n: Int? = null,
    val initialSlope: Double? = null
)

data class SolverResult(
    val value: Double?,
    val steps: List<Map<String, Any?>> = emptyList(),
    val converged: Boolean = false,
    val message: String = "",
    val extra: SolverExtra = SolverExtra()
)
