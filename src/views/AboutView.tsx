import { METHOD_DEFINITIONS } from '../engine/registry';
import { QuadraLogo } from '../components/QuadraLogo';

export function AboutView() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-6 border-b border-slate-200 dark:border-slate-800 flex items-center gap-4">
        <QuadraLogo size={48} />
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            QUADRA
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Interactive Numerical Analysis Workbench built around your exact numerical
            engine architecture.
          </p>
        </div>
      </div>

      {/* Engine preservation audit notes */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Engine Inspection &amp; Port Fidelity Notes
        </h2>
        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-4">
          <li>
            All mathematical algorithms, stopping criteria, divergence limits
            (<span className="font-mono">1e12</span> for Fixed-Point), step caps
            (<span className="font-mono">MAX_INTERVALS = 100,000</span>,{' '}
            <span className="font-mono">MAX_STEPS = 10,000</span>), and validation error
            messages are ported faithfully from the provided <span className="font-mono">engine/</span> package.
          </li>
          <li>
            <span className="font-mono">engine/registry.py</span> originally registered only
            the 4 integration methods. QUADRA exposes all 14 solver entry points across
            Root Finding, Integration (including <span className="font-mono">simpson_report</span>),
            Interpolation, and ODE solvers.
          </li>
          <li>
            <span className="font-mono">engine/core/errors.py</span> contained only a stub
            docstring; typed <span className="font-mono">InvalidInputError</span>,{' '}
            <span className="font-mono">DivisionByZeroError</span>, and{' '}
            <span className="font-mono">NoConvergenceError</span> classes are implemented in
            QUADRA&apos;s core layer.
          </li>
          <li>
            Expression parsing enforces the same character allowlist, word decomposition
            (<span className="font-mono">pix → pi·x</span>),{' '}
            <span className="font-mono">MAX_TEXT_LENGTH = 300</span>,{' '}
            <span className="font-mono">MAX_POWER = 1000</span>, natural-log{' '}
            <span className="font-mono">ln/log</span> semantics, and symbolic differentiation
            used by Newton-Raphson and Fixed-Point slope warnings.
          </li>
          <li>
            Note on <span className="font-mono">bisection.py</span>: when an endpoint
            itself is an exact root (<span className="font-mono">f(a)·f(b) = 0</span>), the
            original engine enters the halving loop rather than returning the endpoint
            immediately; QUADRA preserves that exact loop behavior while also exposing{' '}
            <span className="font-mono">f(a)</span>, <span className="font-mono">f(b)</span>,
            and relative error columns in the iteration table.
          </li>
        </ul>
      </section>

      {/* Supported Module Inventory */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Supported Numerical Methods ({METHOD_DEFINITIONS.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-[#0E1320] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-2.5 font-semibold text-slate-600 dark:text-slate-300">
                  Method
                </th>
                <th className="px-4 py-2.5 font-semibold text-slate-600 dark:text-slate-300">
                  Category
                </th>
                <th className="px-4 py-2.5 font-semibold text-slate-600 dark:text-slate-300">
                  Original Module
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {METHOD_DEFINITIONS.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {m.name}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {m.categoryLabel}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                    {m.sourceFile}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
