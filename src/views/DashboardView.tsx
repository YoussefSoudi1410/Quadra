import { ArrowRight, Bookmark, Clock, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABELS,
  METHOD_DEFINITIONS,
  type MethodCategory,
  type MethodId,
} from '../engine/registry';
import type { HistoryRecord } from '../services/historyStore';

interface DashboardViewProps {
  history: HistoryRecord[];
  precision: number;
  onSelectMethod: (id: MethodId) => void;
  onReopenRecord: (rec: HistoryRecord) => void;
  onNavigate: (view: 'solver' | 'history' | 'saved' | 'formulas') => void;
}

const CATEGORIES: MethodCategory[] = [
  'root_finding',
  'integration',
  'interpolation',
  'ode',
];

export function DashboardView({
  history,
  precision,
  onSelectMethod,
  onReopenRecord,
  onNavigate,
}: DashboardViewProps) {
  const totalSolved = history.length;
  const convergedCount = history.filter((h) => h.converged).length;
  const savedCount = history.filter((h) => h.saved).length;
  const distinctMethods = new Set(history.map((h) => h.methodId)).size;
  const recent = history.slice(0, 6);

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Welcome header */}
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            Numerical Analysis Workbench
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
            Solve, visualize, and verify every calculation step.
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Explore 14 numerical methods across root finding, quadrature, polynomial
            interpolation, and differential equations with live mathematical typesetting
            and full iteration tracing.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectMethod('newton_raphson')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Workspace
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('solver')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Equation Explorer
          </button>
        </div>
      </section>

      {/* Real usage metrics strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111622] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        {[
          { label: 'Total Solved', value: totalSolved, sub: 'Stored locally' },
          { label: 'Converged Runs', value: convergedCount, sub: totalSolved ? `${Math.round((convergedCount / totalSolved) * 100)}% success rate` : 'No runs yet' },
          { label: 'Saved Problems', value: savedCount, sub: 'Bookmarked favorites' },
          { label: 'Methods Used', value: `${distinctMethods} / ${METHOD_DEFINITIONS.length}`, sub: 'Across 4 families' },
        ].map((item) => (
          <div key={item.label} className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {item.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.sub}</p>
          </div>
        ))}
      </section>

      {/* Quick access to all 4 method families */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Numerical Methods
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('formulas')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            View Formula Library
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CATEGORIES.map((cat) => {
            const methods = METHOD_DEFINITIONS.filter((m) => m.category === cat);
            return (
              <div
                key={cat}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {CATEGORY_LABELS[cat]}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {methods.length} methods
                  </span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {methods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMethod(m.id)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                          {m.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {m.sourceFile}
                        </p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently solved problems */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Recently Solved
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              View All History
            </button>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-10 text-center space-y-3">
            <Clock className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No calculations recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Every problem you solve is automatically saved locally so you can reopen
              inputs, inspect graphs, or export reports later.
            </p>
            <button
              type="button"
              onClick={() => onSelectMethod('bisection')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Run Your First Calculation
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
            {recent.map((rec) => (
              <div
                key={rec.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {rec.saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />}
                    <span className="truncate">{rec.name}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                    {rec.methodName} · {rec.equation}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {rec.resultValue !== null ? rec.resultValue.toFixed(Math.min(precision, 6)) : 'Polynomial'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {rec.converged ? 'Converged' : 'Stopped'} · {rec.iterations} steps
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReopenRecord(rec)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reopen
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
