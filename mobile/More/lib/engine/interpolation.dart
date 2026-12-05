import 'errors.dart';
import 'format.dart';
import 'result.dart';

void validatePoints(List<double> xs, List<double> ys) {
  if (xs.length != ys.length) {
    throw SolverException(
      'Number of x values (${xs.length}) must equal '
      'number of y values (${ys.length})',
    );
  }
  if (xs.length < 2) throw SolverException('Enter at least 2 points');
  if (xs.toSet().length != xs.length) {
    throw SolverException('x values must be distinct');
  }
}

// Polynomials are lists of coefficients, lowest degree first.
List<double> _polyMul(List<double> p, List<double> q) {
  final r = List<double>.filled(p.length + q.length - 1, 0);
  for (var i = 0; i < p.length; i++) {
    for (var j = 0; j < q.length; j++) {
      r[i + j] += p[i] * q[j];
    }
  }
  return r;
}

List<double> _polyAdd(List<double> p, List<double> q) {
  final n = p.length > q.length ? p.length : q.length;
  return [
    for (var i = 0; i < n; i++)
      (i < p.length ? p[i] : 0) + (i < q.length ? q[i] : 0),
  ];
}

double _horner(List<double> c, double x) {
  var r = 0.0;
  for (var i = c.length - 1; i >= 0; i--) {
    r = r * x + c[i];
  }
  return r;
}

String _coefText(double v) {
  final r = double.parse(v.toStringAsFixed(6));
  return r == r.truncateToDouble() ? r.toInt().toString() : r.toString();
}

/// "2·x^2 - 3·x + 1" (coefficients rounded to 6 decimals).
String polynomialText(List<double> coeffs) {
  final buf = StringBuffer();
  for (var d = coeffs.length - 1; d >= 0; d--) {
    final c = double.parse(coeffs[d].toStringAsFixed(6));
    if (c == 0) continue;
    final mag = c.abs();
    final String body;
    if (d == 0) {
      body = _coefText(mag);
    } else {
      final xs = d == 1 ? 'x' : 'x^$d';
      body = mag == 1 ? xs : '${_coefText(mag)}·$xs';
    }
    if (buf.isEmpty) {
      buf.write(c < 0 ? '-$body' : body);
    } else {
      buf.write(c < 0 ? ' - $body' : ' + $body');
    }
  }
  return buf.isEmpty ? '0' : buf.toString();
}

Map<String, Object?> _polynomialInfo(List<double> coeffs) => {
  'polynomial': polynomialText(coeffs),
  'func': (double x) => _horner(coeffs, x),
  'coefficients': coeffs,
};

String _factor(double xj) =>
    xj < 0 ? '(x + ${fmtG(-xj)})' : '(x - ${fmtG(xj)})';

SolverResult lagrange(List<double> xs, List<double> ys, [double? xEval]) {
  validatePoints(xs, ys);
  final n = xs.length;

  final steps = <Row>[];
  var total = 0.0;
  var poly = <double>[0];
  for (var i = 0; i < n; i++) {
    final others = [
      for (var j = 0; j < n; j++)
        if (j != i) xs[j],
    ];
    var denom = 1.0;
    for (final xj in others) {
      denom *= xs[i] - xj;
    }
    final numeratorText = others.map(_factor).join();
    final row = <String, Object?>{
      'i': i,
      'xi': xs[i],
      'yi': ys[i],
      'L_i(x)': '$numeratorText / ${fmtG(denom)}',
    };

    if (xEval != null) {
      var li = 1.0;
      for (final xj in others) {
        li *= (xEval - xj) / (xs[i] - xj);
      }
      row['L_i(x_eval)'] = li;
      row['yi*L_i'] = ys[i] * li;
      total += ys[i] * li;
    }
    steps.add(row);

    var term = <double>[ys[i]];
    for (final xj in others) {
      term = _polyMul(term, [-xj / (xs[i] - xj), 1 / (xs[i] - xj)]);
    }
    poly = _polyAdd(poly, term);
  }

  return SolverResult(
    xEval != null ? total : null,
    steps,
    true,
    'Degree ${n - 1} polynomial through $n points',
    _polynomialInfo(poly),
  );
}

SolverResult newtonDivided(List<double> xs, List<double> ys, [double? xEval]) {
  validatePoints(xs, ys);
  final n = xs.length;

  // column 0 = y values, column k = k-th order divided differences
  final table = <List<double>>[List<double>.of(ys)];
  for (var k = 1; k < n; k++) {
    final prev = table.last;
    table.add([
      for (var i = 0; i < n - k; i++)
        (prev[i + 1] - prev[i]) / (xs[i + k] - xs[i]),
    ]);
  }

  final steps = <Row>[];
  for (var i = 0; i < n; i++) {
    final row = <String, Object?>{'i': i, 'x': xs[i], 'f[x]': table[0][i]};
    for (var k = 1; k < n; k++) {
      row['order $k'] = i < n - k ? table[k][i] : null;
    }
    steps.add(row);
  }

  final coeffs = [for (var k = 0; k < n; k++) table[k][0]]; // top edge

  var poly = <double>[0];
  var product = <double>[1];
  for (var k = 0; k < n; k++) {
    poly = _polyAdd(poly, [for (final c in product) c * coeffs[k]]);
    product = _polyMul(product, [-xs[k], 1]);
  }

  double? value;
  if (xEval != null) {
    var v = coeffs.last;
    for (var k = n - 2; k >= 0; k--) {
      v = v * (xEval - xs[k]) + coeffs[k];
    }
    value = v;
  }

  final extra = _polynomialInfo(poly);
  extra['coefficients'] = coeffs;
  return SolverResult(
    value,
    steps,
    true,
    'Degree ${n - 1} polynomial through $n points',
    extra,
  );
}
