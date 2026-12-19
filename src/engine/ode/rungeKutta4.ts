/**
 * Direct port of engine/ode/runge_kutta4.py (4th-order Runge-Kutta).
 */
import { createSolverResult, type SolverResult, type StepRow } from '../core/result';
import { validateOdeInputs } from './euler';

export function rungeKutta4(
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
    let k1: number;
    let k2: number;
    let k3: number;
    let k4: number;
    try {
      k1 = f(x, y);
      k2 = f(x + h / 2, y + (h / 2) * k1);
      k3 = f(x + h / 2, y + (h / 2) * k2);
      k4 = f(x + h, y + h * k3);
      if (
        !Number.isFinite(k1) ||
        !Number.isFinite(k2) ||
        !Number.isFinite(k3) ||
        !Number.isFinite(k4)
      ) {
        throw new Error('overflow');
      }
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

    const yNext = y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    const xNext = x0 + (i + 1) * h;

    const row: StepRow = { i, x, y, k1, k2, k3, k4, y_next: yNext };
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

  let message = `RK4, ${n} steps, h = ${Number(h.toPrecision(6))}`;
  const lastErr = steps[steps.length - 1]?.error;
  if (exact !== null && typeof lastErr === 'number') {
    message += `, error vs exact = ${lastErr.toExponential(3)}`;
  }
  return createSolverResult(y, steps, true, message, { xs, ys });
}
