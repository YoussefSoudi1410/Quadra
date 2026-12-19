import { describe, expect, it } from 'vitest';
import {
  bisection,
  euler,
  newtonRaphson,
  rungeKutta4,
  secant,
  simpson13,
  simpson38,
  trapezoidal,
} from '../index';

const f = (x: number) => x * x - 2;

describe('root finding', () => {
  it('bisection finds sqrt(2)', () => {
    const r = bisection(f, 0, 2, 1e-8);
    expect(r.converged).toBe(true);
    expect(r.value).toBeCloseTo(Math.SQRT2, 6);
  });

  it('bisection rejects an interval without a sign change', () => {
    expect(() => bisection(f, 2, 3)).toThrow();
    expect(() => bisection(f, 2, 0)).toThrow();
  });

  it('newton-raphson finds sqrt(2)', () => {
    const r = newtonRaphson(f, (x) => 2 * x, 1);
    expect(r.converged).toBe(true);
    expect(r.value).toBeCloseTo(Math.SQRT2, 8);
  });

  it('newton-raphson stops when f\'(x) = 0', () => {
    const r = newtonRaphson(f, () => 0, 1);
    expect(r.converged).toBe(false);
  });

  it('secant finds sqrt(2)', () => {
    const r = secant(f, 1, 2);
    expect(r.converged).toBe(true);
    expect(r.value).toBeCloseTo(Math.SQRT2, 8);
  });
});

describe('integration of sin on [0, pi]', () => {
  it('simpson 1/3', () => {
    expect(simpson13(Math.sin, 0, Math.PI, 10).value).toBeCloseTo(2, 3);
  });
  it('simpson 3/8', () => {
    expect(simpson38(Math.sin, 0, Math.PI, 9).value).toBeCloseTo(2, 3);
  });
  it('trapezoidal', () => {
    expect(trapezoidal(Math.sin, 0, Math.PI, 100).value).toBeCloseTo(2, 3);
  });
});

describe('ODE y\' = y, y(0) = 1, x = 1', () => {
  const g = (_x: number, y: number) => y;
  it('rk4 is close to e', () => {
    expect(rungeKutta4(g, 0, 1, 0.1, 1).value).toBeCloseTo(Math.E, 4);
  });
  it('euler matches the textbook value (1.1^10)', () => {
    expect(euler(g, 0, 1, 0.1, 1).value).toBeCloseTo(Math.pow(1.1, 10), 8);
  });
});
