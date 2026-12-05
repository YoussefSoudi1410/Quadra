/// Invalid input or a failed calculation. The message is shown to the user.
class SolverException implements Exception {
  SolverException(this.message);
  final String message;

  @override
  String toString() => message;
}

enum EvalKind { divisionByZero, domain, overflow }

/// f(x) could not be evaluated (division by zero, domain error, overflow).
class EvalException extends SolverException {
  EvalException(this.kind, String message) : super(message);
  final EvalKind kind;
}
