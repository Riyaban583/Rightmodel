import { NextRequest, NextResponse } from "next/server";
import { auditWorkload } from "@/lib/cost-engine";
import { sendReportEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/format";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { SaveReportRequestSchema } from "@/lib/schemas";
import { generateReportId, saveReport, toPublicReport } from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);

  // Per-IP abuse protection on lead & report creation: 10 requests per minute
  const rl = await checkRateLimit("reports", ip, 10, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many report submissions. Please wait a minute and retry." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, Math.ceil((rl.resetAtMs - Date.now()) / 1000))),
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SaveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid report submission.",
      },
      { status: 400 },
    );
  }

  // Always recompute deterministically on the server — never trust client totals.
  const audit = auditWorkload(parsed.data.workload);
  const id = generateReportId();
  const createdAt = new Date().toISOString();

  const stored = {
    id,
    createdAt,
    email: parsed.data.shareOnly ? undefined : parsed.data.email,
    companyName: parsed.data.shareOnly ? undefined : parsed.data.companyName,
    role: parsed.data.shareOnly ? undefined : parsed.data.role,
    monthlySpendBand: parsed.data.shareOnly ? undefined : parsed.data.monthlySpendBand,
    wantsPriceAlerts: parsed.data.shareOnly ? false : Boolean(parsed.data.wantsPriceAlerts),
    wantsCall: parsed.data.shareOnly ? false : Boolean(parsed.data.wantsCall),
    workload: parsed.data.workload,
    audit,
  };

  let storageMode: "supabase" | "local_dev";
  try {
    const saved = await saveReport(stored);
    storageMode = saved.mode;
  } catch (err) {
    console.error("[api/reports] Save failed:", err);
    return NextResponse.json(
      { error: "Failed to persist your report. Please try again." },
      { status: 500 },
    );
  }

  const origin = req.headers.get("origin") || getSiteUrl();
  const reportUrl = `${origin.replace(/\/+$/, "")}/r/${id}`;

  let emailStatus: "resend" | "disabled" | "error" | "skipped" = "skipped";
  if (!parsed.data.shareOnly && parsed.data.email) {
    const sent = await sendReportEmail({
      to: parsed.data.email,
      reportUrl,
      audit,
      companyName: parsed.data.companyName,
    });
    emailStatus = sent.mode;
  }

  return NextResponse.json(
    {
      id,
      url: reportUrl,
      publicReport: toPublicReport(stored),
      storageMode,
      emailStatus,
    },
    { status: 201 },
  );
}
