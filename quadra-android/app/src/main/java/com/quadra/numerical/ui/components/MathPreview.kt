package com.quadra.numerical.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.quadra.numerical.engine.core.Expr
import com.quadra.numerical.engine.core.MathParser
import com.quadra.numerical.engine.core.formatCompact
import com.quadra.numerical.ui.theme.QuadraEmerald
import com.quadra.numerical.ui.theme.QuadraRose

private sealed class PreviewParseResult {
    data object Empty : PreviewParseResult()
    data class Valid(val expr: Expr) : PreviewParseResult()
    data class Invalid(val message: String) : PreviewParseResult()
}

/**
 * Pure Jetpack Compose live mathematical preview (zero WebView, instant updates as you type).
 * Renders stacked fractions, superscript exponents, radical roots, absolute value bars,
 * Greek constants, and proper minus/multiplication typography.
 */
@Composable
fun MathPreviewCard(
    prefix: String,
    expression: String,
    allowedVars: Set<String> = setOf("x"),
    modifier: Modifier = Modifier
) {
    val parsed = remember(expression, allowedVars) {
        val trimmed = expression.trim()
        if (trimmed.isEmpty()) {
            PreviewParseResult.Empty
        } else {
            try {
                PreviewParseResult.Valid(MathParser.parseToExpr(trimmed, allowedVars))
            } catch (e: Exception) {
                PreviewParseResult.Invalid(e.message ?: "Invalid expression")
            }
        }
    }

    if (parsed is PreviewParseResult.Empty) return

    val isValid = parsed is PreviewParseResult.Valid
    val borderColor = if (isValid) {
        MaterialTheme.colorScheme.outline
    } else {
        QuadraRose.copy(alpha = 0.55f)
    }
    val bgColor = if (isValid) {
        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
    } else {
        QuadraRose.copy(alpha = 0.08f)
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(10.dp),
        color = bgColor,
        border = BorderStroke(1.dp, borderColor)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "LIVE MATH PREVIEW",
                    style = MaterialTheme.typography.labelMedium.copy(
                        fontSize = 10.sp,
                        letterSpacing = 0.8.sp
                    ),
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Icon(
                    imageVector = if (isValid) Icons.Default.CheckCircle else Icons.Default.ErrorOutline,
                    contentDescription = if (isValid) "Valid expression" else "Syntax error",
                    tint = if (isValid) QuadraEmerald else QuadraRose,
                    modifier = Modifier.size(14.dp)
                )
            }

            when (parsed) {
                is PreviewParseResult.Valid -> {
                    val scrollState = rememberScrollState()
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(scrollState)
                            .padding(vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "$prefix = ",
                            fontFamily = FontFamily.Serif,
                            fontStyle = FontStyle.Italic,
                            fontSize = 18.sp,
                            color = MaterialTheme.colorScheme.primary
                        )
                        MathExprView(
                            expr = parsed.expr,
                            fontSize = 18.sp,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
                is PreviewParseResult.Invalid -> {
                    Text(
                        text = parsed.message,
                        style = MaterialTheme.typography.bodySmall,
                        color = QuadraRose
                    )
                }
                PreviewParseResult.Empty -> Unit
            }
        }
    }
}

@Composable
fun MathExprView(
    expr: Expr,
    fontSize: TextUnit = 17.sp,
    color: Color = MaterialTheme.colorScheme.onSurface,
    parentPrec: Int = 0,
    depth: Int = 0
) {
    // Safety fallback for deeply nested expressions
    if (depth > 10) {
        Text(
            text = expr.toPrettyString(parentPrec),
            fontFamily = FontFamily.Serif,
            fontSize = fontSize,
            color = color
        )
        return
    }

    val needsParens = shouldWrapInParens(expr, parentPrec)
    if (needsParens) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            MathSymbol("(", fontSize, color)
            MathExprInner(expr, fontSize, color, depth)
            MathSymbol(")", fontSize, color)
        }
    } else {
        MathExprInner(expr, fontSize, color, depth)
    }
}

@Composable
private fun MathExprInner(
    expr: Expr,
    fontSize: TextUnit,
    color: Color,
    depth: Int
) {
    when (expr) {
        is Expr.Num -> {
            val formatted = remember(expr.value) { formatPrettyNumber(expr.value) }
            Text(
                text = formatted,
                fontFamily = FontFamily.Serif,
                fontSize = fontSize,
                color = color,
                maxLines = 1
            )
        }
        is Expr.Var -> {
            Text(
                text = expr.name,
                fontFamily = FontFamily.Serif,
                fontStyle = FontStyle.Italic,
                fontSize = fontSize,
                color = color,
                maxLines = 1
            )
        }
        is Expr.Const -> {
            val sym = if (expr.name == "pi") "π" else expr.name
            Text(
                text = sym,
                fontFamily = FontFamily.Serif,
                fontStyle = if (expr.name == "pi") FontStyle.Normal else FontStyle.Italic,
                fontSize = fontSize,
                color = color,
                maxLines = 1
            )
        }
        is Expr.Neg -> {
            Row(verticalAlignment = Alignment.CenterVertically) {
                MathSymbol("−", fontSize, color)
                MathExprView(
                    expr = expr.inner,
                    fontSize = fontSize,
                    color = color,
                    parentPrec = 3,
                    depth = depth + 1
                )
            }
        }
        is Expr.Call -> {
            val fnName = if (expr.name == "Abs") "abs" else expr.name
            val firstArg = expr.args.firstOrNull()
            when {
                fnName == "sqrt" && firstArg != null -> {
                    RadicalView(
                        indexText = null,
                        arg = firstArg,
                        fontSize = fontSize,
                        color = color,
                        depth = depth + 1
                    )
                }
                fnName == "cbrt" && firstArg != null -> {
                    RadicalView(
                        indexText = "3",
                        arg = firstArg,
                        fontSize = fontSize,
                        color = color,
                        depth = depth + 1
                    )
                }
                fnName == "abs" && firstArg != null -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 2.dp)
                                .width(1.3.dp)
                                .height((fontSize.value * 1.15f).dp)
                                .background(color)
                        )
                        MathExprView(
                            expr = firstArg,
                            fontSize = fontSize,
                            color = color,
                            parentPrec = 0,
                            depth = depth + 1
                        )
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 2.dp)
                                .width(1.3.dp)
                                .height((fontSize.value * 1.15f).dp)
                                .background(color)
                        )
                    }
                }
                fnName == "exp" && firstArg != null -> {
                    PowerView(
                        base = Expr.Const("e"),
                        exponent = firstArg,
                        fontSize = fontSize,
                        color = color,
                        depth = depth + 1
                    )
                }
                else -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = fnName,
                            fontFamily = FontFamily.Serif,
                            fontSize = fontSize,
                            color = color,
                            maxLines = 1
                        )
                        MathSymbol("(", fontSize, color)
                        expr.args.forEachIndexed { idx, arg ->
                            if (idx > 0) MathSymbol(", ", fontSize, color)
                            MathExprView(
                                expr = arg,
                                fontSize = fontSize,
                                color = color,
                                parentPrec = 0,
                                depth = depth + 1
                            )
                        }
                        MathSymbol(")", fontSize, color)
                    }
                }
            }
        }
        is Expr.BinOp -> {
            when (expr.op) {
                '/' -> {
                    val subSize = (fontSize.value * 0.84f).coerceAtLeast(11f).sp
                    Column(
                        modifier = Modifier
                            .padding(horizontal = 3.dp)
                            .width(IntrinsicSize.Max),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            MathExprView(
                                expr = expr.left,
                                fontSize = subSize,
                                color = color,
                                parentPrec = 0,
                                depth = depth + 1
                            )
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(1.2.dp)
                                .background(color)
                        )
                        Box(
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            MathExprView(
                                expr = expr.right,
                                fontSize = subSize,
                                color = color,
                                parentPrec = 0,
                                depth = depth + 1
                            )
                        }
                    }
                }
                '^' -> {
                    PowerView(
                        base = expr.left,
                        exponent = expr.right,
                        fontSize = fontSize,
                        color = color,
                        depth = depth + 1
                    )
                }
                '*' -> {
                    val implicit = canUseImplicitMul(expr.left, expr.right)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        MathExprView(
                            expr = expr.left,
                            fontSize = fontSize,
                            color = color,
                            parentPrec = 2,
                            depth = depth + 1
                        )
                        if (!implicit) {
                            MathSymbol(" · ", fontSize, color.copy(alpha = 0.78f))
                        } else {
                            Spacer(Modifier.width(1.dp))
                        }
                        MathExprView(
                            expr = expr.right,
                            fontSize = fontSize,
                            color = color,
                            parentPrec = 2,
                            depth = depth + 1
                        )
                    }
                }
                '+' -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        MathExprView(expr.left, fontSize, color, parentPrec = 1, depth = depth + 1)
                        MathSymbol(" + ", fontSize, color)
                        MathExprView(expr.right, fontSize, color, parentPrec = 1, depth = depth + 1)
                    }
                }
                '-' -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        MathExprView(expr.left, fontSize, color, parentPrec = 1, depth = depth + 1)
                        MathSymbol(" − ", fontSize, color)
                        MathExprView(expr.right, fontSize, color, parentPrec = 2, depth = depth + 1)
                    }
                }
                else -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        MathExprView(expr.left, fontSize, color, parentPrec = 0, depth = depth + 1)
                        MathSymbol(" ${expr.op} ", fontSize, color)
                        MathExprView(expr.right, fontSize, color, parentPrec = 0, depth = depth + 1)
                    }
                }
            }
        }
    }
}

@Composable
private fun PowerView(
    base: Expr,
    exponent: Expr,
    fontSize: TextUnit,
    color: Color,
    depth: Int
) {
    val supSize = (fontSize.value * 0.70f).coerceAtLeast(10f).sp
    val lift = (fontSize.value * 0.36f).coerceAtLeast(4f).dp
    Row(verticalAlignment = Alignment.CenterVertically) {
        MathExprView(
            expr = base,
            fontSize = fontSize,
            color = color,
            parentPrec = 5,
            depth = depth
        )
        Box(
            modifier = Modifier
                .padding(start = 1.dp, end = 1.dp)
                .offset(y = -lift)
        ) {
            MathExprView(
                expr = exponent,
                fontSize = supSize,
                color = color,
                parentPrec = 0,
                depth = depth
            )
        }
    }
}

@Composable
private fun RadicalView(
    indexText: String?,
    arg: Expr,
    fontSize: TextUnit,
    color: Color,
    depth: Int
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        if (indexText != null) {
            Text(
                text = indexText,
                fontFamily = FontFamily.Serif,
                fontSize = (fontSize.value * 0.58f).coerceAtLeast(9f).sp,
                color = color,
                modifier = Modifier.offset(y = (-5).dp, x = 2.dp)
            )
        }
        Text(
            text = "√",
            fontFamily = FontFamily.Serif,
            fontWeight = FontWeight.Light,
            fontSize = (fontSize.value * 1.15f).sp,
            color = color
        )
        Column(modifier = Modifier.width(IntrinsicSize.Max)) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.2.dp)
                    .background(color)
            )
            Box(modifier = Modifier.padding(horizontal = 3.dp, vertical = 1.dp)) {
                MathExprView(
                    expr = arg,
                    fontSize = fontSize,
                    color = color,
                    parentPrec = 0,
                    depth = depth
                )
            }
        }
    }
}

@Composable
private fun MathSymbol(text: String, fontSize: TextUnit, color: Color) {
    Text(
        text = text,
        fontFamily = FontFamily.Serif,
        fontSize = fontSize,
        color = color,
        maxLines = 1
    )
}

private fun exprPrec(expr: Expr): Int {
    return when (expr) {
        is Expr.BinOp -> when (expr.op) {
            '+', '-' -> 1
            '*', '/' -> 2
            '^' -> 4
            else -> 0
        }
        is Expr.Neg -> 3
        else -> 10
    }
}

private fun shouldWrapInParens(expr: Expr, parentPrec: Int): Boolean {
    if (parentPrec <= 0) return false
    if (expr is Expr.BinOp && expr.op == '/' && parentPrec <= 2) return false
    return exprPrec(expr) < parentPrec
}

private fun canUseImplicitMul(left: Expr, right: Expr): Boolean {
    if (right is Expr.Num) return false
    if (left is Expr.BinOp && left.op == '/') return false
    if (right is Expr.BinOp && right.op == '/') return false
    return left is Expr.Num || left is Expr.Var || left is Expr.Const || left is Expr.BinOp
}

private fun formatPrettyNumber(value: Double): String {
    val compact = formatCompact(value, 6)
    return compact.replace("-", "−")
}
