package com.quadra.numerical.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Column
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
import androidx.compose.runtime.Composable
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

@Composable
fun IterationTable(
    columns: List<TableColumn>,
    rows: List<Map<String, Any?>>,
    precisionDigits: Int,
    modifier: Modifier = Modifier
) {
    val allColumns = if (rows.isNotEmpty() && columns.any { it.key == "f[x]" }) {
        val extraKeys = rows.first().keys.filter { k -> k.startsWith("order ") }
        columns + extraKeys.map { k -> TableColumn(k, k.replace("order ", "Δ"), ColumnFormat.NUMBER) }
    } else {
        columns
    }

    val scroll = rememberScrollState()
    val shownRows = rows.take(200)

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(modifier = Modifier.horizontalScroll(scroll)) {
            Row(
                modifier = Modifier
                    .background(MaterialTheme.colorScheme.surfaceVariant)
                    .padding(vertical = 10.dp, horizontal = 8.dp)
            ) {
                allColumns.forEach { col ->
                    val width = if (col.format == ColumnFormat.TEXT && col.key == "L_i(x)") 210.dp
                    else if (col.format == ColumnFormat.INT) 52.dp
                    else 106.dp
                    Text(
                        text = col.label,
                        modifier = Modifier.width(width).padding(horizontal = 6.dp),
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = if (col.format == ColumnFormat.TEXT) TextAlign.Start else TextAlign.End,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outline)

            shownRows.forEachIndexed { idx, row ->
                val bg = if (idx % 2 == 1) {
                    MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f)
                } else {
                    MaterialTheme.colorScheme.surface
                }
                Row(
                    modifier = Modifier
                        .background(bg)
                        .padding(vertical = 8.dp, horizontal = 8.dp)
                ) {
                    allColumns.forEach { col ->
                        val width = if (col.format == ColumnFormat.TEXT && col.key == "L_i(x)") 210.dp
                        else if (col.format == ColumnFormat.INT) 52.dp
                        else 106.dp
                        val cellText = formatCell(row[col.key], col.format, precisionDigits)
                        Text(
                            text = cellText,
                            modifier = Modifier.width(width).padding(horizontal = 6.dp),
                            fontFamily = if (col.format == ColumnFormat.TEXT && col.key == "L_i(x)") FontFamily.Monospace else FontFamily.Monospace,
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            textAlign = if (col.format == ColumnFormat.TEXT) TextAlign.Start else TextAlign.End,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                if (idx < shownRows.lastIndex) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
            }

            if (rows.size > shownRows.size) {
                Text(
                    text = "Showing first ${shownRows.size} of ${rows.size} rows",
                    modifier = Modifier.padding(10.dp),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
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
