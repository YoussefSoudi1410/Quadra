import 'package:flutter/material.dart';

import '../solver/method_screen.dart';
import '../solver/method_specs.dart';

class IntegrationScreen extends StatelessWidget {
  const IntegrationScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return MethodScreen(title: 'Integration', methods: integrationMethods);
  }
}
