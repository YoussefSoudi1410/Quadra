import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  CATEGORY_LABELS,
  METHOD_DEFINITIONS,
  type MethodCategory,
  type MethodId,
} from '../engine/registry';
import { MathTex } from '../components/MathTex';

interface FormulasViewProps {
  onOpenMethod: (id: MethodId) => void;
}

export function FormulasView({ onOpenMethod }: FormulasViewProps) {
  const [filter, setFilter] = useState<MethodCategory | 'all'>('all');
  const shown =
    filter === 'all'
      ? METHOD_DEFINITIONS
      : METHOD_DEFINITIONS.filter((m) => m.category === filter);

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Formula Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Mathematical formulations, variables, convergence criteria, and algorithm
            steps for every supported QUADRA solver.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#111622] border border-slate-200/70 dark:border-slate-800 overflow-x-auto shrink-0">
          {(['all', 'root_finding', 'integration', 'interpolation', 'ode'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === cat
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat === 'all' ? 'All Methods' : CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>
      </div>

      <div className="space-y-5">
        {shown.map((m) => (
          <article
            key={m.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1 max-w-3xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {m.categoryLabel} · {m.sourceFile}
                </p>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {m.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {m.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenMethod(m.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Try in Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121E] px-4 py-3 overflow-x-auto text-slate-900 dark:text-slate-100">
              <MathTex latex={m.formulaLatex} display />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="space-y-2">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  Variables
                </h3>
                <ul className="space-y-2 text-slate-600 dark:text-slate-300">
                  {m.variables.map((v) => (
                    <li key={v.symbol} className="flex items-baseline gap-2.5">
                      <span className="text-slate-900 dark:text-slate-100 shrink-0 min-w-[54px]">
                        <MathTex latex={v.latex} />
                      </span>
                      <span>{v.meaning}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  Step-by-Step Algorithm
                </h3>
                <ol className="list-decimal pl-4 space-y-1.5 text-slate-600 dark:text-slate-300">
                  {m.algorithmSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  Convergence
                </h3>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {m.convergenceCondition}
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Advantages
                </h3>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                  {m.advantages.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-amber-700 dark:text-amber-400">
                  Limitations &amp; Use Cases
                </h3>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                  {m.limitations.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                  {m.useCases.slice(0, 1).map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
