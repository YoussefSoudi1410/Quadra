/**
 * Direct port of engine/ode/euler.py.
 */
import { InvalidInputError } from '../core/errors';
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';

export const MAX_ODE_STEPS = 10_000;

export function validateOdeInputs(x0: number, h: number, xEnd: number): number {
  if (h <= 0) throw new InvalidInputError('Step size h must be greater than zero');
  if (xEnd <= x0) throw new InvalidInputError('x end must be greater than x0');

  const nFloat = (xEnd - x0) / h;
  const n = Math.round(nFloat);
  if (n < 1 || Math.abs(nFloat - n) > 1e-9 * Math.max(1.0, nFloat)) {
    throw new InvalidInputError(
      `(x end - x0) must be a whole multiple of h (${Number((xEnd - x0).toPrecision(6))} / ${Number(h.toPrecision(6))} = ${Number(nFloat.toPrecision(6))})`
    );
  }
  if (n > MAX_ODE_STEPS) {
    throw new InvalidInputError(
      `Too many steps (${n}). Use a larger h (max ${MAX_ODE_STEPS} steps)`
    );
  }
  return n;
}

export function euler(
  f: (x: number, y: number) => number,
  x0: number,
  y0: number,
  h: number,
  xEnd: number,
  exact: ((x: number) => number) | null = null
): SolverResult {
  const n = validateOdeInputs(x0, h, xEnd);

  const xs = [x0];
  const ys = [y0];
  const steps: StepRow[] = [];
  let x = x0;
  let y = y0;

  for (let i = 0; i < n; i++) {
    let slope: number;
    try {
      slope = f(x, y);
      if (!Number.isFinite(slope)) throw new Error('overflow');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return createSolverResult(
        y,
        steps,
        false,
        `f(x, y) could not be evaluated at step ${i + 1}: ${msg}`,
        { xs, ys }
      );
    }

    const yNext = y + h * slope;
    const xNext = x0 + (i + 1) * h;
    const row: StepRow = { i, x, y, 'f(x,y)': slope, y_next: yNext };

    if (exact !== null) {
      try {
        const trueValue = exact(xNext);
        row.exact = trueValue;
        row.error = Math.abs(yNext - trueValue);
      } catch {
        row.exact = null;
        row.error = null;
      }
    }
    steps.push(row);

    if (!Number.isFinite(yNext)) {
      return createSolverResult(
        yNext,
        steps,
        false,
        `Solution blew up at step ${i + 1}: try a smaller h`,
        { xs, ys }
      );
    }
    xs.push(xNext);
    ys.push(yNext);
    x = xNext;
    y = yNext;
  }

  let message = `Euler, ${n} steps, h = ${Number(h.toPrecision(6))}`;
  const lastErr = steps[steps.length - 1]?.error;
  if (exact !== null && typeof lastErr === 'number') {
    message += `, error vs exact = ${lastErr.toExponential(3)}`;
  }
  return createSolverResult(y, steps, true, message, { xs, ys });
}
