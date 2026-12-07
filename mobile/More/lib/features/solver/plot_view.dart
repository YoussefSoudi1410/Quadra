import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../engine/format.dart';

class _Series {
  _Series(this.role, this.label, this.xs, this.ys);

  final String role;
  final String label;
  final List<double?> xs;
  final List<double?> ys;

  static List<double?> _numbers(Object? raw) => [
    for (final v in (raw as List? ?? const [])) (v as num?)?.toDouble(),
  ];

  static List<_Series> parse(Object? raw) => [
    for (final item in (raw as List? ?? const []))
      _fromMap((item as Map).cast<String, Object?>()),
  ];

  static _Series _fromMap(Map<String, Object?> m) => _Series(
    '${m['role']}',
    '${m['label'] ?? ''}',
    _numbers(m['xs']),
    _numbers(m['ys']),
  );
}

Color _roleColor(String role, ColorScheme scheme) {
  switch (role) {
    case 'exact':
      return const Color(0xFF16A34A);
    case 'fill2':
      return const Color(0xFFF59E0B);
    case 'iterations':
      return const Color(0xFFF59E0B);
    case 'root':
    case 'data':
      return const Color(0xFFDC2626);
    case 'eval':
      return const Color(0xFF7C3AED);
    case 'nodes':
      return scheme.secondary;
    default:
      return scheme.primary;
  }
}

/// Draws the `plot` map returned by the engine (curves, points, y-limits).
/// The data is parsed once per result, not on every rebuild.
class PlotView extends StatefulWidget {
  const PlotView({super.key, required this.plot});

  final Object plot;

  @override
  State<PlotView> createState() => _PlotViewState();
}

class _PlotViewState extends State<PlotView> {
  late List<_Series> _curves;
  late List<_Series> _points;
  List<double>? _ylim;

  @override
  void initState() {
    super.initState();
    _parse();
  }

  @override
  void didUpdateWidget(PlotView old) {
    super.didUpdateWidget(old);
    if (!identical(old.plot, widget.plot)) _parse();
  }

  void _parse() {
    final plot = (widget.plot as Map).cast<String, Object?>();
    _curves = _Series.parse(plot['curves']);
    _points = _Series.parse(plot['points']);
    final raw = plot['ylim'] as List?;
    _ylim = raw == null ? null : [for (final v in raw) (v as num).toDouble()];
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final legend = [..._curves, ..._points].where((s) => s.label.isNotEmpty);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        RepaintBoundary(
          child: AspectRatio(
            aspectRatio: 1.5,
            child: CustomPaint(
              painter: _PlotPainter(
                curves: _curves,
                points: _points,
                ylim: _ylim,
                scheme: scheme,
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 14,
          runSpacing: 4,
          children: [
            for (final s in legend)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.circle,
                    size: 10,
                    color: _roleColor(s.role, scheme),
                  ),
                  const SizedBox(width: 4),
                  Text(s.label, style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
          ],
        ),
      ],
    );
  }
}

class _PlotPainter extends CustomPainter {
  _PlotPainter({
    required this.curves,
    required this.points,
    required this.ylim,
    required this.scheme,
  });

  final List<_Series> curves;
  final List<_Series> points;
  final List<double>? ylim;
  final ColorScheme scheme;

  void _label(
    Canvas canvas,
    String s,
    Offset anchor, {
    bool alignRight = false,
  }) {
    final tp = TextPainter(
      text: TextSpan(
        text: s,
        style: TextStyle(fontSize: 10, color: scheme.onSurfaceVariant),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final dx = alignRight ? anchor.dx - tp.width : anchor.dx - tp.width / 2;
    final dy = alignRight ? anchor.dy - tp.height / 2 : anchor.dy;
    tp.paint(canvas, Offset(dx, dy));
  }

  @override
  void paint(Canvas canvas, Size size) {
    const left = 46.0, right = 10.0, top = 10.0, bottom = 24.0;
    final area = Rect.fromLTRB(
      left,
      top,
      size.width - right,
      size.height - bottom,
    );

    final allX = <double>[], allY = <double>[];
    for (final s in [...curves, ...points]) {
      for (var i = 0; i < s.xs.length && i < s.ys.length; i++) {
        final x = s.xs[i], y = s.ys[i];
        if (x != null && y != null) {
          allX.add(x);
          allY.add(y);
        }
      }
    }
    if (allX.isEmpty) return;

    var x0 = allX.reduce(math.min), x1 = allX.reduce(math.max);
    var y0 = allY.reduce(math.min), y1 = allY.reduce(math.max);
    final yl = ylim;
    if (yl != null && yl.length == 2) {
      y0 = yl[0];
      y1 = yl[1];
    } else {
      final pad = (y1 - y0) * 0.05;
      y0 -= pad;
      y1 += pad;
    }
    if (x1 == x0) {
      x0 -= 1;
      x1 += 1;
    }
    if (y1 == y0) {
      y0 -= 1;
      y1 += 1;
    }

    double sx(double x) => area.left + (x - x0) / (x1 - x0) * area.width;
    double sy(double y) => area.bottom - (y - y0) / (y1 - y0) * area.height;

    // grid and tick labels
    final grid = Paint()
      ..color = scheme.outlineVariant.withValues(alpha: 0.5)
      ..strokeWidth = 1;
    for (var k = 0; k <= 4; k++) {
      final vx = x0 + (x1 - x0) * k / 4;
      final vy = y0 + (y1 - y0) * k / 4;
      canvas.drawLine(
        Offset(sx(vx), area.top),
        Offset(sx(vx), area.bottom),
        grid,
      );
      canvas.drawLine(
        Offset(area.left, sy(vy)),
        Offset(area.right, sy(vy)),
        grid,
      );
      _label(canvas, fmtG(vx, 3), Offset(sx(vx), area.bottom + 4));
      _label(
        canvas,
        fmtG(vy, 3),
        Offset(area.left - 4, sy(vy)),
        alignRight: true,
      );
    }

    // axes through zero
    final axis = Paint()
      ..color = scheme.outline
      ..strokeWidth = 1.2;
    if (y0 < 0 && y1 > 0) {
      canvas.drawLine(
        Offset(area.left, sy(0)),
        Offset(area.right, sy(0)),
        axis,
      );
    }
    if (x0 < 0 && x1 > 0) {
      canvas.drawLine(
        Offset(sx(0), area.top),
        Offset(sx(0), area.bottom),
        axis,
      );
    }

    canvas.save();
    canvas.clipRect(area);

    // filled areas first, then lines, then points
    for (final s in curves.where((s) => s.role.startsWith('fill'))) {
      final pts = <Offset>[];
      for (var i = 0; i < s.xs.length && i < s.ys.length; i++) {
        final x = s.xs[i], y = s.ys[i];
        if (x != null && y != null) pts.add(Offset(sx(x), sy(y)));
      }
      if (pts.length < 2) continue;
      final path = Path()..moveTo(pts.first.dx, sy(0));
      for (final p in pts) {
        path.lineTo(p.dx, p.dy);
      }
      path
        ..lineTo(pts.last.dx, sy(0))
        ..close();
      canvas.drawPath(
        path,
        Paint()
          ..color = _roleColor(s.role, scheme).withValues(alpha: 0.25)
          ..style = PaintingStyle.fill,
      );
    }

    for (final s in curves.where((s) => !s.role.startsWith('fill'))) {
      final path = Path();
      var penDown = false;
      for (var i = 0; i < s.xs.length && i < s.ys.length; i++) {
        final x = s.xs[i], y = s.ys[i];
        if (x == null || y == null) {
          penDown = false;
          continue;
        }
        if (penDown) {
          path.lineTo(sx(x), sy(y));
        } else {
          path.moveTo(sx(x), sy(y));
          penDown = true;
        }
      }
      canvas.drawPath(
        path,
        Paint()
          ..color = _roleColor(s.role, scheme)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2,
      );
    }

    for (final s in points) {
      final paint = Paint()..color = _roleColor(s.role, scheme);
      final radius = s.role == 'nodes' ? 2.5 : 4.5;
      for (var i = 0; i < s.xs.length && i < s.ys.length; i++) {
        final x = s.xs[i], y = s.ys[i];
        if (x != null && y != null) {
          canvas.drawCircle(Offset(sx(x), sy(y)), radius, paint);
        }
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_PlotPainter old) =>
      !identical(old.curves, curves) ||
      !identical(old.points, points) ||
      !identical(old.ylim, ylim) ||
      old.scheme != scheme;
}
