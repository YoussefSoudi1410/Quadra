import 'package:flutter/material.dart';

import '../solver/method_screen.dart';
import '../solver/method_specs.dart';

class OdeScreen extends StatelessWidget {
  const OdeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return MethodScreen(title: 'Differential Equations', methods: odeMethods);
  }
}
