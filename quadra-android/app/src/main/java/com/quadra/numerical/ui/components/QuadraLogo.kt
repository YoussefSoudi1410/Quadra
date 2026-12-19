package com.quadra.numerical.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.quadra.numerical.ui.theme.QuadraBlue

/**
 * Exact QUADRA vector mark with parabola crossing the x-axis at the two blue root dots.
 */
@Composable
fun QuadraLogo(
    modifier: Modifier = Modifier,
    size: Dp = 36.dp
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val s = w / 36f

        drawRoundRect(
            color = Color(0xFF0F172A),
            topLeft = Offset.Zero,
            size = Size(w, h),
            cornerRadius = CornerRadius(9f * s, 9f * s)
        )
        drawRoundRect(
            color = Color(0xFF334155),
            topLeft = Offset(0.6f * s, 0.6f * s),
            size = Size(w - 1.2f * s, h - 1.2f * s),
            cornerRadius = CornerRadius(8.4f * s, 8.4f * s),
            style = Stroke(width = 1f * s)
        )

        // Axes (axisY = 22)
        drawLine(
            color = Color(0xFF475569),
            start = Offset(7f * s, 22f * s),
            end = Offset(29f * s, 22f * s),
            strokeWidth = 1.4f * s,
            cap = StrokeCap.Round
        )
        drawLine(
            color = Color(0xFF475569),
            start = Offset(18f * s, 7f * s),
            end = Offset(18f * s, 29f * s),
            strokeWidth = 1.4f * s,
            cap = StrokeCap.Round
        )

        // Parabola M 10,10 Q 18,39 26,10 (exact y=22 intersections at x=13.79, 22.21)
        val path = Path().apply {
            moveTo(10f * s, 10f * s)
            quadraticTo(18f * s, 39f * s, 26f * s, 10f * s)
        }
        drawPath(
            path = path,
            color = Color(0xFFF8FAFC),
            style = Stroke(width = 2.4f * s, cap = StrokeCap.Round)
        )

        // Exact root dots
        listOf(13.79f, 22.21f).forEach { rx ->
            drawCircle(
                color = QuadraBlue,
                radius = 2.4f * s,
                center = Offset(rx * s, 22f * s)
            )
            drawCircle(
                color = Color(0xFF93C5FD),
                radius = 1.0f * s,
                center = Offset(rx * s, 22f * s)
            )
        }
    }
}
