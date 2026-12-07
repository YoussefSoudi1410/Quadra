import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'plot_view.dart';
import 'steps_table.dart';

/// Shows what `solve()` returned: headline, message, plot and the steps table.
class ResultView extends StatelessWidget {
  const ResultView({super.key, required this.result});

  final Map<String, Object?> result;

  /// The steps as CSV text, ready to paste into a spreadsheet.
  static String _csv(List<String> columns, List<Object?> rows) {
    String field(Object? v) {
      if (v == null) return '';
      final text = v is double ? v.toString() : '$v';
      return text.contains(RegExp('[",\\n]'))
          ? '"${text.replaceAll('"', '""')}"'
          : text;
    }

    final out = StringBuffer(columns.map(field).join(','));
    for (final r in rows) {
      out
        ..writeln()
        ..write((r as List).map(field).join(','));
    }
    return out.toString();
  }

  static Future<void> _copyCsv(
    BuildContext context,
    List<String> columns,
    List<Object?> rows,
  ) async {
    final messenger = ScaffoldMessenger.of(context);
    await Clipboard.setData(ClipboardData(text: _csv(columns, rows)));
    messenger.showSnackBar(
      SnackBar(content: Text('Copied ${rows.length} rows as CSV')),
    );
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
    final plot = result['plot'];
    final columns = ((result['columns'] as List?) ?? const [])
        .map((e) => '$e')
        .toList();
    final rows = (result['rows'] as List?) ?? const <Object?>[];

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
        if (rows.isNotEmpty) ...[
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Steps (${rows.length})',
                          style: text.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      TextButton.icon(
                        onPressed: () => _copyCsv(context, columns, rows),
                        icon: const Icon(Icons.copy, size: 18),
                        label: const Text('Copy CSV'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  StepsTable(columns: columns, rows: rows),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}
