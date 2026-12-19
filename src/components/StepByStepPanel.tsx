import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { DerivationStep } from '../services/solverAdapter';
import { MathTex } from './MathTex';

interface StepByStepPanelProps {
  steps: DerivationStep[];
}

export function StepByStepPanel({ steps }: StepByStepPanelProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState<Set<number>>(
    () => new Set(steps.slice(0, 6).map((s) => s.index).concat(steps.length > 0 ? [steps[steps.length - 1].index] : []))
  );

  const toggle = (idx: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
    setActiveIndex(idx);
  };

  const expandAll = () => setExpanded(new Set(steps.map((s) => s.index)));
  const collapseAll = () => setExpanded(new Set());

  const jumpTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    setActiveIndex(clamped);
    setExpanded((prev) => {
      const next = new Set(prev);
      next.add(clamped);
      return next;
    });
    const el = document.getElementById(`quadra-step-${clamped}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
            Step-by-Step Solution
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{steps.length} steps</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => jumpTo(activeIndex - 1)}
            disabled={activeIndex <= 0}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            title="Previous step"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 px-1.5">
            {activeIndex + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={() => jumpTo(activeIndex + 1)}
            disabled={activeIndex >= steps.length - 1}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            title="Next step"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />
          <button
            type="button"
            onClick={expandAll}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Collapse
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[540px] overflow-y-auto">
        {steps.map((step) => {
          const isOpen = expanded.has(step.index);
          const isCurrent = activeIndex === step.index;
          return (
            <div
              key={step.index}
              id={`quadra-step-${step.index}`}
              className={`transition-colors ${
                step.isWarning
                  ? 'bg-amber-50/50 dark:bg-amber-500/5'
                  : step.isFinal
                    ? 'bg-emerald-50/40 dark:bg-emerald-500/5'
                    : isCurrent
                      ? 'bg-blue-50/35 dark:bg-blue-500/5'
                      : ''
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(step.index)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 w-6 shrink-0">
                    {String(step.index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {step.title}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pl-13 space-y-2.5">
                  {step.formulaLatex && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 overflow-x-auto">
                      <MathTex latex={step.formulaLatex} />
                    </div>
                  )}
                  {step.substitutionLatex && (
                    <div className="rounded-lg bg-slate-50 dark:bg-[#0D121E] border border-slate-200/80 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-slate-100 overflow-x-auto">
                      <MathTex latex={step.substitutionLatex} display />
                    </div>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {step.explanation}
                  </p>
                  {step.details.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {step.details.map((d, i) => (
                        <span key={i}>{d}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
