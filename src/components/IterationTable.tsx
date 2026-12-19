import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { SolvedRun } from '../services/solverAdapter';
import { exportCsvReport, rowsToDelimited } from '../services/exportService';
import type { TableColumn } from '../engine/registry';

interface IterationTableProps {
  run: SolvedRun;
  precision: number;
}

function formatCell(val: unknown, format: TableColumn['format'], precision: number): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'string') return val;
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
  if (format === 'int') return String(Math.round(val));
  if (format === 'scientific') {
    if (val === 0) return '0';
    return Math.abs(val) < 1e-3 || Math.abs(val) >= 1e5
      ? val.toExponential(Math.max(2, Math.min(6, precision - 1)))
      : val.toFixed(Math.min(8, precision + 1));
  }
  return Number(val.toFixed(precision)).toString();
}

export function IterationTable({ run, precision }: IterationTableProps) {
  const [copied, setCopied] = useState(false);
  const { columns, result } = run;
  const maxVisibleRows = 300;
  const rows = result.steps.slice(0, maxVisibleRows);

  const handleCopy = async () => {
    const tsv = rowsToDelimited(columns, result.steps, '\t', precision);
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in some contexts
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm mr-2">
            Iteration Table
          </span>
          <span className="tabular-nums">{result.steps.length} rows</span>
          {result.steps.length > maxVisibleRows && (
            <span> · displaying first {maxVisibleRows}</span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Table'}
          </button>
          <button
            type="button"
            onClick={() => exportCsvReport(run, precision)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[420px]">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0E1320] border-b border-slate-200 dark:border-slate-800">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-3.5 py-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {rows.map((row, idx) => {
              const isFinal =
                idx === result.steps.length - 1 &&
                run.method.category !== 'integration' &&
                run.method.category !== 'interpolation';
              return (
                <tr
                  key={idx}
                  className={
                    isFinal
                      ? 'bg-emerald-50/70 dark:bg-emerald-500/10'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors'
                  }
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-3.5 py-2 text-xs font-mono tabular-nums whitespace-nowrap ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      } ${
                        isFinal
                          ? 'text-emerald-900 dark:text-emerald-200 font-semibold'
                          : col.key === 'error'
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {formatCell(row[col.key], col.format, precision)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
