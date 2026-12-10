/// Pure text logic for the math keypad: inserting symbols at the cursor,
/// deleting, and clearing. No Flutter imports, so it can be unit-tested.
library;

/// The text of a field plus the selection (start == end means a cursor).
class EditState {
  const EditState(this.text, this.start, this.end);

  factory EditState.cursorAt(String text, [int? pos]) {
    final p = pos ?? text.length;
    return EditState(text, p, p);
  }

  final String text;
  final int start;
  final int end;

  bool get isCollapsed => start == end;
}

/// One key on the keypad.
class MathKey {
  const MathKey(this.label, this.insert, {this.cursorBack = 0});

  /// What the user sees on the key.
  final String label;

  /// What gets written into the field.
  final String insert;

  /// How many characters to move the cursor back after inserting
  /// (used for functions, so the cursor lands inside the brackets).
  final int cursorBack;
}

const mathKeys = <MathKey>[
  MathKey('(', '('),
  MathKey(')', ')'),
  MathKey('^', '^'),
  MathKey('×', '*'),
  MathKey('÷', '/'),
  MathKey('−', '-'),
  MathKey('+', '+'),
  MathKey('√', 'sqrt()', cursorBack: 1),
  MathKey('π', 'pi'),
  MathKey('x', 'x'),
  MathKey('y', 'y'),
  MathKey('e', 'e'),
  MathKey('.', '.'),
  MathKey(',', ','),
  MathKey('sin', 'sin()', cursorBack: 1),
  MathKey('cos', 'cos()', cursorBack: 1),
  MathKey('tan', 'tan()', cursorBack: 1),
  MathKey('ln', 'ln()', cursorBack: 1),
  MathKey('log', 'log10()', cursorBack: 1),
  MathKey('exp', 'exp()', cursorBack: 1),
  MathKey('abs', 'abs()', cursorBack: 1),
];

/// Replaces the selection (or inserts at the cursor) with [key].
EditState insertKey(EditState s, MathKey key) {
  final before = s.text.substring(0, s.start);
  final after = s.text.substring(s.end);
  final text = before + key.insert + after;
  final pos = before.length + key.insert.length - key.cursorBack;
  return EditState(text, pos, pos);
}

/// Deletes the selection, or the character before the cursor.
EditState backspace(EditState s) {
  if (!s.isCollapsed) {
    final text = s.text.substring(0, s.start) + s.text.substring(s.end);
    return EditState(text, s.start, s.start);
  }
  if (s.start == 0) return s;
  final text = s.text.substring(0, s.start - 1) + s.text.substring(s.start);
  return EditState(text, s.start - 1, s.start - 1);
}

/// Clears the whole field.
EditState clearAll(EditState s) => const EditState('', 0, 0);
