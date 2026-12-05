// Plain-Dart runner for the engine checks (no Flutter needed):
//   dart run tool/verify.dart
import 'dart:io';

import '../test/engine_checks.dart';

void main() {
  var failed = 0;
  for (final p in formatChecks()) {
    failed++;
    stdout.writeln('FAIL  $p');
  }
  final cases = loadGolden(File('test/golden_cases.json').readAsStringSync());
  for (final c in cases) {
    final problems = compareWithPython(c);
    if (problems.isEmpty) {
      stdout.writeln('ok    ${c.name}');
    } else {
      failed++;
      stdout.writeln('FAIL  ${c.name}');
      for (final p in problems) {
        stdout.writeln('        $p');
      }
    }
  }
  stdout.writeln(
    '\n${cases.length - failed} of ${cases.length} golden cases match Python',
  );
  exit(failed == 0 ? 0 : 1);
}
