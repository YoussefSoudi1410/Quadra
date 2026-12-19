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
    val initialRange = remember(methodId, result) { computeInitialBounds(category, result, integrationBounds) }
    var xMin by remember(initialRange) { mutableDoubleStateOf(initialRange.xMin) }
    var xMax by remember(initialRange) { mutableDoubleStateOf(initialRange.xMax) }
    var yMin by remember(initialRange) { mutableDoubleStateOf(initialRange.yMin) }
    var yMax by remember(initialRange) { mutableDoubleStateOf(initialRange.yMax) }

    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val axisColor = MaterialTheme.colorScheme.onSurfaceVariant
    val surfaceColor = MaterialTheme.colorScheme.surface
    val labelColorInt = if (MaterialTheme.colorScheme.background.red < 0.5f) {
        android.graphics.Color.parseColor("#94A3B8")
    } else {
        android.graphics.Color.parseColor("#475569")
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
                        val cx = (xMin + xMax) / 2.0
                        val cy = (yMin + yMax) / 2.0
                        val hx = (xMax - xMin) * factor / 2.0
                        val hy = (yMax - yMin) * factor / 2.0
                        xMin = cx - hx; xMax = cx + hx; yMin = cy - hy; yMax = cy + hy
                    }) {
                        Icon(Icons.Default.Add, contentDescription = "Zoom in", tint = axisColor)
                    }
                    IconButton(onClick = {
                        val factor = 1.28
                        val cx = (xMin + xMax) / 2.0
                        val cy = (yMin + yMax) / 2.0
                        val hx = (xMax - xMin) * factor / 2.0
                        val hy = (yMax - yMin) * factor / 2.0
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
                                val cx = (nXMin + nXMax) / 2.0
                                val cy = (nYMin + nYMax) / 2.0
                                val hx = ((nXMax - nXMin) / 2.0) / zoom.toDouble()
                                val hy = ((nYMax - nYMin) / 2.0) / zoom.toDouble()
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
                    fun toPxX(x: Double): Float = ((x - xMin) / (xMax - xMin) * w).toFloat()
                    fun toPxY(y: Double): Float = (h - (y - yMin) / (yMax - yMin) * h).toFloat()

                    val xStep = niceStep(xMax - xMin)
                    val yStep = niceStep(yMax - yMin)
                    val textPaint = android.graphics.Paint().apply {
                        color = labelColorInt
                        textSize = 24f
                        isAntiAlias = true
                    }

                    // Grid lines + ticks
                    var gx = floor(xMin / xStep) * xStep
                    while (gx <= xMax + xStep * 0.01) {
                        val px = toPxX(gx)
                        if (px in 0f..w) {
                            drawLine(gridColor, Offset(px, 0f), Offset(px, h), strokeWidth = 1f)
                            val yLabel = toPxY(0.0).coerceIn(22f, h - 8f)
                            drawContext.canvas.nativeCanvas.drawText(
                                formatCompact(gx, 3),
                                px + 4f,
                                yLabel - 6f,
                                textPaint
                            )
                        }
                        gx += xStep
                    }

                    var gy = floor(yMin / yStep) * yStep
                    while (gy <= yMax + yStep * 0.01) {
                        val py = toPxY(gy)
                        if (py in 0f..h) {
                            drawLine(gridColor, Offset(0f, py), Offset(w, py), strokeWidth = 1f)
                            if (abs(gy) > 1e-12) {
                                val xLabel = toPxX(0.0).coerceIn(6f, w - 58f)
                                drawContext.canvas.nativeCanvas.drawText(
                                    formatCompact(gy, 3),
                                    xLabel + 6f,
                                    py - 4f,
                                    textPaint
                                )
                            }
                        }
                        gy += yStep
                    }

                    // Primary axes
                    if (0.0 in xMin..xMax) {
                        val px0 = toPxX(0.0)
                        drawLine(axisColor, Offset(px0, 0f), Offset(px0, h), strokeWidth = 2f)
                    }
                    if (0.0 in yMin..yMax) {
                        val py0 = toPxY(0.0)
                        drawLine(axisColor, Offset(0f, py0), Offset(w, py0), strokeWidth = 2f)
                    }

                    val fn = result.extra.func

                    // Shaded integration region / trapezoids
                    if (category == MethodCategory.INTEGRATION && fn != null && integrationBounds != null) {
                        val (a, b) = integrationBounds
                        val fillPath = Path()
                        val samples = 140
                        fillPath.moveTo(toPxX(a), toPxY(0.0))
                        for (i in 0..samples) {
                            val sx = a + (b - a) * i / samples
                            val sy = runCatching { fn(sx) }.getOrNull()
                            if (sy != null && sy.isFinite()) {
                                fillPath.lineTo(toPxX(sx), toPxY(sy))
                            }
                        }
                        fillPath.lineTo(toPxX(b), toPxY(0.0))
                        fillPath.close()
                        drawPath(fillPath, color = QuadraBlue.copy(alpha = 0.18f))

                        val nSteps = min(result.extra.n ?: 0, 60)
                        if (nSteps >= 1) {
                            val dxStrip = (b - a) / nSteps
                            for (i in 0..nSteps) {
                                val sx = a + i * dxStrip
                                val sy = runCatching { fn(sx) }.getOrNull()
                                if (sy != null && sy.isFinite()) {
                                    drawLine(
                                        color = QuadraBlue.copy(alpha = 0.45f),
                                        start = Offset(toPxX(sx), toPxY(0.0)),
                                        end = Offset(toPxX(sx), toPxY(sy)),
                                        strokeWidth = 1.5f
                                    )
                                }
                            }
                        }
                    }

                    // Function curve (Roots, Integration, Interpolation polynomial, ODE exact solution)
                    if (fn != null) {
                        val path = Path()
                        var started = false
                        val samples = 240
                        for (i in 0..samples) {
                            val sx = xMin + (xMax - xMin) * i / samples
                            val sy = runCatching { fn(sx) }.getOrNull()
                            if (sy != null && sy.isFinite() && abs(sy) < (yMax - yMin) * 20.0 + 100.0) {
                                val px = toPxX(sx)
                                val py = toPxY(sy)
                                if (!started) {
                                    path.moveTo(px, py)
                                    started = true
                                } else {
                                    path.lineTo(px, py)
                                }
                            } else {
                                started = false
                            }
                        }
                        drawPath(
                            path = path,
                            color = if (category == MethodCategory.ODE) QuadraEmerald else QuadraBlue,
                            style = Stroke(
                                width = if (category == MethodCategory.ODE) 3f else 4f,
                                cap = StrokeCap.Round,
                                pathEffect = if (category == MethodCategory.ODE) {
                                    PathEffect.dashPathEffect(floatArrayOf(12f, 8f), 0f)
                                } else null
                            )
                        )
                    }

                    // Fixed-point y = x diagonal
                    if (methodId == MethodId.FIXED_POINT) {
                        drawLine(
                            color = QuadraAmber.copy(alpha = 0.7f),
                            start = Offset(toPxX(xMin), toPxY(xMin)),
                            end = Offset(toPxX(xMax), toPxY(xMax)),
                            strokeWidth = 2.5f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f)
                        )
                    }

                    // Root dot
                    if (category == MethodCategory.ROOT_FINDING && result.value != null && result.value.isFinite()) {
                        val rx = result.value
                        val ry = if (methodId == MethodId.FIXED_POINT) rx else 0.0
                        val pt = Offset(toPxX(rx), toPxY(ry))
                        drawCircle(QuadraEmerald, radius = 9f, center = pt)
                        drawCircle(Color.White, radius = 3.5f, center = pt)
                    }

                    // Interpolation nodes & evaluation point
                    if (category == MethodCategory.INTERPOLATION) {
                        result.extra.xs.zip(result.extra.ys).forEach { (pxVal, pyVal) ->
                            val pt = Offset(toPxX(pxVal), toPxY(pyVal))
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

                    // ODE trajectory polyline
                    if (category == MethodCategory.ODE && result.extra.xs.size >= 2) {
                        val odePath = Path()
                        result.extra.xs.zip(result.extra.ys).forEachIndexed { idx, (pxVal, pyVal) ->
                            val pt = Offset(toPxX(pxVal), toPxY(pyVal))
                            if (idx == 0) odePath.moveTo(pt.x, pt.y) else odePath.lineTo(pt.x, pt.y)
                        }
                        drawPath(odePath, color = QuadraBlue, style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                        val maxDots = 30
                        val stride = max(1, ceil(result.extra.xs.size / maxDots.toDouble()).toInt())
                        result.extra.xs.zip(result.extra.ys).forEachIndexed { idx, (pxVal, pyVal) ->
                            if (idx % stride == 0 || idx == result.extra.xs.lastIndex) {
                                val pt = Offset(toPxX(pxVal), toPxY(pyVal))
                                drawCircle(QuadraBlue, radius = 5.5f, center = pt)
                            }
                        }
                    }
                }
            }
        }
    }
}

private data class GraphBounds(val xMin: Double, val xMax: Double, val yMin: Double, val yMax: Double)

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
                val ys = (0..60).mapNotNull { i ->
                    val x = xMin + (xMax - xMin) * i / 60.0
                    runCatching { fn(x) }.getOrNull()?.takeIf { it.isFinite() && abs(it) < 1e4 }
                }
                if (ys.isNotEmpty()) {
                    val lo = min(ys.min(), 0.0)
                    val hi = max(ys.max(), 0.0)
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
                val ys = (0..60).mapNotNull { i ->
                    val x = xMin + (xMax - xMin) * i / 60.0
                    runCatching { fn(x) }.getOrNull()?.takeIf { it.isFinite() && abs(it) < 1e4 }
                }
                if (ys.isNotEmpty()) {
                    val lo = min(ys.min(), 0.0)
                    val hi = max(ys.max(), 0.0)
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
                val dx = max(xs.max() - xs.min(), 1.0) * 0.18
                val dy = max(ys.max() - ys.min(), 1.0) * 0.22
                xMin = xs.min() - dx
                xMax = xs.max() + dx
                yMin = ys.min() - dy
                yMax = ys.max() + dy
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
