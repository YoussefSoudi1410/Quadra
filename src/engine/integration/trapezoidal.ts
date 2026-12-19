/**
 * Direct port of engine/integration/trapezoidal.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';
import { evaluate, validateIntegrationInputs } from '../core/validators';

export function fsum(values: number[]): number {
  let sum = 0;
  let c = 0; // Neumaier compensation
  for (const v of values) {
    const t = sum + v;
    if (Math.abs(sum) >= Math.abs(v)) {
      c += sum - t + v;
    } else {
      c += v - t + sum;
    }
    sum = t;
  }
  return sum + c;
}

export function trapezoidal(
  f: (x: number) => number,
  a: number,
  b: number,
  n: number
): SolverResult {
  const validN = validateIntegrationInputs(f, a, b, n);
  const h = (b - a) / validN;

  const steps: StepRow[] = [];
  const terms: number[] = [];
  for (let i = 0; i <= validN; i++) {
    const x = i === validN ? b : a + i * h;
    const fx = evaluate(f, x);
    const coeff = i === 0 || i === validN ? 1 : 2;
    const term = coeff * fx;
    terms.push(term);
    steps.push({ i, x, 'f(x)': fx, coeff, term });
  }

  const value = (h / 2) * fsum(terms);
  return createSolverResult(
    value,
    steps,
    true,
    `Trapezoidal rule, n = ${validN} intervals, h = ${Number(h.toPrecision(6))}`,
    { h, n: validN }
  );
}
