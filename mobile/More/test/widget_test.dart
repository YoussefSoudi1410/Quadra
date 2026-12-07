import 'package:flutter_test/flutter_test.dart';

import 'package:numerical_solver/app.dart';
import 'package:numerical_solver/engine/solver_service.dart';
import 'package:numerical_solver/features/solver/solve_runner.dart';

void main() {
  setUp(() {
    // Tests run the calculation right away instead of in a background isolate.
    solveRunner = (method, inputs) async => solve(method, inputs);
  });

  testWidgets('Home screen displays numerical methods', (tester) async {
    await tester.pumpWidget(const NumericalSolverApp());

    expect(find.text('Numerical Solver'), findsOneWidget);
    expect(find.text('Choose a method'), findsOneWidget);
    expect(find.text('Root Finding'), findsOneWidget);
  });

  testWidgets('Root Finding solves the default bisection problem', (
    tester,
  ) async {
    await tester.pumpWidget(const NumericalSolverApp());

    await tester.tap(find.text('Root Finding'));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.text('Solve'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Solve'));
    await tester.pumpAndSettle();

    expect(find.text('Root ≈ 1.52138042'), findsOneWidget);
    expect(find.text('Steps (20)'), findsOneWidget);
  });
}
