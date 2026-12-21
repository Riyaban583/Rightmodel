import { ImageResponse } from "next/og";
import { formatUsd } from "@/lib/format";
import { getPublicReportById } from "@/lib/storage";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "RightModel LLM Cost Audit Savings Summary";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  const hasReport = report !== null;
  const isEfficient = report?.audit.savingsBand === "efficient";
  const annualSavings = report ? formatUsd(report.audit.totalAnnualSavings) : "$0";
  const monthlySavings = report ? formatUsd(report.audit.totalMonthlySavings) : "$0";
  const currentMonthly = report ? formatUsd(report.audit.totalCurrentMonthly) : "$0";
  const optimizedMonthly = report ? formatUsd(report.audit.totalOptimizedMonthly) : "$0";
  const savingsPct = report ? `${report.audit.totalSavingsPct}%` : "0%";
  const workloadCount = report ? report.workload.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0F172A",
          color: "#F8FAFC",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "#10B981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "22px",
                color: "#022C22",
              }}
            >
              R
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em" }}>
                RightModel
              </span>
              <span style={{ fontSize: "14px", color: "#94A3B8" }}>
                LLM Cost Audit · by Meterline
              </span>
            </div>
          </div>

          <div
            style={{
              background: "#1E293B",
              border: "1px solid #334155",
              color: "#CBD5E1",
              padding: "10px 18px",
              borderRadius: "999px",
              fontSize: "16px",
              fontWeight: 600,
            }}
          >
            {hasReport ? `${workloadCount} workload${workloadCount === 1 ? "" : "s"} audited` : "Public Report"}
          </div>
        </div>

        {/* Main figure */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div
            style={{
              fontSize: "20px",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: isEfficient ? "#38BDF8" : "#34D399",
              fontWeight: 700,
            }}
          >
            {!hasReport
              ? "Free Deterministic LLM Cost Audit"
              : isEfficient
                ? "Already Well-Tuned Stack"
                : `Estimated Annual Savings (${savingsPct} Reduction)`}
          </div>

          <div
            style={{
              fontSize: hasReport ? "96px" : "68px",
              fontWeight: 800,
              letterSpacing: "-0.04em",
              lineHeight: 1.0,
              color: "#FFFFFF",
            }}
          >
            {!hasReport
              ? "Stop overpaying for tokens."
              : isEfficient
                ? `${currentMonthly}/mo`
                : `${annualSavings}/yr`}
          </div>

          {hasReport && (
            <div style={{ fontSize: "26px", color: "#CBD5E1", marginTop: "6px" }}>
              {isEfficient
                ? `Already near the floor — less than $50/mo of list-price optimization left.`
                : `${monthlySavings}/mo saved · ${currentMonthly}/mo → ${optimizedMonthly}/mo`}
            </div>
          )}
        </div>

        {/* Bottom strip */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #1E293B",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#94A3B8",
          }}
        >
          <span>Model downgrade · Prompt caching · Batch API · Smart routing</span>
          <span style={{ color: "#E2E8F0", fontWeight: 600 }}>Email &amp; company stripped</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
