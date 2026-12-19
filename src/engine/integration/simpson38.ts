/**
 * Direct port of engine/integration/simpson_38.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';
import { evaluate, validateIntegrationInputs } from '../core/validators';
import { fsum } from './trapezoidal';

export function simpson38(
  f: (x: number) => number,
  a: number,
  b: number,
  n: number
): SolverResult {
  const validN = validateIntegrationInputs(f, a, b, n, 3);
  const h = (b - a) / validN;

  const steps: StepRow[] = [];
  const terms: number[] = [];
  for (let i = 0; i <= validN; i++) {
    const x = i === validN ? b : a + i * h;
    const fx = evaluate(f, x);
    let coeff: number;
    if (i === 0 || i === validN) {
      coeff = 1;
    } else if (i % 3 === 0) {
      coeff = 2;
    } else {
      coeff = 3;
    }
    const term = coeff * fx;
    terms.push(term);
    steps.push({ i, x, 'f(x)': fx, coeff, term });
  }

  const value = ((3 * h) / 8) * fsum(terms);
  return createSolverResult(
    value,
    steps,
    true,
    `Simpson 3/8 rule, n = ${validN} intervals, h = ${Number(h.toPrecision(6))}`,
    { h, n: validN }
  );
}
