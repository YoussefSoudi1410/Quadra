/// Number formatting that matches Python's `:g`, `:.Nf` and `:.Ne`.
library;

String _stripZeros(String s) {
  if (!s.contains('.')) return s;
  var end = s.length;
  while (end > 0 && s[end - 1] == '0') {
    end--;
  }
  if (end > 0 && s[end - 1] == '.') end--;
  return s.substring(0, end);
}

String _nonFinite(double v) =>
    v.isNaN ? 'nan' : (v.isNegative ? '-inf' : 'inf');

String _exponent(int e) =>
    '${e < 0 ? '-' : '+'}${e.abs().toString().padLeft(2, '0')}';

/// Python `f"{v:g}"` / `f"{v:.{p}g}"` (default 6 significant digits).
String fmtG(double v, [int p = 6]) {
  if (!v.isFinite) return _nonFinite(v);
  if (v == 0) return '0';
  final exp = v.toStringAsExponential(p - 1);
  final at = exp.indexOf('e');
  final e = int.parse(exp.substring(at + 1));
  if (e < -4 || e >= p) {
    return '${_stripZeros(exp.substring(0, at))}e${_exponent(e)}';
  }
  return _stripZeros(v.toStringAsFixed(p - 1 - e));
}

/// Python `f"{v:.{d}f}"`.
String fmtF(double v, int d) =>
    v.isFinite ? v.toStringAsFixed(d) : _nonFinite(v);

/// Python `f"{v:.{d}e}"`.
String fmtE(double v, int d) {
  if (!v.isFinite) return _nonFinite(v);
  final exp = v.toStringAsExponential(d);
  final at = exp.indexOf('e');
  return '${exp.substring(0, at)}e${_exponent(int.parse(exp.substring(at + 1)))}';
}
