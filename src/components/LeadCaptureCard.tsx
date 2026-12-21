"use client";

import { useState } from "react";
import { Check, Copy, Link2, Loader2, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { AuditReportResult, WorkloadLine } from "@/lib/types";
import { formatUsd } from "@/lib/format";

interface LeadCaptureCardProps {
  workload: WorkloadLine[];
  audit: AuditReportResult;
}

export function LeadCaptureCard({ workload, audit }: LeadCaptureCardProps) {
  const isHighSavings = audit.savingsBand === "high";
  const isEfficient = audit.savingsBand === "efficient";

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState<string>("2k_10k");
  const [wantsCall, setWantsCall] = useState(isHighSavings);
  const [wantsPriceAlerts, setWantsPriceAlerts] = useState(isEfficient);

  const [submitting, setSubmitting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedUrl, setSavedUrl] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function save(shareOnly: boolean) {
    setError(null);
    if (!shareOnly && !email.trim()) {
      setError("Enter your email to save and send the report, or use 'Create public link' without email.");
      return;
    }

    if (shareOnly) setSharing(true);
    else setSubmitting(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload,
          shareOnly,
          email: shareOnly ? undefined : email.trim(),
          companyName: shareOnly || !companyName.trim() ? undefined : companyName.trim(),
          role: shareOnly || !role.trim() ? undefined : role.trim(),
          monthlySpendBand: shareOnly ? undefined : monthlySpendBand,
          wantsCall: shareOnly ? false : wantsCall,
          wantsPriceAlerts: shareOnly ? false : wantsPriceAlerts,
        }),
      });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        emailStatus?: string;
      };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not save report. Please try again.");
        return;
      }
      setSavedUrl(data.url);
      setEmailStatus(data.emailStatus ?? null);
    } catch {
      setError("Network error while saving report. Please try again.");
    } finally {
      setSubmitting(false);
      setSharing(false);
    }
  }

  async function copyLink() {
    if (!savedUrl) return;
    try {
      await navigator.clipboard.writeText(savedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      id="save-report"
      aria-labelledby="save-report-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs"
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div className="max-w-lg space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {isHighSavings ? (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>High-savings report · Save &amp; optionally book a call</span>
              </>
            ) : isEfficient ? (
              <>
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Price-drop alerts</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save or share your report</span>
              </>
            )}
          </div>
          <h3 id="save-report-heading" className="text-xl font-bold text-slate-900">
            {isHighSavings
              ? `Keep this ${formatUsd(audit.totalAnnualSavings)}/yr audit & explore committed rates`
              : isEfficient
                ? "Tell me when prices drop for my stack"
                : "Email yourself a permanent, shareable link"}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isEfficient
              ? "Your current stack is already lean. Leave your email if you want a heads-up when any provider cuts pricing on your models — or grab a public link right away."
              : "No login needed. We email your report link and generate a clean public URL with an auto-rendered savings preview card."}
          </p>
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 pt-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>Email and company name are automatically stripped from the public URL.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => save(true)}
          disabled={sharing || submitting}
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {sharing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Link2 className="h-4 w-4" aria-hidden="true" />
          )}
          Create public link (no email)
        </button>
      </div>

      {savedUrl ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-emerald-950">
            <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>
              Report saved!
              {emailStatus === "resend" && " Check your inbox for the report link."}
              {emailStatus === "disabled" &&
                " (Email delivery is disabled in local dev without RESEND_API_KEY — your link works immediately below.)"}
              {emailStatus === "error" &&
                " (We couldn't send the email right now, but your share link is ready below.)"}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={savedUrl}
              aria-label="Shareable report URL"
              className="flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-slate-800"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy link"}
              </button>
              <a
                href={savedUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Open public page
              </a>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(false);
          }}
          className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <label className="block sm:col-span-2 lg:col-span-1">
            <span className="text-xs font-medium text-slate-700">Email address *</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@company.com"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Company (optional)</span>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme Labs"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Role (optional)</span>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="CTO, Eng Lead, Founder"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Monthly LLM spend</span>
            <select
              value={monthlySpendBand}
              onChange={(e) => setMonthlySpendBand(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="under_500">Under $500/mo</option>
              <option value="500_2k">$500 – $2,000/mo</option>
              <option value="2k_10k">$2,000 – $10,000/mo</option>
              <option value="10k_50k">$10,000 – $50,000/mo</option>
              <option value="50k_plus">$50,000+/mo</option>
            </select>
          </label>

          <div className="sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap gap-5 text-xs text-slate-700">
              {!isEfficient && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wantsCall}
                    onChange={(e) => setWantsCall(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>Offer me a 15-min Meterline savings review call</span>
                </label>
              )}
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wantsPriceAlerts}
                  onChange={(e) => setWantsPriceAlerts(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>Alert me when prices drop for my stack</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || sharing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer shrink-0"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isEfficient
                ? "Notify me on price drops"
                : isHighSavings
                  ? "Email report & request call"
                  : "Email my report"}
            </button>
          </div>

          {error && (
            <p role="alert" className="sm:col-span-2 lg:col-span-4 text-xs font-medium text-red-700">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
