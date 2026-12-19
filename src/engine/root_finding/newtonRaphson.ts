/**
 * Direct port of engine/root_finding/newton_raphson.py.
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';

export function newtonRaphson(
  f: (x: number) => number,
  df: (x: number) => number,
  x0: number,
  tol = 1e-6,
  maxIter = 100
): SolverResult {
  const steps: StepRow[] = [];
  let x = x0;

  for (let n = 1; n <= maxIter; n++) {
    const fx = f(x);
    const dfx = df(x);

    if (dfx === 0) {
      return createSolverResult(
        x,
        steps,
        false,
        `f'(x) = 0 at x = ${x.toFixed(6)}: cannot divide by zero`
      );
    }

    const xNew = x - fx / dfx;
    if (!Number.isFinite(xNew)) {
      return createSolverResult(
        x,
        steps,
        false,
        `Numerical overflow at iteration ${n}`
      );
    }

    const error = Math.abs(xNew - x);
    steps.push({
      n,
      x,
      'f(x)': fx,
      "f'(x)": dfx,
      x_new: xNew,
      error,
    });

    if (error < tol) {
      return createSolverResult(xNew, steps, true, `Converged in ${n} iterations`);
    }
    x = xNew;
  }

  return createSolverResult(
    x,
    steps,
    false,
    `Reached ${maxIter} iterations without converging`
  );
}
