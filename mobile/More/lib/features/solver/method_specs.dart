/// What each screen asks the user for. Keys match backend/service.py, so the
/// engine reads the same input names as the Python version.
class FieldSpec {
  const FieldSpec(this.key, this.label, this.initial, {this.hint});

  final String key;
  final String label;
  final String initial;
  final String? hint;
}

class MethodSpec {
  const MethodSpec(this.id, this.title, this.description, this.fields);

  final String id;
  final String title;
  final String description;
  final List<FieldSpec> fields;
}

const _tol = FieldSpec('tol', 'Tolerance', '1e-6');

const rootFindingMethods = <MethodSpec>[
  MethodSpec(
    'bisection',
    'Bisection',
    'Halves [a, b] until the change is below the tolerance. '
        'Needs f(a) and f(b) with opposite signs.',
    [
      FieldSpec(
        'function',
        'f(x)',
        'x**3 - x - 2',
        hint: 'Use * for multiplication, ^ or ** for powers',
      ),
      FieldSpec('a', 'a', '1'),
      FieldSpec('b', 'b', '2'),
      _tol,
    ],
  ),
  MethodSpec(
    'newton_raphson',
    'Newton-Raphson',
    "x_new = x - f(x) / f'(x). The derivative is computed for you.",
    [
      FieldSpec('function', 'f(x)', 'x**3 - x - 2'),
      FieldSpec('x0', 'x0', '1.5'),
      _tol,
    ],
  ),
  MethodSpec(
    'secant',
    'Secant',
    'Like Newton without a derivative: uses the last two points.',
    [
      FieldSpec('function', 'f(x)', 'x**3 - x - 2'),
      FieldSpec('x0', 'x0', '1'),
      FieldSpec('x1', 'x1', '2'),
      _tol,
    ],
  ),
  MethodSpec(
    'fixed_point',
    'Fixed Point',
    'Iterates x_new = g(x). Give a tolerance, a number of iterations, or both.',
    [
      FieldSpec('function', 'g(x)', 'cos(x)'),
      FieldSpec('x0', 'x0', '1'),
      FieldSpec('tol', 'Tolerance (optional)', '1e-6'),
      FieldSpec('max_iter', 'Iterations (optional)', ''),
    ],
  ),
];

const _evalAt = FieldSpec('x_eval', 'Evaluate at x (optional)', '3');

const interpolationMethods = <MethodSpec>[
  MethodSpec(
    'newton_divided',
    'Newton divided',
    'Builds the divided-difference table and the interpolating polynomial.',
    [
      FieldSpec(
        'xs',
        'x values',
        '0, 1, 2, 4',
        hint: 'Separate with commas or spaces',
      ),
      FieldSpec('ys', 'y values', '1, 1, 2, 5'),
      _evalAt,
    ],
  ),
  MethodSpec(
    'lagrange',
    'Lagrange',
    'Shows every basis polynomial L_i(x) and the final polynomial.',
    [
      FieldSpec(
        'xs',
        'x values',
        '0, 1, 2, 4',
        hint: 'Separate with commas or spaces',
      ),
      FieldSpec('ys', 'y values', '1, 1, 2, 5'),
      _evalAt,
    ],
  ),
];

List<FieldSpec> _integrationFields(String n) => [
  const FieldSpec('function', 'f(x)', 'sin(x)'),
  const FieldSpec('a', 'a (lower limit)', '0'),
  const FieldSpec('b', 'b (upper limit)', 'pi', hint: 'pi, 2*pi, 1/3 work'),
  FieldSpec('n', 'n (intervals)', n),
];

final integrationMethods = <MethodSpec>[
  MethodSpec(
    'trapezoidal',
    'Trapezoidal',
    'Works for any n.',
    _integrationFields('4'),
  ),
  MethodSpec(
    'simpson',
    'Simpson',
    'Picks 1/3, 3/8 or both from n. For odd n that is not a multiple of 3 '
        'it uses 1/3 on the first n - 3 intervals and 3/8 on the last 3.',
    _integrationFields('5'),
  ),
  MethodSpec(
    'simpson_13',
    'Simpson 1/3',
    'n must be even.',
    _integrationFields('4'),
  ),
  MethodSpec(
    'simpson_38',
    'Simpson 3/8',
    'n must be a multiple of 3.',
    _integrationFields('6'),
  ),
];

const _odeFields = [
  FieldSpec('function', "f(x, y)  (y' = f)", 'x + y'),
  FieldSpec('x0', 'x0', '0'),
  FieldSpec('y0', 'y0', '1'),
  FieldSpec('h', 'Step h', '0.1'),
  FieldSpec(
    'x_end',
    'x end',
    '0.5',
    hint: '(x end - x0) must be a whole multiple of h',
  ),
  FieldSpec(
    'exact',
    'Exact y(x) (optional)',
    '2*exp(x) - x - 1',
    hint: 'Adds the exact value and the error to every row',
  ),
];

const odeMethods = <MethodSpec>[
  MethodSpec('euler', 'Euler', "y_next = y + h·f(x, y)", _odeFields),
  MethodSpec(
    'modified_euler',
    'Modified Euler (Heun)',
    'Predicts with Euler, then averages the two slopes.',
    _odeFields,
  ),
  MethodSpec(
    'runge_kutta4',
    'Runge-Kutta 4',
    'Fourth-order method: four slopes per step.',
    _odeFields,
  ),
];
