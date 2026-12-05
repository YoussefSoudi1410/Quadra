import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import 'engine_checks.dart';

void main() {
  test('number formatting matches Python', () {
    expect(formatChecks(), isEmpty);
  });

  group('Dart engine gives the same results as the Python engine', () {
    final cases = loadGolden(File('test/golden_cases.json').readAsStringSync());
    for (final c in cases) {
      test(c.name, () => expect(compareWithPython(c), isEmpty));
    }
  });
}
