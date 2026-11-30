class SolverResult {
  const SolverResult({
    required this.value,
    required this.steps,
    required this.converged,
    required this.message,
  });

  factory SolverResult.fromJson(Map<String, dynamic> json) {
    return SolverResult(
      value: json['value'] is num ? (json['value'] as num).toDouble() : null,
      steps: (json['steps'] as List<dynamic>? ?? const [])
          .cast<Map<String, dynamic>>(),
      converged: json['converged'] == true,
      message: json['message']?.toString() ?? '',
    );
  }

  final double? value;
  final List<Map<String, dynamic>> steps;
  final bool converged;
  final String message;
}
