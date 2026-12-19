import {
  bisection,
  euler,
  expressionToLatex,
  fixedPoint,
  getMethodDefinition,
  InvalidInputError,
  lagrange,
  modifiedEuler,
  newtonDivided,
  newtonRaphson,
  parseFunction,
  parseFunctionAndDerivative,
  parseFunctionXY,
  parseNumber,
  rungeKutta4,
  secant,
  simpson,
  simpson13,
  simpson38,
  simpsonReport,
  trapezoidal,
  type MethodDefinition,
  type MethodId,
  type SolverResult,
  type TableColumn,
} from '../engine';

export interface DerivationStep {
  index: number;
  title: string;
  formulaLatex?: string;
  substitutionLatex?: string;
  explanation: string;
  details: string[];
  isFinal?: boolean;
  isWarning?: boolean;
}

export interface SolvedRun {
  method: MethodDefinition;
  params: Record<string, string>;
  points?: Array<{ x: string; y: string }>;
  equationDisplay: string;
  equationLatex: string | null;
  derivativeText?: string;
  derivativeLatex?: string;
  result: SolverResult;
  columns: TableColumn[];
  finalError: number | null;
  executionMs: number;
  timestamp: string;
  derivationSteps: DerivationStep[];
  plotFn?: (x: number) => number;
  plotExactFn?: (x: number) => number;
  plotDerivativeFn?: (x: number) => number;
}

function fmt(n: unknown, digits = 6): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  if (Math.abs(n) < 1e-4 || Math.abs(n) >= 1e6) return n.toExponential(4);
  return Number(n.toFixed(digits)).toString();
}

function buildColumns(
  method: MethodDefinition,
  result: SolverResult,
  params: Record<string, string>
): TableColumn[] {
  if (method.id === 'newton_divided') {
    const first = result.steps[0] ?? {};
    const orderKeys = Object.keys(first)
      .filter((k) => k.startsWith('order '))
      .sort((a, b) => Number(a.split(' ')[1]) - Number(b.split(' ')[1]));
    return [
      ...method.columns,
      ...orderKeys.map((k) => ({
        key: k,
        label: `Order ${k.split(' ')[1]}`,
        align: 'right' as const,
        format: 'number' as const,
      })),
    ];
  }

  if (method.id === 'lagrange') {
    const hasEval = params.xEval !== undefined && params.xEval.trim() !== '';
    return hasEval
      ? method.columns
      : method.columns.filter((c) => c.key !== 'L_i(x_eval)' && c.key !== 'yi*L_i');
  }

  if (
    method.category === 'ode' &&
    (!params.exactExpr || !params.exactExpr.trim())
  ) {
    return method.columns.filter((c) => c.key !== 'exact' && c.key !== 'error');
  }

  return method.columns;
}

function buildDerivationSteps(
  method: MethodDefinition,
  result: SolverResult,
  params: Record<string, string>,
  points: Array<{ x: string; y: string }> | undefined,
  equationLatex: string | null,
  derivativeLatex?: string
): DerivationStep[] {
  const out: DerivationStep[] = [];
  const totalSteps = result.steps.length;

  // Step 0: Problem setup
  out.push({
    index: 0,
    title: 'Setup & Governing Formula',
    formulaLatex: method.formulaLatex,
    substitutionLatex:
      equationLatex && method.category !== 'interpolation'
        ? method.category === 'ode'
          ? `y' = ${equationLatex}`
          : method.id === 'fixed_point'
            ? `g(x) = ${equationLatex}`
            : `f(x) = ${equationLatex}`
        : result.extra.polynomialLatex
          ? `P(x) = ${result.extra.polynomialLatex}`
          : undefined,
    explanation: `Executing ${method.name} via ${method.sourceFile}.`,
    details: Object.entries(params)
      .filter(([, v]) => v !== '')
      .map(([k, v]) => `${k} = ${v}`),
  });

  if (derivativeLatex && method.id === 'newton_raphson') {
    out.push({
      index: out.length,
      title: 'Symbolic Derivative Computed',
      formulaLatex: `f'(x) = ${derivativeLatex}`,
      explanation: 'Automatic symbolic differentiation performed before iterating.',
      details: ['Used directly for every Newton-Raphson tangent projection.'],
    });
  }

  if (derivativeLatex && method.id === 'fixed_point') {
    const slope = result.extra.initialSlope;
    const warn = typeof slope === 'number' && slope >= 1;
    out.push({
      index: out.length,
      title: 'Convergence Slope Check',
      formulaLatex: `g'(x) = ${derivativeLatex}`,
      substitutionLatex:
        typeof slope === 'number'
          ? `|g'(x_0)| = ${fmt(slope, 5)} ${warn ? '\\ge 1' : '< 1'}`
          : undefined,
      explanation: warn
        ? "Warning: |g'(x₀)| ≥ 1, so convergence is not guaranteed near this starting guess."
        : "Contraction criterion |g'(x₀)| < 1 is satisfied at the initial point.",
      details: [`Initial guess x₀ = ${params.x0}`],
      isWarning: warn,
    });
  }

  // Cap displayed iteration cards at 60 to keep huge integration/ODE runs snappy
  const maxShown = 60;
  const shown = result.steps.slice(0, maxShown);

  for (let idx = 0; idx < shown.length; idx++) {
    const row = shown[idx];
    const isLast = idx === totalSteps - 1;

    switch (method.id) {
      case 'bisection': {
        const a = Number(row.a);
        const b = Number(row.b);
        const c = Number(row.c);
        const fa = Number(row['f(a)']);
        const fc = Number(row['f(c)']);
        const err = row.error as number | null;
        const nextSide =
          fa * fc < 0
            ? 'f(a)·f(c) < 0 → set b = c (root in left half)'
            : 'f(a)·f(c) ≥ 0 → set a = c (root in right half)';
        out.push({
          index: out.length,
          title: `Iteration ${row.n}`,
          formulaLatex: 'c = \\frac{a + b}{2}',
          substitutionLatex: `c_{${row.n}} = \\frac{${fmt(a)} + ${fmt(b)}}{2} = ${fmt(c)}`,
          explanation: isLast && result.converged
            ? 'Stopping condition reached: exact root or error below tolerance.'
            : nextSide,
          details: [
            `Interval: [${fmt(a)}, ${fmt(b)}]`,
            `f(c) = ${fmt(fc, 7)}`,
            `Error = ${err === null ? '— (first iteration)' : fmt(err, 7)}`,
          ],
          isFinal: isLast,
        });
        break;
      }

      case 'newton_raphson': {
        const x = Number(row.x);
        const fx = Number(row['f(x)']);
        const dfx = Number(row["f'(x)"]);
        const xNew = Number(row.x_new);
        const err = Number(row.error);
        out.push({
          index: out.length,
          title: `Iteration ${row.n}`,
          formulaLatex: "x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)}",
          substitutionLatex: `x_{${row.n}} = ${fmt(x)} - \\frac{${fmt(fx)}}{${fmt(dfx)}} = ${fmt(xNew)}`,
          explanation: `Tangent line at x = ${fmt(x)} crosses the x-axis at ${fmt(xNew)}.`,
          details: [
            `f(xₙ) = ${fmt(fx, 7)}`,
            `f'(xₙ) = ${fmt(dfx, 7)}`,
            `Error |xₙ₊₁ − xₙ| = ${fmt(err, 7)}`,
          ],
          isFinal: isLast,
        });
        break;
      }

      case 'secant': {
        const x0 = Number(row.x0);
        const x1 = Number(row.x1);
        const f0 = Number(row['f(x0)']);
        const f1 = Number(row['f(x1)']);
        const x2 = Number(row.x2);
        const err = Number(row.error);
        out.push({
          index: out.length,
          title: `Iteration ${row.n}`,
          formulaLatex: 'x_2 = x_1 - f(x_1)\\frac{x_1 - x_0}{f(x_1) - f(x_0)}',
          substitutionLatex: `x_2 = ${fmt(x1)} - (${fmt(f1)})\\frac{${fmt(x1)} - ${fmt(x0)}}{${fmt(f1)} - (${fmt(f0)})} = ${fmt(x2)}`,
          explanation: `Secant chord through (${fmt(x0)}, ${fmt(f0)}) and (${fmt(x1)}, ${fmt(f1)}) intercepts at ${fmt(x2)}.`,
          details: [`Error |x₂ − x₁| = ${fmt(err, 7)}`],
          isFinal: isLast,
        });
        break;
      }

      case 'fixed_point': {
        const x = Number(row.x);
        const gx = Number(row['g(x)']);
        const err = Number(row.error);
        out.push({
          index: out.length,
          title: `Iteration ${row.n}`,
          formulaLatex: 'x_{n+1} = g(x_n)',
          substitutionLatex: `x_{${row.n}} = g(${fmt(x)}) = ${fmt(gx)}`,
          explanation: `Evaluated next iterate via fixed-point map.`,
          details: [`Error |xₙ₊₁ − xₙ| = ${fmt(err, 7)}`],
          isFinal: isLast,
        });
        break;
      }

      case 'trapezoidal':
      case 'simpson_13':
      case 'simpson_38':
      case 'simpson':
      case 'simpson_report': {
        const i = Number(row.i);
        const x = Number(row.x);
        const fx = Number(row['f(x)']);
        const coeff = Number(row.coeff);
        const term = Number(row.term);
        const ruleTag = row.rule ? ` (Rule ${String(row.rule)})` : '';
        out.push({
          index: out.length,
          title: `Node i = ${i}${ruleTag}`,
          substitutionLatex: `c_{${i}} \\cdot f(${fmt(x, 5)}) = ${coeff} \\cdot (${fmt(fx, 6)}) = ${fmt(term, 6)}`,
          explanation: `Weight cᵢ = ${coeff} applied to xᵢ = ${fmt(x, 6)}.`,
          details: [`f(xᵢ) = ${fmt(fx, 7)}`, `Weighted contribution = ${fmt(term, 7)}`],
          isFinal: isLast,
        });
        break;
      }

      case 'lagrange': {
        const xi = Number(row.xi);
        const yi = Number(row.yi);
        const basis = String(row['L_i(x)']);
        const liVal = row['L_i(x_eval)'];
        const contrib = row['yi*L_i'];
        out.push({
          index: out.length,
          title: `Basis Term i = ${row.i}`,
          substitutionLatex:
            typeof liVal === 'number'
              ? `y_{${row.i}} L_{${row.i}}(${params.xEval}) = ${fmt(yi)} \\cdot ${fmt(liVal)} = ${fmt(Number(contrib))}`
              : `L_{${row.i}}(x_{${row.i}}) = 1,\\; (x_{${row.i}}, y_{${row.i}}) = (${fmt(xi)}, ${fmt(yi)})`,
          explanation: `Basis formula: ${basis}`,
          details: [
            `Data node: (${fmt(xi)}, ${fmt(yi)})`,
            ...(typeof liVal === 'number'
              ? [`Lᵢ(x_eval) = ${fmt(liVal, 7)}`, `Contribution yᵢ·Lᵢ = ${fmt(Number(contrib), 7)}`]
              : []),
          ],
          isFinal: isLast,
        });
        break;
      }

      case 'newton_divided': {
        const keys = Object.keys(row).filter((k) => k.startsWith('order ') && row[k] !== null);
        out.push({
          index: out.length,
          title: `Row i = ${row.i} (x = ${fmt(Number(row.x))})`,
          explanation: `Divided-difference table entries starting at x_${row.i}.`,
          details: [
            `f[x_${row.i}] = ${fmt(Number(row['f[x]']), 7)}`,
            ...keys.map((k) => `${k}: ${fmt(Number(row[k]), 7)}`),
          ],
          isFinal: isLast,
        });
        break;
      }

      case 'euler': {
        const x = Number(row.x);
        const y = Number(row.y);
        const slope = Number(row['f(x,y)']);
        const yNext = Number(row.y_next);
        out.push({
          index: out.length,
          title: `Step ${row.i}`,
          formulaLatex: 'y_{i+1} = y_i + h\\, f(x_i, y_i)',
          substitutionLatex: `y_{${Number(row.i) + 1}} = ${fmt(y)} + (${params.h})(${fmt(slope)}) = ${fmt(yNext)}`,
          explanation: `Advanced from x = ${fmt(x, 5)} along tangent slope ${fmt(slope, 5)}.`,
          details: [
            ...(typeof row.exact === 'number'
              ? [`Exact = ${fmt(row.exact, 7)}`, `Error = ${fmt(Number(row.error), 7)}`]
              : []),
          ],
          isFinal: isLast,
        });
        break;
      }

      case 'modified_euler': {
        const y = Number(row.y);
        const k1 = Number(row.k1);
        const yp = Number(row.y_predict);
        const k2 = Number(row.k2);
        const yNext = Number(row.y_next);
        out.push({
          index: out.length,
          title: `Step ${row.i}`,
          formulaLatex: 'y_{i+1} = y_i + \\frac{h}{2}(k_1 + k_2)',
          substitutionLatex: `y_{${Number(row.i) + 1}} = ${fmt(y)} + \\frac{${params.h}}{2}(${fmt(k1)} + ${fmt(k2)}) = ${fmt(yNext)}`,
          explanation: `Predicted ỹ = ${fmt(yp)}, then corrected with averaged slope.`,
          details: [
            `k₁ = ${fmt(k1, 6)}`,
            `ỹ = ${fmt(yp, 6)}`,
            `k₂ = ${fmt(k2, 6)}`,
            ...(typeof row.exact === 'number'
              ? [`Exact = ${fmt(row.exact, 7)}`, `Error = ${fmt(Number(row.error), 7)}`]
              : []),
          ],
          isFinal: isLast,
        });
        break;
      }

      case 'runge_kutta4': {
        const y = Number(row.y);
        const k1 = Number(row.k1);
        const k2 = Number(row.k2);
        const k3 = Number(row.k3);
        const k4 = Number(row.k4);
        const yNext = Number(row.y_next);
        out.push({
          index: out.length,
          title: `Step ${row.i}`,
          formulaLatex: 'y_{i+1} = y_i + \\frac{h}{6}(k_1 + 2k_2 + 2k_3 + k_4)',
          substitutionLatex: `y_{${Number(row.i) + 1}} = ${fmt(y)} + \\frac{${params.h}}{6}(${fmt(k1, 4)} + 2\\cdot${fmt(k2, 4)} + 2\\cdot${fmt(k3, 4)} + ${fmt(k4, 4)}) = ${fmt(yNext)}`,
          explanation: `Four-stage weighted slope step from x = ${fmt(Number(row.x), 5)}.`,
          details: [
            `k₁ = ${fmt(k1, 6)}, k₂ = ${fmt(k2, 6)}`,
            `k₃ = ${fmt(k3, 6)}, k₄ = ${fmt(k4, 6)}`,
            ...(typeof row.exact === 'number'
              ? [`Exact = ${fmt(row.exact, 7)}`, `Error = ${fmt(Number(row.error), 7)}`]
              : []),
          ],
          isFinal: isLast,
        });
        break;
      }
    }
  }

  if (totalSteps > maxShown) {
    out.push({
      index: out.length,
      title: `Additional ${totalSteps - maxShown} Steps Omitted From Preview`,
      explanation: 'All calculated rows remain available in the Iteration Table and CSV export.',
      details: [`Total steps generated by engine: ${totalSteps}`],
    });
  }

  // Final verdict / summary card
  out.push({
    index: out.length,
    title: result.converged ? 'Final Result' : 'Calculation Stopped Without Convergence',
    substitutionLatex:
      result.value !== null ? `\\text{Answer} = ${fmt(result.value, 8)}` : undefined,
    explanation: result.message,
    details: [
      ...(result.extra.polynomial ? [`Expanded polynomial: P(x) = ${result.extra.polynomial}`] : []),
      ...(points ? [`Data points used: ${points.length}`] : []),
    ],
    isFinal: true,
    isWarning: !result.converged,
  });

  return out;
}

export function executeMethod(
  methodId: MethodId,
  params: Record<string, string>,
  points?: Array<{ x: string; y: string }>
): SolvedRun {
  const method = getMethodDefinition(methodId);
  const start = performance.now();

  let result: SolverResult;
  let equationDisplay = '';
  let equationLatex: string | null = null;
  let derivativeText: string | undefined;
  let derivativeLatex: string | undefined;
  let plotFn: ((x: number) => number) | undefined;
  let plotExactFn: ((x: number) => number) | undefined;
  let plotDerivativeFn: ((x: number) => number) | undefined;

  switch (methodId) {
    case 'bisection': {
      const expr = params.expr ?? '';
      const f = parseFunction(expr);
      const a = parseNumber(params.a ?? '');
      const b = parseNumber(params.b ?? '');
      const tol = parseNumber(params.tol || '1e-6');
      const maxIter = Math.round(parseNumber(params.maxIter || '100'));
      if (maxIter < 1) throw new InvalidInputError('Max iterations must be at least 1');
      if (tol <= 0) throw new InvalidInputError('Tolerance must be positive');
      result = bisection(f, a, b, tol, maxIter);
      equationDisplay = `f(x) = ${expr}  on [${params.a}, ${params.b}]`;
      equationLatex = expressionToLatex(expr, ['x']).latex;
      plotFn = f;
      break;
    }

    case 'newton_raphson': {
      const expr = params.expr ?? '';
      const parsed = parseFunctionAndDerivative(expr);
      const x0 = parseNumber(params.x0 ?? '');
      const tol = parseNumber(params.tol || '1e-6');
      const maxIter = Math.round(parseNumber(params.maxIter || '100'));
      if (maxIter < 1) throw new InvalidInputError('Max iterations must be at least 1');
      if (tol <= 0) throw new InvalidInputError('Tolerance must be positive');
      result = newtonRaphson(parsed.f, parsed.df, x0, tol, maxIter);
      equationDisplay = `f(x) = ${expr},  x₀ = ${params.x0}`;
      equationLatex = parsed.functionLatex;
      derivativeText = parsed.derivativeText;
      derivativeLatex = parsed.derivativeLatex;
      plotFn = parsed.f;
      plotDerivativeFn = parsed.df;
      break;
    }

    case 'secant': {
      const expr = params.expr ?? '';
      const f = parseFunction(expr);
      const x0 = parseNumber(params.x0 ?? '');
      const x1 = parseNumber(params.x1 ?? '');
      const tol = parseNumber(params.tol || '1e-6');
      const maxIter = Math.round(parseNumber(params.maxIter || '100'));
      if (maxIter < 1) throw new InvalidInputError('Max iterations must be at least 1');
      if (tol <= 0) throw new InvalidInputError('Tolerance must be positive');
      result = secant(f, x0, x1, tol, maxIter);
      equationDisplay = `f(x) = ${expr},  x₀ = ${params.x0}, x₁ = ${params.x1}`;
      equationLatex = expressionToLatex(expr, ['x']).latex;
      plotFn = f;
      break;
    }

    case 'fixed_point': {
      const expr = params.expr ?? '';
      const parsed = parseFunctionAndDerivative(expr);
      const x0 = parseNumber(params.x0 ?? '');
      const tol = params.tol?.trim() ? parseNumber(params.tol) : null;
      const maxIter = params.maxIter?.trim() ? Math.round(parseNumber(params.maxIter)) : null;
      if (tol !== null && tol <= 0) throw new InvalidInputError('Tolerance must be positive');
      if (maxIter !== null && maxIter < 1) {
        throw new InvalidInputError('Max iterations must be at least 1');
      }
      result = fixedPoint(parsed.f, x0, tol, maxIter, parsed.df);
      equationDisplay = `g(x) = ${expr},  x₀ = ${params.x0}`;
      equationLatex = parsed.functionLatex;
      derivativeText = parsed.derivativeText;
      derivativeLatex = parsed.derivativeLatex;
      plotFn = parsed.f;
      break;
    }

    case 'trapezoidal':
    case 'simpson_13':
    case 'simpson_38':
    case 'simpson':
    case 'simpson_report': {
      const expr = params.expr ?? '';
      const f = parseFunction(expr);
      const a = parseNumber(params.a ?? '');
      const b = parseNumber(params.b ?? '');
      const n = parseNumber(params.n ?? '');
      if (methodId === 'trapezoidal') result = trapezoidal(f, a, b, n);
      else if (methodId === 'simpson_13') result = simpson13(f, a, b, n);
      else if (methodId === 'simpson_38') result = simpson38(f, a, b, n);
      else if (methodId === 'simpson') result = simpson(f, a, b, n);
      else result = simpsonReport(f, a, b, n);
      equationDisplay = `∫[${params.a}, ${params.b}] (${expr}) dx,  n = ${params.n}`;
      equationLatex = expressionToLatex(expr, ['x']).latex;
      plotFn = f;
      break;
    }

    case 'lagrange':
    case 'newton_divided': {
      const pts = points ?? [];
      if (pts.length < 2) throw new InvalidInputError('Enter at least 2 points');
      const xs = pts.map((p, i) => {
        try {
          return parseNumber(p.x);
        } catch {
          throw new InvalidInputError(`Invalid x value at row ${i + 1}`);
        }
      });
      const ys = pts.map((p, i) => {
        try {
          return parseNumber(p.y);
        } catch {
          throw new InvalidInputError(`Invalid y value at row ${i + 1}`);
        }
      });
      const xEval = params.xEval?.trim() ? parseNumber(params.xEval) : null;
      result =
        methodId === 'lagrange'
          ? lagrange(xs, ys, xEval)
          : newtonDivided(xs, ys, xEval);
      equationDisplay =
        `${pts.length} points` +
        (xEval !== null ? ` evaluated at x = ${params.xEval}` : '') +
        (result.extra.polynomial ? `  →  P(x) = ${result.extra.polynomial}` : '');
      equationLatex = result.extra.polynomialLatex ?? null;
      plotFn = result.extra.func;
      break;
    }

    case 'euler':
    case 'modified_euler':
    case 'runge_kutta4': {
      const expr = params.expr ?? '';
      const f = parseFunctionXY(expr);
      const x0 = parseNumber(params.x0 ?? '');
      const y0 = parseNumber(params.y0 ?? '');
      const h = parseNumber(params.h ?? '');
      const xEnd = parseNumber(params.xEnd ?? '');
      const exactFn = params.exactExpr?.trim()
        ? parseFunction(params.exactExpr)
        : null;
      if (methodId === 'euler') result = euler(f, x0, y0, h, xEnd, exactFn);
      else if (methodId === 'modified_euler')
        result = modifiedEuler(f, x0, y0, h, xEnd, exactFn);
      else result = rungeKutta4(f, x0, y0, h, xEnd, exactFn);
      equationDisplay = `y' = ${expr},  y(${params.x0}) = ${params.y0},  h = ${params.h} → x = ${params.xEnd}`;
      equationLatex = expressionToLatex(expr, ['x', 'y']).latex;
      if (exactFn) plotExactFn = exactFn;
      break;
    }
  }

  const executionMs = performance.now() - start;

  // Determine final error
  let finalError: number | null = null;
  for (let i = result.steps.length - 1; i >= 0; i--) {
    const e = result.steps[i].error;
    if (typeof e === 'number' && Number.isFinite(e)) {
      finalError = e;
      break;
    }
  }

  const columns = buildColumns(method, result, params);
  const derivationSteps = buildDerivationSteps(
    method,
    result,
    params,
    points,
    equationLatex,
    derivativeLatex
  );

  return {
    method,
    params: { ...params },
    points: points ? points.map((p) => ({ ...p })) : undefined,
    equationDisplay,
    equationLatex,
    derivativeText,
    derivativeLatex,
    result,
    columns,
    finalError,
    executionMs,
    timestamp: new Date().toISOString(),
    derivationSteps,
    plotFn,
    plotExactFn,
    plotDerivativeFn,
  };
}
