/**
 * Direct TypeScript port of engine/core/parser.py using mathjs AST safety checks
 * and symbolic differentiation. Mirrors all allowlists, limits, and semantics.
 */
import {
  compile,
  derivative,
  parse,
  simplify,
  type MathNode,
  type EvalFunction,
} from 'mathjs';
import { InvalidInputError } from './errors';

const FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh',
  'asinh', 'acosh', 'atanh',
  'exp', 'ln', 'log', 'sqrt', 'cbrt',
  'abs', 'Abs', 'floor', 'ceiling', 'ceil', 'sign',
]);

const CONSTANTS = new Set(['e', 'pi']);
const ALLOWED_CHARS = /^[0-9A-Za-z+\-*/^().,\s]*$/;
const SCI_NUMBER = /\d*\.?\d+[eE][+-]?\d+/g;
const WORD = /[A-Za-z]+/g;
const ATTRIBUTE = /\.\s*[A-Za-z]/;

export const MAX_TEXT_LENGTH = 300;
export const MAX_POWER = 1000;
export const MAX_RESULT_BITS = 1_000_000;

/** Extra math scope matching SymPy semantics (ln & log = natural log, etc.). */
const MATH_SCOPE_BASE: Record<string, unknown> = {
  e: Math.E,
  pi: Math.PI,
  ln: (v: number) => {
    if (v <= 0) throw new Error('math domain error');
    return Math.log(v);
  },
  log: (v: number, base?: number) => {
    if (v <= 0) throw new Error('math domain error');
    if (base !== undefined) {
      if (base <= 0 || base === 1) throw new Error('math domain error');
      return Math.log(v) / Math.log(base);
    }
    return Math.log(v);
  },
  cot: (v: number) => {
    const t = Math.tan(v);
    if (t === 0) throw new Error('division by zero');
    return 1 / t;
  },
  sec: (v: number) => {
    const c = Math.cos(v);
    if (c === 0) throw new Error('division by zero');
    return 1 / c;
  },
  csc: (v: number) => {
    const s = Math.sin(v);
    if (s === 0) throw new Error('division by zero');
    return 1 / s;
  },
  cbrt: Math.cbrt,
  Abs: Math.abs,
  abs: Math.abs,
  floor: Math.floor,
  ceiling: Math.ceil,
  ceil: Math.ceil,
  sign: Math.sign,
  sqrt: (v: number) => {
    if (v < 0) throw new Error('math domain error');
    return Math.sqrt(v);
  },
  asin: (v: number) => {
    if (v < -1 || v > 1) throw new Error('math domain error');
    return Math.asin(v);
  },
  acos: (v: number) => {
    if (v < -1 || v > 1) throw new Error('math domain error');
    return Math.acos(v);
  },
  acosh: (v: number) => {
    if (v < 1) throw new Error('math domain error');
    return Math.acosh(v);
  },
  atanh: (v: number) => {
    if (v <= -1 || v >= 1) throw new Error('math domain error');
    return Math.atanh(v);
  },
};

function splitWordIntoTokens(word: string, names: Set<string>): string[] | null {
  const sortedNames = Array.from(names).sort((a, b) => b.length - a.length);
  const dp: (string[] | null)[] = new Array(word.length + 1).fill(null);
  dp[0] = [];
  for (let i = 1; i <= word.length; i++) {
    for (const name of sortedNames) {
      if (name.length <= i && dp[i - name.length] !== null && word.slice(i - name.length, i) === name) {
        dp[i] = [...(dp[i - name.length] as string[]), name];
        break;
      }
    }
  }
  return dp[word.length];
}

function checkText(text: string, variables: Set<string>): void {
  if (text.length > MAX_TEXT_LENGTH) {
    throw new InvalidInputError(`The expression is too long (max ${MAX_TEXT_LENGTH} characters)`);
  }
  const bad = new Set<string>();
  for (const ch of text) {
    if (!ALLOWED_CHARS.test(ch)) bad.add(ch);
  }
  if (bad.size > 0) {
    const list = Array.from(bad).sort().map((c) => JSON.stringify(c)).join(' ');
    throw new InvalidInputError(
      `Unsupported character: ${list}. Use only numbers, letters, + - * / ^ ( ) and ,`
    );
  }
  if (ATTRIBUTE.test(text)) {
    throw new InvalidInputError("Cannot read the function (a '.' must be inside a number)");
  }

  const names = new Set<string>([...FUNCTIONS, ...CONSTANTS, ...variables]);
  for (const v of variables) names.add(v.toUpperCase());

  const stripped = text.replace(SCI_NUMBER, '0');
  const unknown = new Set<string>();
  let match: RegExpExecArray | null;
  WORD.lastIndex = 0;
  while ((match = WORD.exec(stripped)) !== null) {
    const word = match[0];
    if (!names.has(word) && !splitWordIntoTokens(word, names)) {
      unknown.add(word);
    }
  }

  if (unknown.size > 0) {
    const only = Array.from(variables).sort().join(' and ') || 'numbers';
    throw new InvalidInputError(
      `Unknown variable: ${Array.from(unknown).sort().join(', ')}. Use only ${only}`
    );
  }
}

/**
 * Normalize Python-style syntax and implicit concatenated words (e.g., 'pix' -> 'pi*x',
 * '2**3' -> '2^3', 'X' -> 'x', 'Y' -> 'y') while preserving scientific notation (1e-6).
 */
function normalizeExpression(text: string, allowed: Set<string>): string {
  // Replace ** with ^
  let normalized = text.replace(/\*\*/g, '^');

  // Protect scientific notation tokens temporarily
  const sciTokens: string[] = [];
  normalized = normalized.replace(SCI_NUMBER, (m) => {
    const idx = sciTokens.length;
    sciTokens.push(m);
    return `__SCI${idx}__`;
  });

  const names = new Set<string>([...FUNCTIONS, ...CONSTANTS, ...allowed]);
  for (const v of allowed) names.add(v.toUpperCase());

  // Expand concatenated known tokens like 'pix', 'xy', 'ex' (but leave function names intact)
  normalized = normalized.replace(/[A-Za-z]+/g, (word) => {
    if (word.startsWith('__SCI')) return word;
    if (FUNCTIONS.has(word)) return word;
    if (CONSTANTS.has(word)) return word;
    if (allowed.has(word)) return word;
    if (allowed.has(word.toLowerCase())) return word.toLowerCase();
    const parts = splitWordIntoTokens(word, names);
    if (parts && parts.length > 1) {
      return parts.map((p) => (allowed.has(p.toLowerCase()) ? p.toLowerCase() : p)).join('*');
    }
    return word;
  });

  // Handle uppercase X / Y when standalone
  if (allowed.has('x')) normalized = normalized.replace(/\bX\b/g, 'x');
  if (allowed.has('y')) normalized = normalized.replace(/\bY\b/g, 'y');

  // Restore scientific notation tokens
  normalized = normalized.replace(/__SCI(\d+)__/g, (_, idx) => sciTokens[Number(idx)]);

  return normalized;
}

/**
 * Rewrite aliases specifically for mathjs symbolic differentiation.
 */
function toMathJsCanonical(normalized: string): string {
  return normalized
    .replace(/\bln\s*\(/g, 'log(')
    .replace(/\bceiling\s*\(/g, 'ceil(')
    .replace(/\bAbs\s*\(/g, 'abs(');
}

function checkPowers(node: MathNode): void {
  node.traverse((child) => {
    if (child.type === 'OperatorNode') {
      const opNode = child as MathNode & { fn: string; args: MathNode[] };
      if (opNode.fn === 'pow' && opNode.args.length === 2) {
        const [baseNode, expNode] = opNode.args;
        try {
          const expVal = expNode.evaluate(MATH_SCOPE_BASE);
          if (typeof expVal === 'number' && Number.isFinite(expVal)) {
            if (Math.abs(expVal) > MAX_POWER) {
              throw new InvalidInputError(`Exponent too large (max ${MAX_POWER})`);
            }
            const baseVal = baseNode.evaluate(MATH_SCOPE_BASE);
            if (typeof baseVal === 'number' && Number.isFinite(baseVal)) {
              const bits = Math.abs(expVal) * Math.log2(Math.max(Math.abs(baseVal), 2.0));
              if (bits > MAX_RESULT_BITS) {
                throw new InvalidInputError('The number is too large to calculate');
              }
            }
          }
        } catch (err) {
          if (err instanceof InvalidInputError) throw err;
          // Ignore nodes containing variables (e.g., x, y)
        }
      }
    }
  });
}

function extractSymbols(node: MathNode): Set<string> {
  const syms = new Set<string>();
  node.traverse((child) => {
    if (child.type === 'SymbolNode') {
      const name = (child as MathNode & { name: string }).name;
      if (!FUNCTIONS.has(name) && !CONSTANTS.has(name) && name !== 'ceil') {
        syms.add(name);
      }
    }
  });
  return syms;
}

function toNode(text: string, allowed: Set<string>): { node: MathNode; normalized: string } {
  if (!text.trim()) {
    throw new InvalidInputError('Enter a function');
  }
  checkText(text, allowed);
  const normalized = normalizeExpression(text, allowed);
  let node: MathNode;
  try {
    node = parse(toMathJsCanonical(normalized));
  } catch {
    throw new InvalidInputError(
      'Cannot read the function. Use * for multiplication (5*x) and ^ or ** for powers'
    );
  }
  checkPowers(node);

  const used = extractSymbols(node);
  const unknown = Array.from(used).filter((s) => !allowed.has(s));
  if (unknown.length > 0) {
    const only = Array.from(allowed).sort().join(' and ') || 'numbers';
    throw new InvalidInputError(
      `Unknown variable: ${unknown.sort().join(', ')}. Use only ${only}`
    );
  }
  return { node, normalized };
}

function evalCompiled(compiled: EvalFunction, scope: Record<string, number>): number {
  const raw = compiled.evaluate({ ...MATH_SCOPE_BASE, ...scope });
  if (typeof raw === 'object' && raw !== null) {
    throw new Error('complex result (domain error)');
  }
  const num = Number(raw);
  if (Number.isNaN(num)) {
    throw new Error('undefined (NaN)');
  }
  if (!Number.isFinite(num)) {
    throw new Error('overflow or division by zero');
  }
  return num;
}

export function parseFunction(text: string): (x: number) => number {
  const { node } = toNode(text, new Set(['x']));
  const compiled = node.compile();
  return (x: number) => evalCompiled(compiled, { x });
}

export function parseFunctionAndDerivative(text: string): {
  f: (x: number) => number;
  df: (x: number) => number;
  derivativeText: string;
  derivativeLatex: string;
  functionLatex: string;
} {
  const { node } = toNode(text, new Set(['x']));
  let derivNode: MathNode;
  try {
    derivNode = simplify(derivative(node, 'x'));
  } catch {
    derivNode = derivative(node, 'x');
  }
  const fCompiled = node.compile();
  const dfCompiled = derivNode.compile();
  return {
    f: (x: number) => evalCompiled(fCompiled, { x }),
    df: (x: number) => evalCompiled(dfCompiled, { x }),
    derivativeText: derivNode.toString(),
    derivativeLatex: cleanLatex(derivNode.toTex({ parenthesis: 'auto' })),
    functionLatex: cleanLatex(node.toTex({ parenthesis: 'auto' })),
  };
}

export function parseFunctionXY(text: string): (x: number, y: number) => number {
  const { node } = toNode(text, new Set(['x', 'y']));
  const compiled = node.compile();
  return (x: number, y: number) => evalCompiled(compiled, { x, y });
}

export function parseNumber(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) throw new InvalidInputError('Enter a finite number');
    return input;
  }
  const shown = String(input).trim();
  if (!shown) {
    throw new InvalidInputError('Enter a number');
  }
  try {
    const { node } = toNode(shown, new Set());
    const compiled = compile(node.toString());
    const val = compiled.evaluate({ ...MATH_SCOPE_BASE });
    const num = Number(val);
    if (!Number.isFinite(num)) throw new Error('not finite');
    return num;
  } catch {
    throw new InvalidInputError(`'${shown}' is not a valid number`);
  }
}

function cleanLatex(latex: string): string {
  return latex
    .replace(/\\mathrm\{log\}/g, '\\ln')
    .replace(/\\log\\left/g, '\\ln\\left')
    .replace(/\\mathrm\{ln\}/g, '\\ln')
    .replace(/\\cdot\s*/g, '\\cdot ');
}

/**
 * Safely convert a user mathematical expression to LaTeX for live KaTeX preview.
 * Returns { latex, error } without throwing.
 */
export function expressionToLatex(
  text: string,
  allowedVars: string[] = ['x']
): { latex: string | null; error: string | null; normalized?: string } {
  if (!text.trim()) {
    return { latex: null, error: null };
  }
  try {
    const { node, normalized } = toNode(text, new Set(allowedVars));
    const tex = cleanLatex(node.toTex({ parenthesis: 'auto', implicit: 'hide' }));
    return { latex: tex, error: null, normalized };
  } catch (err) {
    return {
      latex: null,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}
