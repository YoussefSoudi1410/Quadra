/**
 * Direct port of engine/interpolation/common.py.
 */
import { InvalidInputError } from '../core/errors';

export function validatePoints(xs: number[], ys: number[]): void {
  if (xs.length !== ys.length) {
    throw new InvalidInputError(
      `Number of x values (${xs.length}) must equal number of y values (${ys.length})`
    );
  }
  if (xs.length < 2) {
    throw new InvalidInputError('Enter at least 2 points');
  }
  if (new Set(xs).size !== xs.length) {
    throw new InvalidInputError('x values must be distinct');
  }
}

/** Multiply polynomial coefficients (lowest degree first) */
export function polyAdd(a: number[], b: number[]): number[] {
  const len = Math.max(a.length, b.length);
  const out = new Array(len).fill(0);
  for (let i = 0; i < len; i++) {
    out[i] = (a[i] ?? 0) + (b[i] ?? 0);
  }
  return out;
}

export function polyMul(a: number[], b: number[]): number[] {
  const out = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      out[i + j] += a[i] * b[j];
    }
  }
  return out;
}

export function evalPowerPoly(coeffsAsc: number[], x: number): number {
  let result = 0;
  for (let i = coeffsAsc.length - 1; i >= 0; i--) {
    result = result * x + coeffsAsc[i];
  }
  return result;
}

function cleanCoeff(a: number): number {
  const r = Math.round(a * 1e6) / 1e6;
  return Math.abs(r) < 1e-12 ? 0 : r;
}

export function formatPolynomial(coeffsAsc: number[]): {
  polynomial: string;
  polynomialLatex: string;
  func: (x: number) => number;
} {
  const cleaned = coeffsAsc.map(cleanCoeff);
  const textParts: string[] = [];
  const texParts: string[] = [];

  for (let deg = cleaned.length - 1; deg >= 0; deg--) {
    const c = cleaned[deg];
    if (c === 0) continue;
    const absC = Math.abs(c);
    const sign = textParts.length === 0 ? (c < 0 ? '-' : '') : c < 0 ? ' - ' : ' + ';
    const texSign = texParts.length === 0 ? (c < 0 ? '-' : '') : c < 0 ? ' - ' : ' + ';
    const numStr = Number.isInteger(absC) ? String(absC) : String(Number(absC.toFixed(6)));

    if (deg === 0) {
      textParts.push(`${sign}${numStr}`);
      texParts.push(`${texSign}${numStr}`);
    } else if (deg === 1) {
      const prefix = absC === 1 ? '' : `${numStr}·`;
      const texPrefix = absC === 1 ? '' : `${numStr}`;
      textParts.push(`${sign}${prefix}x`);
      texParts.push(`${texSign}${texPrefix}x`);
    } else {
      const prefix = absC === 1 ? '' : `${numStr}·`;
      const texPrefix = absC === 1 ? '' : `${numStr}`;
      textParts.push(`${sign}${prefix}x^${deg}`);
      texParts.push(`${texSign}${texPrefix}x^{${deg}}`);
    }
  }

  return {
    polynomial: textParts.length > 0 ? textParts.join('') : '0',
    polynomialLatex: texParts.length > 0 ? texParts.join('') : '0',
    func: (x: number) => evalPowerPoly(coeffsAsc, x),
  };
}
