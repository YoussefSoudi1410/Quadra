import 'package:flutter/foundation.dart';

import '../../engine/solver_service.dart';

typedef SolveRunner = Future<Map<String, Object?>> Function(
  String method,
  Map<String, Object?> inputs,
);

// Top-level so `compute` can run it in another isolate.
Map<String, Object?> _solveTask(Map<String, Object?> args) {
  final inputs = (args['inputs'] as Map).cast<String, Object?>();
  return solve(args['method'] as String, inputs);
}

/// Runs the calculation off the UI thread, so big problems (100 000 intervals,
/// thousands of ODE steps) never freeze the screen.
Future<Map<String, Object?>> _solveInBackground(
  String method,
  Map<String, Object?> inputs,
) async {
  final raw = await compute<Map<String, Object?>, Map<Object?, Object?>>(
    _solveTask,
    <String, Object?>{'method': method, 'inputs': inputs},
  );
  return Map<String, Object?>.from(raw);
}

/// Tests replace this with a synchronous runner (`async => solve(...)`).
SolveRunner solveRunner = _solveInBackground;
