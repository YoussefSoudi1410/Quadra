import 'package:flutter/material.dart';

class MethodItem {
  const MethodItem(this.title, this.subtitle, this.icon, this.color);

  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  static const methods = <MethodItem>[
    MethodItem('Root Finding', 'Bisection, Newton, Secant', Icons.timeline, Color(0xFF2563EB)),
    MethodItem('Interpolation', 'Lagrange, Newton divided', Icons.show_chart, Color(0xFF0F909E)),
    MethodItem('Integration', 'Trapezoidal, Simpson', Icons.area_chart, Color(0xFF7C3AED)),
    MethodItem('Differential Equations', 'Euler, Heun, RK4', Icons.route, Color(0xFF059669)),
  ];

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Numerical Solver'),
        centerTitle: false,
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
              'Choose a method',
              style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
            ),
            const SizedBox(height: 6),
            Text(
              'Modern numerical analysis tools for mobile.',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B),
                  ),
            ),
            const SizedBox(height: 20),
            for (final method in methods)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Card(
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    leading: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: method.color.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(method.icon, color: method.color),
                    ),
                    title: Text(method.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text(method.subtitle),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () {},
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
