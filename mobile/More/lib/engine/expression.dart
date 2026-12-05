/// A small math-expression parser: text such as "x**3 - x - 2" or "2x*sin(x)"
/// becomes a tree that can be evaluated and differentiated symbolically.
library;

import 'dart:math' as math;

import 'errors.dart';

// ---------------------------------------------------------------------------
// Tree
// ---------------------------------------------------------------------------

abstract class Expr {
  const Expr();
  double eval(double x, double y);
  Expr diff(String v);
  bool dependsOn(String v);
  void collectVariables(Set<String> out);
}

class Num extends Expr {
  const Num(this.value);
  final double value;
  @override
  double eval(double x, double y) => value;
  @override
  Expr diff(String v) => const Num(0);
  @override
  bool dependsOn(String v) => false;
  @override
  void collectVariables(Set<String> out) {}
}

class Variable extends Expr {
  const Variable(this.name);
  final String name;
  @override
  double eval(double x, double y) => name == 'x' ? x : y;
  @override
  Expr diff(String v) => Num(name == v ? 1 : 0);
  @override
  bool dependsOn(String v) => name == v;
  @override
  void collectVariables(Set<String> out) => out.add(name);
}

class Neg extends Expr {
  const Neg(this.a);
  final Expr a;
  @override
  double eval(double x, double y) => -a.eval(x, y);
  @override
  Expr diff(String v) => _neg(a.diff(v));
  @override
  bool dependsOn(String v) => a.dependsOn(v);
  @override
  void collectVariables(Set<String> out) => a.collectVariables(out);
}

class Add extends Expr {
  const Add(this.a, this.b);
  final Expr a, b;
  @override
  double eval(double x, double y) => a.eval(x, y) + b.eval(x, y);
  @override
  Expr diff(String v) => _add(a.diff(v), b.diff(v));
  @override
  bool dependsOn(String v) => a.dependsOn(v) || b.dependsOn(v);
  @override
  void collectVariables(Set<String> out) {
    a.collectVariables(out);
    b.collectVariables(out);
  }
}

class Sub extends Expr {
  const Sub(this.a, this.b);
  final Expr a, b;
  @override
  double eval(double x, double y) => a.eval(x, y) - b.eval(x, y);
  @override
  Expr diff(String v) => _sub(a.diff(v), b.diff(v));
  @override
  bool dependsOn(String v) => a.dependsOn(v) || b.dependsOn(v);
  @override
  void collectVariables(Set<String> out) {
    a.collectVariables(out);
    b.collectVariables(out);
  }
}

class Mul extends Expr {
  const Mul(this.a, this.b);
  final Expr a, b;
  @override
  double eval(double x, double y) => a.eval(x, y) * b.eval(x, y);
  @override
  Expr diff(String v) => _add(_mul(a.diff(v), b), _mul(a, b.diff(v)));
  @override
  bool dependsOn(String v) => a.dependsOn(v) || b.dependsOn(v);
  @override
  void collectVariables(Set<String> out) {
    a.collectVariables(out);
    b.collectVariables(out);
  }
}

class Div extends Expr {
  const Div(this.a, this.b);
  final Expr a, b;
  @override
  double eval(double x, double y) {
    final d = b.eval(x, y);
    final n = a.eval(x, y);
    if (d == 0) {
      throw EvalException(EvalKind.divisionByZero, 'division by zero');
    }
    return n / d;
  }

  @override
  Expr diff(String v) =>
      _div(_sub(_mul(a.diff(v), b), _mul(a, b.diff(v))), _pow(b, const Num(2)));
  @override
  bool dependsOn(String v) => a.dependsOn(v) || b.dependsOn(v);
  @override
  void collectVariables(Set<String> out) {
    a.collectVariables(out);
    b.collectVariables(out);
  }
}

class Pow extends Expr {
  const Pow(this.a, this.b);
  final Expr a, b;
  @override
  double eval(double x, double y) {
    final base = a.eval(x, y);
    final exponent = b.eval(x, y);
    if (base == 0 && exponent < 0) {
      throw EvalException(EvalKind.divisionByZero, 'division by zero');
    }
    final r = math.pow(base, exponent).toDouble();
    if (r.isNaN && !base.isNaN && !exponent.isNaN) {
      throw EvalException(EvalKind.domain, 'math domain error');
    }
    if (r.isInfinite && base.isFinite && exponent.isFinite) {
      throw EvalException(EvalKind.overflow, 'numerical overflow');
    }
    return r;
  }

  @override
  Expr diff(String v) {
    final du = a.diff(v);
    final dv = b.diff(v);
    if (!b.dependsOn(v)) {
      return _mul(_mul(b, _pow(a, _sub(b, const Num(1)))), du);
    }
    if (!a.dependsOn(v)) {
      return _mul(_mul(this, Call('log', a)), dv);
    }
    return _mul(this, _add(_mul(dv, Call('log', a)), _div(_mul(b, du), a)));
  }

  @override
  bool dependsOn(String v) => a.dependsOn(v) || b.dependsOn(v);
  @override
  void collectVariables(Set<String> out) {
    a.collectVariables(out);
    b.collectVariables(out);
  }
}

class Call extends Expr {
  const Call(this.fn, this.arg);
  final String fn;
  final Expr arg;

  @override
  double eval(double x, double y) {
    final u = arg.eval(x, y);
    final r = _apply(fn, u);
    if (!r.isFinite && u.isFinite) {
      throw EvalException(EvalKind.overflow, 'numerical overflow');
    }
    return r;
  }

  static EvalException _domain() =>
      EvalException(EvalKind.domain, 'math domain error');

  static double _apply(String fn, double u) {
    switch (fn) {
      case 'sin':
        return math.sin(u);
      case 'cos':
        return math.cos(u);
      case 'tan':
        return math.tan(u);
      case 'asin':
        if (u < -1 || u > 1) throw _domain();
        return math.asin(u);
      case 'acos':
        if (u < -1 || u > 1) throw _domain();
        return math.acos(u);
      case 'atan':
        return math.atan(u);
      case 'sinh':
        return (math.exp(u) - math.exp(-u)) / 2;
      case 'cosh':
        return (math.exp(u) + math.exp(-u)) / 2;
      case 'tanh':
        if (u > 20) return 1;
        if (u < -20) return -1;
        final a = math.exp(u), b = math.exp(-u);
        return (a - b) / (a + b);
      case 'exp':
        return math.exp(u);
      case 'log':
      case 'ln':
        if (u <= 0) throw _domain();
        return math.log(u);
      case 'log10':
        if (u <= 0) throw _domain();
        return math.log(u) / math.ln10;
      case 'log2':
        if (u <= 0) throw _domain();
        return math.log(u) / math.ln2;
      case 'sqrt':
        if (u < 0) throw _domain();
        return math.sqrt(u);
      case 'cbrt':
        final c = math.pow(u.abs(), 1 / 3).toDouble();
        return u < 0 ? -c : c;
      case 'abs':
        return u.abs();
    }
    throw SolverException('Unknown function: $fn');
  }

  @override
  Expr diff(String v) {
    final du = arg.diff(v);
    final u = arg;
    final Expr outer;
    switch (fn) {
      case 'sin':
        outer = Call('cos', u);
      case 'cos':
        outer = _neg(Call('sin', u));
      case 'tan':
        outer = _div(const Num(1), _pow(Call('cos', u), const Num(2)));
      case 'asin':
        outer = _div(
          const Num(1),
          Call('sqrt', _sub(const Num(1), _pow(u, const Num(2)))),
        );
      case 'acos':
        outer = _neg(
          _div(
            const Num(1),
            Call('sqrt', _sub(const Num(1), _pow(u, const Num(2)))),
          ),
        );
      case 'atan':
        outer = _div(const Num(1), _add(const Num(1), _pow(u, const Num(2))));
      case 'sinh':
        outer = Call('cosh', u);
      case 'cosh':
        outer = Call('sinh', u);
      case 'tanh':
        outer = _sub(const Num(1), _pow(Call('tanh', u), const Num(2)));
      case 'exp':
        outer = Call('exp', u);
      case 'log':
      case 'ln':
        outer = _div(const Num(1), u);
      case 'log10':
        outer = _div(const Num(1), _mul(u, Num(math.ln10)));
      case 'log2':
        outer = _div(const Num(1), _mul(u, Num(math.ln2)));
      case 'sqrt':
        outer = _div(const Num(1), _mul(const Num(2), Call('sqrt', u)));
      case 'cbrt':
        outer = _div(
          const Num(1),
          _mul(const Num(3), _pow(Call('cbrt', u), const Num(2))),
        );
      case 'abs':
        outer = _div(u, Call('abs', u));
      default:
        throw SolverException('Unknown function: $fn');
    }
    return _mul(outer, du);
  }

  @override
  bool dependsOn(String v) => arg.dependsOn(v);
  @override
  void collectVariables(Set<String> out) => arg.collectVariables(out);
}

// Constructors that fold constants, so derivatives stay small.
Expr _neg(Expr a) {
  if (a is Num) return Num(-a.value);
  if (a is Neg) return a.a;
  return Neg(a);
}

Expr _add(Expr a, Expr b) {
  if (a is Num && b is Num) return Num(a.value + b.value);
  if (a is Num && a.value == 0) return b;
  if (b is Num && b.value == 0) return a;
  return Add(a, b);
}

Expr _sub(Expr a, Expr b) {
  if (a is Num && b is Num) return Num(a.value - b.value);
  if (b is Num && b.value == 0) return a;
  if (a is Num && a.value == 0) return _neg(b);
  return Sub(a, b);
}

Expr _mul(Expr a, Expr b) {
  if (a is Num && b is Num) return Num(a.value * b.value);
  if ((a is Num && a.value == 0) || (b is Num && b.value == 0)) {
    return const Num(0);
  }
  if (a is Num && a.value == 1) return b;
  if (b is Num && b.value == 1) return a;
  return Mul(a, b);
}

Expr _div(Expr a, Expr b) {
  if (b is Num && b.value == 1) return a;
  if (a is Num && a.value == 0 && b is Num && b.value != 0) {
    return const Num(0);
  }
  return Div(a, b);
}

Expr _pow(Expr a, Expr b) {
  if (b is Num && b.value == 1) return a;
  if (b is Num && b.value == 0) return const Num(1);
  return Pow(a, b);
}

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

const _functions = {
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', //
  'exp', 'log', 'ln', 'log10', 'log2', 'sqrt', 'cbrt', 'abs',
};

enum _T { number, name, plus, minus, star, slash, caret, lparen, rparen, end }

class _Token {
  const _Token(this.type, [this.text = '', this.number = 0]);
  final _T type;
  final String text;
  final double number;
}

final _numberPattern = RegExp(r'^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?');

List<_Token> _tokenize(String src) {
  final tokens = <_Token>[];
  var i = 0;
  while (i < src.length) {
    final c = src[i];
    if (c == ' ' || c == '\t' || c == '\n' || c == '\r') {
      i++;
    } else if (RegExp(r'[0-9.]').hasMatch(c)) {
      final m = _numberPattern.firstMatch(src.substring(i));
      if (m == null) throw const FormatException('bad number');
      tokens.add(_Token(_T.number, m.group(0)!, double.parse(m.group(0)!)));
      i += m.group(0)!.length;
    } else if (RegExp(r'[A-Za-z_]').hasMatch(c)) {
      var j = i;
      while (j < src.length && RegExp(r'[A-Za-z0-9_]').hasMatch(src[j])) {
        j++;
      }
      final word = src.substring(i, j).toLowerCase();
      i = j;
      if (_functions.contains(word) || word == 'pi') {
        tokens.add(_Token(_T.name, word));
      } else if (RegExp(r'^[xye]+$').hasMatch(word)) {
        for (final ch in word.split('')) {
          tokens.add(_Token(_T.name, ch)); // "xy" means x*y
        }
      } else {
        tokens.add(_Token(_T.name, word));
      }
    } else if (c == '+') {
      tokens.add(const _Token(_T.plus));
      i++;
    } else if (c == '-') {
      tokens.add(const _Token(_T.minus));
      i++;
    } else if (c == '*') {
      if (i + 1 < src.length && src[i + 1] == '*') {
        tokens.add(const _Token(_T.caret));
        i += 2;
      } else {
        tokens.add(const _Token(_T.star));
        i++;
      }
    } else if (c == '/') {
      tokens.add(const _Token(_T.slash));
      i++;
    } else if (c == '^') {
      tokens.add(const _Token(_T.caret));
      i++;
    } else if (c == '(' || c == '[') {
      tokens.add(const _Token(_T.lparen));
      i++;
    } else if (c == ')' || c == ']') {
      tokens.add(const _Token(_T.rparen));
      i++;
    } else {
      throw FormatException('unexpected character $c');
    }
  }
  tokens.add(const _Token(_T.end));
  return tokens;
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

class _Parser {
  _Parser(this.t);
  final List<_Token> t;
  var p = 0;

  _Token get cur => t[p];

  Expr parse() {
    final e = _expr();
    if (cur.type != _T.end) throw const FormatException('unexpected token');
    return e;
  }

  Expr _expr() {
    var left = _term();
    while (cur.type == _T.plus || cur.type == _T.minus) {
      final plus = cur.type == _T.plus;
      p++;
      final right = _term();
      left = plus ? Add(left, right) : Sub(left, right);
    }
    return left;
  }

  bool get _startsAtom =>
      cur.type == _T.number || cur.type == _T.name || cur.type == _T.lparen;

  Expr _term() {
    var left = _unary();
    while (true) {
      if (cur.type == _T.star || cur.type == _T.slash) {
        final times = cur.type == _T.star;
        p++;
        final right = _unary();
        left = times ? Mul(left, right) : Div(left, right);
      } else if (_startsAtom) {
        left = Mul(left, _power()); // implicit multiplication: 2x, 3(x+1)
      } else {
        return left;
      }
    }
  }

  Expr _unary() {
    if (cur.type == _T.minus) {
      p++;
      return Neg(_unary());
    }
    if (cur.type == _T.plus) {
      p++;
      return _unary();
    }
    return _power();
  }

  Expr _power() {
    final base = _atom();
    if (cur.type == _T.caret) {
      p++;
      return Pow(base, _unary());
    }
    return base;
  }

  Expr _atom() {
    final tok = cur;
    switch (tok.type) {
      case _T.number:
        p++;
        return Num(tok.number);
      case _T.lparen:
        p++;
        final e = _expr();
        if (cur.type != _T.rparen) throw const FormatException('missing )');
        p++;
        return e;
      case _T.name:
        p++;
        if (_functions.contains(tok.text)) {
          if (cur.type == _T.lparen) {
            p++;
            final arg = _expr();
            if (cur.type != _T.rparen) throw const FormatException('missing )');
            p++;
            return Call(tok.text, arg);
          }
          return Call(tok.text, _power()); // "sin x"
        }
        if (cur.type == _T.lparen &&
            tok.text != 'x' &&
            tok.text != 'y' &&
            tok.text != 'e' &&
            tok.text != 'pi') {
          throw SolverException('Unknown function: ${tok.text}');
        }
        if (tok.text == 'pi') return const Num(math.pi);
        if (tok.text == 'e') return const Num(math.e);
        return Variable(tok.text);
      default:
        throw const FormatException('unexpected token');
    }
  }
}

// ---------------------------------------------------------------------------
// Public API (same names and behaviour as engine/core/parser.py)
// ---------------------------------------------------------------------------

Expr _toExpr(String text, Set<String> allowed) {
  if (text.trim().isEmpty) throw SolverException('Enter a function');
  final Expr expr;
  try {
    expr = _Parser(_tokenize(text)).parse();
  } on FormatException {
    throw SolverException(
      'Cannot read the function. Use * for multiplication (5*x) '
      'and ** or ^ for powers',
    );
  }
  final used = <String>{};
  expr.collectVariables(used);
  final unknown = used.difference(allowed).toList()..sort();
  if (unknown.isNotEmpty) {
    final only = (allowed.toList()..sort()).join(' and ');
    throw SolverException(
      'Unknown variable: ${unknown.join(', ')}. Use only $only',
    );
  }
  return expr;
}

/// 'x**3 - x - 2' -> f(x)
double Function(double) parseFunction(String text) {
  final e = _toExpr(text, {'x'});
  return (x) => e.eval(x, 0);
}

/// Returns (f, f') where f' is computed symbolically.
(double Function(double), double Function(double)) parseFunctionAndDerivative(
  String text,
) {
  final e = _toExpr(text, {'x'});
  final d = e.diff('x');
  return ((x) => e.eval(x, 0), (x) => d.eval(x, 0));
}

/// 'x + y' -> f(x, y)   (for y' = f(x, y))
double Function(double, double) parseFunctionXY(String text) {
  final e = _toExpr(text, {'x', 'y'});
  return (x, y) => e.eval(x, y);
}

/// Numbers typed as text: '2', '1e-6', 'pi', '2*pi', '1/3'.
double parseNumber(String text, String name) {
  try {
    final e = _toExpr(text, {});
    final v = e.eval(0, 0);
    if (!v.isFinite) throw const FormatException('not finite');
    return v;
  } on SolverException {
    throw SolverException("'${text.trim()}' is not a valid number ($name)");
  } on FormatException {
    throw SolverException("'${text.trim()}' is not a valid number ($name)");
  }
}
