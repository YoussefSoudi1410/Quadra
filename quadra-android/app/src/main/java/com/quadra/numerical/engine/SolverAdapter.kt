package com.quadra.numerical.engine

import com.quadra.numerical.engine.core.InvalidInputError
import com.quadra.numerical.engine.core.MathParser
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.integration.simpson
import com.quadra.numerical.engine.integration.simpson13
import com.quadra.numerical.engine.integration.simpson38
import com.quadra.numerical.engine.integration.simpsonReport
import com.quadra.numerical.engine.integration.trapezoidal
import com.quadra.numerical.engine.interpolation.lagrange
import com.quadra.numerical.engine.interpolation.newtonDivided
import com.quadra.numerical.engine.ode.euler
import com.quadra.numerical.engine.ode.modifiedEuler
import com.quadra.numerical.engine.ode.rungeKutta4
import com.quadra.numerical.engine.rootfinding.bisection
import com.quadra.numerical.engine.rootfinding.fixedPoint
import com.quadra.numerical.engine.rootfinding.newtonRaphson
import com.quadra.numerical.engine.rootfinding.secant

object SolverAdapter {
    fun run(
        methodId: MethodId,
        params: Map<String, String>,
        points: List<XYPointInput> = emptyList()
    ): SolverResult {
        return when (methodId) {
            MethodId.BISECTION -> {
                val expr = params["expr"].orEmpty()
                val f = MathParser.parseFunction(expr)
                val a = MathParser.parseNumber(params["a"].orEmpty())
                val b = MathParser.parseNumber(params["b"].orEmpty())
                val tol = params["tol"]?.takeIf { it.isNotBlank() }?.let(MathParser::parseNumber) ?: 1e-6
                val maxIter = parsePositiveInt(params["maxIter"], 100, "max iterations")
                val res = bisection(f, a, b, tol, maxIter)
                res.copy(extra = res.extra.copy(func = f))
            }
            MethodId.NEWTON_RAPHSON -> {
                val expr = params["expr"].orEmpty()
                val parsed = MathParser.parseFunctionAndDerivative(expr)
                val x0 = MathParser.parseNumber(params["x0"].orEmpty())
                val tol = params["tol"]?.takeIf { it.isNotBlank() }?.let(MathParser::parseNumber) ?: 1e-6
                val maxIter = parsePositiveInt(params["maxIter"], 100, "max iterations")
                val res = newtonRaphson(parsed.f, parsed.df, x0, tol, maxIter)
                res.copy(
                    extra = res.extra.copy(
                        func = parsed.f,
                        dfunc = parsed.df,
                        derivativeText = parsed.derivativeText,
                        derivativeExpr = parsed.derivativeExpr
                    )
                )
            }
            MethodId.SECANT -> {
                val expr = params["expr"].orEmpty()
                val f = MathParser.parseFunction(expr)
                val x0 = MathParser.parseNumber(params["x0"].orEmpty())
                val x1 = MathParser.parseNumber(params["x1"].orEmpty())
                val tol = params["tol"]?.takeIf { it.isNotBlank() }?.let(MathParser::parseNumber) ?: 1e-6
                val maxIter = parsePositiveInt(params["maxIter"], 100, "max iterations")
                val res = secant(f, x0, x1, tol, maxIter)
                res.copy(extra = res.extra.copy(func = f))
            }
            MethodId.FIXED_POINT -> {
                val expr = params["expr"].orEmpty()
                val parsed = MathParser.parseFunctionAndDerivative(expr)
                val x0 = MathParser.parseNumber(params["x0"].orEmpty())
                val tolStr = params["tol"]?.trim().orEmpty()
                val iterStr = params["maxIter"]?.trim().orEmpty()
                val tol = if (tolStr.isNotEmpty()) MathParser.parseNumber(tolStr) else null
                val maxIter = if (iterStr.isNotEmpty()) parsePositiveInt(iterStr, 100, "max iterations") else null
                val res = fixedPoint(parsed.f, x0, tol, maxIter, parsed.df)
                res.copy(
                    extra = res.extra.copy(
                        func = parsed.f,
                        dfunc = parsed.df,
                        derivativeText = parsed.derivativeText,
                        derivativeExpr = parsed.derivativeExpr
                    )
                )
            }
            MethodId.TRAPEZOIDAL,
            MethodId.SIMPSON_13,
            MethodId.SIMPSON_38,
            MethodId.SIMPSON,
            MethodId.SIMPSON_REPORT -> {
                val expr = params["expr"].orEmpty()
                val f = MathParser.parseFunction(expr)
                val a = MathParser.parseNumber(params["a"].orEmpty())
                val b = MathParser.parseNumber(params["b"].orEmpty())
                val n = parsePositiveInt(params["n"], 6, "n")
                val res = when (methodId) {
                    MethodId.TRAPEZOIDAL -> trapezoidal(f, a, b, n)
                    MethodId.SIMPSON_13 -> simpson13(f, a, b, n)
                    MethodId.SIMPSON_38 -> simpson38(f, a, b, n)
                    MethodId.SIMPSON -> simpson(f, a, b, n)
                    MethodId.SIMPSON_REPORT -> simpsonReport(f, a, b, n)
                    else -> error("unreachable")
                }
                res.copy(extra = res.extra.copy(func = f))
            }
            MethodId.LAGRANGE, MethodId.NEWTON_DIVIDED -> {
                val validPts = points.filter { it.x.isNotBlank() || it.y.isNotBlank() }
                if (validPts.size < 2) throw InvalidInputError("Enter at least 2 points")
                val xs = validPts.map { MathParser.parseNumber(it.x) }
                val ys = validPts.map { MathParser.parseNumber(it.y) }
                val xEvalStr = params["xEval"]?.trim().orEmpty()
                val xEval = if (xEvalStr.isNotEmpty()) MathParser.parseNumber(xEvalStr) else null
                if (methodId == MethodId.LAGRANGE) lagrange(xs, ys, xEval) else newtonDivided(xs, ys, xEval)
            }
            MethodId.EULER, MethodId.MODIFIED_EULER, MethodId.RUNGE_KUTTA4 -> {
                val expr = params["expr"].orEmpty()
                val f = MathParser.parseFunctionXY(expr)
                val x0 = MathParser.parseNumber(params["x0"].orEmpty())
                val y0 = MathParser.parseNumber(params["y0"].orEmpty())
                val h = MathParser.parseNumber(params["h"].orEmpty())
                val xEnd = MathParser.parseNumber(params["xEnd"].orEmpty())
                val exactStr = params["exactExpr"]?.trim().orEmpty()
                val exact = if (exactStr.isNotEmpty()) MathParser.parseFunction(exactStr) else null
                val res = when (methodId) {
                    MethodId.EULER -> euler(f, x0, y0, h, xEnd, exact)
                    MethodId.MODIFIED_EULER -> modifiedEuler(f, x0, y0, h, xEnd, exact)
                    MethodId.RUNGE_KUTTA4 -> rungeKutta4(f, x0, y0, h, xEnd, exact)
                    else -> error("unreachable")
                }
                res.copy(extra = res.extra.copy(func = exact))
            }
        }
    }

    private fun parsePositiveInt(raw: String?, default: Int, name: String): Int {
        val text = raw?.trim().orEmpty()
        if (text.isEmpty()) return default
        val parsed = text.toIntOrNull()
            ?: throw InvalidInputError("$name must be an integer")
        if (parsed < 1) throw InvalidInputError("$name must be at least 1")
        return parsed
    }
}
