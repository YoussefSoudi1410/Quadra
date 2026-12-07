import 'package:flutter/material.dart';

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
  final Map<String, Map<String, Object?>> _results = {};
  bool _busy = false;

  MethodSpec get _method => widget.methods[_selected];

  TextEditingController _controller(MethodSpec m, FieldSpec f) {
    return _controllers.putIfAbsent(
      '${m.id}.${f.key}',
      () => TextEditingController(text: f.initial),
    );
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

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
    });
  }

  @override
  Widget build(BuildContext context) {
    final method = _method;
    final result = _results[method.id];

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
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
                    onSelected: (_) => setState(() => _selected = i),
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
                child: TextField(
                  key: ValueKey('${method.id}.${field.key}'),
                  controller: _controller(method, field),
                  decoration: InputDecoration(
                    labelText: field.label,
                    helperText: field.hint,
                    helperMaxLines: 2,
                  ),
                  keyboardType: TextInputType.text,
                  textInputAction: TextInputAction.next,
                  autocorrect: false,
                  enableSuggestions: false,
                ),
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
    );
  }
}
