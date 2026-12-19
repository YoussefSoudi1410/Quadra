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
import androidx.compose.foundation.layout.size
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
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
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
import com.quadra.numerical.ui.components.MathExprView
import com.quadra.numerical.ui.components.MathPreviewCard
import com.quadra.numerical.ui.theme.QuadraAmber
import com.quadra.numerical.ui.theme.QuadraEmerald
import com.quadra.numerical.ui.theme.QuadraRose
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

private val VARS_X = setOf("x")
private val VARS_XY = setOf("x", "y")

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
    val scope = rememberCoroutineScope()
    val def = remember(methodId) { MethodRegistry.get(methodId) }
    val siblings = remember(def.category) { MethodRegistry.byCategory(def.category) }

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
    var solvedBounds by remember(methodId) { mutableStateOf<Pair<Double, Double>?>(null) }
    var errorMessage by remember(methodId) { mutableStateOf<String?>(null) }
    var isSolving by remember(methodId) { mutableStateOf(false) }

    suspend fun runSolveAsync(
        snapshotParams: Map<String, String>,
        snapshotPoints: List<XYPointInput>,
        recordHistory: Boolean
    ) {
        isSolving = true
        errorMessage = null
        val outcome = withContext(Dispatchers.Default) {
            try {
                val solved = SolverAdapter.run(methodId, snapshotParams, snapshotPoints)
                val bounds = if (def.category == MethodCategory.INTEGRATION) {
                    try {
                        MathParser.parseNumber(snapshotParams["a"].orEmpty()) to
                            MathParser.parseNumber(snapshotParams["b"].orEmpty())
                    } catch (_: Exception) {
                        null
                    }
                } else {
                    null
                }
                Triple(solved, bounds, null as String?)
            } catch (e: Exception) {
                Triple(null as SolverResult?, null as Pair<Double, Double>?, e.message ?: "Calculation failed")
            }
        }
        val (solved, bounds, err) = outcome
        isSolving = false
        if (err != null) {
            result = null
            solvedBounds = null
            errorMessage = err
        } else if (solved != null) {
            result = solved
            solvedBounds = bounds
            if (recordHistory) {
                val label = when (def.category) {
                    MethodCategory.INTERPOLATION -> "${snapshotPoints.size} pts" +
                        (snapshotParams["xEval"]?.takeIf { it.isNotBlank() }?.let { " @ x=$it" } ?: "")
                    MethodCategory.ODE -> "y' = ${snapshotParams["expr"].orEmpty()}"
                    else -> snapshotParams["expr"].orEmpty()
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
                        params = snapshotParams.toMap(),
                        points = snapshotPoints.toList()
                    )
                )
            }
        }
    }

    // Automatically run initial preview off the main thread when opening a method
    LaunchedEffect(methodId, initialParams, initialPoints) {
        runSolveAsync(params, points, recordHistory = false)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Quick method switcher row within same category
        item(key = "switcher") {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                siblings.forEach { sibling ->
                    FilterChip(
                        selected = sibling.id == methodId,
                        onClick = { onChangeMethod(sibling.id) },
                        label = { Text(sibling.shortName) }
                    )
                }
            }
        }

        item(key = "header") {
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

        item(key = "formula") {
            FormulaCard(label = "Governing Formula", formula = def.formula, subtitle = def.convergence)
        }

        // Presets
        if (def.presets.isNotEmpty()) {
            item(key = "presets") {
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

        // Dynamic Inputs Card with Live Native Math Preview
        item(key = "inputs") {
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
                            val previewPrefix = if (methodId == MethodId.FIXED_POINT) "g(x)" else "f(x)"
                            val exprText = params["expr"].orEmpty()
                            OutlinedTextField(
                                value = exprText,
                                onValueChange = { params = params + ("expr" to it) },
                                label = { Text(fnLabel) },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            MathPreviewCard(
                                prefix = previewPrefix,
                                expression = exprText,
                                allowedVars = VARS_X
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
                            val exprText = params["expr"].orEmpty()
                            OutlinedTextField(
                                value = exprText,
                                onValueChange = { params = params + ("expr" to it) },
                                label = { Text("Integrand f(x)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            MathPreviewCard(
                                prefix = "f(x)",
                                expression = exprText,
                                allowedVars = VARS_X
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
                            val exprText = params["expr"].orEmpty()
                            OutlinedTextField(
                                value = exprText,
                                onValueChange = { params = params + ("expr" to it) },
                                label = { Text("Slope function f(x, y) for y′ = f(x, y)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            MathPreviewCard(
                                prefix = "y′",
                                expression = exprText,
                                allowedVars = VARS_XY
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
                            val exactText = params["exactExpr"].orEmpty()
                            OutlinedTextField(
                                value = exactText,
                                onValueChange = { params = params + ("exactExpr" to it) },
                                label = { Text("Exact solution y(x) (optional)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(10.dp)
                            )
                            if (exactText.isNotBlank()) {
                                MathPreviewCard(
                                    prefix = "y(x)",
                                    expression = exactText,
                                    allowedVars = VARS_X
                                )
                            }
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = {
                                val pSnap = params.toMap()
                                val ptsSnap = points.toList()
                                scope.launch { runSolveAsync(pSnap, ptsSnap, recordHistory = true) }
                            },
                            enabled = !isSolving,
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            if (isSolving) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = MaterialTheme.colorScheme.onPrimary
                                )
                                Spacer(Modifier.width(8.dp))
                                Text("Solving…")
                            } else {
                                Icon(Icons.Default.PlayArrow, contentDescription = null)
                                Spacer(Modifier.width(6.dp))
                                Text("Solve & Save")
                            }
                        }
                        val shareRes = result
                        if (shareRes != null) {
                            OutlinedButton(
                                onClick = {
                                    val report = buildString {
                                        appendLine("QUADRA — ${def.name}")
                                        appendLine("Formula: ${def.formula}")
                                        shareRes.value?.let { appendLine("Result: ${formatFixed(it, settings.precisionDigits)}") }
                                        shareRes.extra.derivativeText?.let { appendLine("Symbolic Derivative: $it") }
                                        shareRes.extra.polynomial?.let { appendLine("Polynomial: P(x) = $it") }
                                        appendLine("Status: ${shareRes.message}")
                                        appendLine("Iterations/Steps: ${shareRes.steps.size}")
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
            item(key = "error") {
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
            item(key = "result") {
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
                        val derivExpr = res.extra.derivativeExpr
                        val derivText = res.extra.derivativeText
                        if (derivExpr != null || derivText != null) {
                            val dLabel = if (methodId == MethodId.FIXED_POINT) "g′(x) = " else "f′(x) = "
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalScroll(rememberScrollState())
                                    .padding(top = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = dLabel,
                                    fontFamily = FontFamily.Serif,
                                    fontStyle = FontStyle.Italic,
                                    fontSize = 14.sp,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                if (derivExpr != null) {
                                    MathExprView(
                                        expr = derivExpr,
                                        fontSize = 14.sp,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                } else {
                                    Text(
                                        text = derivText.orEmpty(),
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 12.sp,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                }
                            }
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
            item(key = "graph") {
                Column {
                    Text("Interactive Plot", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    InteractiveGraph(
                        methodId = methodId,
                        category = def.category,
                        result = res,
                        integrationBounds = solvedBounds
                    )
                }
            }

            // Step/Iteration Table
            if (res.steps.isNotEmpty()) {
                item(key = "table") {
                    Column {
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
        }

        item(key = "bottom_spacer") { Spacer(Modifier.height(16.dp)) }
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
