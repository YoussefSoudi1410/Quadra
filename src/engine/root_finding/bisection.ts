/**
 * Direct port of engine/root_finding/bisection.py.
 */
import { InvalidInputError } from '../core/errors';
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';

export function bisection(
  f: (x: number) => number,
  a: number,
  b: number,
  tol = 1e-6,
  maxIter = 100
): SolverResult {
  if (a >= b) {
    throw new InvalidInputError('a must be less than b');
  }
  const faInit = f(a);
  const fbInit = f(b);
  if (faInit * fbInit > 0) {
    throw new InvalidInputError('f(a) and f(b) must have opposite signs');
  }

  let curA = a;
  let curB = b;
  const steps: StepRow[] = [];
  let cOld: number | null = null;
  let c = (curA + curB) / 2;

  for (let n = 1; n <= maxIter; n++) {
    c = (curA + curB) / 2;
    const fa = f(curA);
    const fb = f(curB);
    const fc = f(c);
    const error = cOld !== null ? Math.abs(c - cOld) : null;
    const relError =
      cOld !== null && Math.abs(c) > 0 ? Math.abs((c - cOld) / c) * 100 : null;

    steps.push({
      n,
      a: curA,
      b: curB,
      c,
      'f(a)': fa,
      'f(b)': fb,
      'f(c)': fc,
      error,
      rel_error: relError,
    });

    if (fc === 0 || (error !== null && error < tol)) {
      return createSolverResult(c, steps, true, `Converged in ${n} iterations`);
    }

    if (fa * fc < 0) {
      curB = c;
    } else {
      curA = c;
    }
    cOld = c;
  }

  return createSolverResult(
    c,
    steps,
    false,
    `Reached ${maxIter} iterations without converging`
  );
}
