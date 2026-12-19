/**
 * Direct port of engine/interpolation/lagrange.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';
import { formatPolynomial, polyAdd, polyMul, validatePoints } from './common';

function g(v: number): string {
  return String(Number(v.toPrecision(6)));
}

export function lagrange(
  xs: number[],
  ys: number[],
  xEval: number | null = null
): SolverResult {
  validatePoints(xs, ys);
  const n = xs.length;

  const steps: StepRow[] = [];
  let total = 0;
  let polyAsc: number[] = [0];

  for (let i = 0; i < n; i++) {
    const others = xs.filter((_, j) => j !== i);
    let denom = 1.0;
    for (const xj of others) denom *= xs[i] - xj;

    const numeratorText = others.map((xj) => `(x - ${g(xj)})`).join('');
    const row: StepRow = {
      i,
      xi: xs[i],
      yi: ys[i],
      'L_i(x)': `${numeratorText} / ${g(denom)}`,
    };

    if (xEval !== null) {
      let li = 1.0;
      for (const xj of others) li *= (xEval - xj) / (xs[i] - xj);
      row['L_i(x_eval)'] = li;
      row['yi*L_i'] = ys[i] * li;
      total += ys[i] * li;
    }
    steps.push(row);

    let term: number[] = [ys[i] / denom];
    for (const xj of others) {
      term = polyMul(term, [-xj, 1]);
    }
    polyAsc = polyAdd(polyAsc, term);
  }

  const info = formatPolynomial(polyAsc);
  const value = xEval !== null ? total : null;

  return createSolverResult(
    value,
    steps,
    true,
    `Degree ${n - 1} polynomial through ${n} points`,
    {
      ...info,
      xs: [...xs],
      ys: [...ys],
      xEval: xEval ?? undefined,
    }
  );
}
