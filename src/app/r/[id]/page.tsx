import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { ResultsView } from "@/components/ResultsView";
import { formatUsd, getSiteUrl } from "@/lib/format";
import { getPublicReportById } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: "Report not found — RightModel",
    };
  }

  const isEfficient = report.audit.savingsBand === "efficient";
  const annual = formatUsd(report.audit.totalAnnualSavings);
  const monthly = formatUsd(report.audit.totalMonthlySavings);
  const title = isEfficient
    ? `Already well-tuned LLM stack (${formatUsd(report.audit.totalCurrentMonthly)}/mo) — RightModel`
    : `Save ${annual}/yr (${report.audit.totalSavingsPct}%) on LLM API spend — RightModel`;
  const description = isEfficient
    ? `Audited ${report.workload.length} workload(s) across published provider pricing. Less than $50/mo left to trim.`
    : `Potential savings of ${monthly}/mo across ${report.workload.length} workload(s) using model downgrade, prompt caching, batch pricing, and routing.`;

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/r/${id}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: pageUrl,
      type: "article",
      siteName: "RightModel by Meterline",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  const formattedDate = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(new Date(report.createdAt));

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF9]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-lg bg-slate-900 text-emerald-400 font-bold text-sm flex items-center justify-center">
              R
            </span>
            <span className="font-bold tracking-tight text-slate-900">RightModel</span>
            <span className="hidden sm:inline text-xs text-slate-500 border-l border-slate-200 pl-2.5">
              Public Report
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Run your own audit
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to calculator
          </Link>
          <span className="font-mono text-xs text-slate-500">
            Report #{report.id} · Generated {formattedDate}
          </span>
        </div>

        <ResultsView audit={report.audit} isPublicView />
      </main>
    </div>
  );
}
