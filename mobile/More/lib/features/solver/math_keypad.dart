import 'package:flutter/material.dart';

import 'math_insert.dart';

/// The symbol panel. Its buttons never take focus, so the system keyboard
/// stays open and the cursor stays in the field.
class MathKeypad extends StatelessWidget {
  const MathKeypad({
    super.key,
    required this.onKey,
    required this.onBackspace,
    required this.onClear,
  });

  final ValueChanged<MathKey> onKey;
  final VoidCallback onBackspace;
  final VoidCallback onClear;

  static const _operators = ['(', ')', '^', '×', '÷', '−', '+', '√', 'π'];
  static const _variables = ['x', 'y', 'e', '.', ','];
  static const _functions = ['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'abs'];

  MathKey _find(String label) => mathKeys.firstWhere((k) => k.label == label);

  Widget _key(BuildContext context, Widget child,
      {required VoidCallback onTap, bool accent = false}) {
    final scheme = Theme.of(context).colorScheme;
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.all(3),
        child: Material(
          color: accent
              ? scheme.primaryContainer
              : scheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(8),
          child: InkWell(
            canRequestFocus: false,
            borderRadius: BorderRadius.circular(8),
            onTap: onTap,
            child: SizedBox(
              height: 44,
              child: Center(child: child),
            ),
          ),
        ),
      ),
    );
  }

  Widget _row(BuildContext context, List<Widget> keys) =>
      Row(children: keys);

  Widget _labelKey(BuildContext context, String label,
      {bool accent = false}) {
    return _key(
      context,
      Text(label, style: const TextStyle(fontSize: 16)),
      onTap: () => onKey(_find(label)),
      accent: accent,
    );
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final ops = _operators;
    final top = ops.sublist(0, 5); // ( ) ^ × ÷
    final rest = ops.sublist(5); // − + √ π

    return Material(
      color: scheme.surfaceContainer,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 6, 8, 6),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _row(context, [
                for (final l in top) _labelKey(context, l, accent: true),
              ]),
              _row(context, [
                for (final l in rest) _labelKey(context, l, accent: true),
              ]),
              _row(context, [
                for (final l in _variables) _labelKey(context, l),
              ]),
              _row(context, [
                for (final l in _functions.take(4)) _labelKey(context, l),
                _key(
                  context,
                  const Icon(Icons.backspace_outlined, size: 20),
                  onTap: onBackspace,
                ),
              ]),
              _row(context, [
                for (final l in _functions.skip(4)) _labelKey(context, l),
                _key(
                  context,
                  const Text('Clear', style: TextStyle(fontSize: 14)),
                  onTap: onClear,
                ),
              ]),
            ],
          ),
        ),
      ),
    );
  }
}

/// The small `fx` button shown at the end of every math field.
class FxButton extends StatelessWidget {
  const FxButton({super.key, required this.open, required this.onPressed});

  final bool open;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Tooltip(
      message: 'Math symbols',
      child: IconButton(
        visualDensity: VisualDensity.compact,
        isSelected: open,
        style: IconButton.styleFrom(
          backgroundColor: open ? scheme.primary : null,
          foregroundColor: open ? scheme.onPrimary : scheme.onSurfaceVariant,
        ),
        icon: const Text('fx',
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
        onPressed: onPressed,
      ),
    );
  }
}
