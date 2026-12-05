typedef Row = Map<String, Object?>;

/// What every numerical method returns (same shape as engine/core/result.py).
class SolverResult {
  SolverResult(
    this.value,
    this.steps,
    this.converged,
    this.message, [
    Map<String, Object?>? extra,
  ]) : extra = extra ?? {};

  double? value;
  List<Row> steps;
  bool converged;
  String message;
  Map<String, Object?> extra;
}
