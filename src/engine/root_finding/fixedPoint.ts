/**
 * Direct port of engine/root_finding/fixed_point.py.
 */
import { InvalidInputError } from '../core/errors';
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';

export const DIVERGENCE_LIMIT = 1e12;

export function fixedPoint(
  g: (x: number) => number,
  x0: number,
  tol: number | null = null,
  maxIter: number | null = null,
  dg: ((x: number) => number) | null = null
): SolverResult {
  if (tol === null && maxIter === null) {
    throw new InvalidInputError('Enter a tolerance or a number of iterations (at least one)');
  }
  const limitIter = maxIter ?? 100;

  let warning = '';
  let initialSlope: number | null = null;
  if (dg !== null) {
    try {
      const slope = Math.abs(dg(x0));
      initialSlope = slope;
      if (Number.isFinite(slope) && slope >= 1) {
        warning = `  (warning: |g'(x0)| = ${Number(slope.toPrecision(4))} >= 1, convergence not guaranteed)`;
      }
    } catch {
      // Ignore dg evaluation failure matching original engine
    }
  }

  const steps: StepRow[] = [];
  let x = x0;
  for (let n = 1; n <= limitIter; n++) {
    let xNew: number;
    try {
      xNew = g(x);
      if (!Number.isFinite(xNew)) {
        throw new Error('non-finite result');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return createSolverResult(
        x,
        steps,
        false,
        `g(x) failed at iteration ${n}: ${msg}${warning}`,
        { initialSlope }
      );
    }

    const error = Math.abs(xNew - x);
    steps.push({ n, x, 'g(x)': xNew, error });

    if (Math.abs(xNew) > DIVERGENCE_LIMIT) {
      return createSolverResult(
        xNew,
        steps,
        false,
        `Diverged: |x| exceeded ${DIVERGENCE_LIMIT.toExponential(0)} at iteration ${n}${warning}`,
        { initialSlope }
      );
    }

    if (tol !== null && error < tol) {
      return createSolverResult(
        xNew,
        steps,
        true,
        `Converged in ${n} iterations${warning}`,
        { initialSlope }
      );
    }
    x = xNew;
  }

  if (tol === null) {
    return createSolverResult(
      x,
      steps,
      true,
      `Completed ${limitIter} iterations${warning}`,
      { initialSlope }
    );
  }

  return createSolverResult(
    x,
    steps,
    false,
    `Reached ${limitIter} iterations without converging${warning}`,
    { initialSlope }
  );
}
