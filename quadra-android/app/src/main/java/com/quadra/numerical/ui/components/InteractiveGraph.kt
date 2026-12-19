package com.quadra.numerical.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import com.quadra.numerical.engine.MethodCategory
import com.quadra.numerical.engine.MethodId
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatCompact
import com.quadra.numerical.ui.theme.QuadraAmber
import com.quadra.numerical.ui.theme.QuadraBlue
import com.quadra.numerical.ui.theme.QuadraEmerald
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

@Composable
fun InteractiveGraph(
    methodId: MethodId,
    category: MethodCategory,
    result: SolverResult,
    integrationBounds: Pair<Double, Double>? = null,
    modifier: Modifier = Modifier
) {
    val initialRange = remember(methodId, result, integrationBounds) {
        computeInitialBounds(category, result, integrationBounds)
    }
    var xMin by remember(initialRange) { mutableDoubleStateOf(initialRange.xMin) }
    var xMax by remember(initialRange) { mutableDoubleStateOf(initialRange.xMax) }
    var yMin by remember(initialRange) { mutableDoubleStateOf(initialRange.yMin) }
    var yMax by remember(initialRange) { mutableDoubleStateOf(initialRange.yMax) }

    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val axisColor = MaterialTheme.colorScheme.onSurfaceVariant
    val surfaceColor = MaterialTheme.colorScheme.surface
    val isDark = MaterialTheme.colorScheme.background.red < 0.5f
    val labelColorInt = remember(isDark) {
        if (isDark) android.graphics.Color.parseColor("#94A3B8")
        else android.graphics.Color.parseColor("#475569")
    }

    // Reuse all drawing allocations across frames for smooth 60/120fps pan & pinch-zoom
    val textPaint = remember(labelColorInt) {
        android.graphics.Paint().apply {
            color = labelColorInt
            textSize = 24f
            isAntiAlias = true
        }
    }
    val curvePath = remember { Path() }
    val fillPath = remember { Path() }
    val odePath = remember { Path() }
    val dashEffect = remember { PathEffect.dashPathEffect(floatArrayOf(12f, 8f), 0f) }
    val fixedDashEffect = remember { PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f) }
    val solidCurveStroke = remember { Stroke(width = 4f, cap = StrokeCap.Round) }
    val dashedOdeStroke = remember(dashEffect) {
        Stroke(width = 3f, cap = StrokeCap.Round, pathEffect = dashEffect)
    }
    val odeTrajectoryStroke = remember { Stroke(width = 4.5f, cap = StrokeCap.Round) }
    val integrationFillColor = remember { QuadraBlue.copy(alpha = 0.18f) }
    val integrationStripColor = remember { QuadraBlue.copy(alpha = 0.45f) }
    val fixedLineColor = remember { QuadraAmber.copy(alpha = 0.7f) }

    // Pre-sample integration area once per solve (does not depend on viewport zoom/pan)
    val integrationSamples = remember(category, result, integrationBounds) {
        val fn = result.extra.func
        if (category == MethodCategory.INTEGRATION && fn != null && integrationBounds != null) {
            val (a, b) = integrationBounds
            val count = 120
            val xs = DoubleArray(count + 1)
            val ys = DoubleArray(count + 1)
            for (i in 0..count) {
                val sx = a + (b - a) * i / count
                xs[i] = sx
                ys[i] = evalSafe(fn, sx)
            }
            val nSteps = min(result.extra.n ?: 0, 50)
            val stripXs = if (nSteps >= 1) DoubleArray(nSteps + 1) { a + (b - a) * it / nSteps } else DoubleArray(0)
            val stripYs = if (nSteps >= 1) DoubleArray(nSteps + 1) { evalSafe(fn, stripXs[it]) } else DoubleArray(0)
            IntegrationCache(a, b, xs, ys, stripXs, stripYs)
        } else {
            null
        }
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = surfaceColor,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Pinch to zoom · Drag to pan",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row {
                    IconButton(onClick = {
                        val factor = 0.78
                        val cx = (xMin + xMax) * 0.5
                        val cy = (yMin + yMax) * 0.5
                        val hx = (xMax - xMin) * factor * 0.5
                        val hy = (yMax - yMin) * factor * 0.5
                        xMin = cx - hx; xMax = cx + hx; yMin = cy - hy; yMax = cy + hy
                    }) {
                        Icon(Icons.Default.Add, contentDescription = "Zoom in", tint = axisColor)
                    }
                    IconButton(onClick = {
                        val factor = 1.28
                        val cx = (xMin + xMax) * 0.5
                        val cy = (yMin + yMax) * 0.5
                        val hx = (xMax - xMin) * factor * 0.5
                        val hy = (yMax - yMin) * factor * 0.5
                        xMin = cx - hx; xMax = cx + hx; yMin = cy - hy; yMax = cy + hy
                    }) {
                        Icon(Icons.Default.Remove, contentDescription = "Zoom out", tint = axisColor)
                    }
                    IconButton(onClick = {
                        xMin = initialRange.xMin; xMax = initialRange.xMax
                        yMin = initialRange.yMin; yMax = initialRange.yMax
                    }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Reset view", tint = axisColor)
                    }
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(270.dp)
                    .padding(start = 8.dp, end = 8.dp, bottom = 8.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .pointerInput(initialRange) {
                        detectTransformGestures { _, pan, zoom, _ ->
                            val w = size.width.toDouble().coerceAtLeast(1.0)
                            val h = size.height.toDouble().coerceAtLeast(1.0)
                            val spanX = xMax - xMin
                            val spanY = yMax - yMin
                            val dx = -(pan.x / w) * spanX
                            val dy = (pan.y / h) * spanY
                            var nXMin = xMin + dx
                            var nXMax = xMax + dx
                            var nYMin = yMin + dy
                            var nYMax = yMax + dy

                            if (zoom != 1f && zoom > 0f) {
                                val cx = (nXMin + nXMax) * 0.5
                                val cy = (nYMin + nYMax) * 0.5
                                val hx = ((nXMax - nXMin) * 0.5) / zoom.toDouble()
                                val hy = ((nYMax - nYMin) * 0.5) / zoom.toDouble()
                                if (hx > 1e-6 && hx < 1e6 && hy > 1e-6 && hy < 1e6) {
                                    nXMin = cx - hx; nXMax = cx + hx
                                    nYMin = cy - hy; nYMax = cy + hy
                                }
                            }
                            xMin = nXMin; xMax = nXMax; yMin = nYMin; yMax = nYMax
                        }
                    }
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val w = size.width
                    val h = size.height
                    val curXMin = xMin
                    val curXMax = xMax
                    val curYMin = yMin
                    val curYMax = yMax
                    val spanX = curXMax - curXMin
                    val spanY = curYMax - curYMin
                    if (spanX <= 0.0 || spanY <= 0.0) return@Canvas

                    val invSpanX = w / spanX
                    val invSpanY = h / spanY
                    fun toPxX(x: Double): Float = ((x - curXMin) * invSpanX).toFloat()
                    fun toPxY(y: Double): Float = (h - (y - curYMin) * invSpanY).toFloat()

                    val xStep = niceStep(spanX)
                    val yStep = niceStep(spanY)
                    val native = drawContext.canvas.nativeCanvas
                    val zeroY = toPxY(0.0)
                    val zeroX = toPxX(0.0)

                    // Grid lines + ticks (capped at 16 lines to prevent stalls at extreme zoom)
                    val yLabelPos = zeroY.coerceIn(22f, h - 8f)
                    var gx = floor(curXMin / xStep) * xStep
                    var gridCount = 0
                    while (gx <= curXMax + xStep * 0.01 && gridCount < 16) {
                        val px = toPxX(gx)
                        if (px in 0f..w) {
                            drawLine(gridColor, Offset(px, 0f), Offset(px, h), strokeWidth = 1f)
                            native.drawText(formatCompact(gx, 3), px + 4f, yLabelPos - 6f, textPaint)
                        }
                        gx += xStep
                        gridCount++
                    }

                    val xLabelPos = zeroX.coerceIn(6f, w - 58f)
                    var gy = floor(curYMin / yStep) * yStep
                    gridCount = 0
                    while (gy <= curYMax + yStep * 0.01 && gridCount < 16) {
                        val py = toPxY(gy)
                        if (py in 0f..h) {
                            drawLine(gridColor, Offset(0f, py), Offset(w, py), strokeWidth = 1f)
                            if (abs(gy) > 1e-12) {
                                native.drawText(formatCompact(gy, 3), xLabelPos + 6f, py - 4f, textPaint)
                            }
                        }
                        gy += yStep
                        gridCount++
                    }

                    // Primary axes
                    if (0.0 in curXMin..curXMax) {
                        drawLine(axisColor, Offset(zeroX, 0f), Offset(zeroX, h), strokeWidth = 2f)
                    }
                    if (0.0 in curYMin..curYMax) {
                        drawLine(axisColor, Offset(0f, zeroY), Offset(w, zeroY), strokeWidth = 2f)
                    }

                    // Shaded integration region / strips (from cached arrays)
                    if (integrationSamples != null) {
                        fillPath.reset()
                        fillPath.moveTo(toPxX(integrationSamples.a), zeroY)
                        val xsArr = integrationSamples.xs
                        val ysArr = integrationSamples.ys
                        for (i in xsArr.indices) {
                            val sy = ysArr[i]
                            if (sy.isFinite()) {
                                fillPath.lineTo(toPxX(xsArr[i]), toPxY(sy))
                            }
                        }
                        fillPath.lineTo(toPxX(integrationSamples.b), zeroY)
                        fillPath.close()
                        drawPath(fillPath, color = integrationFillColor)

                        val sXs = integrationSamples.stripXs
                        val sYs = integrationSamples.stripYs
                        for (i in sXs.indices) {
                            val sy = sYs[i]
                            if (sy.isFinite()) {
                                val sxPx = toPxX(sXs[i])
                                drawLine(
                                    color = integrationStripColor,
                                    start = Offset(sxPx, zeroY),
                                    end = Offset(sxPx, toPxY(sy)),
                                    strokeWidth = 1.5f
                                )
                            }
                        }
                    }

                    // Function curve (reuses curvePath, zero Pair/Result allocations)
                    val fn = result.extra.func
                    if (fn != null) {
                        curvePath.reset()
                        var started = false
                        val samples = 160
                        val clipLimit = spanY * 20.0 + 100.0
                        val dxSample = spanX / samples
                        for (i in 0..samples) {
                            val sx = curXMin + dxSample * i
                            val sy = evalSafe(fn, sx)
                            if (sy.isFinite() && abs(sy) < clipLimit) {
                                val px = toPxX(sx)
                                val py = toPxY(sy)
                                if (!started) {
                                    curvePath.moveTo(px, py)
                                    started = true
                                } else {
                                    curvePath.lineTo(px, py)
                                }
                            } else {
                                started = false
                            }
                        }
                        drawPath(
                            path = curvePath,
                            color = if (category == MethodCategory.ODE) QuadraEmerald else QuadraBlue,
                            style = if (category == MethodCategory.ODE) dashedOdeStroke else solidCurveStroke
                        )
                    }

                    // Fixed-point y = x diagonal
                    if (methodId == MethodId.FIXED_POINT) {
                        drawLine(
                            color = fixedLineColor,
                            start = Offset(toPxX(curXMin), toPxY(curXMin)),
                            end = Offset(toPxX(curXMax), toPxY(curXMax)),
                            strokeWidth = 2.5f,
                            pathEffect = fixedDashEffect
                        )
                    }

                    // Root dot
                    if (category == MethodCategory.ROOT_FINDING) {
                        val rv = result.value
                        if (rv != null && rv.isFinite()) {
                            val ry = if (methodId == MethodId.FIXED_POINT) rv else 0.0
                            val pt = Offset(toPxX(rv), toPxY(ry))
                            drawCircle(QuadraEmerald, radius = 9f, center = pt)
                            drawCircle(Color.White, radius = 3.5f, center = pt)
                        }
                    }

                    // Interpolation nodes & evaluation point (index loop — zero zip allocation)
                    val xsList = result.extra.xs
                    val ysList = result.extra.ys
                    val pointCount = min(xsList.size, ysList.size)
                    if (category == MethodCategory.INTERPOLATION) {
                        for (i in 0 until pointCount) {
                            val pt = Offset(toPxX(xsList[i]), toPxY(ysList[i]))
                            drawCircle(QuadraAmber, radius = 8f, center = pt)
                            drawCircle(Color.White, radius = 3f, center = pt)
                        }
                        val xe = result.extra.xEval
                        val ye = result.value
                        if (xe != null && ye != null && ye.isFinite()) {
                            val pt = Offset(toPxX(xe), toPxY(ye))
                            drawCircle(QuadraEmerald, radius = 9f, center = pt)
                            drawCircle(Color.White, radius = 3.5f, center = pt)
                        }
                    }

                    // ODE trajectory polyline (reuses odePath, zero zip allocation)
                    if (category == MethodCategory.ODE && pointCount >= 2) {
                        odePath.reset()
                        for (i in 0 until pointCount) {
                            val px = toPxX(xsList[i])
                            val py = toPxY(ysList[i])
                            if (i == 0) odePath.moveTo(px, py) else odePath.lineTo(px, py)
                        }
                        drawPath(odePath, color = QuadraBlue, style = odeTrajectoryStroke)
                        val maxDots = 30
                        val stride = max(1, ceil(pointCount / maxDots.toDouble()).toInt())
                        for (i in 0 until pointCount) {
                            if (i % stride == 0 || i == pointCount - 1) {
                                drawCircle(QuadraBlue, radius = 5.5f, center = Offset(toPxX(xsList[i]), toPxY(ysList[i])))
                            }
                        }
                    }
                }
            }
        }
    }
}

private class IntegrationCache(
    val a: Double,
    val b: Double,
    val xs: DoubleArray,
    val ys: DoubleArray,
    val stripXs: DoubleArray,
    val stripYs: DoubleArray
)

private data class GraphBounds(val xMin: Double, val xMax: Double, val yMin: Double, val yMax: Double)

private fun evalSafe(fn: (Double) -> Double, x: Double): Double {
    return try {
        val v = fn(x)
        if (v.isFinite()) v else Double.NaN
    } catch (_: Exception) {
        Double.NaN
    }
}

private fun computeInitialBounds(
    category: MethodCategory,
    result: SolverResult,
    integrationBounds: Pair<Double, Double>?
): GraphBounds {
    var xMin = -3.0
    var xMax = 3.0
    var yMin = -3.0
    var yMax = 3.0

    when (category) {
        MethodCategory.ROOT_FINDING -> {
            val r = result.value
            if (r != null && r.isFinite()) {
                xMin = r - 3.0
                xMax = r + 3.0
            }
            val fn = result.extra.func
            if (fn != null) {
                var lo = 0.0
                var hi = 0.0
                var found = false
                for (i in 0..48) {
                    val x = xMin + (xMax - xMin) * i / 48.0
                    val y = evalSafe(fn, x)
                    if (y.isFinite() && abs(y) < 1e4) {
                        if (!found) {
                            lo = min(y, 0.0)
                            hi = max(y, 0.0)
                            found = true
                        } else {
                            if (y < lo) lo = y
                            if (y > hi) hi = y
                        }
                    }
                }
                if (found) {
                    val pad = max((hi - lo) * 0.2, 1.0)
                    yMin = lo - pad
                    yMax = hi + pad
                }
            }
        }
        MethodCategory.INTEGRATION -> {
            if (integrationBounds != null) {
                val span = max(integrationBounds.second - integrationBounds.first, 0.5)
                xMin = integrationBounds.first - span * 0.2
                xMax = integrationBounds.second + span * 0.2
            }
            val fn = result.extra.func
            if (fn != null) {
                var lo = 0.0
                var hi = 0.0
                var found = false
                for (i in 0..48) {
                    val x = xMin + (xMax - xMin) * i / 48.0
                    val y = evalSafe(fn, x)
                    if (y.isFinite() && abs(y) < 1e4) {
                        if (!found) {
                            lo = min(y, 0.0)
                            hi = max(y, 0.0)
                            found = true
                        } else {
                            if (y < lo) lo = y
                            if (y > hi) hi = y
                        }
                    }
                }
                if (found) {
                    val pad = max((hi - lo) * 0.2, 0.5)
                    yMin = lo - pad
                    yMax = hi + pad
                }
            }
        }
        MethodCategory.INTERPOLATION, MethodCategory.ODE -> {
            val xs = result.extra.xs
            val ys = result.extra.ys
            if (xs.isNotEmpty() && ys.isNotEmpty()) {
                val xLo = xs.min()
                val xHi = xs.max()
                val yLo = ys.min()
                val yHi = ys.max()
                val dx = max(xHi - xLo, 1.0) * 0.18
                val dy = max(yHi - yLo, 1.0) * 0.22
                xMin = xLo - dx
                xMax = xHi + dx
                yMin = yLo - dy
                yMax = yHi + dy
            }
        }
    }
    if (abs(xMax - xMin) < 1e-6) { xMin -= 1.0; xMax += 1.0 }
    if (abs(yMax - yMin) < 1e-6) { yMin -= 1.0; yMax += 1.0 }
    return GraphBounds(xMin, xMax, yMin, yMax)
}

private fun niceStep(span: Double): Double {
    val raw = span / 5.0
    val mag = 10.0.pow(floor(log10(raw.coerceAtLeast(1e-9))))
    val norm = raw / mag
    val factor = when {
        norm <= 1.5 -> 1.0
        norm <= 3.5 -> 2.0
        norm <= 7.5 -> 5.0
        else -> 10.0
    }
    return factor * mag
}
