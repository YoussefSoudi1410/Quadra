import { useRef, useState } from 'react';
import { Download, Moon, Sun, Trash2, Upload } from 'lucide-react';
import type { QuadraSettings } from '../services/settingsStore';
import { exportHistoryJson } from '../services/historyStore';
import { triggerFileDownload } from '../services/exportService';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface SettingsViewProps {
  settings: QuadraSettings;
  historyCount: number;
  onUpdateSettings: (next: QuadraSettings) => void;
  onImportHistory: (rawJson: string) => number;
  onClearAllHistory: () => void;
}

export function SettingsView({
  settings,
  historyCount,
  onUpdateSettings,
  onImportHistory,
  onClearAllHistory,
}: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleExportJson = () => {
    const json = exportHistoryJson();
    triggerFileDownload(
      `QUADRA_history_backup_${Date.now()}.json`,
      json,
      'application/json'
    );
    setNotice('History backup downloaded as JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = onImportHistory(text);
      setNotice(`Imported backup successfully (${count} total records).`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to import JSON file.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Configure QUADRA appearance, numerical formatting, solver defaults, and local
          database backups.
        </p>
      </div>

      {/* Install Mobile / Offline App */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Mobile &amp; Offline App (PWA)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Install QUADRA on Android or iPhone home screen to launch full-screen with
            all 14 numerical solvers and KaTeX math fonts available offline.
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton variant="card" />
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Appearance
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Color Theme
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch smoothly between light and dark scientific workstation palettes.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D121E] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-slate-800 text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Show Graph Grid By Default
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enable coordinate grid lines automatically when opening plots.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.showGridDefault}
            onChange={(e) =>
              onUpdateSettings({ ...settings, showGridDefault: e.target.checked })
            }
            className="w-4 h-4 accent-blue-600 cursor-pointer"
          />
        </label>
      </section>

      {/* Numerical Defaults */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Numerical Precision &amp; Solver Defaults
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="set-prec"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Display Decimals ({settings.precision})
            </label>
            <input
              id="set-prec"
              type="range"
              min={2}
              max={12}
              value={settings.precision}
              onChange={(e) =>
                onUpdateSettings({ ...settings, precision: Number(e.target.value) })
              }
              className="w-full accent-blue-600 cursor-pointer mt-2"
            />
          </div>

          <div>
            <label
              htmlFor="set-tol"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Default Tolerance
            </label>
            <input
              id="set-tol"
              type="text"
              value={settings.defaultTolerance}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultTolerance: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="set-iter"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Default Max Iterations
            </label>
            <input
              id="set-iter"
              type="text"
              value={settings.defaultMaxIter}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultMaxIter: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1320] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </section>

      {/* Local Data Management */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Local Problem Storage
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {historyCount} records stored
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export History JSON
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Backup JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              onClearAllHistory();
              setNotice('All problem history cleared.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        </div>

        {notice && (
          <p className="text-xs text-blue-700 dark:text-blue-400">{notice}</p>
        )}
      </section>
    </div>
  );
}
