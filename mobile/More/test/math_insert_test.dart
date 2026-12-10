import 'package:flutter_test/flutter_test.dart';

import 'package:numerical_solver/features/solver/math_insert.dart';

MathKey key(String label) => mathKeys.firstWhere((k) => k.label == label);

void main() {
  test('inserts at the end of an empty field', () {
    final s = insertKey(EditState.cursorAt(''), key('x'));
    expect(s.text, 'x');
    expect(s.start, 1);
  });

  test('inserts in the middle of the text', () {
    final s = insertKey(EditState.cursorAt('x  - 2', 2), key('^'));
    expect(s.text, 'x ^ - 2');
    expect(s.start, 3);
  });

  test('× and ÷ become * and /', () {
    expect(insertKey(EditState.cursorAt('2'), key('×')).text, '2*');
    expect(insertKey(EditState.cursorAt('2'), key('÷')).text, '2/');
  });

  test('√ inserts sqrt() with the cursor inside the brackets', () {
    final s = insertKey(EditState.cursorAt('x + '), key('√'));
    expect(s.text, 'x + sqrt()');
    expect(s.start, 'x + sqrt('.length);
  });

  test('functions put the cursor inside the brackets', () {
    final s = insertKey(EditState.cursorAt(''), key('sin'));
    expect(s.text, 'sin()');
    expect(s.start, 4);
  });

  test('a selection is replaced by the inserted symbol', () {
    final s = insertKey(const EditState('x^3 - x', 0, 3), key('π'));
    expect(s.text, 'pi - x');
    expect(s.start, 2);
  });

  test('backspace removes the character before the cursor', () {
    final s = backspace(EditState.cursorAt('sin()', 4));
    expect(s.text, 'sin)');
    expect(s.start, 3);
  });

  test('backspace at the start does nothing', () {
    final s = backspace(EditState.cursorAt('x', 0));
    expect(s.text, 'x');
    expect(s.start, 0);
  });

  test('backspace with a selection deletes the selection', () {
    final s = backspace(const EditState('abcdef', 1, 4));
    expect(s.text, 'aef');
    expect(s.start, 1);
  });

  test('clear empties the field', () {
    final s = clearAll(EditState.cursorAt('x^2 + 1'));
    expect(s.text, '');
    expect(s.start, 0);
  });

  test('every key label is unique', () {
    final labels = mathKeys.map((k) => k.label).toSet();
    expect(labels.length, mathKeys.length);
  });
}
