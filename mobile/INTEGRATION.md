Integration into method_screen.dart (sketch):

State:
  final Map<String, FocusNode> _focus = {};
  final Map<String, TextEditingController> _controllers (already there)
  String? _activeKey;      // key of the field that last had focus
  bool _panelOpen = false;

Per field (inside the TextField builder):
  focusNode: _focusFor(field.key),
  onTap: () => _activeKey = '${method.id}.${field.key}',
  decoration: InputDecoration(
    suffixIcon: field.math
        ? FxButton(open: _panelOpen && _activeKey == key,
            onPressed: () => setState(() {
              if (_panelOpen && _activeKey == key) {
                _panelOpen = false;          // same field: close
              } else {
                _activeKey = key;            // other field or closed: open here
                _panelOpen = true;
              }
            }))
        : null,
  )

Panel (below the body, above the system keyboard):
  bottomNavigationBar: AnimatedSize(
    duration: const Duration(milliseconds: 150),
    child: _panelOpen && _activeKey != null
        ? MathKeypad(
            onKey: _insert,
            onBackspace: _backspace,
            onClear: _clear,
          )
        : const SizedBox.shrink(),
  )

Editing helpers (use math_insert.dart):
  void _apply(EditState Function(EditState) op) {
    final c = _controllers[_activeKey]!;
    final sel = c.selection;
    final s = op(EditState(c.text, sel.start < 0 ? c.text.length : sel.start,
        sel.end < 0 ? c.text.length : sel.end));
    c.value = TextEditingValue(
      text: s.text,
      selection: TextSelection.collapsed(offset: s.start),
    );
  }
  void _insert(MathKey k) => _apply((s) => insertKey(s, k));
  void _backspace() => _apply(backspace);
  void _clear() => _apply(clearAll);

Mark math fields: add `final bool math;` to FieldSpec (default false), true for
function, a, b, x0, x1, tol, h, x_end, exact, x_eval. Keep xs/ys without the panel.
