import { formatUsd } from "./format";
import { AuditReportResult } from "./types";

export interface SendReportEmailInput {
  to: string;
  reportUrl: string;
  audit: AuditReportResult;
  companyName?: string;
}

export async function sendReportEmail(
  input: SendReportEmailInput,
): Promise<{ sent: boolean; mode: "resend" | "disabled" | "error" }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "RightModel by Meterline <reports@updates.example.com>";

  if (!apiKey) {
    console.info(
      `[email] RESEND_API_KEY not set — skipped email to ${input.to} (report: ${input.reportUrl})`,
    );
    return { sent: false, mode: "disabled" };
  }

  const savingsMonthly = formatUsd(input.audit.totalMonthlySavings);
  const savingsAnnual = formatUsd(input.audit.totalAnnualSavings);
  const currentMonthly = formatUsd(input.audit.totalCurrentMonthly);
  const optimizedMonthly = formatUsd(input.audit.totalOptimizedMonthly);

  const subject =
    input.audit.savingsBand === "efficient"
      ? `Your LLM Cost Audit — already well-tuned (${currentMonthly}/mo)`
      : `Your LLM Cost Audit — save ${savingsMonthly}/mo (${savingsAnnual}/yr)`;

  const greeting = input.companyName
    ? `Here is the RightModel cost audit for ${input.companyName}.`
    : "Here is your saved RightModel cost audit.";

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; padding: 24px;">
    <p style="font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: #059669; font-weight: 700; margin: 0 0 8px;">RightModel by Meterline</p>
    <h1 style="font-size: 24px; line-height: 1.25; margin: 0 0 12px;">Your LLM Cost Audit is ready</h1>
    <p style="font-size: 15px; line-height: 1.5; color: #334155; margin: 0 0 20px;">${greeting} Email and company name are automatically stripped from the public share link.</p>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <tr>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #64748b;">Current monthly spend</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; font-size: 15px; font-weight: 600; text-align: right;">${currentMonthly}/mo</td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #64748b;">Optimized monthly spend</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; font-size: 15px; font-weight: 600; text-align: right;">${optimizedMonthly}/mo</td>
      </tr>
      <tr>
        <td style="padding: 12px 16px; font-size: 14px; color: #059669; font-weight: 600;">Estimated annual savings</td>
        <td style="padding: 12px 16px; font-size: 16px; font-weight: 700; color: #059669; text-align: right;">${savingsAnnual}/yr</td>
      </tr>
    </table>
    <a href="${input.reportUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 8px;">Open shareable report &rarr;</a>
    <p style="font-size: 12px; color: #64748b; margin-top: 24px; line-height: 1.5;">
      Direct link: <a href="${input.reportUrl}" style="color: #0f172a;">${input.reportUrl}</a><br/>
      All calculations are deterministic using published provider list pricing.
    </p>
  </div>`;

  const text = `${greeting}

Current monthly spend: ${currentMonthly}/mo
Optimized monthly spend: ${optimizedMonthly}/mo
Estimated savings: ${savingsMonthly}/mo (${savingsAnnual}/yr)

Open your report (email & company name stripped from public view):
${input.reportUrl}`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[email] Resend HTTP error:", res.status, errText);
      return { sent: false, mode: "error" };
    }
    return { sent: true, mode: "resend" };
  } catch (err) {
    console.error("[email] Resend request failed:", err);
    return { sent: false, mode: "error" };
  }
}
