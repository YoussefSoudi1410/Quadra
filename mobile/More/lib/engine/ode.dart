import 'dart:math' as math;

import 'errors.dart';
import 'format.dart';
import 'result.dart';

typedef FXY = double Function(double, double);
typedef F = double Function(double);

const maxSteps = 10000;

class _Step {
  _Step(this.columns, this.yNext);
  final Map<String, Object?> columns; // columns after 'y', ending with 'y_next'
  final double yNext;
}

typedef _StepFn = _Step Function(double x, double y, double xNext);

SolverResult _solve(
  String name,
  FXY f,
  double x0,
  double y0,
  double h,
  double xEnd,
  F? exact,
  _StepFn step,
) {
  if (h <= 0) throw SolverException('Step size h must be greater than zero');
  if (xEnd <= x0) throw SolverException('x end must be greater than x0');

  final nFloat = (xEnd - x0) / h;
  final n = nFloat.round();
  if (n < 1 || (nFloat - n).abs() > 1e-9 * math.max(1.0, nFloat)) {
    throw SolverException(
      '(x end - x0) must be a whole multiple of h '
      '(${fmtG(xEnd - x0)} / ${fmtG(h)} = ${fmtG(nFloat)})',
    );
  }
  if (n > maxSteps) {
    throw SolverException(
      'Too many steps ($n). Use a larger h (max $maxSteps steps)',
    );
  }

  final xs = <double>[x0], ys = <double>[y0];
  final steps = <Row>[];
  var x = x0, y = y0;
  for (var i = 0; i < n; i++) {
    final xNext =
        x0 + (i + 1) * h; // not x + h, so rounding errors don't pile up
    final _Step s;
    try {
      s = step(x, y, xNext);
    } on EvalException catch (e) {
      final extra = {'xs': xs, 'ys': ys};
      if (e.kind == EvalKind.overflow) {
        return SolverResult(
          y,
          steps,
          false,
          'Solution blew up at step ${i + 1} (overflow): try a smaller h',
          extra,
        );
      }
      return SolverResult(
        y,
        steps,
        false,
        'f(x, y) could not be evaluated at step ${i + 1}: ${e.message}',
        extra,
      );
    }

    final row = <String, Object?>{'i': i, 'x': x, 'y': y, ...s.columns};
    if (exact != null) {
      try {
        final truth = exact(xNext);
        row['exact'] = truth;
        row['error'] = (s.yNext - truth).abs();
      } on EvalException {
        row['exact'] = null;
        row['error'] = null;
      }
    }
    steps.add(row);

    if (!s.yNext.isFinite) {
      return SolverResult(
        s.yNext,
        steps,
        false,
        'Solution blew up at step ${i + 1}: try a smaller h',
        {'xs': xs, 'ys': ys},
      );
    }
    xs.add(xNext);
    ys.add(s.yNext);
    x = xNext;
    y = s.yNext;
  }

  var message = '$name, $n steps, h = ${fmtG(h)}';
  final lastError = steps.isEmpty ? null : steps.last['error'];
  if (exact != null && lastError is double) {
    message += ', error vs exact = ${fmtE(lastError, 3)}';
  }
  return SolverResult(y, steps, true, message, {'xs': xs, 'ys': ys});
}

SolverResult euler(
  FXY f,
  double x0,
  double y0,
  double h,
  double xEnd, [
  F? exact,
]) {
  return _solve('Euler', f, x0, y0, h, xEnd, exact, (x, y, xNext) {
    final slope = f(x, y);
    final yNext = y + h * slope;
    return _Step({'f(x,y)': slope, 'y_next': yNext}, yNext);
  });
}

SolverResult modifiedEuler(
  FXY f,
  double x0,
  double y0,
  double h,
  double xEnd, [
  F? exact,
]) {
  return _solve('Modified Euler', f, x0, y0, h, xEnd, exact, (x, y, xNext) {
    final k1 = f(x, y);
    final yPredict = y + h * k1;
    final k2 = f(xNext, yPredict);
    final yNext = y + h / 2 * (k1 + k2);
    return _Step({
      'k1': k1,
      'y_predict': yPredict,
      'k2': k2,
      'y_next': yNext,
    }, yNext);
  });
}

SolverResult rungeKutta4(
  FXY f,
  double x0,
  double y0,
  double h,
  double xEnd, [
  F? exact,
]) {
  return _solve('RK4', f, x0, y0, h, xEnd, exact, (x, y, xNext) {
    final k1 = f(x, y);
    final k2 = f(x + h / 2, y + h / 2 * k1);
    final k3 = f(x + h / 2, y + h / 2 * k2);
    final k4 = f(x + h, y + h * k3);
    final yNext = y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4);
    return _Step({
      'k1': k1,
      'k2': k2,
      'k3': k3,
      'k4': k4,
      'y_next': yNext,
    }, yNext);
  });
}
