/**
 * Direct port of engine/integration/simpson_13.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';
import { evaluate, validateIntegrationInputs } from '../core/validators';
import { fsum } from './trapezoidal';

export function simpson13(
  f: (x: number) => number,
  a: number,
  b: number,
  n: number
): SolverResult {
  const validN = validateIntegrationInputs(f, a, b, n, 2);
  const h = (b - a) / validN;

  const steps: StepRow[] = [];
  const terms: number[] = [];
  for (let i = 0; i <= validN; i++) {
    const x = i === validN ? b : a + i * h;
    const fx = evaluate(f, x);
    let coeff: number;
    if (i === 0 || i === validN) {
      coeff = 1;
    } else if (i % 2 === 1) {
      coeff = 4;
    } else {
      coeff = 2;
    }
    const term = coeff * fx;
    terms.push(term);
    steps.push({ i, x, 'f(x)': fx, coeff, term });
  }

  const value = (h / 3) * fsum(terms);
  return createSolverResult(
    value,
    steps,
    true,
    `Simpson 1/3 rule, n = ${validN} intervals, h = ${Number(h.toPrecision(6))}`,
    { h, n: validN }
  );
}
