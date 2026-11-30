// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter_test/flutter_test.dart';

import 'package:numerical_solver/app.dart';

void main() {
  testWidgets('Home screen displays numerical methods', (tester) async {
    await tester.pumpWidget(const NumericalSolverApp());

    expect(find.text('Numerical Solver'), findsOneWidget);
    expect(find.text('Choose a method'), findsOneWidget);
    expect(find.text('Root Finding'), findsOneWidget);
  });
}
