import 'errors.dart';
import 'format.dart';
import 'result.dart';

typedef F = double Function(double);

SolverResult bisection(
  F f,
  double a,
  double b, {
  double tol = 1e-6,
  int maxIter = 100,
}) {
  if (a >= b) throw SolverException('a must be less than b');
  if (f(a) * f(b) > 0) {
    throw SolverException('f(a) and f(b) must have opposite signs');
  }

  final steps = <Row>[];
  double? cOld;
  var c = a;
  for (var n = 1; n <= maxIter; n++) {
    c = (a + b) / 2;
    final fc = f(c);
    final error = cOld != null ? (c - cOld).abs() : null;
    steps.add({'n': n, 'a': a, 'b': b, 'c': c, 'f(c)': fc, 'error': error});

    if (fc == 0 || (error != null && error < tol)) {
      return SolverResult(c, steps, true, 'Converged in $n iterations');
    }
    if (f(a) * fc < 0) {
      b = c;
    } else {
      a = c;
    }
    cOld = c;
  }
  return SolverResult(
    c,
    steps,
    false,
    'Reached $maxIter iterations without converging',
  );
}

SolverResult newtonRaphson(
  F f,
  F df,
  double x0, {
  double tol = 1e-6,
  int maxIter = 100,
}) {
  final steps = <Row>[];
  var x = x0;
  for (var n = 1; n <= maxIter; n++) {
    final fx = f(x), dfx = df(x);
    if (dfx == 0) {
      return SolverResult(
        x,
        steps,
        false,
        "f'(x) = 0 at x = ${fmtF(x, 6)}: cannot divide by zero",
      );
    }
    final xNew = x - fx / dfx;
    final error = (xNew - x).abs();
    steps.add({
      'n': n,
      'x': x,
      'f(x)': fx,
      "f'(x)": dfx,
      'x_new': xNew,
      'error': error,
    });
    if (error < tol) {
      return SolverResult(xNew, steps, true, 'Converged in $n iterations');
    }
    x = xNew;
  }
  return SolverResult(
    x,
    steps,
    false,
    'Reached $maxIter iterations without converging',
  );
}

SolverResult secant(
  F f,
  double x0,
  double x1, {
  double tol = 1e-6,
  int maxIter = 100,
}) {
  final steps = <Row>[];
  for (var n = 1; n <= maxIter; n++) {
    final f0 = f(x0), f1 = f(x1);
    if (f1 == f0) {
      return SolverResult(
        x1,
        steps,
        false,
        'f(x1) = f(x0) at iteration $n: cannot divide by zero',
      );
    }
    final x2 = x1 - f1 * (x1 - x0) / (f1 - f0);
    final error = (x2 - x1).abs();
    steps.add({
      'n': n,
      'x0': x0,
      'x1': x1,
      'f(x0)': f0,
      'f(x1)': f1,
      'x2': x2,
      'error': error,
    });
    if (error < tol) {
      return SolverResult(x2, steps, true, 'Converged in $n iterations');
    }
    x0 = x1;
    x1 = x2;
  }
  return SolverResult(
    x1,
    steps,
    false,
    'Reached $maxIter iterations without converging',
  );
}

const divergenceLimit = 1e12;

/// Iterate x_{n+1} = g(x_n).
///
/// tol only      -> stop when error < tol (max 100 iterations)
/// maxIter only  -> run exactly maxIter iterations
/// both          -> stop at whichever comes first
/// dg (optional) is used only for the convergence warning.
SolverResult fixedPoint(F g, double x0, {double? tol, int? maxIter, F? dg}) {
  if (tol == null && maxIter == null) {
    throw SolverException(
      'Enter a tolerance or a number of iterations (at least one)',
    );
  }
  final limit = maxIter ?? 100;

  var warning = '';
  if (dg != null) {
    try {
      final slope = dg(x0).abs();
      if (slope >= 1) {
        warning =
            "  (warning: |g'(x0)| = ${fmtG(slope, 4)} >= 1, "
            'convergence not guaranteed)';
      }
    } on EvalException {
      // the warning is optional
    }
  }

  final steps = <Row>[];
  var x = x0;
  for (var n = 1; n <= limit; n++) {
    final double xNew;
    try {
      xNew = g(x);
    } on EvalException catch (e) {
      return SolverResult(
        x,
        steps,
        false,
        'g(x) failed at iteration $n: ${e.message}$warning',
      );
    }
    final error = (xNew - x).abs();
    steps.add({'n': n, 'x': x, 'g(x)': xNew, 'error': error});

    if (xNew.abs() > divergenceLimit) {
      return SolverResult(
        xNew,
        steps,
        false,
        'Diverged: |x| exceeded ${fmtE(divergenceLimit, 0)} '
        'at iteration $n$warning',
      );
    }
    if (tol != null && error < tol) {
      return SolverResult(
        xNew,
        steps,
        true,
        'Converged in $n iterations$warning',
      );
    }
    x = xNew;
  }

  if (tol == null) {
    return SolverResult(x, steps, true, 'Completed $limit iterations$warning');
  }
  return SolverResult(
    x,
    steps,
    false,
    'Reached $limit iterations without converging$warning',
  );
}
