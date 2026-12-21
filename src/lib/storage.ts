import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { PublicReport, StoredReport } from "./types";

const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "reports.json");

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function generateReportId(): string {
  // Short, URL-safe, unguessable slug (10 chars from CSPRNG).
  return crypto.randomBytes(8).toString("base64url").slice(0, 10);
}

/**
 * Explicitly strips all private lead fields before returning a report publicly.
 */
export function toPublicReport(report: StoredReport): PublicReport {
  return {
    id: report.id,
    createdAt: report.createdAt,
    workload: report.workload,
    audit: report.audit,
  };
}

async function readLocalStore(): Promise<Record<string, StoredReport>> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf-8");
    return JSON.parse(raw) as Record<string, StoredReport>;
  } catch {
    return {};
  }
}

async function writeLocalStore(data: Record<string, StoredReport>): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export async function saveReport(
  report: StoredReport,
): Promise<{ mode: "supabase" | "local_dev" }> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from("reports").insert({
      id: report.id,
      created_at: report.createdAt,
      email: report.email ?? null,
      company_name: report.companyName ?? null,
      role: report.role ?? null,
      monthly_spend_band: report.monthlySpendBand ?? null,
      wants_price_alerts: Boolean(report.wantsPriceAlerts),
      wants_call: Boolean(report.wantsCall),
      workload_json: report.workload,
      audit_json: report.audit,
      current_monthly_usd: report.audit.totalCurrentMonthly,
      monthly_savings_usd: report.audit.totalMonthlySavings,
    });
    if (error) {
      throw new Error(`Supabase insert failed: ${error.message}`);
    }
    return { mode: "supabase" };
  }

  const store = await readLocalStore();
  store[report.id] = report;
  await writeLocalStore(store);
  return { mode: "local_dev" };
}

export async function getPublicReportById(
  id: string,
): Promise<PublicReport | null> {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(id)) return null;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    // Select ONLY public columns so private PII never even leaves Postgres.
    const { data, error } = await supabase
      .from("reports")
      .select("id, created_at, workload_json, audit_json")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("[storage] Supabase read error:", error.message);
      return null;
    }
    if (!data) return null;

    return {
      id: String(data.id),
      createdAt: String(data.created_at),
      workload: data.workload_json as StoredReport["workload"],
      audit: data.audit_json as StoredReport["audit"],
    };
  }

  const store = await readLocalStore();
  const report = store[id];
  return report ? toPublicReport(report) : null;
}
