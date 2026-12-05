import 'format.dart';
import 'result.dart';
import 'validators.dart';

typedef F = double Function(double);

/// Shared by the three composite rules: lists every node with its coefficient.
SolverResult _composite(
  F f,
  double a,
  double b,
  int n,
  int Function(int i, int n) coeffOf,
  double Function(double h) scale,
  String name,
) {
  final h = (b - a) / n;
  final steps = <Row>[];
  for (var i = 0; i <= n; i++) {
    final x = i == n ? b : a + i * h; // land exactly on b at the last node
    final fx = evaluate(f, x);
    final coeff = coeffOf(i, n);
    steps.add({'i': i, 'x': x, 'f(x)': fx, 'coeff': coeff, 'term': coeff * fx});
  }
  final value = scale(h) * fsum(steps.map((s) => s['term'] as double));
  return SolverResult(
    value,
    steps,
    true,
    '$name, n = $n intervals, h = ${fmtG(h)}',
  );
}

SolverResult trapezoidal(F f, double a, double b, double nIn) {
  final n = validateIntegrationInputs(a, b, nIn);
  return _composite(
    f,
    a,
    b,
    n,
    (i, n) => (i == 0 || i == n) ? 1 : 2,
    (h) => h / 2,
    'Trapezoidal rule',
  );
}

SolverResult simpson13(F f, double a, double b, double nIn) {
  final n = validateIntegrationInputs(a, b, nIn, multipleOf: 2);
  return _composite(
    f,
    a,
    b,
    n,
    (i, n) => (i == 0 || i == n) ? 1 : (i.isOdd ? 4 : 2),
    (h) => h / 3,
    'Simpson 1/3 rule',
  );
}

SolverResult simpson38(F f, double a, double b, double nIn) {
  final n = validateIntegrationInputs(a, b, nIn, multipleOf: 3);
  return _composite(
    f,
    a,
    b,
    n,
    (i, n) => (i == 0 || i == n) ? 1 : (i % 3 == 0 ? 2 : 3),
    (h) => 3 * h / 8,
    'Simpson 3/8 rule',
  );
}

/// even n -> "1/3"; odd multiple of 3 -> "3/8"; any other odd n -> both.
String chooseRule(int n) {
  if (n.isEven) return '1/3';
  if (n % 3 == 0) return '3/8';
  return '1/3 + 3/8';
}

List<Row> _tag(List<Row> steps, String rule, [int shift = 0]) => [
  for (final s in steps) {'rule': rule, ...s, 'i': (s['i'] as int) + shift},
];

/// Composite Simpson rule for any n >= 2 (picks 1/3, 3/8 or both).
SolverResult simpson(F f, double a, double b, double nIn) {
  final n = validateIntegrationInputs(a, b, nIn);
  if (n < 2) {
    throw ArgumentError(
      'Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)',
    );
  }
  final rule = chooseRule(n);
  final h = (b - a) / n;

  if (rule == '1/3') {
    final res = simpson13(f, a, b, n.toDouble());
    res.steps = _tag(res.steps, '1/3');
    res.extra = {
      'rule': rule,
      'parts': [
        {'rule': '1/3', 'from': a, 'to': b, 'n': n, 'value': res.value},
      ],
    };
    return res;
  }
  if (rule == '3/8') {
    final res = simpson38(f, a, b, n.toDouble());
    res.steps = _tag(res.steps, '3/8');
    res.extra = {
      'rule': rule,
      'parts': [
        {'rule': '3/8', 'from': a, 'to': b, 'n': n, 'value': res.value},
      ],
    };
    return res;
  }

  // mixed: 1/3 on [a, m] with n-3 intervals, 3/8 on [m, b] with 3 intervals
  final m = a + (n - 3) * h;
  final first = simpson13(f, a, m, (n - 3).toDouble());
  final last = simpson38(f, m, b, 3);
  final value = first.value! + last.value!;
  final steps = [
    ..._tag(first.steps, '1/3'),
    ..._tag(last.steps, '3/8', n - 3),
  ];
  final parts = [
    {'rule': '1/3', 'from': a, 'to': m, 'n': n - 3, 'value': first.value},
    {'rule': '3/8', 'from': m, 'to': b, 'n': 3, 'value': last.value},
  ];
  final message =
      'n = $n is odd and not a multiple of 3, so both rules are used:  '
      '1/3 on [${fmtG(a)}, ${fmtG(m)}] (${n - 3} intervals) = ${fmtF(first.value!, 8)}'
      '   +   3/8 on [${fmtG(m)}, ${fmtG(b)}] (3 intervals) = ${fmtF(last.value!, 8)}';
  return SolverResult(value, steps, true, message, {
    'rule': rule,
    'parts': parts,
  });
}

(bool, String) _verdict13(int n) {
  if (n.isEven) {
    return (
      true,
      'n = $n is even: Simpson 1/3 fits one parabola through every 2 intervals, '
          'so the $n intervals make ${n ~/ 2} parabola(s).',
    );
  }
  return (
    false,
    'n = $n is odd: Simpson 1/3 fits one parabola through every 2 intervals, '
        'so the intervals must come in pairs, and 1 interval would be left over.',
  );
}

(bool, String) _verdict38(int n) {
  if (n % 3 == 0) {
    return (
      true,
      'n = $n is a multiple of 3: Simpson 3/8 fits one cubic through every '
          '3 intervals, so the $n intervals make ${n ~/ 3} cubic(s).',
    );
  }
  if (n < 3) {
    return (
      false,
      'n = $n is smaller than 3: Simpson 3/8 needs at least 3 intervals.',
    );
  }
  final left = n % 3;
  return (
    false,
    'n = $n is not a multiple of 3 ($n = 3 × ${n ~/ 3} + $left): Simpson 3/8 fits '
        'one cubic through every 3 intervals, so $left interval(s) would be left over.',
  );
}

/// Solves with Simpson 1/3 and 3/8 and says why each one can or cannot be used.
SolverResult simpsonReport(F f, double a, double b, double nIn) {
  final n = validateIntegrationInputs(a, b, nIn);
  if (n < 2) {
    throw ArgumentError(
      'Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)',
    );
  }

  var steps = <Row>[];
  final verdicts = <Map<String, Object?>>[];
  final results = <String, double>{};
  final rules = [
    ('1/3', _verdict13(n), simpson13),
    ('3/8', _verdict38(n), simpson38),
  ];
  for (final (rule, (ok, why), solver) in rules) {
    double? value;
    if (ok) {
      final r = solver(f, a, b, n.toDouble());
      value = r.value;
      results[rule] = value!;
      steps = [...steps, ..._tag(r.steps, rule)];
    }
    verdicts.add({'rule': rule, 'applies': ok, 'reason': why, 'value': value});
  }

  final lines = <String>[];
  double value;
  List<Map<String, Object?>> parts;
  if (results.isNotEmpty) {
    final first = results.containsKey('1/3') ? '1/3' : '3/8';
    value = results[first]!;
    parts = [
      {'rule': first, 'from': a, 'to': b, 'n': n, 'value': value},
    ];
    if (results.length == 2) {
      lines.add(
        'Simpson 1/3 ≈ ${fmtF(results['1/3']!, 8)}     |     '
        'Simpson 3/8 ≈ ${fmtF(results['3/8']!, 8)}',
      );
    } else {
      lines.add('Integral ≈ ${fmtF(value, 8)}     (Simpson $first)');
    }
  } else {
    final mixed = simpson(f, a, b, n.toDouble());
    value = mixed.value!;
    steps = mixed.steps;
    parts = (mixed.extra['parts'] as List).cast<Map<String, Object?>>();
    final p1 = parts[0], p2 = parts[1];
    lines.add(
      'Integral ≈ ${fmtF(value, 8)}     (Simpson 1/3 and 3/8 together)',
    );
    lines.add(
      '1/3 on [${fmtG(p1['from'] as double)}, ${fmtG(p1['to'] as double)}] '
      '(${p1['n']} intervals) = ${fmtF(p1['value'] as double, 8)}'
      '   +   3/8 on [${fmtG(p2['from'] as double)}, ${fmtG(p2['to'] as double)}] '
      '(3 intervals) = ${fmtF(p2['value'] as double, 8)}',
    );
  }

  for (final v in verdicts) {
    final applies = v['applies'] as bool;
    lines.add(
      '${applies ? '✔' : '✘'} Simpson ${v['rule']} '
      '${applies ? 'applies' : 'does not apply'} — ${v['reason']}',
    );
  }

  if (results.isEmpty) {
    final split =
        'n = $n is odd and not a multiple of 3, so neither rule fits alone. '
        'Split it as ${n - 3} + 3: the first ${n - 3} intervals (an even number) use 1/3 '
        'and the last 3 intervals use 3/8.';
    verdicts.add({
      'rule': '1/3 + 3/8',
      'applies': true,
      'reason': split,
      'value': value,
    });
    lines.add('✔ Split into both rules — $split');
  }

  return SolverResult(value, steps, true, lines.join('\n'), {
    'verdicts': verdicts,
    'parts': parts,
  });
}
