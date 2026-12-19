/**
 * Direct port of engine/root_finding/secant.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';

export function secant(
  f: (x: number) => number,
  x0: number,
  x1: number,
  tol = 1e-6,
  maxIter = 100
): SolverResult {
  const steps: StepRow[] = [];
  let cur0 = x0;
  let cur1 = x1;

  for (let n = 1; n <= maxIter; n++) {
    const f0 = f(cur0);
    const f1 = f(cur1);

    if (f1 === f0) {
      return createSolverResult(
        cur1,
        steps,
        false,
        `f(x1) = f(x0) at iteration ${n}: cannot divide by zero`
      );
    }

    const x2 = cur1 - (f1 * (cur1 - cur0)) / (f1 - f0);
    if (!Number.isFinite(x2)) {
      return createSolverResult(
        cur1,
        steps,
        false,
        `Numerical overflow at iteration ${n}`
      );
    }

    const error = Math.abs(x2 - cur1);
    steps.push({
      n,
      x0: cur0,
      x1: cur1,
      'f(x0)': f0,
      'f(x1)': f1,
      x2,
      error,
    });

    if (error < tol) {
      return createSolverResult(x2, steps, true, `Converged in ${n} iterations`);
    }
    cur0 = cur1;
    cur1 = x2;
  }

  return createSolverResult(
    cur1,
    steps,
    false,
    `Reached ${maxIter} iterations without converging`
  );
}
