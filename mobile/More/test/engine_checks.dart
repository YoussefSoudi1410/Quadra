// Checks shared by `flutter test` (test/engine_test.dart) and the plain-Dart
// runner (tool/verify.dart). The golden cases were produced by the Python
// engine (tool/gen_golden.py): the Dart engine must give the same results.
import 'dart:convert';

import 'package:numerical_solver/engine/format.dart';
import 'package:numerical_solver/engine/solver_service.dart';

class GoldenCase {
  GoldenCase(this.name, this.method, this.inputs, this.expected);
  final String name;
  final String method;
  final Map<String, Object?> inputs;
  final Map<String, Object?> expected;
}

List<GoldenCase> loadGolden(String jsonText) {
  final list = (jsonDecode(jsonText) as List).cast<Map<String, dynamic>>();
  return [
    for (var i = 0; i < list.length; i++)
      GoldenCase(
        '#$i ${list[i]['method']} ${jsonEncode(list[i]['inputs'])}',
        list[i]['method'] as String,
        (list[i]['inputs'] as Map).cast<String, Object?>(),
        (list[i]['expected'] as Map).cast<String, Object?>(),
      ),
  ];
}

bool _close(num a, num b) {
  final diff = (a - b).abs();
  return diff <= 1e-9 || diff <= 1e-7 * (a.abs() > b.abs() ? a.abs() : b.abs());
}

String _pythonText(String s) => s
    .replaceAll('float division by zero', 'division by zero')
    .replaceAll(
      RegExp(r'0\.0 cannot be raised to a negative power'),
      'division by zero',
    );

bool _same(Object? want, Object? got) {
  if (want is num && got is num) return _close(want, got);
  // the Dart engine writes (x + 1) where Python wrote (x - -1)
  if (want is String) return want.replaceAll('(x - -', '(x + ') == got;
  return want == got;
}

/// Returns a list of differences (empty when the Dart result matches Python).
List<String> compareWithPython(GoldenCase c) {
  final got = solve(c.method, c.inputs);
  final want = c.expected;
  final problems = <String>[];

  if (want['ok'] != got['ok']) {
    return ['ok: python ${want['ok']} vs dart ${got['ok']} (${got['error']})'];
  }
  if (want['ok'] == false) {
    final w = _pythonText(want['error'] as String);
    if (w != got['error']) {
      problems.add('error: python "$w" vs dart "${got['error']}"');
    }
    return problems;
  }

  for (final key in ['converged', 'headline', 'message', 'polynomial']) {
    if (want[key] != got[key]) {
      problems.add('$key: python "${want[key]}" vs dart "${got[key]}"');
    }
  }
  if (!_same(want['value'], got['value'])) {
    problems.add('value: python ${want['value']} vs dart ${got['value']}');
  }
  if (jsonEncode(want['columns']) != jsonEncode(got['columns'])) {
    problems.add(
      'columns: python ${want['columns']} vs dart ${got['columns']}',
    );
  }

  final wantSteps = (want['steps'] as List).cast<Map>();
  // the Dart engine returns the table as columns + rows
  final gotColumns = (got['columns'] as List).cast<String>();
  final gotSteps = [
    for (final row in (got['rows'] as List).cast<List>())
      {for (var i = 0; i < gotColumns.length; i++) gotColumns[i]: row[i]},
  ];
  if (wantSteps.length != gotSteps.length) {
    problems.add(
      'steps: python ${wantSteps.length} rows vs dart ${gotSteps.length}',
    );
    return problems;
  }
  for (var r = 0; r < wantSteps.length; r++) {
    final w = wantSteps[r], g = gotSteps[r];
    if (jsonEncode(w.keys.toList()) != jsonEncode(g.keys.toList())) {
      problems.add('row $r keys: ${w.keys} vs ${g.keys}');
      break;
    }
    for (final k in w.keys) {
      if (!_same(w[k], g[k])) {
        problems.add('row $r "$k": python ${w[k]} vs dart ${g[k]}');
      }
    }
  }
  return problems.take(8).toList();
}

/// Format helpers must behave like Python's.
List<String> formatChecks() {
  final cases = <String, String>{
    fmtG(0.1): '0.1',
    fmtG(1234567.0): '1.23457e+06',
    fmtG(0.0001234): '0.0001234',
    fmtG(0.00001234): '1.234e-05',
    fmtG(100000.0): '100000',
    fmtG(2.5): '2.5',
    fmtG(3.14159265, 4): '3.142',
    fmtG(1e12, 1): '1e+12',
    fmtF(1.5213804, 6): '1.521380',
    fmtE(1.26e-6, 3): '1.260e-06',
    fmtE(12345.678, 3): '1.235e+04',
  };
  return [
    for (final e in cases.entries)
      if (e.key != e.value) 'format: got "${e.key}" want "${e.value}"',
  ];
}
