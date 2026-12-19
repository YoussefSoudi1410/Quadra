package com.quadra.numerical.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.quadra.numerical.engine.ColumnFormat
import com.quadra.numerical.engine.TableColumn
import com.quadra.numerical.engine.core.formatFixed
import com.quadra.numerical.engine.core.formatSci

private const val INITIAL_VISIBLE_ROWS = 30
private const val MAX_RENDERED_ROWS = 200

@Composable
fun IterationTable(
    columns: List<TableColumn>,
    rows: List<Map<String, Any?>>,
    precisionDigits: Int,
    modifier: Modifier = Modifier
) {
    var expanded by remember(rows) { mutableStateOf(false) }

    val allColumns = remember(columns, rows) {
        if (rows.isNotEmpty() && columns.any { it.key == "f[x]" }) {
            val extraKeys = rows.first().keys.filter { k -> k.startsWith("order ") }
            columns + extraKeys.map { k -> TableColumn(k, k.replace("order ", "Δ"), ColumnFormat.NUMBER) }
        } else {
            columns
        }
    }

    val colWidths = remember(allColumns) {
        allColumns.map { col ->
            if (col.format == ColumnFormat.TEXT && col.key == "L_i(x)") 210.dp
            else if (col.format == ColumnFormat.INT) 52.dp
            else 106.dp
        }
    }

    val maxRows = remember(rows) { rows.take(MAX_RENDERED_ROWS) }
    val visibleRows = remember(maxRows, expanded) {
        if (expanded || maxRows.size <= INITIAL_VISIBLE_ROWS) maxRows
        else maxRows.take(INITIAL_VISIBLE_ROWS)
    }

    // Cache formatted cell text so recompositions never re-format numbers
    val formattedMatrix = remember(visibleRows, allColumns, precisionDigits) {
        Array(visibleRows.size) { rowIdx ->
            val row = visibleRows[rowIdx]
            Array(allColumns.size) { colIdx ->
                val col = allColumns[colIdx]
                formatCell(row[col.key], col.format, precisionDigits)
            }
        }
    }

    val scroll = rememberScrollState()
    val headerBg = MaterialTheme.colorScheme.surfaceVariant
    val oddRowBg = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f)
    val evenRowBg = MaterialTheme.colorScheme.surface
    val outlineColor = MaterialTheme.colorScheme.outline
    val dividerColor = MaterialTheme.colorScheme.outlineVariant
    val headerTextColor = MaterialTheme.colorScheme.onSurfaceVariant
    val cellTextColor = MaterialTheme.colorScheme.onSurface

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = evenRowBg,
        border = BorderStroke(1.dp, outlineColor)
    ) {
        Column {
            Column(modifier = Modifier.horizontalScroll(scroll)) {
                Row(
                    modifier = Modifier
                        .background(headerBg)
                        .padding(vertical = 10.dp, horizontal = 8.dp)
                ) {
                    for (cIdx in allColumns.indices) {
                        val col = allColumns[cIdx]
                        Text(
                            text = col.label,
                            modifier = Modifier.width(colWidths[cIdx]).padding(horizontal = 6.dp),
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = headerTextColor,
                            textAlign = if (col.format == ColumnFormat.TEXT) TextAlign.Start else TextAlign.End,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                HorizontalDivider(color = outlineColor)

                for (rIdx in formattedMatrix.indices) {
                    val cells = formattedMatrix[rIdx]
                    Row(
                        modifier = Modifier
                            .background(if (rIdx % 2 == 1) oddRowBg else evenRowBg)
                            .padding(vertical = 8.dp, horizontal = 8.dp)
                    ) {
                        for (cIdx in allColumns.indices) {
                            val col = allColumns[cIdx]
                            Text(
                                text = cells[cIdx],
                                modifier = Modifier.width(colWidths[cIdx]).padding(horizontal = 6.dp),
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.sp,
                                color = cellTextColor,
                                textAlign = if (col.format == ColumnFormat.TEXT) TextAlign.Start else TextAlign.End,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                    if (rIdx < formattedMatrix.lastIndex) {
                        HorizontalDivider(color = dividerColor)
                    }
                }
            }

            if (maxRows.size > INITIAL_VISIBLE_ROWS) {
                HorizontalDivider(color = dividerColor)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (rows.size > MAX_RENDERED_ROWS && expanded) {
                            "Showing first $MAX_RENDERED_ROWS of ${rows.size} rows"
                        } else {
                            "Showing ${visibleRows.size} of ${rows.size} rows"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = headerTextColor,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(
                        onClick = { expanded = !expanded },
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = if (expanded) "Show less" else "Show more",
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                }
            }
        }
    }
}

private fun formatCell(value: Any?, format: ColumnFormat, decimals: Int): String {
    if (value == null) return "—"
    return when (format) {
        ColumnFormat.INT -> when (value) {
            is Number -> value.toInt().toString()
            else -> value.toString()
        }
        ColumnFormat.NUMBER -> when (value) {
            is Number -> formatFixed(value.toDouble(), decimals)
            else -> value.toString()
        }
        ColumnFormat.SCIENTIFIC -> when (value) {
            is Number -> formatSci(value.toDouble(), 3)
            else -> value.toString()
        }
        ColumnFormat.TEXT -> value.toString()
    }
}
