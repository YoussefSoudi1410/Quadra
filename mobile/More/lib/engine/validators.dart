import 'errors.dart';

const maxIntervals = 100000;

/// Checks the inputs of a composite integration rule and returns n as an int.
int validateIntegrationInputs(
  double a,
  double b,
  double n, {
  int multipleOf = 1,
}) {
  if (!a.isFinite) throw SolverException('a must be a finite number');
  if (!b.isFinite) throw SolverException('b must be a finite number');
  if (a >= b) throw SolverException('a must be less than b');
  if (!n.isFinite || n != n.truncateToDouble()) {
    throw SolverException('n must be an integer');
  }
  if (n < 1) throw SolverException('n must be at least 1');
  if (n > maxIntervals) {
    throw SolverException('n must not exceed $maxIntervals');
  }
  final count = n.toInt();
  if (count % multipleOf != 0) {
    final need = multipleOf == 2 ? 'even' : 'divisible by $multipleOf';
    throw SolverException('n must be $need');
  }
  return count;
}

/// f(x) as a finite number; any failure becomes a readable error naming x.
double evaluate(double Function(double) f, double x) {
  final double y;
  try {
    y = f(x);
  } on EvalException catch (e) {
    throw SolverException('f(x) cannot be evaluated at x = $x: ${e.message}');
  }
  if (!y.isFinite) throw SolverException('f(x) is not finite at x = $x');
  return y;
}

/// Compensated sum (like Python's math.fsum, close enough for our sizes).
double fsum(Iterable<double> values) {
  var sum = 0.0, c = 0.0;
  for (final v in values) {
    final t = sum + v;
    if (sum.abs() >= v.abs()) {
      c += (sum - t) + v;
    } else {
      c += (v - t) + sum;
    }
    sum = t;
  }
  return sum + c;
}
