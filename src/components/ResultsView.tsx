import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Info,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { formatCompactNumber, formatUsd } from "@/lib/format";
import { TASK_LABELS } from "@/lib/models";
import { AuditReportResult } from "@/lib/types";
import { LeverChart } from "./LeverChart";

interface ResultsViewProps {
  audit: AuditReportResult;
  isPublicView?: boolean;
  onJumpToLead?: () => void;
}

function rankBadge(rank: 1 | 2 | 3): { label: string; className: string } {
  if (rank === 3) {
    return {
      label: "Frontier",
      className: "bg-slate-900 text-white",
    };
  }
  if (rank === 2) {
    return {
      label: "Strong / Mid",
      className: "bg-sky-50 text-sky-800 border border-sky-200",
    };
  }
  return {
    label: "Economy",
    className: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  };
}

export function ResultsView({
  audit,
  isPublicView = false,
  onJumpToLead,
}: ResultsViewProps) {
  const isHighSavings = audit.savingsBand === "high";
  const isEfficient = audit.savingsBand === "efficient";

  return (
    <div className="space-y-6">
      {/* Privacy banner when viewing public permalink */}
      {isPublicView && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>
            Public shareable report — email address, company name, and contact details are
            automatically stripped. Only models, volumes, and savings math are shown.
          </span>
        </div>
      )}

      {/* Headline numbers */}
      <section
        aria-label="Audit headline metrics"
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
            {isEfficient ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700">Already well-tuned stack</span>
              </>
            ) : (
              <>
                <TrendingDown className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700">
                  Deterministic Cost Audit · {audit.totalSavingsPct}% reduction possible
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-xs text-slate-500">
            Published list prices · Checked Dec 2026
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="border-b sm:border-b-0 sm:border-r border-slate-100 pb-4 sm:pb-0 sm:pr-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Current monthly spend
            </p>
            <p className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatUsd(audit.totalCurrentMonthly)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {formatUsd(audit.totalCurrentMonthly * 12)}/year at current rates
            </p>
          </div>

          <div className="border-b sm:border-b-0 sm:border-r border-slate-100 pb-4 sm:pb-0 sm:pr-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Optimised monthly spend
            </p>
            <p className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatUsd(audit.totalOptimizedMonthly)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {audit.lines.length} workload{audit.lines.length === 1 ? "" : "s"} audited
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
              Potential annual savings
            </p>
            <p className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-emerald-600 tabular-nums">
              {formatUsd(audit.totalAnnualSavings)}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-700 tabular-nums">
              {formatUsd(audit.totalMonthlySavings)}/mo before committed discounts
            </p>
          </div>
        </div>

        {/* Conditional Band Banners (required by spec!) */}
        {isEfficient && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-emerald-950">
                Honestly? You don&apos;t have much fat left to cut.
              </p>
              <p className="text-xs text-emerald-900/80 max-w-2xl">
                Potential list-price savings are under $50/month. We don&apos;t invent fake
                savings. Leave your email below and we&apos;ll alert you when providers cut prices
                for your exact model stack.
              </p>
            </div>
            {onJumpToLead && (
              <button
                type="button"
                onClick={onJumpToLead}
                className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                Get price-drop alerts
              </button>
            )}
          </div>
        )}

        {isHighSavings && (
          <div className="mt-6 rounded-xl bg-slate-900 text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>High-impact workload (&gt;$1,000/mo savings identified)</span>
              </div>
              <p className="text-base font-semibold">
                Meterline committed capacity could unlock an extra{" "}
                <span className="text-emerald-400 tabular-nums">
                  {formatUsd(audit.meterlineCommittedDiscountMonthly)}/mo
                </span>{" "}
                ({formatUsd(audit.totalWithMeterlineMonthly)}/mo total).
              </p>
              <p className="text-xs text-slate-300 max-w-2xl">
                Assumes a flat 20% off list price applied on top of your post-lever spend via
                Meterline&apos;s committed-use capacity &amp; routing gateway.
              </p>
            </div>
            {onJumpToLead ? (
              <button
                type="button"
                onClick={onJumpToLead}
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                Save report &amp; talk to Meterline
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Link
                href="/"
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition-colors"
              >
                Audit your own stack
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}

        {!isHighSavings && !isEfficient && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700">
            <span>
              <strong>Optional Meterline upside:</strong> flat 20% committed-capacity discount on
              post-lever spend would save an additional{" "}
              <strong className="tabular-nums text-slate-900">
                {formatUsd(audit.meterlineCommittedDiscountMonthly)}/mo
              </strong>{" "}
              ({formatUsd(audit.totalAnnualWithMeterlineSavings)}/yr total vs baseline).
            </span>
            <span className="font-mono text-slate-500 shrink-0">Assumed 20% off list</span>
          </div>
        )}
      </section>

      {/* Lever contribution chart */}
      <LeverChart
        currentMonthly={audit.totalCurrentMonthly}
        optimizedMonthly={audit.totalOptimizedMonthly}
        leverTotals={audit.leverTotals}
      />

      {/* Explicit methodology banner */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
        <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-slate-800">Order of operations:</strong> {audit.methodologyNote}
        </p>
      </div>

      {/* Per-line breakdown cards */}
      <section aria-label="Per-workload breakdown" className="space-y-5">
        {audit.lines.map((item) => {
          const taskMeta = TASK_LABELS[item.line.taskType];
          const changedModel = item.recommendedModel.id !== item.currentModel.id;

          return (
            <article
              key={item.line.id}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs"
            >
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <h3 className="text-lg font-semibold text-slate-900">{item.line.name}</h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {taskMeta.label}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatCompactNumber(item.line.requestsPerMonth)} req/mo ·{" "}
                      {formatCompactNumber(item.line.avgInputTokens)} in /{" "}
                      {formatCompactNumber(item.line.avgOutputTokens)} out
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">
                    <span className="font-medium text-slate-900">{item.currentModel.name}</span>{" "}
                    <span className="text-slate-500 tabular-nums">
                      ({formatUsd(item.currentMonthlyCost)}/mo)
                    </span>
                    <ArrowRight
                      className="inline h-3.5 w-3.5 mx-1.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-emerald-700">
                      {changedModel
                        ? item.recommendedModel.name
                        : `Keep ${item.currentModel.name} + levers`}
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600">{item.headlineReason}</p>
                </div>

                <div className="shrink-0 flex sm:flex-col items-baseline sm:items-end justify-between border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                  <span className="text-xs uppercase tracking-wide text-slate-500">
                    Line savings
                  </span>
                  <span className="text-2xl font-bold text-emerald-600 tabular-nums">
                    {formatUsd(item.monthlySavings)}
                    <span className="text-xs font-medium text-slate-500">/mo</span>
                  </span>
                  <span className="hidden sm:block text-xs text-slate-500 tabular-nums">
                    {item.savingsPct}% reduction · {formatUsd(item.annualSavings)}/yr
                  </span>
                </div>
              </div>

              {/* Sequential levers list */}
              <div className="px-5 sm:px-6 py-4 bg-slate-50/60 border-b border-slate-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                  Sequential lever math
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {item.levers.map((lever) => (
                    <div
                      key={lever.id}
                      className={`rounded-xl border p-3 text-xs ${
                        lever.applied
                          ? "border-emerald-200 bg-white"
                          : "border-slate-200/80 bg-white/70 opacity-80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-slate-900">{lever.label}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            lever.applied ? "text-emerald-700" : "text-slate-400"
                          }`}
                        >
                          {lever.applied ? `-${formatUsd(lever.savingsPerMonth)}/mo` : "$0"}
                        </span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">{lever.reason}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">
                  <strong>Routing assumption:</strong> {item.routingRationale}
                </p>
              </div>

              {/* Top 3 models comparison table */}
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Top 3 model options for this workload
                  </p>
                  <span className="text-[11px] text-slate-500">
                    Includes caching &amp; batch eligibility
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4 font-medium">Model</th>
                        <th className="py-2 px-3 font-medium">Quality tier</th>
                        <th className="py-2 px-3 font-medium text-right">List / mo</th>
                        <th className="py-2 px-3 font-medium text-right">w/ Cache &amp; Batch</th>
                        <th className="py-2 pl-3 font-medium">Trade-off</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {item.topThreeOptions.map((opt) => {
                        const badge = rankBadge(opt.capabilityRank);
                        return (
                          <tr
                            key={opt.modelId}
                            className={opt.isRecommended ? "bg-emerald-50/40" : ""}
                          >
                            <td className="py-2.5 pr-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900">
                                  {opt.modelName}
                                </span>
                                {opt.isRecommended && (
                                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                    Best fit
                                  </span>
                                )}
                                {opt.isCurrent && (
                                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                    Current
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500">
                                {opt.providerLabel}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                              {formatUsd(opt.monthlyCostStandard)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatUsd(opt.monthlyCostWithCachingAndBatch)}
                            </td>
                            <td className="py-2.5 pl-3 text-slate-600 min-w-[200px]">
                              {opt.tradeoff}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
                  <a
                    href={item.currentModel.pricing.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-slate-900 underline underline-offset-2"
                  >
                    Current pricing source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={item.recommendedModel.pricing.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-slate-900 underline underline-offset-2"
                  >
                    Recommended pricing source{" "}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={item.recommendedModel.benchmarkSourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-slate-900 underline underline-offset-2"
                  >
                    Benchmark source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
