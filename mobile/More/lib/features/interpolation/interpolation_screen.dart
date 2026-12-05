import 'package:flutter/material.dart';

import '../solver/method_screen.dart';
import '../solver/method_specs.dart';

class InterpolationScreen extends StatelessWidget {
  const InterpolationScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return MethodScreen(title: 'Interpolation', methods: interpolationMethods);
  }
}
