import { formatUsd } from "@/lib/format";

interface LeverChartProps {
  currentMonthly: number;
  optimizedMonthly: number;
  leverTotals: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
  };
}

const LEVER_CONFIG = [
  { key: "downgrade", label: "1. Model downgrade", color: "#059669", barClass: "bg-emerald-600" },
  { key: "caching", label: "2. Prompt caching", color: "#0284C7", barClass: "bg-sky-600" },
  { key: "batch", label: "3. Batch pricing", color: "#6366F1", barClass: "bg-indigo-500" },
  { key: "routing", label: "4. Smart routing", color: "#D97706", barClass: "bg-amber-600" },
] as const;

export function LeverChart({
  currentMonthly,
  optimizedMonthly,
  leverTotals,
}: LeverChartProps) {
  const totalSavings =
    leverTotals.downgrade +
    leverTotals.caching +
    leverTotals.batch +
    leverTotals.routing;

  const scaleBase = Math.max(currentMonthly, 1);

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-5">
        <h3 id="lever-chart-heading" className="text-base font-semibold text-slate-900">
          Savings breakdown by lever (no double-counting)
        </h3>
        <span className="text-xs text-slate-500">
          Applied sequentially left-to-right on remaining spend
        </span>
      </div>

      {/* Stacked proportion bar */}
      <div className="mb-6">
        <div
          className="h-7 w-full rounded-lg overflow-hidden flex bg-slate-100 border border-slate-200/80"
          role="img"
          aria-label={`Monthly spend drops from ${formatUsd(currentMonthly)} to ${formatUsd(optimizedMonthly)} across model downgrade, prompt caching, batch pricing, and smart routing.`}
        >
          {optimizedMonthly > 0 && (
            <div
              className="h-full bg-slate-800 transition-all duration-300"
              style={{ width: `${Math.max(0, (optimizedMonthly / scaleBase) * 100)}%` }}
              title={`Remaining optimized spend: ${formatUsd(optimizedMonthly)}/mo`}
            />
          )}
          {LEVER_CONFIG.map(({ key, label, barClass }) => {
            const val = leverTotals[key];
            if (val <= 0) return null;
            return (
              <div
                key={key}
                className={`h-full ${barClass} transition-all duration-300 border-l border-white/40`}
                style={{ width: `${(val / scaleBase) * 100}%` }}
                title={`${label}: -${formatUsd(val)}/mo`}
              />
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>
            Remaining spend: <strong className="text-slate-900">{formatUsd(optimizedMonthly)}/mo</strong>
          </span>
          <span>
            Current baseline: <strong className="text-slate-900">{formatUsd(currentMonthly)}/mo</strong>
          </span>
        </div>
      </div>

      {/* Per-lever horizontal bars */}
      <div className="space-y-3">
        {LEVER_CONFIG.map(({ key, label, barClass }) => {
          const val = leverTotals[key];
          const pctOfCurrent = currentMonthly > 0 ? (val / currentMonthly) * 100 : 0;
          const pctOfSavings = totalSavings > 0 ? (val / totalSavings) * 100 : 0;
          return (
            <div key={key} className="grid grid-cols-12 items-center gap-3 text-sm">
              <div className="col-span-5 sm:col-span-4 font-medium text-slate-700 truncate">
                {label}
              </div>
              <div className="col-span-4 sm:col-span-5">
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barClass}`}
                    style={{ width: `${Math.min(100, pctOfCurrent)}%` }}
                  />
                </div>
              </div>
              <div className="col-span-3 text-right tabular-nums">
                <span className="font-semibold text-slate-900">
                  {val > 0 ? `-${formatUsd(val)}` : "$0"}
                </span>
                <span className="hidden sm:inline text-xs text-slate-500 ml-1">
                  ({totalSavings > 0 ? `${Math.round(pctOfSavings)}%` : "0%"})
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
