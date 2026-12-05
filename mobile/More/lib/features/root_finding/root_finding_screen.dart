import 'package:flutter/material.dart';

import '../solver/method_screen.dart';
import '../solver/method_specs.dart';

class RootFindingScreen extends StatelessWidget {
  const RootFindingScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return MethodScreen(title: 'Root Finding', methods: rootFindingMethods);
  }
}
