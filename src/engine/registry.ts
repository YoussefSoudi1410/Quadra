/**
 * Unified QUADRA Engine Registry covering ALL 14 numerical method entry points
 * across Root Finding, Integration, Interpolation, and ODE Solvers.
 * (Extends engine/registry.py which originally registered only integration solvers.)
 */

export type MethodCategory =
  | 'root_finding'
  | 'integration'
  | 'interpolation'
  | 'ode';

export type MethodId =
  | 'bisection'
  | 'newton_raphson'
  | 'secant'
  | 'fixed_point'
  | 'trapezoidal'
  | 'simpson'
  | 'simpson_13'
  | 'simpson_38'
  | 'simpson_report'
  | 'lagrange'
  | 'newton_divided'
  | 'euler'
  | 'modified_euler'
  | 'runge_kutta4';

export interface TableColumn {
  key: string;
  label: string;
  align: 'left' | 'right';
  format: 'int' | 'number' | 'scientific' | 'text';
}

export interface MethodVariable {
  symbol: string;
  latex: string;
  meaning: string;
}

export interface MethodPreset {
  label: string;
  params: Record<string, string>;
  points?: Array<{ x: string; y: string }>;
}

export interface MethodDefinition {
  id: MethodId;
  name: string;
  shortName: string;
  category: MethodCategory;
  categoryLabel: string;
  sourceFile: string;
  description: string;
  formulaLatex: string;
  secondaryFormulaLatex?: string;
  variables: MethodVariable[];
  algorithmSteps: string[];
  convergenceCondition: string;
  advantages: string[];
  limitations: string[];
  useCases: string[];
  columns: TableColumn[];
  defaultParams: Record<string, string>;
  defaultPoints?: Array<{ x: string; y: string }>;
  presets: MethodPreset[];
}

export const CATEGORY_LABELS: Record<MethodCategory, string> = {
  root_finding: 'Root Finding',
  integration: 'Numerical Integration',
  interpolation: 'Interpolation',
  ode: 'Differential Equations',
};

export const METHOD_DEFINITIONS: MethodDefinition[] = [
  // ===================== ROOT FINDING =====================
  {
    id: 'bisection',
    name: 'Bisection Method',
    shortName: 'Bisection',
    category: 'root_finding',
    categoryLabel: 'Root Finding',
    sourceFile: 'engine/root_finding/bisection.py',
    description:
      'Bracketing method that repeatedly halves an interval [a, b] where f(a) and f(b) have opposite signs, guaranteed to trap a continuous root.',
    formulaLatex: 'c = \\frac{a + b}{2}, \\quad e_n = |c_n - c_{n-1}|',
    variables: [
      { symbol: 'a, b', latex: 'a,\\, b', meaning: 'Lower and upper bracket endpoints with f(a)·f(b) ≤ 0' },
      { symbol: 'c', latex: 'c', meaning: 'Midpoint estimate of the root at the current iteration' },
      { symbol: 'f(c)', latex: 'f(c)', meaning: 'Function value evaluated at midpoint c' },
      { symbol: 'tol', latex: '\\varepsilon', meaning: 'Absolute stopping tolerance on |cₙ − cₙ₋₁|' },
    ],
    algorithmSteps: [
      'Verify a < b and f(a)·f(b) ≤ 0 so a sign change exists.',
      'Compute midpoint c = (a + b) / 2 and evaluate f(c).',
      'Compute error = |cₙ − cₙ₋₁| (after the first iteration).',
      'Stop if f(c) = 0 or error < tolerance.',
      'Replace b with c if f(a)·f(c) < 0; otherwise replace a with c and repeat.',
    ],
    convergenceCondition:
      'Guaranteed linear convergence (rate 1/2 per step) whenever f is continuous on [a, b] and f(a)·f(b) < 0.',
    advantages: [
      'Always converges when a valid sign-change bracket is supplied.',
      'No derivative calculation required.',
      'Simple, predictable error bound: halves the bracket every step.',
    ],
    limitations: [
      'Slow linear convergence compared with Newton-Raphson or Secant.',
      'Cannot detect even-multiplicity roots that touch but do not cross the x-axis.',
      'Requires knowing two initial bracketing points with opposite signs.',
    ],
    useCases: [
      'Finding a safe initial bracket before switching to Newton-Raphson.',
      'Non-differentiable or noisy continuous functions.',
      'High-reliability engineering safety root bounds.',
    ],
    columns: [
      { key: 'n', label: 'Iter', align: 'right', format: 'int' },
      { key: 'a', label: 'a', align: 'right', format: 'number' },
      { key: 'b', label: 'b', align: 'right', format: 'number' },
      { key: 'c', label: 'c (Midpoint)', align: 'right', format: 'number' },
      { key: 'f(c)', label: 'f(c)', align: 'right', format: 'scientific' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: 'x^3 - x - 2',
      a: '1',
      b: '2',
      tol: '1e-6',
      maxIter: '100',
    },
    presets: [
      { label: 'Cubic: x³ − x − 2', params: { expr: 'x^3 - x - 2', a: '1', b: '2', tol: '1e-6', maxIter: '100' } },
      { label: 'Trig: cos(x) − x', params: { expr: 'cos(x) - x', a: '0', b: '1', tol: '1e-6', maxIter: '100' } },
      { label: 'Exp: e^(−x) − x', params: { expr: 'exp(-x) - x', a: '0', b: '1', tol: '1e-6', maxIter: '100' } },
    ],
  },
  {
    id: 'newton_raphson',
    name: 'Newton-Raphson Method',
    shortName: 'Newton-Raphson',
    category: 'root_finding',
    categoryLabel: 'Root Finding',
    sourceFile: 'engine/root_finding/newton_raphson.py',
    description:
      'Open root-finding method using the tangent line at the current estimate to project directly onto the x-axis. Uses exact symbolic differentiation.',
    formulaLatex: 'x_{n+1} = x_n - \\frac{f(x_n)}{f\'(x_n)}',
    variables: [
      { symbol: 'x_n', latex: 'x_n', meaning: 'Current approximation of the root' },
      { symbol: 'f(x_n)', latex: 'f(x_n)', meaning: 'Function value at xₙ' },
      { symbol: "f'(x_n)", latex: "f'(x_n)", meaning: 'Exact symbolic derivative evaluated at xₙ' },
      { symbol: 'x_{n+1}', latex: 'x_{n+1}', meaning: 'Next root estimate (x-intercept of tangent line)' },
    ],
    algorithmSteps: [
      "Parse f(x) and compute its symbolic derivative f'(x) automatically.",
      "Evaluate f(xₙ) and f'(xₙ) at the current guess.",
      "Abort with division-by-zero warning if f'(xₙ) = 0.",
      "Update xₙ₊₁ = xₙ − f(xₙ) / f'(xₙ) and compute error = |xₙ₊₁ − xₙ|.",
      'Repeat until error < tolerance or max iterations reached.',
    ],
    convergenceCondition:
      "Quadratic convergence near a simple root (f'(r) ≠ 0) when x₀ is sufficiently close.",
    advantages: [
      'Extremely fast quadratic convergence near simple roots.',
      'Requires only a single initial guess x₀.',
      'Exact symbolic derivative computed automatically by QUADRA.',
    ],
    limitations: [
      "Fails when f'(xₙ) = 0 (horizontal tangent).",
      'May diverge or cycle if the initial guess is far from a root.',
      'Convergence slows to linear for multiple roots.',
    ],
    useCases: [
      'Rapid high-precision root polishing for smooth analytic equations.',
      'Solving transcendental physics and thermodynamics equations.',
      'Inverse function evaluations (e.g., computing square roots or rates).',
    ],
    columns: [
      { key: 'n', label: 'Iter', align: 'right', format: 'int' },
      { key: 'x', label: 'xₙ', align: 'right', format: 'number' },
      { key: 'f(x)', label: 'f(xₙ)', align: 'right', format: 'scientific' },
      { key: "f'(x)", label: "f'(xₙ)", align: 'right', format: 'number' },
      { key: 'x_new', label: 'xₙ₊₁', align: 'right', format: 'number' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: 'x^3 - x - 2',
      x0: '1.5',
      tol: '1e-6',
      maxIter: '100',
    },
    presets: [
      { label: 'Cubic: x³ − x − 2', params: { expr: 'x^3 - x - 2', x0: '1.5', tol: '1e-6', maxIter: '100' } },
      { label: 'Trig: cos(x) − x', params: { expr: 'cos(x) - x', x0: '0.5', tol: '1e-8', maxIter: '100' } },
      { label: 'Log: x·ln(x) − 1', params: { expr: 'x*ln(x) - 1', x0: '2', tol: '1e-7', maxIter: '100' } },
    ],
  },
  {
    id: 'secant',
    name: 'Secant Method',
    shortName: 'Secant',
    category: 'root_finding',
    categoryLabel: 'Root Finding',
    sourceFile: 'engine/root_finding/secant.py',
    description:
      'Derivative-free open method that replaces the tangent line in Newton-Raphson with a secant line through the two most recent points.',
    formulaLatex: 'x_{n+1} = x_n - f(x_n)\\frac{x_n - x_{n-1}}{f(x_n) - f(x_{n-1})}',
    variables: [
      { symbol: 'x₀, x₁', latex: 'x_0,\\, x_1', meaning: 'Two recent approximations (need not bracket the root)' },
      { symbol: 'f(x₀), f(x₁)', latex: 'f(x_0),\\, f(x_1)', meaning: 'Function values defining the secant slope' },
      { symbol: 'x₂', latex: 'x_2', meaning: 'x-intercept of the secant chord' },
    ],
    algorithmSteps: [
      'Start with two initial estimates x₀ and x₁.',
      'Evaluate f(x₀) and f(x₁); stop if f(x₁) = f(x₀).',
      'Compute x₂ = x₁ − f(x₁)·(x₁ − x₀) / (f(x₁) − f(x₀)).',
      'Compute error = |x₂ − x₁|; stop if error < tolerance.',
      'Shift (x₀, x₁) ← (x₁, x₂) and repeat.',
    ],
    convergenceCondition:
      'Superlinear convergence (golden ratio order φ ≈ 1.618) near a simple root for close starting guesses.',
    advantages: [
      'Superlinear convergence without needing analytical derivatives.',
      'Only one new function evaluation per iteration after the start.',
      'Does not require opposite signs at x₀ and x₁.',
    ],
    limitations: [
      'Can divide by zero if f(x₁) = f(x₀).',
      'May diverge for poorly chosen starting points.',
      'Slightly slower order than Newton-Raphson (1.618 vs 2.0).',
    ],
    useCases: [
      'Expensive or implicit functions where derivatives are hard to derive.',
      'Numerical root finding on black-box physical models.',
      'Fast alternative to Newton-Raphson when finite differences are noisy.',
    ],
    columns: [
      { key: 'n', label: 'Iter', align: 'right', format: 'int' },
      { key: 'x0', label: 'xₙ₋₁', align: 'right', format: 'number' },
      { key: 'x1', label: 'xₙ', align: 'right', format: 'number' },
      { key: 'f(x0)', label: 'f(xₙ₋₁)', align: 'right', format: 'scientific' },
      { key: 'f(x1)', label: 'f(xₙ)', align: 'right', format: 'scientific' },
      { key: 'x2', label: 'xₙ₊₁', align: 'right', format: 'number' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: 'x^3 - x - 2',
      x0: '1',
      x1: '2',
      tol: '1e-6',
      maxIter: '100',
    },
    presets: [
      { label: 'Cubic: x³ − x − 2', params: { expr: 'x^3 - x - 2', x0: '1', x1: '2', tol: '1e-6', maxIter: '100' } },
      { label: 'Exp: e^x − 3x', params: { expr: 'exp(x) - 3*x', x0: '0', x1: '1', tol: '1e-6', maxIter: '100' } },
      { label: 'Trig: sin(x) − x/2', params: { expr: 'sin(x) - x/2', x0: '1.5', x1: '2.2', tol: '1e-6', maxIter: '100' } },
    ],
  },
  {
    id: 'fixed_point',
    name: 'Fixed-Point Iteration',
    shortName: 'Fixed-Point',
    category: 'root_finding',
    categoryLabel: 'Root Finding',
    sourceFile: 'engine/root_finding/fixed_point.py',
    description:
      'Solves x = g(x) by repeated substitution xₙ₊₁ = g(xₙ). Includes automatic symbolic derivative slope check |g′(x₀)| < 1 and cobweb visualization.',
    formulaLatex: 'x_{n+1} = g(x_n), \\quad |g\'(x_0)| < 1',
    variables: [
      { symbol: 'g(x)', latex: 'g(x)', meaning: 'Rearranged iteration function from f(x) = 0 to x = g(x)' },
      { symbol: 'x₀', latex: 'x_0', meaning: 'Initial starting guess' },
      { symbol: "|g'(x₀)|", latex: "|g'(x_0)|", meaning: 'Local contraction slope warning check' },
    ],
    algorithmSteps: [
      "Compute g'(x₀) symbolically to warn if |g'(x₀)| ≥ 1.",
      'Evaluate xₙ₊₁ = g(xₙ) and compute error = |xₙ₊₁ − xₙ|.',
      'Abort if |xₙ₊₁| exceeds the divergence threshold (10¹²).',
      'Stop when error < tolerance or max iterations are completed.',
    ],
    convergenceCondition:
      "Converges locally (linearly) if g is continuously differentiable and |g'(x)| < 1 near the fixed point.",
    advantages: [
      'Conceptually simple with intuitive cobweb diagram behavior.',
      'Allows running for a fixed iteration count or until tolerance is met.',
      'Easily extends to systems of nonlinear equations.',
    ],
    limitations: [
      'Sensitive to how f(x) = 0 is rearranged into x = g(x).',
      "Diverges when |g'(x)| ≥ 1 near the root.",
      'Typically linear and slower than Newton-Raphson.',
    ],
    useCases: [
      'Contraction mapping studies and dynamical equilibrium analysis.',
      'Solving implicit engineering correlations (e.g., Colebrook friction).',
      'Classroom demonstration of cobweb convergence vs divergence.',
    ],
    columns: [
      { key: 'n', label: 'Iter', align: 'right', format: 'int' },
      { key: 'x', label: 'xₙ', align: 'right', format: 'number' },
      { key: 'g(x)', label: 'g(xₙ)', align: 'right', format: 'number' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: '(x + 2)^(1/3)',
      x0: '1.5',
      tol: '1e-6',
      maxIter: '100',
    },
    presets: [
      { label: 'Cube root: (x + 2)^(1/3)', params: { expr: '(x + 2)^(1/3)', x0: '1.5', tol: '1e-6', maxIter: '100' } },
      { label: 'Dottie: cos(x)', params: { expr: 'cos(x)', x0: '0.5', tol: '1e-6', maxIter: '100' } },
      { label: 'Exp decay: exp(−x)', params: { expr: 'exp(-x)', x0: '0.5', tol: '1e-6', maxIter: '100' } },
    ],
  },

  // ===================== INTEGRATION =====================
  {
    id: 'trapezoidal',
    name: 'Trapezoidal Rule',
    shortName: 'Trapezoidal',
    category: 'integration',
    categoryLabel: 'Numerical Integration',
    sourceFile: 'engine/integration/trapezoidal.py',
    description:
      'Composite quadrature rule that divides [a, b] into n equal sub-intervals and approximates the curve over each strip with a straight-line trapezoid.',
    formulaLatex: 'I \\approx \\frac{h}{2}\\left[f(x_0) + 2\\sum_{i=1}^{n-1} f(x_i) + f(x_n)\\right], \\quad h = \\frac{b-a}{n}',
    variables: [
      { symbol: 'a, b', latex: 'a,\\, b', meaning: 'Lower and upper limits of definite integration (a < b)' },
      { symbol: 'n', latex: 'n', meaning: 'Number of equal sub-intervals (any integer ≥ 1)' },
      { symbol: 'h', latex: 'h', meaning: 'Uniform step width (b − a) / n' },
      { symbol: 'coeff', latex: 'c_i', meaning: 'Composite quadrature weight (1 at endpoints, 2 inside)' },
    ],
    algorithmSteps: [
      'Validate a < b and n is a positive integer.',
      'Compute step size h = (b − a) / n and nodes xᵢ = a + i·h.',
      'Assign weights 1 to endpoints (i = 0, n) and 2 to interior nodes.',
      'Multiply f(xᵢ) by its weight and accumulate using compensated summation.',
      'Multiply total weighted sum by h / 2.',
    ],
    convergenceCondition:
      'Global truncation error is O(h²), proportional to −((b−a)h²/12)·f″(ξ). Works for every integer n ≥ 1.',
    advantages: [
      'Works for any positive integer n (odd or even).',
      'Exact for all linear functions and very stable on periodic functions.',
      'Straightforward geometric interpretation with trapezoid strips.',
    ],
    limitations: [
      'Lower accuracy order O(h²) than Simpson rules on smooth curves.',
      'Needs more sub-intervals for high curvature integrands.',
    ],
    useCases: [
      'Baseline numerical integration when n = 1 or n is arbitrary.',
      'Integrating tabulated or sensor time-series data.',
      'Fast spectral integration of smooth periodic functions.',
    ],
    columns: [
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'f(x)', label: 'f(xᵢ)', align: 'right', format: 'number' },
      { key: 'coeff', label: 'Coeff', align: 'right', format: 'int' },
      { key: 'term', label: 'Coeff · f(xᵢ)', align: 'right', format: 'number' },
    ],
    defaultParams: {
      expr: 'sin(x)',
      a: '0',
      b: 'pi',
      n: '8',
    },
    presets: [
      { label: 'Sine: sin(x) on [0, π]', params: { expr: 'sin(x)', a: '0', b: 'pi', n: '8' } },
      { label: 'Gaussian: exp(−x²) on [0, 2]', params: { expr: 'exp(-x^2)', a: '0', b: '2', n: '10' } },
      { label: 'Rational: 1/(1 + x²) on [0, 1]', params: { expr: '1 / (1 + x^2)', a: '0', b: '1', n: '6' } },
    ],
  },
  {
    id: 'simpson_13',
    name: "Simpson's 1/3 Rule",
    shortName: 'Simpson 1/3',
    category: 'integration',
    categoryLabel: 'Numerical Integration',
    sourceFile: 'engine/integration/simpson_13.py',
    description:
      'Composite parabolic quadrature fitting one quadratic polynomial through every pair of sub-intervals. Requires an even number of intervals n.',
    formulaLatex: 'I \\approx \\frac{h}{3}\\left[f(x_0) + 4\\sum_{i\\text{ odd}} f(x_i) + 2\\sum_{\\substack{i\\text{ even}\\\\0<i<n}} f(x_i) + f(x_n)\\right]',
    variables: [
      { symbol: 'n', latex: 'n', meaning: 'Even integer number of intervals (n mod 2 = 0)' },
      { symbol: 'h', latex: 'h', meaning: 'Step width (b − a) / n' },
      { symbol: 'coeff', latex: 'c_i', meaning: 'Weight pattern: 1, 4, 2, 4, …, 4, 1' },
    ],
    algorithmSteps: [
      'Validate a < b and confirm n is an even integer.',
      'Compute step size h = (b − a) / n.',
      'Assign weight 1 at endpoints, 4 at odd nodes, and 2 at interior even nodes.',
      'Sum weighted function values using compensated summation and scale by h / 3.',
    ],
    convergenceCondition:
      'Fourth-order accuracy O(h⁴). Exact for all polynomials up to degree 3.',
    advantages: [
      'Significantly more accurate than Trapezoidal Rule for smooth functions.',
      'Exact for cubic polynomials despite using quadratic arcs.',
    ],
    limitations: [
      'Strictly requires an even number of intervals n.',
    ],
    useCases: [
      'High-accuracy definite integration of smooth analytic functions.',
      'Physics work, impulse, and cumulative distribution integrals.',
    ],
    columns: [
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'f(x)', label: 'f(xᵢ)', align: 'right', format: 'number' },
      { key: 'coeff', label: 'Coeff', align: 'right', format: 'int' },
      { key: 'term', label: 'Coeff · f(xᵢ)', align: 'right', format: 'number' },
    ],
    defaultParams: {
      expr: '1 / (1 + x^2)',
      a: '0',
      b: '1',
      n: '6',
    },
    presets: [
      { label: 'π/4: 1/(1 + x²) on [0, 1]', params: { expr: '1 / (1 + x^2)', a: '0', b: '1', n: '6' } },
      { label: 'Sine: sin(x) on [0, π]', params: { expr: 'sin(x)', a: '0', b: 'pi', n: '8' } },
      { label: 'Cubic: x³ + 2x on [0, 4]', params: { expr: 'x^3 + 2*x', a: '0', b: '4', n: '4' } },
    ],
  },
  {
    id: 'simpson_38',
    name: "Simpson's 3/8 Rule",
    shortName: 'Simpson 3/8',
    category: 'integration',
    categoryLabel: 'Numerical Integration',
    sourceFile: 'engine/integration/simpson_38.py',
    description:
      'Composite cubic quadrature fitting a third-degree polynomial across every group of three sub-intervals. Requires n to be divisible by 3.',
    formulaLatex: 'I \\approx \\frac{3h}{8}\\left[f(x_0) + 3f(x_1) + 3f(x_2) + 2f(x_3) + \\cdots + f(x_n)\\right]',
    variables: [
      { symbol: 'n', latex: 'n', meaning: 'Integer number of intervals divisible by 3 (n mod 3 = 0)' },
      { symbol: 'h', latex: 'h', meaning: 'Step width (b − a) / n' },
      { symbol: 'coeff', latex: 'c_i', meaning: 'Weight pattern: 1, 3, 3, 2, 3, 3, 2, …, 1' },
    ],
    algorithmSteps: [
      'Validate a < b and confirm n is divisible by 3.',
      'Compute step size h = (b − a) / n.',
      'Assign weight 1 at endpoints, 2 at interior multiples of 3, and 3 elsewhere.',
      'Sum weighted evaluations and scale by 3h / 8.',
    ],
    convergenceCondition:
      'Fourth-order accuracy O(h⁴). Exact for all polynomials up to degree 3.',
    advantages: [
      'Handles odd interval counts that are multiples of 3 (such as n = 3, 9, 15).',
      'Pairs with Simpson 1/3 for composite odd-interval integration.',
    ],
    limitations: [
      'Strictly requires n to be divisible by 3.',
    ],
    useCases: [
      'Integrating over multiples of 3 sub-intervals.',
      'Combined Simpson rule tail block for odd n not divisible by 3.',
    ],
    columns: [
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'f(x)', label: 'f(xᵢ)', align: 'right', format: 'number' },
      { key: 'coeff', label: 'Coeff', align: 'right', format: 'int' },
      { key: 'term', label: 'Coeff · f(xᵢ)', align: 'right', format: 'number' },
    ],
    defaultParams: {
      expr: '1 / (1 + x^2)',
      a: '0',
      b: '1',
      n: '6',
    },
    presets: [
      { label: 'π/4: 1/(1 + x²) on [0, 1]', params: { expr: '1 / (1 + x^2)', a: '0', b: '1', n: '6' } },
      { label: 'Exp: exp(x) on [0, 3]', params: { expr: 'exp(x)', a: '0', b: '3', n: '9' } },
    ],
  },
  {
    id: 'simpson',
    name: "Simpson's Rule (Auto)",
    shortName: 'Simpson Auto',
    category: 'integration',
    categoryLabel: 'Numerical Integration',
    sourceFile: 'engine/integration/simpson.py',
    description:
      'Automatically chooses Simpson 1/3 (even n), Simpson 3/8 (odd multiple of 3), or a combined 1/3 + 3/8 split (any other odd n ≥ 5).',
    formulaLatex: 'n \\text{ even} \\to \\tfrac{1}{3}, \\quad 3 \\mid n \\to \\tfrac{3}{8}, \\quad \\text{else } (n-3)\\cdot\\tfrac{1}{3} + 3\\cdot\\tfrac{3}{8}',
    variables: [
      { symbol: 'n', latex: 'n', meaning: 'Any integer interval count n ≥ 2' },
      { symbol: 'rule', latex: '\\text{rule}', meaning: 'Automatically selected quadrature combination' },
    ],
    algorithmSteps: [
      'Validate n ≥ 2 and determine divisibility by 2 and 3.',
      'Apply Simpson 1/3 if n is even.',
      'Apply Simpson 3/8 if n is odd and divisible by 3.',
      'Otherwise split at m = a + (n − 3)h: 1/3 on [a, m] and 3/8 on [m, b].',
    ],
    convergenceCondition:
      'Fourth-order accuracy O(h⁴) across every valid integer n ≥ 2.',
    advantages: [
      'Removes the parity/divisibility restriction from Simpson quadrature.',
      'Clearly tags each node with the rule (1/3 or 3/8) applied to it.',
    ],
    limitations: [
      'Requires at least n = 2 sub-intervals (use Trapezoidal for n = 1).',
    ],
    useCases: [
      'General-purpose Simpson integration regardless of interval count.',
      'Demonstrating mixed 1/3 + 3/8 splitting for n = 5, 7, 11.',
    ],
    columns: [
      { key: 'rule', label: 'Rule', align: 'left', format: 'text' },
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'f(x)', label: 'f(xᵢ)', align: 'right', format: 'number' },
      { key: 'coeff', label: 'Coeff', align: 'right', format: 'int' },
      { key: 'term', label: 'Coeff · f(xᵢ)', align: 'right', format: 'number' },
    ],
    defaultParams: {
      expr: 'sin(x)',
      a: '0',
      b: 'pi',
      n: '5',
    },
    presets: [
      { label: 'Mixed (n=5): sin(x) on [0, π]', params: { expr: 'sin(x)', a: '0', b: 'pi', n: '5' } },
      { label: 'Pure 3/8 (n=9): exp(−x²) on [0, 2]', params: { expr: 'exp(-x^2)', a: '0', b: '2', n: '9' } },
      { label: 'Pure 1/3 (n=8): x^2 on [0, 4]', params: { expr: 'x^2', a: '0', b: '4', n: '8' } },
    ],
  },
  {
    id: 'simpson_report',
    name: 'Simpson Diagnostic Report',
    shortName: 'Simpson Report',
    category: 'integration',
    categoryLabel: 'Numerical Integration',
    sourceFile: 'engine/integration/simpson.py',
    description:
      'Compares Simpson 1/3 and Simpson 3/8 for the given n, explains why each rule applies or does not apply, and computes every applicable result.',
    formulaLatex: 'I_{1/3} \\text{ vs. } I_{3/8} \\text{ (with eligibility verdicts)}',
    variables: [
      { symbol: 'n', latex: 'n', meaning: 'Interval count to test against 1/3 (even) and 3/8 (multiple of 3)' },
      { symbol: 'verdicts', latex: 'V', meaning: 'Per-rule applicability explanation generated by the engine' },
    ],
    algorithmSteps: [
      'Check if n is divisible by 2 (Simpson 1/3) and by 3 (Simpson 3/8).',
      'Compute every applicable rule and record exact explanations.',
      'When neither fits alone (e.g., n = 5), automatically execute and explain the split.',
    ],
    convergenceCondition:
      'Fourth-order O(h⁴) accuracy for both rules wherever applicable.',
    advantages: [
      'Ideal for students learning when 1/3, 3/8, both, or a split apply.',
      'Shows direct side-by-side comparison when n is a multiple of 6.',
    ],
    limitations: [
      'Produces longer step tables when both rules run (e.g., n = 6, 12).',
    ],
    useCases: [
      'Classroom verification and homework checking for Simpson eligibility.',
      'Comparing Simpson 1/3 vs 3/8 accuracy at n = 6 or n = 12.',
    ],
    columns: [
      { key: 'rule', label: 'Rule', align: 'left', format: 'text' },
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'f(x)', label: 'f(xᵢ)', align: 'right', format: 'number' },
      { key: 'coeff', label: 'Coeff', align: 'right', format: 'int' },
      { key: 'term', label: 'Coeff · f(xᵢ)', align: 'right', format: 'number' },
    ],
    defaultParams: {
      expr: '1 / (1 + x^2)',
      a: '0',
      b: '1',
      n: '6',
    },
    presets: [
      { label: 'Both apply (n=6): 1/(1+x²)', params: { expr: '1 / (1 + x^2)', a: '0', b: '1', n: '6' } },
      { label: 'Split needed (n=5): sin(x)', params: { expr: 'sin(x)', a: '0', b: 'pi', n: '5' } },
      { label: 'Only 3/8 (n=9): exp(x)', params: { expr: 'exp(x)', a: '0', b: '1', n: '9' } },
    ],
  },

  // ===================== INTERPOLATION =====================
  {
    id: 'lagrange',
    name: 'Lagrange Interpolation',
    shortName: 'Lagrange',
    category: 'interpolation',
    categoryLabel: 'Interpolation',
    sourceFile: 'engine/interpolation/lagrange.py',
    description:
      'Constructs the unique degree (n − 1) interpolating polynomial passing through n distinct data points as a linear combination of Lagrange basis polynomials.',
    formulaLatex: 'P(x) = \\sum_{i=0}^{n-1} y_i L_i(x), \\quad L_i(x) = \\prod_{j \\ne i} \\frac{x - x_j}{x_i - x_j}',
    variables: [
      { symbol: '(xᵢ, yᵢ)', latex: '(x_i, y_i)', meaning: 'Known data points with distinct x values' },
      { symbol: 'Lᵢ(x)', latex: 'L_i(x)', meaning: 'i-th Lagrange basis polynomial (1 at xᵢ, 0 at all other xⱼ)' },
      { symbol: 'x_eval', latex: 'x_{\\text{eval}}', meaning: 'Optional target coordinate to evaluate P(x)' },
    ],
    algorithmSteps: [
      'Validate equal x/y lengths, at least 2 points, and distinct x values.',
      'Build each basis polynomial Lᵢ(x) = ∏(x − xⱼ)/(xᵢ − xⱼ) for j ≠ i.',
      'Expand ∑ yᵢ·Lᵢ(x) to obtain the canonical power-form polynomial P(x).',
      'If x_eval is given, evaluate each Lᵢ(x_eval) and sum yᵢ·Lᵢ(x_eval).',
    ],
    convergenceCondition:
      'Uniquely exact at all data nodes. High-degree equally spaced sets may exhibit Runge oscillations near boundaries.',
    advantages: [
      'Works directly for unevenly spaced x values.',
      'Produces the explicit basis functions Lᵢ(x) and expanded polynomial.',
    ],
    limitations: [
      'Adding a new data point requires recomputing all basis polynomials.',
      'Susceptible to Runge phenomenon at high polynomial degrees.',
    ],
    useCases: [
      'Estimating intermediate values from small experimental tables.',
      'Deriving finite-difference and quadrature weights analytically.',
    ],
    columns: [
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'xi', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'yi', label: 'yᵢ', align: 'right', format: 'number' },
      { key: 'L_i(x)', label: 'Basis Lᵢ(x)', align: 'left', format: 'text' },
      { key: 'L_i(x_eval)', label: 'Lᵢ(x_eval)', align: 'right', format: 'number' },
      { key: 'yi*L_i', label: 'yᵢ · Lᵢ(x_eval)', align: 'right', format: 'number' },
    ],
    defaultParams: {
      xEval: '2.5',
    },
    defaultPoints: [
      { x: '0', y: '1' },
      { x: '1', y: '3' },
      { x: '2', y: '2' },
      { x: '4', y: '5' },
    ],
    presets: [
      {
        label: '4-point smooth curve',
        params: { xEval: '2.5' },
        points: [
          { x: '0', y: '1' },
          { x: '1', y: '3' },
          { x: '2', y: '2' },
          { x: '4', y: '5' },
        ],
      },
      {
        label: 'Quadratic: y = x² + 1',
        params: { xEval: '1.5' },
        points: [
          { x: '-1', y: '2' },
          { x: '0', y: '1' },
          { x: '2', y: '5' },
        ],
      },
    ],
  },
  {
    id: 'newton_divided',
    name: 'Newton Divided Differences',
    shortName: 'Newton Divided',
    category: 'interpolation',
    categoryLabel: 'Interpolation',
    sourceFile: 'engine/interpolation/newton_divided.py',
    description:
      'Constructs the same unique degree (n − 1) polynomial incrementally using a triangular divided-difference table and evaluates via nested Horner multiplication.',
    formulaLatex: 'P(x) = a_0 + a_1(x - x_0) + a_2(x - x_0)(x - x_1) + \\cdots',
    variables: [
      { symbol: 'aₖ', latex: 'a_k', meaning: 'k-th order divided difference f[x₀, …, xₖ] (top edge of table)' },
      { symbol: 'x_eval', latex: 'x_{\\text{eval}}', meaning: 'Optional coordinate evaluated with nested multiplication' },
    ],
    algorithmSteps: [
      'Place the y values in column 0 of the divided-difference table.',
      'Compute order k entries: (prev[i+1] − prev[i]) / (x[i+k] − x[i]).',
      'Read the Newton coefficients from the top diagonal f[x₀, …, xₖ].',
      'Expand into power form and evaluate P(x_eval) with nested multiplication.',
    ],
    convergenceCondition:
      'Produces the mathematically identical unique interpolating polynomial as Lagrange.',
    advantages: [
      'Adding a new data point only adds one new diagonal to the table.',
      'Nested Horner evaluation is fast and numerically well-conditioned.',
    ],
    limitations: [
      'Like all global polynomials, high degrees on uniform grids can oscillate.',
    ],
    useCases: [
      'Incremental interpolation as new sensor observations arrive.',
      'Comparing tabular divided differences directly against Lagrange.',
    ],
    columns: [
      { key: 'i', label: 'i', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'f[x]', label: 'f[xᵢ]', align: 'right', format: 'number' },
    ],
    defaultParams: {
      xEval: '2.5',
    },
    defaultPoints: [
      { x: '0', y: '1' },
      { x: '1', y: '3' },
      { x: '2', y: '2' },
      { x: '4', y: '5' },
    ],
    presets: [
      {
        label: '4-point table',
        params: { xEval: '2.5' },
        points: [
          { x: '0', y: '1' },
          { x: '1', y: '3' },
          { x: '2', y: '2' },
          { x: '4', y: '5' },
        ],
      },
      {
        label: 'ln(x) lookup table',
        params: { xEval: '2' },
        points: [
          { x: '1', y: '0' },
          { x: '4', y: '1.386294' },
          { x: '6', y: '1.791759' },
        ],
      },
    ],
  },

  // ===================== ODE SOLVERS =====================
  {
    id: 'euler',
    name: "Euler's Method",
    shortName: 'Euler',
    category: 'ode',
    categoryLabel: 'Differential Equations',
    sourceFile: 'engine/ode/euler.py',
    description:
      "First-order explicit method solving the initial value problem y' = f(x, y), y(x₀) = y₀ by stepping forward along the local tangent slope.",
    formulaLatex: 'y_{n+1} = y_n + h\\, f(x_n, y_n)',
    variables: [
      { symbol: 'f(x, y)', latex: 'f(x, y)', meaning: "Right-hand side slope function of y' = f(x, y)" },
      { symbol: 'x₀, y₀', latex: 'x_0,\\, y_0', meaning: 'Initial condition coordinates' },
      { symbol: 'h', latex: 'h', meaning: 'Fixed positive step size (x_end − x₀ must be a multiple of h)' },
      { symbol: 'x_end', latex: 'x_{\\text{end}}', meaning: 'Target endpoint where y(x_end) is estimated' },
    ],
    algorithmSteps: [
      'Validate h > 0, x_end > x₀, and that (x_end − x₀)/h is a whole integer n.',
      'Evaluate slope s = f(xᵢ, yᵢ) at the current point.',
      'Advance yᵢ₊₁ = yᵢ + h·s and xᵢ₊₁ = x₀ + (i + 1)h.',
      'If exact solution y(x) is provided, record |yᵢ₊₁ − y(xᵢ₊₁)|.',
    ],
    convergenceCondition:
      'First-order global error O(h). Halving h approximately halves the final error.',
    advantages: [
      'Simplest ODE integrator; only one function evaluation per step.',
      'Transparent step-by-step geometry for learning initial value problems.',
    ],
    limitations: [
      'Accumulates significant drift unless step size h is very small.',
      'Unstable for stiff differential equations.',
    ],
    useCases: [
      'Introductory ODE teaching and quick rough trajectory estimates.',
      'Comparing error growth directly against Modified Euler and RK4.',
    ],
    columns: [
      { key: 'i', label: 'Step', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'y', label: 'yᵢ', align: 'right', format: 'number' },
      { key: 'f(x,y)', label: 'f(xᵢ, yᵢ)', align: 'right', format: 'number' },
      { key: 'y_next', label: 'yᵢ₊₁', align: 'right', format: 'number' },
      { key: 'exact', label: 'Exact', align: 'right', format: 'number' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: 'x + y',
      x0: '0',
      y0: '1',
      h: '0.2',
      xEnd: '1',
      exactExpr: '2*exp(x) - x - 1',
    },
    presets: [
      {
        label: "y' = x + y (exact known)",
        params: { expr: 'x + y', x0: '0', y0: '1', h: '0.2', xEnd: '1', exactExpr: '2*exp(x) - x - 1' },
      },
      {
        label: "Exponential: y' = y",
        params: { expr: 'y', x0: '0', y0: '1', h: '0.1', xEnd: '1', exactExpr: 'exp(x)' },
      },
      {
        label: "Logistic: y' = y*(1 - y)",
        params: { expr: 'y * (1 - y)', x0: '0', y0: '0.2', h: '0.2', xEnd: '2', exactExpr: '' },
      },
    ],
  },
  {
    id: 'modified_euler',
    name: 'Modified Euler (Heun)',
    shortName: 'Modified Euler',
    category: 'ode',
    categoryLabel: 'Differential Equations',
    sourceFile: 'engine/ode/modified_euler.py',
    description:
      'Second-order predictor-corrector method that averages the slope at the start of the step with the slope at an Euler-predicted endpoint.',
    formulaLatex: 'k_1 = f(x_n, y_n), \\; \\tilde{y} = y_n + hk_1, \\; k_2 = f(x_{n+1}, \\tilde{y}), \\; y_{n+1} = y_n + \\frac{h}{2}(k_1 + k_2)',
    variables: [
      { symbol: 'k₁', latex: 'k_1', meaning: 'Initial slope at (xₙ, yₙ)' },
      { symbol: 'y_predict', latex: '\\tilde{y}', meaning: 'Euler predictor value at xₙ₊₁' },
      { symbol: 'k₂', latex: 'k_2', meaning: 'Corrector slope at (xₙ₊₁, ỹ)' },
    ],
    algorithmSteps: [
      'Compute initial slope k₁ = f(xᵢ, yᵢ).',
      'Predict endpoint value ỹ = yᵢ + h·k₁.',
      'Evaluate corrected slope k₂ = f(xᵢ₊₁, ỹ).',
      'Update yᵢ₊₁ = yᵢ + (h / 2)(k₁ + k₂).',
    ],
    convergenceCondition:
      'Second-order global error O(h²). Halving h cuts the global error by roughly 4×.',
    advantages: [
      'Much higher accuracy than plain Euler for only one extra evaluation.',
      'Simple predictor-corrector structure.',
    ],
    limitations: [
      'Still less accurate than RK4 for smooth non-stiff ODEs.',
    ],
    useCases: [
      'Medium-precision scientific simulations with modest step counts.',
      'Demonstrating predictor-corrector refinement.',
    ],
    columns: [
      { key: 'i', label: 'Step', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'y', label: 'yᵢ', align: 'right', format: 'number' },
      { key: 'k1', label: 'k₁', align: 'right', format: 'number' },
      { key: 'y_predict', label: 'ỹ (Pred)', align: 'right', format: 'number' },
      { key: 'k2', label: 'k₂', align: 'right', format: 'number' },
      { key: 'y_next', label: 'yᵢ₊₁', align: 'right', format: 'number' },
      { key: 'exact', label: 'Exact', align: 'right', format: 'number' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: 'x + y',
      x0: '0',
      y0: '1',
      h: '0.2',
      xEnd: '1',
      exactExpr: '2*exp(x) - x - 1',
    },
    presets: [
      {
        label: "y' = x + y (exact known)",
        params: { expr: 'x + y', x0: '0', y0: '1', h: '0.2', xEnd: '1', exactExpr: '2*exp(x) - x - 1' },
      },
      {
        label: "Cosine forcing: y' = cos(x) - y",
        params: { expr: 'cos(x) - y', x0: '0', y0: '0', h: '0.25', xEnd: '2', exactExpr: '' },
      },
    ],
  },
  {
    id: 'runge_kutta4',
    name: 'Runge-Kutta 4th Order (RK4)',
    shortName: 'RK4',
    category: 'ode',
    categoryLabel: 'Differential Equations',
    sourceFile: 'engine/ode/runge_kutta4.py',
    description:
      'The classic 4th-order Runge-Kutta solver combining four weighted slope samples across each step to achieve exceptional accuracy.',
    formulaLatex: 'y_{n+1} = y_n + \\frac{h}{6}(k_1 + 2k_2 + 2k_3 + k_4)',
    variables: [
      { symbol: 'k₁', latex: 'k_1 = f(x_n, y_n)', meaning: 'Slope at the start of the interval' },
      { symbol: 'k₂', latex: 'k_2 = f(x_n+\\tfrac{h}{2}, y_n+\\tfrac{h}{2}k_1)', meaning: 'First midpoint slope using k₁' },
      { symbol: 'k₃', latex: 'k_3 = f(x_n+\\tfrac{h}{2}, y_n+\\tfrac{h}{2}k_2)', meaning: 'Second midpoint slope using k₂' },
      { symbol: 'k₄', latex: 'k_4 = f(x_n+h, y_n+hk_3)', meaning: 'Endpoint slope using k₃' },
    ],
    algorithmSteps: [
      'Evaluate k₁ at (xᵢ, yᵢ).',
      'Evaluate k₂ and k₃ at the midpoint xᵢ + h/2.',
      'Evaluate k₄ at the endpoint xᵢ + h.',
      'Update yᵢ₊₁ = yᵢ + (h / 6)(k₁ + 2k₂ + 2k₃ + k₄) and advance xᵢ₊₁ = x₀ + (i + 1)h.',
    ],
    convergenceCondition:
      'Fourth-order global error O(h⁴). Halving h reduces error by roughly 16×.',
    advantages: [
      'Industry-standard accuracy-to-cost balance for smooth non-stiff ODEs.',
      'No analytical derivatives required.',
    ],
    limitations: [
      'Four slope evaluations per step.',
      'Fixed step size is not ideal for strongly stiff systems.',
    ],
    useCases: [
      'Orbital dynamics, mechanics, chemical kinetics, and circuit transients.',
      'High-precision reference curves for initial value problems.',
    ],
    columns: [
      { key: 'i', label: 'Step', align: 'right', format: 'int' },
      { key: 'x', label: 'xᵢ', align: 'right', format: 'number' },
      { key: 'y', label: 'yᵢ', align: 'right', format: 'number' },
      { key: 'k1', label: 'k₁', align: 'right', format: 'number' },
      { key: 'k2', label: 'k₂', align: 'right', format: 'number' },
      { key: 'k3', label: 'k₃', align: 'right', format: 'number' },
      { key: 'k4', label: 'k₄', align: 'right', format: 'number' },
      { key: 'y_next', label: 'yᵢ₊₁', align: 'right', format: 'number' },
      { key: 'exact', label: 'Exact', align: 'right', format: 'number' },
      { key: 'error', label: 'Error', align: 'right', format: 'scientific' },
    ],
    defaultParams: {
      expr: 'x + y',
      x0: '0',
      y0: '1',
      h: '0.2',
      xEnd: '1',
      exactExpr: '2*exp(x) - x - 1',
    },
    presets: [
      {
        label: "y' = x + y (exact known)",
        params: { expr: 'x + y', x0: '0', y0: '1', h: '0.2', xEnd: '1', exactExpr: '2*exp(x) - x - 1' },
      },
      {
        label: "Exponential: y' = y",
        params: { expr: 'y', x0: '0', y0: '1', h: '0.25', xEnd: '1', exactExpr: 'exp(x)' },
      },
      {
        label: "Nonlinear: y' = y^2 - x",
        params: { expr: 'y^2 - x', x0: '0', y0: '0.5', h: '0.1', xEnd: '1', exactExpr: '' },
      },
    ],
  },
];

export const METHOD_MAP: Record<MethodId, MethodDefinition> = Object.fromEntries(
  METHOD_DEFINITIONS.map((m) => [m.id, m])
) as Record<MethodId, MethodDefinition>;

export function getMethodDefinition(id: MethodId): MethodDefinition {
  const def = METHOD_MAP[id];
  if (!def) {
    throw new Error(`Unknown method '${id}'`);
  }
  return def;
}
