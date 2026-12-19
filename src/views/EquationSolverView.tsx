import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  parseFunctionAndDerivative,
  parseNumber,
  type MethodId,
} from '../engine';
import type { QuadraSettings } from '../services/settingsStore';
import { LiveMathInput } from '../components/LiveMathInput';
import { MathTex } from '../components/MathTex';
import { InteractiveGraph } from '../components/InteractiveGraph';

interface EquationSolverViewProps {
  settings: QuadraSettings;
  onLaunchMethod: (id: MethodId, params: Record<string, string>) => void;
}

export function EquationSolverView({
  settings,
  onLaunchMethod,
}: EquationSolverViewProps) {
  const [expr, setExpr] = useState('x^3 - 3*x + 1');
  const [evalX, setEvalX] = useState('1.5');

  const analysis = useMemo(() => {
    try {
      const parsed = parseFunctionAndDerivative(expr);
      let xNum: number | null = null;
      let fx: number | null = null;
      let dfx: number | null = null;
      let evalError: string | null = null;
      if (evalX.trim()) {
        try {
          xNum = parseNumber(evalX);
          fx = parsed.f(xNum);
          dfx = parsed.df(xNum);
        } catch (err) {
          evalError = err instanceof Error ? err.message : 'Evaluation error';
        }
      }
      return { ...parsed, xNum, fx, dfx, evalError, error: null };
    } catch (err) {
      return {
        f: null,
        df: null,
        derivativeText: '',
        derivativeLatex: '',
        functionLatex: '',
        xNum: null,
        fx: null,
        dfx: null,
        evalError: null,
        error: err instanceof Error ? err.message : 'Invalid expression',
      };
    }
  }, [expr, evalX]);

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
        <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
          Symbolic Parser &amp; Evaluator
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Equation Explorer
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Inspect any expression, compute its exact symbolic derivative, evaluate at a
          point, or launch directly into a numerical solver.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
            <LiveMathInput
              id="explorer-expr"
              label="Function f(x)"
              value={expr}
              onChange={setExpr}
              prefixLatex="f(x) ="
            />

            <div>
              <label
                htmlFor="explorer-x"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Evaluate at x
              </label>
              <input
                id="explorer-x"
                type="text"
                value={evalX}
                onChange={(e) => setEvalX(e.target.value)}
                placeholder="e.g. pi/4 or 1.5"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {analysis.derivativeLatex && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Symbolic Derivative
                </p>
                <div className="rounded-lg bg-slate-50 dark:bg-[#0D121E] border border-slate-200/80 dark:border-slate-800 px-3 py-2 overflow-x-auto text-slate-900 dark:text-slate-100">
                  <MathTex latex={`f'(x) = ${analysis.derivativeLatex}`} display />
                </div>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {analysis.derivativeText}
                </p>
              </div>
            )}

            {analysis.fx !== null && analysis.dfx !== null && (
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D121E] px-3 py-2.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    f({evalX})
                  </p>
                  <p className="mt-0.5 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {Number(analysis.fx.toFixed(settings.precision)).toString()}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D121E] px-3 py-2.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    f&prime;({evalX})
                  </p>
                  <p className="mt-0.5 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {Number(analysis.dfx.toFixed(settings.precision)).toString()}
                  </p>
                </div>
              </div>
            )}

            {analysis.evalError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {analysis.evalError}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-4 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Send Equation Directly To Solver
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  ['newton_raphson', 'Newton-Raphson', { expr, x0: evalX || '1', tol: settings.defaultTolerance, maxIter: settings.defaultMaxIter }],
                  ['bisection', 'Bisection [0, 2]', { expr, a: '0', b: '2', tol: settings.defaultTolerance, maxIter: settings.defaultMaxIter }],
                  ['secant', 'Secant (1, 2)', { expr, x0: '1', x1: '2', tol: settings.defaultTolerance, maxIter: settings.defaultMaxIter }],
                  ['simpson_report', 'Simpson Integral', { expr, a: '0', b: '2', n: '6' }],
                ] as const
              ).map(([id, label, payload]) => (
                <button
                  key={id}
                  type="button"
                  disabled={Boolean(analysis.error)}
                  onClick={() => onLaunchMethod(id, payload)}
                  className="inline-flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>{label}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <InteractiveGraph
            run={null}
            previewFn={analysis.f}
            previewLabel={`f(x) = ${expr}`}
            isDark={settings.theme === 'dark'}
            showGridDefault={settings.showGridDefault}
            height={440}
          />
        </div>
      </div>
    </div>
  );
}
