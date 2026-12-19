import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  FileText,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  FileSpreadsheet,
  FileDown,
} from 'lucide-react';
import {
  getMethodDefinition,
  METHOD_DEFINITIONS,
  parseFunction,
  type MethodId,
} from '../engine';
import { executeMethod, type SolvedRun } from '../services/solverAdapter';
import {
  exportCsvReport,
  exportPdfReport,
  exportTextReport,
} from '../services/exportService';
import type { QuadraSettings } from '../services/settingsStore';
import { LiveMathInput } from '../components/LiveMathInput';
import { MathTex } from '../components/MathTex';
import { InteractiveGraph } from '../components/InteractiveGraph';
import { IterationTable } from '../components/IterationTable';
import { StepByStepPanel } from '../components/StepByStepPanel';

interface WorkspaceViewProps {
  methodId: MethodId;
  initialParams?: Record<string, string>;
  initialPoints?: Array<{ x: string; y: string }>;
  autoRun?: boolean;
  settings: QuadraSettings;
  onMethodChange: (id: MethodId) => void;
  onRunComplete: (run: SolvedRun) => void;
  onSaveRun: (run: SolvedRun) => void;
}

type OutputTab = 'graph' | 'table' | 'steps' | 'formula';

export function WorkspaceView({
  methodId,
  initialParams,
  initialPoints,
  autoRun = false,
  settings,
  onMethodChange,
  onRunComplete,
  onSaveRun,
}: WorkspaceViewProps) {
  const method = useMemo(() => getMethodDefinition(methodId), [methodId]);
  const [params, setParams] = useState<Record<string, string>>(() => ({
    ...method.defaultParams,
    ...(initialParams ?? {}),
  }));
  const [points, setPoints] = useState<Array<{ x: string; y: string }>>(() =>
    initialPoints ?? method.defaultPoints ?? [
      { x: '0', y: '1' },
      { x: '1', y: '3' },
    ]
  );
  const [run, setRun] = useState<SolvedRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<OutputTab>('graph');
  const [savedNotice, setSavedNotice] = useState(false);
  const graphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastAutoRunKey = useRef<string>('');

  // Sync defaults when switching methods or reopening a saved record
  useEffect(() => {
    const nextParams = {
      ...method.defaultParams,
      ...(method.category === 'root_finding'
        ? {
            tol: settings.defaultTolerance,
            maxIter: settings.defaultMaxIter,
          }
        : {}),
      ...(initialParams ?? {}),
    };
    const nextPoints =
      initialPoints ??
      method.defaultPoints?.map((p) => ({ ...p })) ?? [
        { x: '0', y: '1' },
        { x: '1', y: '3' },
      ];
    setParams(nextParams);
    setPoints(nextPoints);
    setError(null);
    setSavedNotice(false);

    const key = JSON.stringify({ methodId, nextParams, nextPoints, autoRun });
    if (autoRun && lastAutoRunKey.current !== key) {
      lastAutoRunKey.current = key;
      try {
        const result = executeMethod(
          methodId,
          nextParams,
          method.category === 'interpolation' ? nextPoints : undefined
        );
        setRun(result);
      } catch (err) {
        setRun(null);
        setError(err instanceof Error ? err.message : String(err));
      }
    } else if (!autoRun) {
      setRun(null);
      // Automatically compute default problem on initial load for immediate visual value
      try {
        const result = executeMethod(
          methodId,
          nextParams,
          method.category === 'interpolation' ? nextPoints : undefined
        );
        setRun(result);
      } catch {
        // Leave empty if user defaults fail
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [methodId, initialParams, initialPoints]);

  const previewFn = useMemo(() => {
    if (method.category === 'interpolation' || method.category === 'ode') return null;
    if (!params.expr?.trim()) return null;
    try {
      return parseFunction(params.expr);
    } catch {
      return null;
    }
  }, [params.expr, method.category]);

  const setField = (key: string, val: string) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const handleCalculate = () => {
    setError(null);
    setSavedNotice(false);
    try {
      const solved = executeMethod(
        methodId,
        params,
        method.category === 'interpolation' ? points : undefined
      );
      setRun(solved);
      onRunComplete(solved);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleReset = () => {
    setParams({ ...method.defaultParams });
    if (method.defaultPoints) {
      setPoints(method.defaultPoints.map((p) => ({ ...p })));
    }
    setError(null);
    setSavedNotice(false);
    try {
      const solved = executeMethod(
        methodId,
        method.defaultParams,
        method.defaultPoints
      );
      setRun(solved);
    } catch {
      setRun(null);
    }
  };

  const handleSave = () => {
    if (!run) return;
    onSaveRun(run);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const applyPreset = (idx: number) => {
    const preset = method.presets[idx];
    if (!preset) return;
    const nextParams = { ...preset.params };
    const nextPoints = preset.points ? preset.points.map((p) => ({ ...p })) : points;
    setParams(nextParams);
    if (preset.points) setPoints(nextPoints);
    setError(null);
    try {
      const solved = executeMethod(
        methodId,
        nextParams,
        method.category === 'interpolation' ? nextPoints : undefined
      );
      setRun(solved);
      onRunComplete(solved);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const isDark = settings.theme === 'dark';

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header row with method selector & presets */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 min-w-0">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {method.categoryLabel} · {method.sourceFile}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {method.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="method-select" className="sr-only">
            Select numerical method
          </label>
          <select
            id="method-select"
            value={methodId}
            onChange={(e) => onMethodChange(e.target.value as MethodId)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
          >
            {(['root_finding', 'integration', 'interpolation', 'ode'] as const).map(
              (cat) => (
                <optgroup
                  key={cat}
                  label={
                    cat === 'root_finding'
                      ? 'Root Finding'
                      : cat === 'integration'
                        ? 'Numerical Integration'
                        : cat === 'interpolation'
                          ? 'Interpolation'
                          : 'Differential Equations'
                  }
                >
                  {METHOD_DEFINITIONS.filter((m) => m.category === cat).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              )
            )}
          </select>

          {method.presets.map((preset, idx) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(idx)}
              className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main asymmetric split workstation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Control Column */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
            {/* Expression input for non-interpolation methods */}
            {method.category !== 'interpolation' && (
              <LiveMathInput
                id="quadra-expr"
                label={
                  method.category === 'ode'
                    ? "Differential Equation y' = f(x, y)"
                    : method.id === 'fixed_point'
                      ? 'Iteration Function g(x) where x = g(x)'
                      : method.category === 'integration'
                        ? 'Integrand f(x)'
                        : 'Equation f(x) = 0'
                }
                value={params.expr ?? ''}
                onChange={(v) => setField('expr', v)}
                allowedVars={method.category === 'ode' ? ['x', 'y'] : ['x']}
                prefixLatex={
                  method.category === 'ode'
                    ? "y' ="
                    : method.id === 'fixed_point'
                      ? 'g(x) ='
                      : 'f(x) ='
                }
                onSubmit={handleCalculate}
              />
            )}

            {/* Dynamic Point Table for Interpolation */}
            {method.category === 'interpolation' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Data Points (xᵢ, yᵢ)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPoints((prev) => [
                        ...prev,
                        { x: String(prev.length), y: '0' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Point
                  </button>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  <div className="grid grid-cols-[28px_1fr_1fr_28px] gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 px-0.5">
                    <span>i</span>
                    <span>xᵢ</span>
                    <span>yᵢ</span>
                    <span />
                  </div>
                  {points.map((pt, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[28px_1fr_1fr_28px] gap-2 items-center"
                    >
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        {idx}
                      </span>
                      <input
                        type="text"
                        value={pt.x}
                        onChange={(e) =>
                          setPoints((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, x: e.target.value } : row
                            )
                          )
                        }
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                        aria-label={`x value row ${idx}`}
                      />
                      <input
                        type="text"
                        value={pt.y}
                        onChange={(e) =>
                          setPoints((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, y: e.target.value } : row
                            )
                          )
                        }
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                        aria-label={`y value row ${idx}`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPoints((prev) =>
                            prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev
                          )
                        }
                        disabled={points.length <= 2}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        title="Remove point"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="param-xEval"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Evaluate at x (optional)
                  </label>
                  <input
                    id="param-xEval"
                    type="text"
                    value={params.xEval ?? ''}
                    onChange={(e) => setField('xEval', e.target.value)}
                    placeholder="e.g. 2.5"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* Method-specific numeric parameters */}
            {method.id === 'bisection' && (
              <div className="grid grid-cols-2 gap-3">
                <ParamField id="p-a" label="Lower bound a" value={params.a ?? ''} onChange={(v) => setField('a', v)} />
                <ParamField id="p-b" label="Upper bound b" value={params.b ?? ''} onChange={(v) => setField('b', v)} />
                <ParamField id="p-tol" label="Tolerance" value={params.tol ?? ''} onChange={(v) => setField('tol', v)} />
                <ParamField id="p-max" label="Max iterations" value={params.maxIter ?? ''} onChange={(v) => setField('maxIter', v)} />
              </div>
            )}

            {method.id === 'newton_raphson' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <ParamField id="p-x0" label="Initial guess x₀" value={params.x0 ?? ''} onChange={(v) => setField('x0', v)} />
                </div>
                <ParamField id="p-tol" label="Tolerance" value={params.tol ?? ''} onChange={(v) => setField('tol', v)} />
                <ParamField id="p-max" label="Max iterations" value={params.maxIter ?? ''} onChange={(v) => setField('maxIter', v)} />
              </div>
            )}

            {method.id === 'secant' && (
              <div className="grid grid-cols-2 gap-3">
                <ParamField id="p-x0" label="First guess x₀" value={params.x0 ?? ''} onChange={(v) => setField('x0', v)} />
                <ParamField id="p-x1" label="Second guess x₁" value={params.x1 ?? ''} onChange={(v) => setField('x1', v)} />
                <ParamField id="p-tol" label="Tolerance" value={params.tol ?? ''} onChange={(v) => setField('tol', v)} />
                <ParamField id="p-max" label="Max iterations" value={params.maxIter ?? ''} onChange={(v) => setField('maxIter', v)} />
              </div>
            )}

            {method.id === 'fixed_point' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <ParamField id="p-x0" label="Initial guess x₀" value={params.x0 ?? ''} onChange={(v) => setField('x0', v)} />
                </div>
                <ParamField id="p-tol" label="Tolerance (optional)" value={params.tol ?? ''} onChange={(v) => setField('tol', v)} placeholder="1e-6" />
                <ParamField id="p-max" label="Max iterations" value={params.maxIter ?? ''} onChange={(v) => setField('maxIter', v)} placeholder="100" />
              </div>
            )}

            {method.category === 'integration' && (
              <div className="grid grid-cols-3 gap-3">
                <ParamField id="p-a" label="Lower a" value={params.a ?? ''} onChange={(v) => setField('a', v)} placeholder="0" />
                <ParamField id="p-b" label="Upper b" value={params.b ?? ''} onChange={(v) => setField('b', v)} placeholder="pi" />
                <ParamField id="p-n" label="Intervals n" value={params.n ?? ''} onChange={(v) => setField('n', v)} placeholder="6" />
              </div>
            )}

            {method.category === 'ode' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <ParamField id="p-x0" label="Initial x₀" value={params.x0 ?? ''} onChange={(v) => setField('x0', v)} />
                  <ParamField id="p-y0" label="Initial y₀" value={params.y0 ?? ''} onChange={(v) => setField('y0', v)} />
                  <ParamField id="p-h" label="Step size h" value={params.h ?? ''} onChange={(v) => setField('h', v)} />
                  <ParamField id="p-xEnd" label="Target x_end" value={params.xEnd ?? ''} onChange={(v) => setField('xEnd', v)} />
                </div>
                <ParamField
                  id="p-exact"
                  label="Exact solution y(x) (optional, for error)"
                  value={params.exactExpr ?? ''}
                  onChange={(v) => setField('exactExpr', v)}
                  placeholder="e.g. 2*exp(x) - x - 1"
                />
              </div>
            )}

            {/* Action buttons */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleCalculate}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Calculate
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Reset to default example"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-500/10 p-3 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                  {error}
                </p>
              </div>
            )}
          </div>

          {/* Automatic Symbolic Derivative / Governing Formula card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-4 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Governing Formula
            </p>
            <div className="text-slate-900 dark:text-slate-100 overflow-x-auto py-1">
              <MathTex latex={method.formulaLatex} display />
            </div>
            {run?.derivativeLatex && (
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {method.id === 'fixed_point' ? "Symbolic Derivative g'(x)" : "Symbolic Derivative f'(x)"}
                </p>
                <div className="text-sm text-slate-900 dark:text-slate-100 overflow-x-auto">
                  <MathTex
                    latex={`${method.id === 'fixed_point' ? "g'(x)" : "f'(x)"} = ${run.derivativeLatex}`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Output & Visualization Stage */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Result Summary Strip */}
          {run && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
              <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {method.category === 'integration'
                      ? 'Integral Value'
                      : method.category === 'ode'
                        ? `y(${params.xEnd})`
                        : method.category === 'interpolation'
                          ? params.xEval?.trim()
                            ? `P(${params.xEval})`
                            : 'Polynomial Degree'
                          : 'Approximate Root'}
                  </p>
                  <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                    {run.result.value !== null
                      ? Number(run.result.value.toFixed(settings.precision)).toString()
                      : `${(run.result.extra.xs?.length ?? 1) - 1}`}
                  </p>
                </div>

                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Final Error
                  </p>
                  <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {run.finalError !== null
                      ? run.finalError === 0
                        ? '0'
                        : run.finalError.toExponential(2)
                      : '—'}
                  </p>
                </div>

                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {method.category === 'integration' ? 'Nodes' : 'Iterations'}
                  </p>
                  <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {run.result.steps.length}
                  </p>
                </div>

                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Status
                  </p>
                  <p
                    className={`mt-1 text-sm font-semibold inline-flex items-center gap-1.5 ${
                      run.result.converged
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {run.result.converged ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    {run.result.converged ? 'Converged' : 'Stopped'}
                  </p>
                </div>
              </div>

              {/* Status message + Export Actions */}
              <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1320] flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed max-w-2xl">
                  {run.result.message}
                  {run.executionMs >= 0 && (
                    <span className="ml-2 text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                      ({run.executionMs.toFixed(2)} ms)
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        savedNotice ? 'text-amber-500 fill-amber-500' : ''
                      }`}
                    />
                    {savedNotice ? 'Saved' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportPdfReport(run, settings.precision, graphCanvasRef.current)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => exportCsvReport(run, settings.precision)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => exportTextReport(run, settings.precision)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Text
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Polynomial Output Banner (Interpolation) */}
          {run?.result.extra.polynomialLatex && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-4 py-3 space-y-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Expanded Interpolating Polynomial
              </p>
              <div className="overflow-x-auto text-slate-900 dark:text-slate-100">
                <MathTex latex={`P(x) = ${run.result.extra.polynomialLatex}`} display />
              </div>
            </div>
          )}

          {/* Simpson Report Verdict Breakdown */}
          {run?.result.extra.verdicts && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {run.result.extra.verdicts.map((v) => (
                <div
                  key={v.rule}
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    v.applies
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-500/5'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Simpson {v.rule}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        v.applies
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {v.applies ? 'Applies' : 'Does not apply'}
                    </span>
                  </div>
                  {v.value !== null && (
                    <p className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-slate-100">
                      ≈ {v.value.toFixed(settings.precision)}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {v.reason}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Segmented View Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#111622] border border-slate-200/70 dark:border-slate-800 w-fit">
            {(
              [
                ['graph', 'Interactive Graph'],
                ['table', 'Iteration Table'],
                ['steps', 'Step-by-Step'],
                ['formula', 'Method Reference'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === key
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Keep graph mounted (hidden when inactive) so PDF snapshot can always capture it */}
          <div className={tab === 'graph' ? 'block' : 'hidden'}>
            <InteractiveGraph
              ref={graphCanvasRef}
              run={run}
              previewFn={previewFn}
              isDark={isDark}
              showGridDefault={settings.showGridDefault}
              height={410}
            />
          </div>

          {tab === 'table' && run && (
            <IterationTable run={run} precision={settings.precision} />
          )}

          {tab === 'steps' && run && (
            <StepByStepPanel steps={run.derivationSteps} />
          )}

          {tab === 'formula' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-6 space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {method.name}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {method.description}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#0D121E] border border-slate-200 dark:border-slate-800 px-4 py-3 overflow-x-auto text-slate-900 dark:text-slate-100">
                <MathTex latex={method.formulaLatex} display />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div className="space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Variables
                  </p>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                    {method.variables.map((v) => (
                      <li key={v.symbol} className="flex gap-2">
                        <span className="font-mono text-slate-900 dark:text-slate-100 shrink-0">
                          {v.symbol}:
                        </span>
                        <span>{v.meaning}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Convergence Condition
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {method.convergenceCondition}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-1.5">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Advantages
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {method.advantages.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <p className="font-semibold text-amber-700 dark:text-amber-400">
                    Limitations
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {method.limitations.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {!run && tab !== 'graph' && tab !== 'formula' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Click Calculate to generate the iteration table and step-by-step solution.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ParamField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 truncate"
      >
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
      />
    </div>
  );
}
