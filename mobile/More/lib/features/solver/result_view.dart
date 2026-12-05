import 'package:flutter/material.dart';

import '../../engine/format.dart';
import 'plot_view.dart';

/// Shows what `solve()` returned: headline, message, plot and the steps table.
class ResultView extends StatelessWidget {
  const ResultView({super.key, required this.result});

  final Map<String, Object?> result;

  static const _maxRows = 200;

  static String _cell(Object? v) {
    if (v == null) return '—';
    if (v is double) return fmtG(v, 8);
    return '$v';
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;

    if (result['ok'] != true) {
      return Card(
        color: scheme.errorContainer,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.error_outline, color: scheme.onErrorContainer),
              const SizedBox(width: 12),
              Expanded(
                child: SelectableText(
                  '${result['error']}',
                  style: TextStyle(color: scheme.onErrorContainer),
                ),
              ),
            ],
          ),
        ),
      );
    }

    final headline = result['headline'] as String?;
    final converged = result['converged'] == true;
    final message = (result['message'] as String?) ?? '';
    final polynomial = result['polynomial'] as String?;
    final plot = result['plot'] as Map<String, Object?>?;
    final columns = ((result['columns'] as List?) ?? const []).cast<String>();
    final steps = ((result['steps'] as List?) ?? const [])
        .cast<Map<String, Object?>>();
    final shown = steps.take(_maxRows).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      converged
                          ? Icons.check_circle_outline
                          : Icons.warning_amber_rounded,
                      color: converged ? Colors.green : Colors.orange,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: SelectableText(
                        headline ?? 'No result',
                        style: text.headlineSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                if (message.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  SelectableText(message),
                ],
                if (polynomial != null) ...[
                  const SizedBox(height: 14),
                  Text(
                    'P(x) =',
                    style: text.titleSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  SelectableText(
                    polynomial,
                    style: const TextStyle(fontSize: 16),
                  ),
                ],
              ],
            ),
          ),
        ),
        if (plot != null) ...[
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: PlotView(plot: plot),
            ),
          ),
        ],
        if (steps.isNotEmpty) ...[
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Steps (${steps.length})',
                    style: text.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 8),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: DataTable(
                      columnSpacing: 20,
                      columns: [
                        for (final c in columns)
                          DataColumn(
                            label: Text(
                              c,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                      ],
                      rows: [
                        for (final s in shown)
                          DataRow(
                            cells: [
                              for (final c in columns)
                                DataCell(Text(_cell(s[c]))),
                            ],
                          ),
                      ],
                    ),
                  ),
                  if (steps.length > _maxRows)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        'Showing the first $_maxRows of ${steps.length} rows.',
                        style: text.bodySmall,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}
