/**
 * Direct port of engine/integration/simpson.py (choose_rule, simpson, simpson_report).
 */
import { InvalidInputError } from '../core/errors';
import {
  createSolverResult,
  type SimpsonPart,
  type SimpsonVerdict,
  type SolverResult,
  type StepRow,
} from '../core/result';
import { validateIntegrationInputs } from '../core/validators';
import { simpson13 } from './simpson13';
import { simpson38 } from './simpson38';

export function chooseRule(n: number): '1/3' | '3/8' | '1/3 + 3/8' {
  if (n % 2 === 0) return '1/3';
  if (n % 3 === 0) return '3/8';
  return '1/3 + 3/8';
}

function tag(steps: StepRow[], rule: '1/3' | '3/8', shift = 0): StepRow[] {
  return steps.map((s) => ({
    rule,
    ...s,
    i: Number(s.i) + shift,
  }));
}

export function simpson(
  f: (x: number) => number,
  a: number,
  b: number,
  n: number
): SolverResult {
  const validN = validateIntegrationInputs(f, a, b, n);
  if (validN < 2) {
    throw new InvalidInputError(
      'Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)'
    );
  }

  const rule = chooseRule(validN);
  const h = (b - a) / validN;

  if (rule === '1/3') {
    const res = simpson13(f, a, b, validN);
    res.steps = tag(res.steps, '1/3');
    res.extra = {
      ...res.extra,
      rule,
      parts: [{ rule: '1/3', from: a, to: b, n: validN, value: res.value as number }],
    };
    return res;
  }

  if (rule === '3/8') {
    const res = simpson38(f, a, b, validN);
    res.steps = tag(res.steps, '3/8');
    res.extra = {
      ...res.extra,
      rule,
      parts: [{ rule: '3/8', from: a, to: b, n: validN, value: res.value as number }],
    };
    return res;
  }

  const m = a + (validN - 3) * h;
  const first = simpson13(f, a, m, validN - 3);
  const last = simpson38(f, m, b, 3);
  const value = (first.value as number) + (last.value as number);

  const steps = [...tag(first.steps, '1/3'), ...tag(last.steps, '3/8', validN - 3)];
  const parts: SimpsonPart[] = [
    { rule: '1/3', from: a, to: m, n: validN - 3, value: first.value as number },
    { rule: '3/8', from: m, to: b, n: 3, value: last.value as number },
  ];
  const message =
    `n = ${validN} is odd and not a multiple of 3, so both rules are used:  ` +
    `1/3 on [${Number(a.toPrecision(6))}, ${Number(m.toPrecision(6))}] (${validN - 3} intervals) = ${(first.value as number).toFixed(8)}   +   ` +
    `3/8 on [${Number(m.toPrecision(6))}, ${Number(b.toPrecision(6))}] (3 intervals) = ${(last.value as number).toFixed(8)}`;

  return createSolverResult(value, steps, true, message, { rule, parts, h, n: validN });
}

function verdict13(n: number): [boolean, string] {
  if (n % 2 === 0) {
    return [
      true,
      `n = ${n} is even: Simpson 1/3 fits one parabola through every 2 intervals, so the ${n} intervals make ${n / 2} parabola(s).`,
    ];
  }
  return [
    false,
    `n = ${n} is odd: Simpson 1/3 fits one parabola through every 2 intervals, so the intervals must come in pairs, and 1 interval would be left over.`,
  ];
}

function verdict38(n: number): [boolean, string] {
  if (n % 3 === 0) {
    return [
      true,
      `n = ${n} is a multiple of 3: Simpson 3/8 fits one cubic through every 3 intervals, so the ${n} intervals make ${n / 3} cubic(s).`,
    ];
  }
  if (n < 3) {
    return [false, `n = ${n} is smaller than 3: Simpson 3/8 needs at least 3 intervals.`];
  }
  const left = n % 3;
  return [
    false,
    `n = ${n} is not a multiple of 3 (${n} = 3 × ${Math.floor(n / 3)} + ${left}): Simpson 3/8 fits one cubic through every 3 intervals, so ${left} interval(s) would be left over.`,
  ];
}

export function simpsonReport(
  f: (x: number) => number,
  a: number,
  b: number,
  n: number
): SolverResult {
  const validN = validateIntegrationInputs(f, a, b, n);
  if (validN < 2) {
    throw new InvalidInputError(
      'Simpson needs n of at least 2 (use the trapezoidal rule for n = 1)'
    );
  }

  const [ok13, why13] = verdict13(validN);
  const [ok38, why38] = verdict38(validN);
  const h = (b - a) / validN;

  let steps: StepRow[] = [];
  const verdicts: SimpsonVerdict[] = [];
  const results: Partial<Record<'1/3' | '3/8', number>> = {};

  for (const [rule, ok, why, solver] of [
    ['1/3', ok13, why13, simpson13],
    ['3/8', ok38, why38, simpson38],
  ] as const) {
    let value: number | null = null;
    if (ok) {
      const r = solver(f, a, b, validN);
      value = r.value;
      if (value !== null) results[rule] = value;
      steps = [...steps, ...tag(r.steps, rule)];
    }
    verdicts.push({ rule, applies: ok, reason: why, value });
  }

  const lines: string[] = [];
  let value: number;
  let parts: SimpsonPart[];
  let chosenRule: '1/3' | '3/8' | '1/3 + 3/8';

  if (results['1/3'] !== undefined || results['3/8'] !== undefined) {
    const first: '1/3' | '3/8' = results['1/3'] !== undefined ? '1/3' : '3/8';
    value = results[first] as number;
    chosenRule = first;
    parts = [{ rule: first, from: a, to: b, n: validN, value }];
    if (results['1/3'] !== undefined && results['3/8'] !== undefined) {
      lines.push(
        `Simpson 1/3 ≈ ${results['1/3'].toFixed(8)}     |     Simpson 3/8 ≈ ${results['3/8'].toFixed(8)}`
      );
    } else {
      lines.push(`Integral ≈ ${value.toFixed(8)}     (Simpson ${first})`);
    }
  } else {
    const mixed = simpson(f, a, b, validN);
    value = mixed.value as number;
    steps = mixed.steps;
    parts = mixed.extra.parts as SimpsonPart[];
    chosenRule = '1/3 + 3/8';
    const [p1, p2] = parts;
    lines.push(`Integral ≈ ${value.toFixed(8)}     (Simpson 1/3 and 3/8 together)`);
    lines.push(
      `1/3 on [${Number(p1.from.toPrecision(6))}, ${Number(p1.to.toPrecision(6))}] (${p1.n} intervals) = ${p1.value.toFixed(8)}   +   ` +
        `3/8 on [${Number(p2.from.toPrecision(6))}, ${Number(p2.to.toPrecision(6))}] (3 intervals) = ${p2.value.toFixed(8)}`
    );
  }

  for (const v of verdicts) {
    const mark = v.applies ? '✔' : '✘';
    const status = v.applies ? 'applies' : 'does not apply';
    lines.push(`${mark} Simpson ${v.rule} ${status} — ${v.reason}`);
  }

  if (results['1/3'] === undefined && results['3/8'] === undefined) {
    const splitReason =
      `n = ${validN} is odd and not a multiple of 3, so neither rule fits alone. ` +
      `Split it as ${validN - 3} + 3: the first ${validN - 3} intervals (an even number) use 1/3 ` +
      `and the last 3 intervals use 3/8.`;
    verdicts.push({ rule: '1/3 + 3/8', applies: true, reason: splitReason, value });
    lines.push(`✔ Split into both rules — ${splitReason}`);
  }

  return createSolverResult(value, steps, true, lines.join('\n'), {
    verdicts,
    parts,
    rule: chosenRule,
    h,
    n: validN,
  });
}
