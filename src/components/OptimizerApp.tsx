"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Calculator,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { auditWorkload, SAMPLE_WORKLOADS } from "@/lib/cost-engine";
import {
  MODEL_BY_ID,
  MODEL_CATALOG,
  PROVIDER_META,
  TASK_LABELS,
  getModelsByProvider,
} from "@/lib/models";
import { INTAKE_MAX_CHARS } from "@/lib/prompts";
import {
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "@/lib/types";
import { ResultsView } from "./ResultsView";
import { LeadCaptureCard } from "./LeadCaptureCard";

const STORAGE_KEY = "rightmodel_workload_v1";

const DEFAULT_LINE: WorkloadLine = {
  id: "line-1",
  name: "Primary support bot",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40000,
  avgInputTokens: 2500,
  avgOutputTokens: 320,
  taskType: "chat",
  qualityRequirement: "good_enough",
  cachedPrefixPct: 50,
  batchablePct: 0,
};

const FAQ_ITEMS = [
  {
    q: "Is my data stored?",
    a: "Your inputs stay in your browser's localStorage until you explicitly save or share a report. Saved reports store only workloads and savings publicly — email, company name, and role are stripped from public URLs.",
  },
  {
    q: "How accurate is this?",
    a: "Every price traces directly to published provider list pricing (checked December 2026) and every calculation is deterministic TypeScript — zero AI guesswork in the math. Real bills can vary with cache hit rates, long-context surcharges, and reasoning/thinking tokens.",
  },
  {
    q: "Why do you only use AI for the plain-English box?",
    a: "Estimating token volumes from messy prose is where LLMs shine. Cost math, caching thresholds, and lever stacking should never be hallucinated — so once you review the extracted fields, pure deterministic code runs the entire audit.",
  },
  {
    q: "Does this avoid double-counting savings?",
    a: "Yes. Levers run strictly in order: (1) model downgrade, (2) prompt caching on the new target model, (3) batch pricing on the remaining async share, and (4) smart routing on remaining synchronous easy requests. Caching is never credited on a model you just replaced.",
  },
  {
    q: "What is Meterline's 20% committed-capacity discount?",
    a: "Meterline sells committed-use API capacity at a discount and runs a routing gateway. In this calculator we model a flat 20% off list price separately on top of your post-lever spend — and say so explicitly — so you can compare pure list-price optimizations first.",
  },
];

function createEmptyLine(): WorkloadLine {
  return {
    id: `line-${Date.now().toString(36)}`,
    name: "New workload",
    provider: "anthropic",
    modelId: "claude-sonnet-5.5",
    requestsPerMonth: 25000,
    avgInputTokens: 1500,
    avgOutputTokens: 250,
    taskType: "summarisation",
    qualityRequirement: "good_enough",
    cachedPrefixPct: 20,
    batchablePct: 25,
  };
}

function InferredTag({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
      Inferred
    </span>
  );
}

export function OptimizerApp({ aiInitiallyEnabled }: { aiInitiallyEnabled: boolean }) {
  const [hydrated, setHydrated] = useState(false);
  const [workloads, setWorkloads] = useState<WorkloadLine[]>([DEFAULT_LINE]);
  const [plainText, setPlainText] = useState("");
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [aiAssumptions, setAiAssumptions] = useState<string | null>(null);
  /** Requires explicit user review after AI extraction BEFORE calculating costs */
  const [needsReview, setNeedsReview] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Persist form state across page reloads
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkloadLine[];
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed.every((l) => l && typeof l.modelId === "string" && MODEL_BY_ID[l.modelId])
        ) {
          setWorkloads(parsed);
        }
      }
    } catch {
      // Ignore malformed localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
    } catch {
      // Ignore quota errors
    }
  }, [workloads, hydrated]);

  const audit = useMemo(() => {
    try {
      return auditWorkload(workloads);
    } catch {
      return null;
    }
  }, [workloads]);

  function updateLine<K extends keyof WorkloadLine>(
    id: string,
    field: K,
    value: WorkloadLine[K],
  ) {
    setWorkloads((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const next: WorkloadLine = { ...line, [field]: value };
        // Clear inferred badge once a human edits that field
        if (next.inferredFields?.includes(String(field))) {
          next.inferredFields = next.inferredFields.filter((f) => f !== String(field));
        }
        // When provider changes, select the provider's flagship model automatically
        if (field === "provider") {
          const providerModels = getModelsByProvider(value as ProviderId);
          if (providerModels[0]) {
            next.modelId = providerModels[0].id;
          }
        }
        return next;
      }),
    );
  }

  function removeLine(id: string) {
    setWorkloads((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function loadSample(sampleIndex: number) {
    const sample = SAMPLE_WORKLOADS[sampleIndex];
    if (!sample) return;
    setWorkloads(sample.lines.map((l) => ({ ...l, inferredFields: [] })));
    setAiAssumptions(null);
    setIntakeError(null);
    setNeedsReview(false);
    setShowResults(true);
    setTimeout(() => {
      document.getElementById("results-section")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  }

  async function handleIntakeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIntakeError(null);
    setAiAssumptions(null);

    if (plainText.trim().length < 12) {
      setIntakeError("Describe your workload in at least a short sentence, or use the manual form below.");
      return;
    }

    setIntakeLoading(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainText.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        workloads?: WorkloadLine[];
        assumptionsSummary?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.workloads) {
        setIntakeError(
          data.message ??
            "AI intake could not parse that description. Please enter your workload manually below.",
        );
        return;
      }
      setWorkloads(data.workloads);
      setAiAssumptions(data.assumptionsSummary ?? null);
      // Gate cost calculation behind user review of inferred fields
      setNeedsReview(true);
      setShowResults(false);
      setTimeout(() => {
        document.getElementById("workload-form")?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    } catch {
      setIntakeError(
        "Could not reach the AI intake service. Falling back to manual mode — fill in your workload below.",
      );
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleConfirmAndCalculate() {
    setNeedsReview(false);
    setShowResults(true);
    setTimeout(() => {
      document.getElementById("results-section")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  }

  function jumpToLead() {
    document.getElementById("save-report")?.scrollIntoView({ behavior: "smooth" });
  }

  const totalInferredCount = workloads.reduce(
    (sum, w) => sum + (w.inferredFields?.length ?? 0),
    0,
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-[#FAFAF9]/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-lg bg-slate-900 text-emerald-400 font-bold text-sm flex items-center justify-center">
              R
            </span>
            <span className="font-bold tracking-tight text-slate-900">RightModel</span>
            <span className="hidden sm:inline text-xs text-slate-500 border-l border-slate-200 pl-2.5">
              by Meterline
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-5 text-xs font-medium text-slate-600">
            <a href="#workload-form" className="hover:text-slate-900">
              Calculator
            </a>
            <a href="#faq" className="hover:text-slate-900">
              FAQ
            </a>
            <span className="hidden sm:inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
              {MODEL_CATALOG.length} models · 6 providers
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        {/* Hero */}
        <section className="text-center max-w-3xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Free tool · No login required · Deterministic cost math</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-slate-950 leading-[1.08]">
            Stop overpaying for frontier LLM tokens.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Describe your LLM workload once. See exact savings from model downgrades, prompt
            caching, batch pricing, and routing across 6 providers.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="text-xs text-slate-500 mr-1">Try an example:</span>
            {SAMPLE_WORKLOADS.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                onClick={() => loadSample(idx)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-950 transition-colors cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>

        {/* Plain-English AI Intake Box */}
        <section
          aria-labelledby="ai-intake-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <h2 id="ai-intake-heading" className="text-sm font-semibold text-slate-900">
                Describe your workload in plain English
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              {aiInitiallyEnabled
                ? "AI parses fields only — you review before math runs"
                : "AI intake disabled — manual form ready below"}
            </span>
          </div>

          <form onSubmit={handleIntakeSubmit} className="space-y-3">
            <label htmlFor="plain-english-input" className="sr-only">
              Describe your LLM workload in plain English
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={INTAKE_MAX_CHARS}
              value={plainText}
              onChange={(e) => setPlainText(e.target.value)}
              placeholder='e.g. "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
              className="w-full rounded-xl border border-slate-300 bg-[#FAFAF9] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none resize-y"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {plainText.length} / {INTAKE_MAX_CHARS} chars
              </span>
              <div className="flex items-center gap-3">
                <a
                  href="#workload-form"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Skip to manual form
                </a>
                <button
                  type="submit"
                  disabled={intakeLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {intakeLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  )}
                  Parse workload
                </button>
              </div>
            </div>
          </form>

          {intakeError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-950"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">{intakeError}</p>
            </div>
          )}
        </section>

        {/* Manual / Review Workload Form */}
        <section id="workload-form" className="space-y-4 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {needsReview ? "Review & confirm extracted workload" : "Your LLM workloads"}
              </h2>
              <p className="text-xs text-slate-500">
                Auto-saved locally in your browser. Add multiple lines for chat, tagging, RAG, or batch jobs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWorkloads([DEFAULT_LINE]);
                  setNeedsReview(false);
                  setShowResults(false);
                  setAiAssumptions(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => setWorkloads((prev) => [...prev, createEmptyLine()])}
                disabled={workloads.length >= 12}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add workload
              </button>
            </div>
          </div>

          {needsReview && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-xs text-amber-950">
                <p className="font-semibold">
                  Check the highlighted{" "}
                  <span className="inline-flex rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] uppercase">
                    Inferred
                  </span>{" "}
                  fields ({totalInferredCount}) before calculating costs.
                </p>
                {aiAssumptions && <p className="text-amber-900/90">{aiAssumptions}</p>}
              </div>
              <button
                type="button"
                onClick={handleConfirmAndCalculate}
                className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Looks right — calculate savings
              </button>
            </div>
          )}

          <div className="space-y-4">
            {workloads.map((line, index) => {
              const inferred = new Set(line.inferredFields ?? []);
              const providerModels = getModelsByProvider(line.provider);

              return (
                <div
                  key={line.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <span className="h-6 w-6 rounded-md bg-slate-100 text-slate-600 font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <label htmlFor={`name-${line.id}`} className="sr-only">
                        Workload name
                      </label>
                      <input
                        id={`name-${line.id}`}
                        type="text"
                        value={line.name}
                        onChange={(e) => updateLine(line.id, "name", e.target.value)}
                        className="w-full max-w-sm font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-emerald-600 focus:bg-white rounded-md px-2 py-1 text-sm focus:outline-none"
                      />
                    </div>
                    {workloads.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        aria-label={`Remove ${line.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Provider
                        <InferredTag show={inferred.has("provider")} />
                      </span>
                      <select
                        value={line.provider}
                        onChange={(e) =>
                          updateLine(line.id, "provider", e.target.value as ProviderId)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      >
                        {(Object.keys(PROVIDER_META) as ProviderId[]).map((pid) => (
                          <option key={pid} value={pid}>
                            {PROVIDER_META[pid].label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Current model
                        <InferredTag show={inferred.has("modelId")} />
                      </span>
                      <select
                        value={line.modelId}
                        onChange={(e) => updateLine(line.id, "modelId", e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (${m.pricing.inputPer1M}/${m.pricing.outputPer1M})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Task type
                        <InferredTag show={inferred.has("taskType")} />
                      </span>
                      <select
                        value={line.taskType}
                        onChange={(e) =>
                          updateLine(line.id, "taskType", e.target.value as TaskType)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      >
                        {(Object.keys(TASK_LABELS) as TaskType[]).map((t) => (
                          <option key={t} value={t}>
                            {TASK_LABELS[t].label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Quality requirement
                        <InferredTag show={inferred.has("qualityRequirement")} />
                      </span>
                      <select
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            "qualityRequirement",
                            e.target.value as QualityRequirement,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      >
                        <option value="must_stay_frontier">Must stay frontier</option>
                        <option value="good_enough">Good enough is fine</option>
                        <option value="cheapest">Cheapest that works</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Requests / month
                        <InferredTag show={inferred.has("requestsPerMonth")} />
                      </span>
                      <input
                        type="number"
                        min={100}
                        step={1000}
                        value={line.requestsPerMonth}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            "requestsPerMonth",
                            Math.max(100, Number(e.target.value) || 100),
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Avg input tokens
                        <InferredTag show={inferred.has("avgInputTokens")} />
                      </span>
                      <input
                        type="number"
                        min={10}
                        step={100}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            "avgInputTokens",
                            Math.max(10, Number(e.target.value) || 10),
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">
                        Avg output tokens
                        <InferredTag show={inferred.has("avgOutputTokens")} />
                      </span>
                      <input
                        type="number"
                        min={5}
                        step={50}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            "avgOutputTokens",
                            Math.max(5, Number(e.target.value) || 5),
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-700">
                          Cached %
                          <InferredTag show={inferred.has("cachedPrefixPct")} />
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={95}
                          value={line.cachedPrefixPct}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              "cachedPrefixPct",
                              Math.min(95, Math.max(0, Number(e.target.value) || 0)),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-700">
                          Batch 24h %
                          <InferredTag show={inferred.has("batchablePct")} />
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={line.batchablePct}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              "batchablePct",
                              Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <p className="text-xs text-slate-500">
              All calculations run locally in deterministic TypeScript using published per-token prices.
            </p>
            <button
              type="button"
              onClick={handleConfirmAndCalculate}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              {showResults ? "Update cost breakdown" : "Calculate my savings"}
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Results Section (shown ONLY after confirmation/calculation) */}
        {showResults && !needsReview && audit && (
          <div id="results-section" className="space-y-8 pt-4 scroll-mt-20">
            <div className="border-t border-slate-200 pt-8">
              <ResultsView audit={audit} onJumpToLead={jumpToLead} />
            </div>

            {/* Email & Share Gate appears ONLY AFTER user sees results */}
            <LeadCaptureCard workload={workloads} audit={audit} />
          </div>
        )}

        {/* Mocked social proof block (clearly labeled as mocked per spec) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-sm font-semibold text-slate-900">
              How engineering teams use RightModel
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Sample illustrative quotes (mocked)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
            <blockquote className="rounded-xl bg-slate-50 p-4 border border-slate-100">
              <p className="text-slate-700 leading-relaxed">
                &ldquo;We were burning frontier tokens on nightly ticket tags. Moving that one job
                to batch + a small model cut 61% of our bill in an afternoon.&rdquo;
              </p>
              <footer className="mt-3 text-xs text-slate-500">
                Sample — Head of Engineering, Series A SaaS
              </footer>
            </blockquote>
            <blockquote className="rounded-xl bg-slate-50 p-4 border border-slate-100">
              <p className="text-slate-700 leading-relaxed">
                &ldquo;First calculator I&apos;ve trusted because it refused to double-count prompt
                caching on the model it told us to replace.&rdquo;
              </p>
              <footer className="mt-3 text-xs text-slate-500">
                Sample — Staff Backend Engineer, DevTools
              </footer>
            </blockquote>
            <blockquote className="rounded-xl bg-slate-50 p-4 border border-slate-100">
              <p className="text-slate-700 leading-relaxed">
                &ldquo;Shared the public link with our CFO — no login, no fake ROI, straight to
                published provider rate cards.&rdquo;
              </p>
              <footer className="mt-3 text-xs text-slate-500">
                Sample — Co-founder, B2B AI Copilot
              </footer>
            </blockquote>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-heading" className="max-w-3xl mx-auto w-full scroll-mt-20">
          <h2 id="faq-heading" className="text-xl font-bold text-slate-900 mb-5 text-center">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{item.q}</span>
                  <span className="ml-4 text-slate-400 transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            <strong className="text-slate-800">RightModel</strong> · Built for{" "}
            <strong className="text-slate-800">Meterline</strong> (fictional company). Pricing
            checked December 2026.
          </p>
          <p>Deterministic engine · Zero secrets in client bundle</p>
        </div>
      </footer>
    </div>
  );
}
