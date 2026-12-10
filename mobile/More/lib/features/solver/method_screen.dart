import 'package:flutter/material.dart';

import 'math_insert.dart';
import 'math_keypad.dart';
import 'method_specs.dart';
import 'result_view.dart';
import 'solve_runner.dart';

/// One screen for a whole family of methods: pick a method, fill the fields,
/// press Solve. The engine runs on the phone, so everything works offline.
class MethodScreen extends StatefulWidget {
  const MethodScreen({super.key, required this.title, required this.methods});

  final String title;
  final List<MethodSpec> methods;

  @override
  State<MethodScreen> createState() => _MethodScreenState();
}

class _MethodScreenState extends State<MethodScreen> {
  int _selected = 0;
  final Map<String, TextEditingController> _controllers = {};
  final Map<String, FocusNode> _focusNodes = {};
  final Map<String, Map<String, Object?>> _results = {};
  bool _busy = false;

  /// The math panel is shown for every field except the comma-separated
  /// lists (xs, ys), which only take numbers.
  static const _listFields = {'xs', 'ys'};

  /// Key of the field the symbols go into (`method.id.field.key`).
  String? _activeKey;
  bool _panelOpen = false;

  MethodSpec get _method => widget.methods[_selected];

  String _keyOf(MethodSpec m, FieldSpec f) => '${m.id}.${f.key}';

  TextEditingController _controller(MethodSpec m, FieldSpec f) {
    return _controllers.putIfAbsent(
      _keyOf(m, f),
      () => TextEditingController(text: f.initial),
    );
  }

  FocusNode _focusFor(String key) {
    return _focusNodes.putIfAbsent(key, () => FocusNode());
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    for (final f in _focusNodes.values) {
      f.dispose();
    }
    super.dispose();
  }

  // ---------------------------------------------------------------------------
  // Math panel
  // ---------------------------------------------------------------------------

  void _togglePanel(String key) {
    setState(() {
      if (_panelOpen && _activeKey == key) {
        _panelOpen = false;
      } else {
        _activeKey = key;
        _panelOpen = true;
      }
    });
  }

  /// Applies an edit to the active field and keeps the cursor where the
  /// edit leaves it. Does nothing if no field is active.
  void _apply(EditState Function(EditState) op) {
    final key = _activeKey;
    final c = key == null ? null : _controllers[key];
    if (c == null) return;

    final sel = c.selection;
    final start = sel.start < 0 ? c.text.length : sel.start;
    final end = sel.end < 0 ? c.text.length : sel.end;
    final s = op(EditState(c.text, start, end));

    c.value = TextEditingValue(
      text: s.text,
      selection: TextSelection.collapsed(offset: s.start),
    );
  }

  void _insert(MathKey key) => _apply((s) => insertKey(s, key));

  void _backspace() => _apply(backspace);

  void _clear() => _apply(clearAll);

  // ---------------------------------------------------------------------------
  // Solve
  // ---------------------------------------------------------------------------

  Future<void> _solve() async {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    final m = _method;
    final inputs = <String, Object?>{
      for (final f in m.fields) f.key: _controller(m, f).text,
    };
    setState(() => _busy = true);

    Map<String, Object?> result;
    try {
      result = await solveRunner(m.id, inputs);
    } catch (e) {
      result = {'ok': false, 'method': m.id, 'error': 'Unexpected error: $e'};
    }
    if (!mounted) return;
    setState(() {
      _results[m.id] = result;
      _busy = false;
      _panelOpen = false;
    });
  }

  // ---------------------------------------------------------------------------
  // Build
  // ---------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final method = _method;
    final result = _results[method.id];

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (var i = 0; i < widget.methods.length; i++)
                  ChoiceChip(
                    label: Text(widget.methods[i].title),
                    selected: i == _selected,
                    onSelected: (_) => setState(() {
                      _selected = i;
                      _panelOpen = false;
                    }),
                  ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              method.description,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),
            for (final field in method.fields)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _buildField(method, field),
              ),
            const SizedBox(height: 4),
            FilledButton.icon(
              onPressed: _busy ? null : _solve,
              icon: _busy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.play_arrow),
              label: Text(_busy ? 'Solving…' : 'Solve'),
            ),
            const SizedBox(height: 20),
            if (result != null)
              Opacity(
                opacity: _busy ? 0.5 : 1,
                child: ResultView(result: result),
              ),
          ],
        ),
      ),
      bottomNavigationBar: AnimatedSize(
        duration: const Duration(milliseconds: 150),
        alignment: Alignment.bottomCenter,
        child: _panelOpen && _activeKey != null
            ? MathKeypad(
                onKey: _insert,
                onBackspace: _backspace,
                onClear: _clear,
              )
            : const SizedBox(width: double.infinity),
      ),
    );
  }

  Widget _buildField(MethodSpec method, FieldSpec field) {
    final key = _keyOf(method, field);
    final isMath = !_listFields.contains(field.key);

    return TextField(
      key: ValueKey(key),
      controller: _controller(method, field),
      focusNode: _focusFor(key),
      onTap: () => setState(() => _activeKey = key),
      decoration: InputDecoration(
        labelText: field.label,
        helperText: field.hint,
        helperMaxLines: 2,
        suffixIcon: isMath
            ? FxButton(
                open: _panelOpen && _activeKey == key,
                onPressed: () => _togglePanel(key),
              )
            : null,
      ),
      keyboardType: TextInputType.text,
      textInputAction: TextInputAction.next,
      autocorrect: false,
      enableSuggestions: false,
    );
  }
}
