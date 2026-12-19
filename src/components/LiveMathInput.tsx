import { useMemo, useRef } from 'react';
import { expressionToLatex } from '../engine';
import { MathTex } from './MathTex';

interface LiveMathInputProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  allowedVars?: string[];
  prefixLatex?: string;
  placeholder?: string;
  showKeypad?: boolean;
  onSubmit?: () => void;
}

const KEYPAD_TOKENS = [
  { label: 'x²', insert: 'x^2' },
  { label: 'xⁿ', insert: '^' },
  { label: '√', insert: 'sqrt()' },
  { label: 'π', insert: 'pi' },
  { label: 'e', insert: 'e' },
  { label: 'sin', insert: 'sin()' },
  { label: 'cos', insert: 'cos()' },
  { label: 'tan', insert: 'tan()' },
  { label: 'exp', insert: 'exp()' },
  { label: 'ln', insert: 'ln()' },
  { label: '|x|', insert: 'abs()' },
];

export function LiveMathInput({
  id,
  label,
  value,
  onChange,
  allowedVars = ['x'],
  prefixLatex = 'f(x) =',
  placeholder = 'e.g. x^3 - x - 2',
  showKeypad = true,
  onSubmit,
}: LiveMathInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(
    () => expressionToLatex(value, allowedVars),
    [value, allowedVars]
  );

  const insertToken = (token: string) => {
    const el = inputRef.current;
    if (!el) {
      onChange(value + token);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    onChange(next);
    const cursorPos = token.endsWith('()') ? start + token.length - 1 : start + token.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label}
        </label>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Supports +, −, *, /, ^, roots, trig, ln, π, e
        </span>
      </div>

      <input
        ref={inputRef}
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmit) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        className={`w-full rounded-lg border px-3 py-2.5 font-mono text-sm transition-colors outline-none bg-white dark:bg-[#0E1320] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
          preview.error
            ? 'border-rose-400 dark:border-rose-500/70 focus:ring-2 focus:ring-rose-500/20'
            : 'border-slate-200 dark:border-slate-700 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20'
        }`}
      />

      {showKeypad && (
        <div className="flex flex-wrap items-center gap-1">
          {KEYPAD_TOKENS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => insertToken(t.insert)}
              className="px-2 py-1 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Live KaTeX Math Preview */}
      <div className="min-h-[52px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D121E] px-3.5 py-2.5 flex items-center justify-between gap-3 overflow-x-auto">
        {preview.error ? (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
            {preview.error}
          </p>
        ) : preview.latex ? (
          <div className="text-slate-900 dark:text-slate-100 text-base w-full overflow-x-auto">
            <MathTex
              latex={`${prefixLatex}\\; ${preview.latex}`}
              display={false}
            />
          </div>
        ) : (
          <span className="text-xs text-slate-400 dark:text-slate-500">
            Live mathematical preview appears as you type
          </span>
        )}
      </div>
    </div>
  );
}
