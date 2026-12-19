import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, type MethodCategory } from '../engine/registry';
import type { HistoryRecord } from '../services/historyStore';

interface HistoryViewProps {
  mode: 'history' | 'saved';
  records: HistoryRecord[];
  precision: number;
  onReopen: (rec: HistoryRecord) => void;
  onToggleSave: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  mode,
  records,
  precision,
  onReopen,
  onToggleSave,
  onRename,
  onDelete,
  onClearAll,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MethodCategory | 'all'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (mode === 'saved' && !r.saved) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.methodName.toLowerCase().includes(q) ||
        r.equation.toLowerCase().includes(q)
      );
    });
  }, [records, mode, query, categoryFilter]);

  const startEdit = (rec: HistoryRecord) => {
    setEditingId(rec.id);
    setDraftName(rec.name);
  };

  const commitEdit = () => {
    if (editingId && draftName.trim()) {
      onRename(editingId, draftName.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {mode === 'saved' ? 'Saved Problems' : 'Problem History'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {mode === 'saved'
              ? 'Your bookmarked numerical problems for quick review and recalculation.'
              : 'Every executed calculation is stored locally and survives page reloads.'}
          </p>
        </div>

        {mode === 'history' && records.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Unsaved History
          </button>
        )}
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by problem name, equation, or method..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#111622] border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
          {(['all', 'root_finding', 'integration', 'interpolation', 'ode'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>
      </div>

      {/* Results List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {mode === 'saved'
              ? 'No saved problems match your filter'
              : 'No history records found'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'saved'
              ? 'Click the bookmark icon on any solved problem to keep it here.'
              : 'Solve a problem in any numerical method workspace to log it automatically.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
          {filtered.map((rec) => (
            <div
              key={rec.id}
              className="px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
            >
              <div className="min-w-0 space-y-1 flex-1">
                {editingId === rec.id ? (
                  <div className="flex items-center gap-1.5 max-w-md">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="flex-1 rounded-md border border-blue-500 bg-white dark:bg-[#0E1320] px-2.5 py-1 text-sm text-slate-900 dark:text-slate-100 outline-none"
                    />
                    <button
                      type="button"
                      onClick={commitEdit}
                      className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {rec.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => startEdit(rec)}
                      title="Rename problem"
                      className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <p className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                  {rec.equation}
                </p>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {rec.methodName} · {rec.converged ? 'Converged' : 'Stopped'} ·{' '}
                  <span className="font-mono tabular-nums">{rec.iterations}</span> steps ·{' '}
                  {new Date(rec.timestamp).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right mr-1">
                  <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {rec.resultValue !== null
                      ? rec.resultValue.toFixed(Math.min(precision, 6))
                      : 'Polynomial'}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {rec.finalError !== null
                      ? `err ${rec.finalError.toExponential(2)}`
                      : `${rec.executionMs.toFixed(1)} ms`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSave(rec.id)}
                  title={rec.saved ? 'Remove bookmark' : 'Save to bookmarks'}
                  className={`p-2 rounded-md border transition-colors cursor-pointer ${
                    rec.saved
                      ? 'border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${rec.saved ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => onReopen(rec)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reopen
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(rec.id)}
                  title="Delete record"
                  className="p-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
