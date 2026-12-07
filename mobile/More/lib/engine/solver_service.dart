/// One entry point for every method: solve(method, inputs).
///
/// Dart port of backend/service.py. Always returns a JSON-like map and never
/// throws:  {ok: true, method, value, headline, message, converged, columns,
/// steps, polynomial?, plot, elapsed_ms}  or  {ok: false, method, error}.
library;

import 'dart:math' as math;

import 'errors.dart';
import 'expression.dart';
import 'format.dart';
import 'integration.dart';
import 'interpolation.dart';
import 'ode.dart';
import 'result.dart';
import 'root_finding.dart';

typedef Inputs = Map<String, Object?>;
typedef Output = Map<String, Object?>;
typedef _Runner = Output Function(Inputs inputs);

// ---------------------------------------------------------------------------
// Reading inputs (everything arrives as text from the text fields)
// ---------------------------------------------------------------------------

bool _blank(Object? v) => v == null || (v is String && v.trim().isEmpty);

double _number(Object? v, String name) {
  if (_blank(v)) throw SolverException('$name is required');
  if (v is num) return v.toDouble();
  return parseNumber(v.toString(), name);
}

double? _optionalNumber(Inputs i, String key, String name) =>
    _blank(i[key]) ? null : _number(i[key], name);

String _functionText(Inputs i, [String label = 'function']) {
  final text = i['function'];
  if (_blank(text)) throw SolverException('Enter $label');
  return text.toString();
}

List<double> _numberList(Object? v, String name) {
  final parts = v is List
      ? v.map((e) => e.toString()).toList()
      : v
            .toString()
            .trim()
            .split(RegExp(r'[,;\s]+'))
            .where((p) => p.isNotEmpty)
            .toList();
  if (parts.isEmpty) {
    throw SolverException('Enter the $name separated by commas');
  }
  return [for (final p in parts) _number(p, name)];
}

(double?, int?) _stopConditions(Inputs i, {required bool allowIterations}) {
  final tolBlank = _blank(i['tol']);
  final iterBlank = allowIterations ? _blank(i['max_iter']) : true;

  if (allowIterations && tolBlank && iterBlank) {
    throw SolverException(
      'Enter a tolerance or a number of iterations (at least one)',
    );
  }
  if (!allowIterations && tolBlank) {
    throw SolverException('Tolerance is required');
  }
  final tol = tolBlank ? null : _number(i['tol'], 'tolerance');
  if (tol != null && tol <= 0) {
    throw SolverException('Tolerance must be greater than zero');
  }
  int? maxIter;
  if (!iterBlank) {
    final value = _number(i['max_iter'], 'iterations');
    if (value < 1 || value != value.truncateToDouble()) {
      throw SolverException('Iterations must be a positive whole number');
    }
    maxIter = value.toInt();
  }
  return (tol, maxIter);
}

// ---------------------------------------------------------------------------
// Plot data
// ---------------------------------------------------------------------------

double _safe(double Function(double) f, double x) {
  try {
    return f(x);
  } on SolverException {
    return double.nan;
  }
}

(List<double>, List<double>) _curve(
  double Function(double) f,
  double lo,
  double hi,
  int n,
) {
  final xs = [for (var i = 0; i < n; i++) lo + (hi - lo) * i / (n - 1)];
  return (xs, [for (final x in xs) _safe(f, x)]);
}

/// y-limits from the bulk of the curve so asymptotes don't flatten it.
(List<double>?, List<double>) _limitY(List<double> ys) {
  final finite = ys.where((y) => y.isFinite).toList()..sort();
  if (finite.isEmpty) return (null, ys);
  final yLo = math.min(finite[(0.05 * (finite.length - 1)).toInt()], 0.0);
  final yHi = math.max(finite[(0.95 * (finite.length - 1)).toInt()], 0.0);
  final span = (yHi - yLo) == 0 ? 1.0 : (yHi - yLo);
  final lo = yLo - 0.3 * span, hi = yHi + 0.3 * span;
  return (
    [lo, hi],
    [for (final y in ys) (y >= lo && y <= hi) ? y : double.nan],
  );
}

Map<String, Object?> _points(
  String role,
  String label,
  double Function(double) f,
  List<double> xs,
) {
  final px = <double>[], py = <double>[];
  final stride = xs.length > 400
      ? (xs.length / 400).ceil()
      : 1; // keep drawing fast
  for (var i = 0; i < xs.length; i += stride) {
    final x = xs[i];
    final y = _safe(f, x);
    if (y.isFinite) {
      px.add(x);
      py.add(y);
    }
  }
  return {'role': role, 'label': label, 'xs': px, 'ys': py};
}

Map<String, Object?> _plot(
  List<Map<String, Object?>> curves,
  List<Map<String, Object?>> points,
  List<double>? ylim, [
  String xlabel = 'x',
  String ylabel = 'y',
]) => {
  'curves': curves,
  'points': points,
  'ylim': ylim,
  'xlabel': xlabel,
  'ylabel': ylabel,
};

// ---------------------------------------------------------------------------
// Root finding
// ---------------------------------------------------------------------------

const _rootColumns = {
  'bisection': ['n', 'a', 'b', 'c', 'f(c)', 'error'],
  'newton_raphson': ['n', 'x', 'f(x)', "f'(x)", 'x_new', 'error'],
  'secant': ['n', 'x0', 'x1', 'f(x0)', 'f(x1)', 'x2', 'error'],
  'fixed_point': ['n', 'x', 'g(x)', 'error'],
};

Output _rootOutput(
  String method,
  SolverResult res,
  double? tol,
  double Function(double) fPlot,
  List<double> markersIn,
  List<double> extra,
) {
  final prefix = tol != null ? 'Root' : 'x';
  final headline = res.converged ? '$prefix ≈ ${fmtF(res.value!, 8)}' : null;

  var markers = markersIn;
  if (!res.converged) {
    markers = markers.take(10).where((m) => m.abs() <= 50).toList();
  }
  markers = markers.take(40).toList();
  if (markers.isEmpty && extra.isEmpty) markers = [0.0];
  final root = (res.converged && tol != null) ? res.value : null;

  final allX = [...markers, ...extra, ?root];
  final lo = allX.reduce(math.min), hi = allX.reduce(math.max);
  final pad = math.max((hi - lo) * 0.5, 0.5);
  final (xs, rawYs) = _curve(fPlot, lo - pad, hi + pad, 300);
  final (ylim, ys) = _limitY(rawYs);

  final points = <Map<String, Object?>>[];
  if (markers.isNotEmpty) {
    points.add(_points('iterations', 'iterations', fPlot, markers));
  }
  if (root != null) {
    points.add({
      'role': 'root',
      'label': 'root ≈ ${fmtF(root, 6)}',
      'xs': [root],
      'ys': [0.0],
    });
  }

  return {
    'value': res.value,
    'converged': res.converged,
    'message': res.message,
    'headline': headline,
    'columns': _rootColumns[method],
    'steps': res.steps,
    'plot': _plot(
      [
        {'role': 'main', 'label': 'f(x)', 'xs': xs, 'ys': ys},
      ],
      points,
      ylim,
      'x',
      'f(x)',
    ),
  };
}

Output _runBisection(Inputs i) {
  final f = parseFunction(_functionText(i, 'f(x)'));
  final a = _number(i['a'], 'a'), b = _number(i['b'], 'b');
  final (tol, _) = _stopConditions(i, allowIterations: false);
  final res = bisection(f, a, b, tol: tol!);
  return _rootOutput(
    'bisection',
    res,
    tol,
    f,
    [for (final s in res.steps) s['c'] as double],
    [a, b],
  );
}

Output _runNewtonRaphson(Inputs i) {
  final (f, df) = parseFunctionAndDerivative(_functionText(i, 'f(x)'));
  final x0 = _number(i['x0'], 'x0');
  final (tol, _) = _stopConditions(i, allowIterations: false);
  final res = newtonRaphson(f, df, x0, tol: tol!);
  final markers = res.steps.isEmpty
      ? [x0]
      : [for (final s in res.steps) s['x'] as double];
  if (res.steps.isNotEmpty) markers.add(res.steps.last['x_new'] as double);
  return _rootOutput('newton_raphson', res, tol, f, markers, []);
}

Output _runSecant(Inputs i) {
  final f = parseFunction(_functionText(i, 'f(x)'));
  final x0 = _number(i['x0'], 'x0'), x1 = _number(i['x1'], 'x1');
  final (tol, _) = _stopConditions(i, allowIterations: false);
  final res = secant(f, x0, x1, tol: tol!);
  return _rootOutput('secant', res, tol, f, [
    x0,
    x1,
    for (final s in res.steps) s['x2'] as double,
  ], []);
}

Output _runFixedPoint(Inputs i) {
  final (g, dg) = parseFunctionAndDerivative(_functionText(i, 'g(x)'));
  final x0 = _number(i['x0'], 'x0');
  final (tol, maxIter) = _stopConditions(i, allowIterations: true);
  final res = fixedPoint(g, x0, tol: tol, maxIter: maxIter, dg: dg);
  // the root of x = g(x) is where g(x) - x crosses zero
  double fPlot(double x) => g(x) - x;
  return _rootOutput('fixed_point', res, tol, fPlot, [
    x0,
    for (final s in res.steps) s['g(x)'] as double,
  ], []);
}

// ---------------------------------------------------------------------------
// Interpolation
// ---------------------------------------------------------------------------

_Runner _runInterpolation(
  SolverResult Function(List<double>, List<double>, [double?]) solver,
) {
  return (Inputs i) {
    final xs = _numberList(i['xs'], 'x values');
    final ys = _numberList(i['ys'], 'y values');
    final xEval = _optionalNumber(i, 'x_eval', 'evaluate at x');
    final res = solver(xs, ys, xEval);

    final poly = res.extra['func'] as double Function(double);
    var lo = xs.reduce(math.min), hi = xs.reduce(math.max);
    if (xEval != null) {
      lo = math.min(lo, xEval);
      hi = math.max(hi, xEval);
    }
    final padRaw = (hi - lo) * 0.15;
    final pad = padRaw == 0 ? 1.0 : padRaw;
    final (gx, rawGy) = _curve(poly, lo - pad, hi + pad, 300);

    final points = <Map<String, Object?>>[
      {'role': 'data', 'label': 'data points', 'xs': xs, 'ys': ys},
    ];
    var yLo = ys.reduce(math.min), yHi = ys.reduce(math.max);
    if (xEval != null && res.value != null) {
      points.add({
        'role': 'eval',
        'label': 'P(${fmtG(xEval)}) = ${fmtG(res.value!)}',
        'xs': [xEval],
        'ys': [res.value],
      });
      yLo = math.min(yLo, res.value!);
      yHi = math.max(yHi, res.value!);
    }
    final spanRaw = yHi - yLo;
    final span = spanRaw == 0 ? 1.0 : spanRaw;
    final ylim = [yLo - 0.6 * span, yHi + 0.6 * span];
    final gy = [
      for (final y in rawGy) (y >= ylim[0] && y <= ylim[1]) ? y : double.nan,
    ];

    final headline = xEval != null
        ? 'P(${fmtG(xEval, 8)}) = ${fmtG(res.value!, 8)}'
        : 'Interpolating polynomial';
    return {
      'value': res.value,
      'converged': res.converged,
      'message': res.message,
      'headline': headline,
      'polynomial': res.extra['polynomial'],
      'columns': res.steps.isEmpty ? <String>[] : res.steps.first.keys.toList(),
      'steps': res.steps,
      'plot': _plot(
        [
          {'role': 'main', 'label': 'P(x)', 'xs': gx, 'ys': gy},
        ],
        points,
        ylim,
        'x',
        'y',
      ),
    };
  };
}

// ---------------------------------------------------------------------------
// Integration
// ---------------------------------------------------------------------------

_Runner _runIntegration(
  SolverResult Function(double Function(double), double, double, double) solver,
  List<String> columns,
) {
  return (Inputs i) {
    final f = parseFunction(_functionText(i, 'f(x)'));
    final a = _number(i['a'], 'a'), b = _number(i['b'], 'b');
    final n = _number(i['n'], 'n');
    final res = solver(f, a, b, n);

    final pad = (b - a) * 0.1;
    final (gx, gy) = _curve(f, a - pad, b + pad, 300);
    final curves = <Map<String, Object?>>[
      {'role': 'main', 'label': 'f(x)', 'xs': gx, 'ys': gy},
    ];

    final parts =
        (res.extra['parts'] as List?)?.cast<Map<String, Object?>>() ??
        [
          {'rule': null, 'from': a, 'to': b},
        ];
    const roles = {'1/3': 'fill', '3/8': 'fill2'};
    for (final part in parts) {
      final pFrom = part['from'] as double, pTo = part['to'] as double;
      final px = [pFrom, ...gx.where((x) => x > pFrom && x < pTo), pTo];
      final label = parts.length > 1
          ? 'Simpson ${part['rule']}, x from ${fmtG(pFrom, 4)} to ${fmtG(pTo, 4)}'
          : 'area, x from ${fmtG(a)} to ${fmtG(b)}';
      curves.add({
        'role': roles[part['rule']] ?? 'fill',
        'label': label,
        'xs': px,
        'ys': [for (final x in px) _safe(f, x)],
      });
    }

    final nodes = _points('nodes', 'nodes', f, [
      for (final s in res.steps) s['x'] as double,
    ]);
    return {
      'value': res.value,
      'converged': res.converged,
      'message': res.message,
      'headline': 'Integral ≈ ${fmtF(res.value!, 8)}',
      'columns': columns,
      'steps': res.steps,
      'plot': _plot(curves, [nodes], null, 'x', 'f(x)'),
    };
  };
}

/// At most [max] points for drawing a curve (the last point is always kept).
(List<double>, List<double>) _thin(
  List<double> xs,
  List<double> ys, [
  int max = 1500,
]) {
  if (xs.length <= max) return (xs, ys);
  final stride = (xs.length / max).ceil();
  final tx = <double>[], ty = <double>[];
  for (var i = 0; i < xs.length; i += stride) {
    tx.add(xs[i]);
    ty.add(ys[i]);
  }
  if ((xs.length - 1) % stride != 0) {
    tx.add(xs.last);
    ty.add(ys.last);
  }
  return (tx, ty);
}

// ---------------------------------------------------------------------------
// Differential equations  y' = f(x, y)
// ---------------------------------------------------------------------------

_Runner _runOde(
  SolverResult Function(
    double Function(double, double),
    double,
    double,
    double,
    double, [
    double Function(double)?,
  ])
  solver,
  String title,
) {
  return (Inputs i) {
    final f = parseFunctionXY(_functionText(i, 'f(x, y)'));
    final x0 = _number(i['x0'], 'x0'), y0 = _number(i['y0'], 'y0');
    final h = _number(i['h'], 'h'), xEnd = _number(i['x_end'], 'x end');
    final exact = _blank(i['exact'])
        ? null
        : parseFunction(i['exact'].toString());
    final res = solver(f, x0, y0, h, xEnd, exact);

    final xs = (res.extra['xs'] as List).cast<double>();
    final ys = (res.extra['ys'] as List).cast<double>();
    final curves = <Map<String, Object?>>[];
    if (exact != null) {
      final (ex, ey) = _curve(
        exact,
        xs.reduce(math.min),
        xs.reduce(math.max),
        300,
      );
      curves.add({'role': 'exact', 'label': 'exact y(x)', 'xs': ex, 'ys': ey});
    }
    final (drawX, drawY) = _thin(xs, ys);
    curves.add({'role': 'main', 'label': title, 'xs': drawX, 'ys': drawY});

    return {
      'value': res.value,
      'converged': res.converged,
      'message': res.message,
      'headline': res.converged
          ? 'y(${fmtG(xEnd)}) ≈ ${fmtF(res.value!, 8)}'
          : null,
      'columns': res.steps.isEmpty ? <String>[] : res.steps.first.keys.toList(),
      'steps': res.steps,
      'plot': _plot(curves, [], null, 'x', 'y'),
    };
  };
}

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------

const _stdColumns = ['i', 'x', 'f(x)', 'coeff', 'term'];

final Map<String, _Runner> _runners = {
  'bisection': _runBisection,
  'newton_raphson': _runNewtonRaphson,
  'secant': _runSecant,
  'fixed_point': _runFixedPoint,
  'newton_divided': _runInterpolation(newtonDivided),
  'lagrange': _runInterpolation(lagrange),
  'trapezoidal': _runIntegration(trapezoidal, _stdColumns),
  'simpson': _runIntegration(simpsonReport, ['rule', ..._stdColumns]),
  'simpson_13': _runIntegration(simpson13, _stdColumns),
  'simpson_38': _runIntegration(simpson38, _stdColumns),
  'euler': _runOde(euler, 'Euler'),
  'modified_euler': _runOde(modifiedEuler, 'Modified Euler'),
  'runge_kutta4': _runOde(rungeKutta4, 'RK4'),
};

List<String> availableMethods() => _runners.keys.toList()..sort();

/// The steps table travels as `columns` + `rows` (lists of values) instead of
/// one map per row: far less memory and copying for runs with 100 000 rows.
void _compactSteps(Output out) {
  final steps = ((out.remove('steps') as List?) ?? const []).cast<Row>();
  final columns = ((out['columns'] as List?) ?? const []).cast<String>();
  out['rows'] = [
    for (final step in steps) [for (final c in columns) _cleanCell(step[c])],
  ];
}

Object? _cleanCell(Object? v) => (v is double && !v.isFinite) ? null : v;

Object? _clean(Object? obj) {
  if (obj == null || obj is bool || obj is String || obj is int) return obj;
  if (obj is double) return obj.isFinite ? obj : null;
  if (obj is Map) {
    return {
      for (final e in obj.entries)
        if (e.value is! Function)
          e.key.toString(): e.key == 'rows' ? e.value : _clean(e.value),
    };
  }
  if (obj is List) return [for (final v in obj) _clean(v)];
  if (obj is Function) return null;
  return obj.toString();
}

/// Runs any method. Never throws.
Output solve(String method, Inputs inputs) {
  final timer = Stopwatch()..start();
  try {
    final runner = _runners[method];
    if (runner == null) {
      throw SolverException(
        "Unknown method '$method'. Available: ${availableMethods().join(', ')}",
      );
    }
    final out = runner(inputs);
    _compactSteps(out);
    out['ok'] = true;
    out['method'] = method;
    out['elapsed_ms'] = timer.elapsedMicroseconds / 1000;
    return _clean(out) as Output;
  } on SolverException catch (e) {
    return {'ok': false, 'method': method, 'error': e.message};
  } on ArgumentError catch (e) {
    return {'ok': false, 'method': method, 'error': '${e.message}'};
  } catch (e) {
    return {'ok': false, 'method': method, 'error': 'Unexpected error: $e'};
  }
}
