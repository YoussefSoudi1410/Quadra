package com.quadra.numerical.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.quadra.numerical.data.HistoryEntry
import com.quadra.numerical.data.QuadraSettings
import com.quadra.numerical.engine.MethodCategory
import com.quadra.numerical.engine.MethodId
import com.quadra.numerical.engine.MethodRegistry
import com.quadra.numerical.engine.SolverAdapter
import com.quadra.numerical.engine.XYPointInput
import com.quadra.numerical.engine.core.MathParser
import com.quadra.numerical.engine.core.SolverResult
import com.quadra.numerical.engine.core.formatFixed
import com.quadra.numerical.ui.components.FormulaCard
import com.quadra.numerical.ui.components.InteractiveGraph
import com.quadra.numerical.ui.components.IterationTable
import com.quadra.numerical.ui.theme.QuadraAmber
import com.quadra.numerical.ui.theme.QuadraEmerald
import com.quadra.numerical.ui.theme.QuadraRose
import java.util.UUID

@Composable
fun SolverScreen(
    methodId: MethodId,
    initialParams: Map<String, String>?,
    initialPoints: List<XYPointInput>?,
    settings: QuadraSettings,
    onChangeMethod: (MethodId) -> Unit,
    onSaveHistory: (HistoryEntry) -> Unit
) {
    val context = LocalContext.current
    val def = MethodRegistry.get(methodId)

    var params by remember(methodId, initialParams) {
        mutableStateOf(
            if (initialParams != null && initialParams.isNotEmpty()) {
                initialParams
            } else {
                def.defaultParams.toMutableMap().apply {
                    if (containsKey("tol")) put("tol", settings.defaultTolerance)
                    if (containsKey("maxIter")) put("maxIter", settings.defaultMaxIterations)
                }
            }
        )
    }
    var points by remember(methodId, initialPoints) {
        mutableStateOf(
            if (initialPoints != null && initialPoints.isNotEmpty()) initialPoints else def.defaultPoints
        )
    }
    var result by remember(methodId) { mutableStateOf<SolverResult?>(null) }
    var errorMessage by remember(methodId) { mutableStateOf<String?>(null) }

    fun executeSolve(recordHistory: Boolean) {
        errorMessage = null
        try {
            val solved = SolverAdapter.run(methodId, params, points)
            result = solved
            if (recordHistory) {
                val label = when (def.category) {
                    MethodCategory.INTERPOLATION -> "${points.size} pts" +
                        (params["xEval"]?.takeIf { it.isNotBlank() }?.let { " @ x=$it" } ?: "")
                    MethodCategory.ODE -> "y' = ${params["expr"].orEmpty()}"
                    else -> params["expr"].orEmpty()
                }
                val resText = solved.value?.let { formatFixed(it, settings.precisionDigits) } ?: "Polynomial"
                onSaveHistory(
                    HistoryEntry(
                        id = UUID.randomUUID().toString(),
                        methodId = methodId,
                        expressionLabel = label,
                        resultText = resText,
                        message = solved.message,
                        converged = solved.converged,
                        timestamp = System.currentTimeMillis(),
                        params = params.toMap(),
                        points = points.toList()
                    )
                )
            }
        } catch (e: Exception) {
            result = null
            errorMessage = e.message ?: "Calculation failed"
        }
    }

    // Automatically run initial preview when opening a method
    LaunchedEffect(methodId, initialParams, initialPoints) {
        executeSolve(recordHistory = false)
    }

    val integrationBounds: Pair<Double, Double>? = remember(def.category, params) {
        if (def.category == MethodCategory.INTEGRATION) {
            runCatching {
                MathParser.parseNumber(params["a"].orEmpty()) to MathParser.parseNumber(params["b"].orEmpty())
            }.getOrNull()
        } else null
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Quick method switcher row within same category
        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MethodRegistry.byCategory(def.category).forEach { sibling ->
                    FilterChip(
                        selected = sibling.id == methodId,
                        onClick = { onChangeMethod(sibling.id) },
                        label = { Text(sibling.shortName) }
                    )
                }
            }
        }

        item {
            Column {
                Text(def.name, style = MaterialTheme.typography.headlineSmall)
                Text(
                    text = def.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
        }

        item {
            FormulaCard(label = "Governing Formula", formula = def.formula, subtitle = def.convergence)
        }

        // Presets
        if (def.presets.isNotEmpty()) {
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    def.presets.forEach { preset ->
                        OutlinedButton(
                            onClick = {
                                params = preset.params
                                if (preset.points.isNotEmpty()) points = preset.points
                                errorMessage = null
                            },
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Text(preset.label, style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            }
        }

        // Dynamic Inputs Card
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    when (def.category) {
                        MethodCategory.ROOT_FINDING -> {
                            val fnLabel = if (methodId == MethodId.FIXED_POINT) "g(x) — rearranged x = g(x)" else "Function f(x)"
                            OutlinedTextField(
                                value = params["expr"].orEmpty(),
                                onValueChange = { params = params + ("expr" to it) },
                                label = { Text(fnLabel) },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                when (methodId) {
                                    MethodId.BISECTION -> {
                                        ParamField("a (lower)", params["a"].orEmpty(), Modifier.weight(1f)) {
                                            params = params + ("a" to it)
                                        }
                                        ParamField("b (upper)", params["b"].orEmpty(), Modifier.weight(1f)) {
                                            params = params + ("b" to it)
                                        }
                                    }
                                    MethodId.SECANT -> {
                                        ParamField("x₀", params["x0"].orEmpty(), Modifier.weight(1f)) {
                                            params = params + ("x0" to it)
                                        }
                                        ParamField("x₁", params["x1"].orEmpty(), Modifier.weight(1f)) {
                                            params = params + ("x1" to it)
                                        }
                                    }
                                    else -> {
                                        ParamField("Initial guess x₀", params["x0"].orEmpty(), Modifier.fillMaxWidth()) {
                                            params = params + ("x0" to it)
                                        }
                                    }
                                }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                ParamField("Tolerance", params["tol"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("tol" to it)
                                }
                                ParamField("Max Iterations", params["maxIter"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("maxIter" to it)
                                }
                            }
                        }

                        MethodCategory.INTEGRATION -> {
                            OutlinedTextField(
                                value = params["expr"].orEmpty(),
                                onValueChange = { params = params + ("expr" to it) },
                                label = { Text("Integrand f(x)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ParamField("a", params["a"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("a" to it)
                                }
                                ParamField("b", params["b"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("b" to it)
                                }
                                ParamField("n", params["n"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("n" to it)
                                }
                            }
                        }

                        MethodCategory.INTERPOLATION -> {
                            Text("Data Points (xᵢ, yᵢ)", style = MaterialTheme.typography.labelMedium)
                            points.forEachIndexed { idx, pt ->
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    ParamField("x$idx", pt.x, Modifier.weight(1f)) { nx ->
                                        points = points.toMutableList().apply { set(idx, pt.copy(x = nx)) }
                                    }
                                    ParamField("y$idx", pt.y, Modifier.weight(1f)) { ny ->
                                        points = points.toMutableList().apply { set(idx, pt.copy(y = ny)) }
                                    }
                                    IconButton(
                                        onClick = {
                                            if (points.size > 2) {
                                                points = points.toMutableList().apply { removeAt(idx) }
                                            }
                                        },
                                        enabled = points.size > 2
                                    ) {
                                        Icon(Icons.Default.Delete, contentDescription = "Remove point")
                                    }
                                }
                            }
                            OutlinedButton(
                                onClick = { points = points + XYPointInput("", "") },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Icon(Icons.Default.Add, contentDescription = null)
                                Spacer(Modifier.width(6.dp))
                                Text("Add Point")
                            }
                            ParamField("Evaluate at x_eval (optional)", params["xEval"].orEmpty(), Modifier.fillMaxWidth()) {
                                params = params + ("xEval" to it)
                            }
                        }

                        MethodCategory.ODE -> {
                            OutlinedTextField(
                                value = params["expr"].orEmpty(),
                                onValueChange = { params = params + ("expr" to it) },
                                label = { Text("Slope function f(x, y) for y′ = f(x, y)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                ParamField("x₀", params["x0"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("x0" to it)
                                }
                                ParamField("y₀", params["y0"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("y0" to it)
                                }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                ParamField("Step h", params["h"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("h" to it)
                                }
                                ParamField("x_end", params["xEnd"].orEmpty(), Modifier.weight(1f)) {
                                    params = params + ("xEnd" to it)
                                }
                            }
                            OutlinedTextField(
                                value = params["exactExpr"].orEmpty(),
                                onValueChange = { params = params + ("exactExpr" to it) },
                                label = { Text("Exact solution y(x) (optional)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { executeSolve(recordHistory = true) },
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text("Solve & Save")
                        }
                        if (result != null) {
                            OutlinedButton(
                                onClick = {
                                    val r = result!!
                                    val report = buildString {
                                        appendLine("QUADRA — ${def.name}")
                                        appendLine("Formula: ${def.formula}")
                                        r.value?.let { appendLine("Result: ${formatFixed(it, settings.precisionDigits)}") }
                                        r.extra.derivativeText?.let { appendLine("Symbolic Derivative: $it") }
                                        r.extra.polynomial?.let { appendLine("Polynomial: P(x) = $it") }
                                        appendLine("Status: ${r.message}")
                                        appendLine("Iterations/Steps: ${r.steps.size}")
                                    }
                                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                        type = "text/plain"
                                        putExtra(Intent.EXTRA_SUBJECT, "QUADRA Report: ${def.shortName}")
                                        putExtra(Intent.EXTRA_TEXT, report)
                                    }
                                    context.startActivity(Intent.createChooser(shareIntent, "Share QUADRA Report"))
                                },
                                modifier = Modifier.height(48.dp),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(Icons.Default.Share, contentDescription = "Share report")
                            }
                        }
                    }
                }
            }
        }

        // Error card
        if (errorMessage != null) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = QuadraRose.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, QuadraRose.copy(alpha = 0.5f))
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.ErrorOutline, contentDescription = null, tint = QuadraRose)
                        Spacer(Modifier.width(10.dp))
                        Text(errorMessage!!, color = MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }

        // Result card
        val res = result
        if (res != null) {
            item {
                val accent = if (res.converged) QuadraEmerald else QuadraAmber
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = accent.copy(alpha = 0.10f),
                    border = BorderStroke(1.dp, accent.copy(alpha = 0.5f))
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                if (res.converged) Icons.Default.CheckCircle else Icons.Default.ErrorOutline,
                                contentDescription = null,
                                tint = accent
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = if (res.converged) "Calculated Result" else "Did Not Converge",
                                style = MaterialTheme.typography.labelMedium,
                                color = accent
                            )
                        }
                        Text(
                            text = res.value?.let { formatFixed(it, settings.precisionDigits) }
                                ?: res.extra.polynomial?.let { "P(x) = $it" }
                                ?: "Done",
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 22.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                        Text(
                            text = res.message,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                        res.extra.derivativeText?.let { deriv ->
                            Text(
                                text = if (methodId == MethodId.FIXED_POINT) "g′(x) = $deriv" else "f′(x) = $deriv",
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.sp,
                                color = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(top = 8.dp)
                            )
                        }
                        res.extra.polynomial?.let { poly ->
                            Text(
                                text = "Expanded P(x) = $poly",
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.sp,
                                color = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(top = 8.dp)
                            )
                        }
                    }
                }
            }

            // Interactive Canvas Graph
            item {
                Text("Interactive Plot", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(6.dp))
                InteractiveGraph(
                    methodId = methodId,
                    category = def.category,
                    result = res,
                    integrationBounds = integrationBounds
                )
            }

            // Step/Iteration Table
            if (res.steps.isNotEmpty()) {
                item {
                    Text(
                        text = "Step Table (${res.steps.size} rows)",
                        style = MaterialTheme.typography.titleMedium
                    )
                    Spacer(Modifier.height(6.dp))
                    IterationTable(
                        columns = def.columns,
                        rows = res.steps,
                        precisionDigits = settings.precisionDigits
                    )
                }
            }
        }

        item { Spacer(Modifier.height(16.dp)) }
    }
}

@Composable
private fun ParamField(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    onValueChange: (String) -> Unit
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, maxLines = 1) },
        modifier = modifier,
        singleLine = true,
        shape = RoundedCornerShape(10.dp)
    )
}
