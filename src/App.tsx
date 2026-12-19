/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Clock,
  FunctionSquare,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { MethodId } from './engine/registry';
import {
  addHistoryRecord,
  clearAllHistory,
  deleteHistoryRecord,
  importHistoryJson,
  loadHistory,
  renameRecord,
  toggleSavedRecord,
  type HistoryRecord,
} from './services/historyStore';
import {
  applyTheme,
  loadSettings,
  saveSettings,
  type QuadraSettings,
} from './services/settingsStore';
import type { SolvedRun } from './services/solverAdapter';
import { QuadraLogo } from './components/QuadraLogo';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { DashboardView } from './views/DashboardView';

// Heavy / rarely-opened views are code-split to keep the first load small.
const WorkspaceView = lazy(() =>
  import('./views/WorkspaceView').then((m) => ({ default: m.WorkspaceView }))
);
const EquationSolverView = lazy(() =>
  import('./views/EquationSolverView').then((m) => ({ default: m.EquationSolverView }))
);
const HistoryView = lazy(() =>
  import('./views/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const FormulasView = lazy(() =>
  import('./views/FormulasView').then((m) => ({ default: m.FormulasView }))
);
const SettingsView = lazy(() =>
  import('./views/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const AboutView = lazy(() =>
  import('./views/AboutView').then((m) => ({ default: m.AboutView }))
);

type AppView =
  | 'dashboard'
  | 'workspace'
  | 'solver'
  | 'history'
  | 'saved'
  | 'formulas'
  | 'settings'
  | 'about';

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'workspace', label: 'Numerical Methods', icon: Calculator },
  { id: 'solver', label: 'Equation Solver', icon: FunctionSquare },
  { id: 'history', label: 'Problem History', icon: Clock },
  { id: 'saved', label: 'Saved Problems', icon: Bookmark },
  { id: 'formulas', label: 'Formula Library', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
];

const MOBILE_TABS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'workspace', label: 'Methods', icon: Calculator },
  { id: 'solver', label: 'Explorer', icon: FunctionSquare },
  { id: 'history', label: 'History', icon: Clock },
];

export default function App() {
  const [settings, setSettings] = useState<QuadraSettings>(() => loadSettings());
  const [history, setHistory] = useState<HistoryRecord[]>(() => loadHistory());
  const [view, setView] = useState<AppView>('dashboard');
  const [activeMethod, setActiveMethod] = useState<MethodId>('newton_raphson');
  const [pendingParams, setPendingParams] = useState<Record<string, string> | undefined>(
    undefined
  );
  const [pendingPoints, setPendingPoints] = useState<
    Array<{ x: string; y: string }> | undefined
  >(undefined);
  const [pendingAutoRun, setPendingAutoRun] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    applyTheme(settings.theme);
    saveSettings(settings);
  }, [settings]);

  const toggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const openMethod = (
    id: MethodId,
    params?: Record<string, string>,
    points?: Array<{ x: string; y: string }>,
    autoRun = false
  ) => {
    setActiveMethod(id);
    setPendingParams(params);
    setPendingPoints(points);
    setPendingAutoRun(autoRun);
    setView('workspace');
    setMobileMenuOpen(false);
  };

  const handleRunComplete = (run: SolvedRun) => {
    const updated = addHistoryRecord({
      name: `${run.method.shortName} · ${run.params.expr || `${run.points?.length ?? 0} points`}`,
      methodId: run.method.id,
      methodName: run.method.name,
      category: run.method.category,
      equation: run.equationDisplay,
      params: run.params,
      points: run.points,
      resultValue: run.result.value,
      finalError: run.finalError,
      iterations: run.result.steps.length,
      converged: run.result.converged,
      message: run.result.message,
      executionMs: run.executionMs,
    });
    setHistory(updated);
  };

  const handleSaveRun = (run: SolvedRun) => {
    // Bookmark matching latest entry or create & bookmark
    const existing = history.find(
      (r) => r.methodId === run.method.id && r.equation === run.equationDisplay
    );
    if (existing) {
      if (!existing.saved) {
        setHistory(toggleSavedRecord(existing.id));
      }
      return;
    }
    const added = addHistoryRecord({
      name: `${run.method.shortName} · ${run.params.expr || `${run.points?.length ?? 0} points`}`,
      methodId: run.method.id,
      methodName: run.method.name,
      category: run.method.category,
      equation: run.equationDisplay,
      params: run.params,
      points: run.points,
      resultValue: run.result.value,
      finalError: run.finalError,
      iterations: run.result.steps.length,
      converged: run.result.converged,
      message: run.result.message,
      executionMs: run.executionMs,
    });
    if (added[0]) {
      setHistory(toggleSavedRecord(added[0].id));
    }
  };

  const handleReopenRecord = (rec: HistoryRecord) => {
    openMethod(rec.methodId, rec.params, rec.points, true);
  };

  const navigate = (next: AppView) => {
    if (next === 'workspace' && view !== 'workspace') {
      setPendingParams(undefined);
      setPendingPoints(undefined);
      setPendingAutoRun(false);
    }
    setView(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#0B0E17] dark:text-slate-100 transition-colors">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Navigation Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1320] transition-transform duration-200 ease-out shrink-0 ${
          collapsed ? 'lg:w-[70px]' : 'lg:w-[244px]'
        } w-[244px] ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-slate-200 dark:border-slate-800 px-4 ${
            collapsed ? 'lg:justify-center lg:px-0' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <QuadraLogo size={28} />
            <span
              className={`text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              QUADRA
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  collapsed ? 'lg:justify-center lg:px-0' : ''
                } ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Controls */}
        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <PWAInstallButton variant="sidebar" collapsed={collapsed} />
          <button
            type="button"
            onClick={toggleTheme}
            title={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" />
            )}
            <span className={collapsed ? 'lg:hidden' : ''}>
              {settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hidden lg:flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact mobile top header (48px) */}
        <header className="lg:hidden sticky top-0 z-30 h-12 pt-safe px-3.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0E1320]/95 backdrop-blur-md">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QuadraLogo size={24} />
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              QUADRA
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 min-w-0">
          <Suspense
            fallback={
              <div className="py-16 text-center text-sm opacity-60">Loading…</div>
            }
          >
          {view === 'dashboard' && (
            <DashboardView
              history={history}
              precision={settings.precision}
              onSelectMethod={(id) => openMethod(id)}
              onReopenRecord={handleReopenRecord}
              onNavigate={(target) => navigate(target)}
            />
          )}

          {view === 'workspace' && (
            <WorkspaceView
              methodId={activeMethod}
              initialParams={pendingParams}
              initialPoints={pendingPoints}
              autoRun={pendingAutoRun}
              settings={settings}
              onMethodChange={(id) => {
                setActiveMethod(id);
                setPendingParams(undefined);
                setPendingPoints(undefined);
                setPendingAutoRun(false);
              }}
              onRunComplete={handleRunComplete}
              onSaveRun={handleSaveRun}
            />
          )}

          {view === 'solver' && (
            <EquationSolverView
              settings={settings}
              onLaunchMethod={(id, params) => openMethod(id, params, undefined, true)}
            />
          )}

          {(view === 'history' || view === 'saved') && (
            <HistoryView
              mode={view}
              records={history}
              precision={settings.precision}
              onReopen={handleReopenRecord}
              onToggleSave={(id) => setHistory(toggleSavedRecord(id))}
              onRename={(id, name) => setHistory(renameRecord(id, name))}
              onDelete={(id) => setHistory(deleteHistoryRecord(id))}
              onClearAll={() => setHistory(clearAllHistory(true))}
            />
          )}

          {view === 'formulas' && (
            <FormulasView onOpenMethod={(id) => openMethod(id)} />
          )}

          {view === 'settings' && (
            <SettingsView
              settings={settings}
              historyCount={history.length}
              onUpdateSettings={setSettings}
              onImportHistory={(raw) => {
                const merged = importHistoryJson(raw);
                setHistory(merged);
                return merged.length;
              }}
              onClearAllHistory={() => setHistory(clearAllHistory(false))}
            />
          )}

          {view === 'about' && <AboutView />}
          </Suspense>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (56px + safe area) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0E1320]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {MOBILE_TABS.map((tabItem) => {
            const Icon = tabItem.icon;
            const active = view === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => navigate(tabItem.id)}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{tabItem.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
              ['saved', 'formulas', 'settings', 'about'].includes(view)
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
