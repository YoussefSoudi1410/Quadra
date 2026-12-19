/**
 * Direct TypeScript port of engine/core/result.py SolverResult dataclass.
 */

export type StepRow = Record<string, string | number | boolean | null | undefined>;

export interface SimpsonPart {
  rule: '1/3' | '3/8';
  from: number;
  to: number;
  n: number;
  value: number;
}

export interface SimpsonVerdict {
  rule: '1/3' | '3/8' | '1/3 + 3/8';
  applies: boolean;
  reason: string;
  value: number | null;
}

export interface SolverExtra {
  rule?: '1/3' | '3/8' | '1/3 + 3/8';
  parts?: SimpsonPart[];
  verdicts?: SimpsonVerdict[];
  polynomial?: string;
  polynomialLatex?: string;
  func?: (x: number) => number;
  coefficients?: number[];
  xs?: number[];
  ys?: number[];
  [key: string]: unknown;
}

export interface SolverResult {
  value: number | null;
  steps: StepRow[];
  converged: boolean;
  message: string;
  extra: SolverExtra;
}

export function createSolverResult(
  value: number | null,
  steps: StepRow[] = [],
  converged = false,
  message = '',
  extra: SolverExtra = {}
): SolverResult {
  return { value, steps, converged, message, extra };
}
