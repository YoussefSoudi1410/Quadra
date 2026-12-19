/**
 * Direct port of engine/interpolation/newton_divided.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';
import { formatPolynomial, polyAdd, polyMul, validatePoints } from './common';

export function newtonDivided(
  xs: number[],
  ys: number[],
  xEval: number | null = null
): SolverResult {
  validatePoints(xs, ys);
  const n = xs.length;

  const table: number[][] = [ys.map((y) => Number(y))];
  for (let k = 1; k < n; k++) {
    const prev = table[table.length - 1];
    const col: number[] = [];
    for (let i = 0; i < n - k; i++) {
      col.push((prev[i + 1] - prev[i]) / (xs[i + k] - xs[i]));
    }
    table.push(col);
  }

  const steps: StepRow[] = [];
  for (let i = 0; i < n; i++) {
    const row: StepRow = { i, x: xs[i], 'f[x]': table[0][i] };
    for (let k = 1; k < n; k++) {
      row[`order ${k}`] = i < n - k ? table[k][i] : null;
    }
    steps.push(row);
  }

  const coeffs = Array.from({ length: n }, (_, k) => table[k][0]);

  let polyAsc: number[] = [0];
  let product: number[] = [1];
  for (let k = 0; k < n; k++) {
    polyAsc = polyAdd(polyAsc, product.map((c) => c * coeffs[k]));
    product = polyMul(product, [-xs[k], 1]);
  }

  let value: number | null = null;
  if (xEval !== null) {
    value = coeffs[n - 1];
    for (let k = n - 2; k >= 0; k--) {
      value = value * (xEval - xs[k]) + coeffs[k];
    }
  }

  const info = formatPolynomial(polyAsc);
  return createSolverResult(
    value,
    steps,
    true,
    `Degree ${n - 1} polynomial through ${n} points`,
    {
      ...info,
      coefficients: coeffs,
      xs: [...xs],
      ys: [...ys],
      xEval: xEval ?? undefined,
    }
  );
}
