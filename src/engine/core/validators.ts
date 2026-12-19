/**
 * Direct TypeScript port of engine/core/validators.py.
 */
import { InvalidInputError } from './errors';

export const MAX_INTERVALS = 100_000;

/**
 * Check the inputs of a composite integration rule and return n as an integer.
 * multipleOf: 2 for Simpson 1/3, 3 for Simpson 3/8, 1 for no restriction.
 */
export function validateIntegrationInputs(
  f: unknown,
  a: number,
  b: number,
  n: number,
  multipleOf = 1
): number {
  if (typeof f !== 'function') {
    throw new InvalidInputError('f must be a function');
  }

  for (const [name, value] of [
    ['a', a],
    ['b', b],
  ] as const) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new InvalidInputError(`${name} must be a finite number`);
    }
  }

  if (a >= b) {
    throw new InvalidInputError('a must be less than b');
  }

  if (typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n)) {
    throw new InvalidInputError('n must be an integer');
  }

  if (n < 1) {
    throw new InvalidInputError('n must be at least 1');
  }
  if (n > MAX_INTERVALS) {
    throw new InvalidInputError(`n must not exceed ${MAX_INTERVALS}`);
  }
  if (n % multipleOf !== 0) {
    const need = multipleOf === 2 ? 'even' : `divisible by ${multipleOf}`;
    throw new InvalidInputError(`n must be ${need}`);
  }

  return n;
}

/**
 * Evaluate f(x) as a finite number; any failure becomes an InvalidInputError naming x.
 */
export function evaluate(f: (x: number) => number, x: number): number {
  let y: number;
  try {
    const raw = f(x);
    if (typeof raw === 'object' && raw !== null) {
      throw new Error('complex or non-real result');
    }
    y = Number(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new InvalidInputError(`f(x) cannot be evaluated at x = ${x}: ${msg}`);
  }
  if (!Number.isFinite(y)) {
    throw new InvalidInputError(`f(x) is not finite at x = ${x}`);
  }
  return y;
}
