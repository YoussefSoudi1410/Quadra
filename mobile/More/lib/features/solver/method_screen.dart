import 'package:flutter/material.dart';

import '../../engine/solver_service.dart';
import 'method_specs.dart';
import 'result_view.dart';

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

  void _solve() {
    FocusScope.of(context).unfocus();
    final m = _method;
    final inputs = <String, Object?>{
      for (final f in m.fields) f.key: _controller(m, f).text,
    };
    setState(() => _results[m.id] = solve(m.id, inputs));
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
              onPressed: _solve,
              icon: const Icon(Icons.play_arrow),
              label: const Text('Solve'),
            ),
            const SizedBox(height: 20),
            if (result != null) ResultView(result: result),
          ],
        ),
      ),
    );
  }
}
