import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../engine/format.dart';

/// The steps table. Rows are built lazily while scrolling, so even a run with
/// 100 000 rows stays smooth. Scroll sideways for wide tables.
class StepsTable extends StatefulWidget {
  const StepsTable({super.key, required this.columns, required this.rows});

  final List<String> columns;

  /// Each row is a list with one value per column.
  final List<Object?> rows;

  static String cell(Object? v) {
    if (v == null) return '—';
    if (v is double) return fmtG(v, 8);
    return '$v';
  }

  @override
  State<StepsTable> createState() => _StepsTableState();
}

class _StepsTableState extends State<StepsTable> {
  static const _rowHeight = 36.0;
  static const _maxBodyHeight = 360.0;

  final _vertical = ScrollController();
  late List<double> _widths;

  @override
  void initState() {
    super.initState();
    _widths = _measure();
  }

  @override
  void didUpdateWidget(StepsTable old) {
    super.didUpdateWidget(old);
    if (!identical(old.rows, widget.rows) ||
        !identical(old.columns, widget.columns)) {
      _widths = _measure();
    }
  }

  @override
  void dispose() {
    _vertical.dispose();
    super.dispose();
  }

  /// Column widths from the header and a sample of the first and last rows.
  List<double> _measure() {
    final rows = widget.rows;
    final sample = rows.length <= 60
        ? rows
        : [...rows.take(30), ...rows.skip(rows.length - 30)];
    return [
      for (var c = 0; c < widget.columns.length; c++)
        () {
          var longest = widget.columns[c].length;
          for (final r in sample) {
            final len = StepsTable.cell((r as List)[c]).length;
            if (len > longest) longest = len;
          }
          return math.min(260.0, math.max(64.0, longest * 8.0 + 28));
        }(),
    ];
  }

  Widget _row(
    BuildContext context,
    List<String> cells, {
    required bool header,
    required int index,
  }) {
    final scheme = Theme.of(context).colorScheme;
    final Color? color = header
        ? scheme.surfaceContainerHighest
        : (index.isOdd ? scheme.surfaceContainerLow : null);
    return Container(
      height: _rowHeight,
      color: color,
      child: Row(
        children: [
          for (var c = 0; c < cells.length; c++)
            SizedBox(
              width: _widths[c],
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    cells[c],
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: header
                        ? const TextStyle(fontWeight: FontWeight.w700)
                        : null,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final columns = widget.columns;
    final rows = widget.rows;
    final total = _widths.fold<double>(0, (a, b) => a + b);
    final bodyHeight = math.min(rows.length * _rowHeight, _maxBodyHeight);

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: SizedBox(
        width: total,
        child: Column(
          children: [
            _row(context, columns, header: true, index: -1),
            SizedBox(
              height: bodyHeight,
              child: Scrollbar(
                controller: _vertical,
                child: ListView.builder(
                  controller: _vertical,
                  itemExtent: _rowHeight,
                  itemCount: rows.length,
                  itemBuilder: (context, i) {
                    final row = rows[i] as List;
                    return _row(
                      context,
                      [
                        for (var c = 0; c < columns.length; c++)
                          StepsTable.cell(row[c]),
                      ],
                      header: false,
                      index: i,
                    );
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
