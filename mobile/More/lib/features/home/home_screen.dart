import 'package:flutter/material.dart';

import '../integration/integration_screen.dart';
import '../interpolation/interpolation_screen.dart';
import '../ode/ode_screen.dart';
import '../root_finding/root_finding_screen.dart';

class MethodItem {
  const MethodItem(
    this.title,
    this.subtitle,
    this.icon,
    this.color,
    this.builder,
  );

  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
  final Widget Function() builder;
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  static final methods = <MethodItem>[
    MethodItem(
      'Root Finding',
      'Bisection, Newton, Secant, Fixed Point',
      Icons.timeline,
      const Color(0xFF2563EB),
      () => const RootFindingScreen(),
    ),
    MethodItem(
      'Interpolation',
      'Lagrange, Newton divided',
      Icons.show_chart,
      const Color(0xFF0F909E),
      () => const InterpolationScreen(),
    ),
    MethodItem(
      'Integration',
      'Trapezoidal, Simpson 1/3 and 3/8',
      Icons.area_chart,
      const Color(0xFF7C3AED),
      () => const IntegrationScreen(),
    ),
    MethodItem(
      'Differential Equations',
      'Euler, Heun, RK4',
      Icons.route,
      const Color(0xFF059669),
      () => const OdeScreen(),
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      appBar: AppBar(title: const Text('Numerical Solver'), centerTitle: false),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
              'Choose a method',
              style: Theme.of(context).textTheme.headlineMedium
                  ?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(
              'Everything runs on your phone, no internet needed.',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: isDark
                    ? const Color(0xFF94A3B8)
                    : const Color(0xFF64748B),
              ),
            ),
            const SizedBox(height: 20),
            for (final method in methods)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Card(
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    leading: DecoratedBox(
                      decoration: BoxDecoration(
                        color: method.color.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: SizedBox(
                        width: 48,
                        height: 48,
                        child: Icon(method.icon, color: method.color),
                      ),
                    ),
                    title: Text(
                      method.title,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(method.subtitle),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(builder: (_) => method.builder()),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
