# Metrics

RightModel is a periodic, high-intent lead-generation tool—most engineering leads audit their LLM bill once or twice a year. Daily Active Users (DAU) is the wrong metric here; optimizing for repeat daily visits would distort the product toward gimmicks instead of trustworthy, decisive audits.

## North Star Metric

**Qualified High-Savings Leads Created per Month (`monthly_savings_usd >= $1,000` with verified email saved)**

Why: RightModel has two jobs—give builders genuinely honest value, and bring Meterline teams with large, inefficient workloads where a committed-capacity gateway actually pays off. Tracking *raw traffic* rewards clickbait. Tracking *emails on $20/mo hobby apps* wastes sales cycles. Counting saved reports representing **≥$1,000/month** in real deterministic savings directly aligns user value with Meterline's pipeline.

## 3 Input Metrics That Drive It

1. **Audit Completion Rate (`audits_calculated ÷ landing_visitors`)**  
   Measures whether cold visitors from X/HN actually finish describing a workload (via plain-English intake or manual form) and reach the results screen. If this drops, intake friction or form length is the culprit.
2. **Saved-Report Conversion Rate (`saved_reports_with_email ÷ audits_calculated`, segmented by savings band)**  
   Measures *trust*. If visitors see a `$3,000/mo` savings claim and refuse to enter an email or copy the share link, they think the math looks inflated.
3. **Share-to-Audit Viral Ratio (`new_audits_from_r_links ÷ total_saved_reports`)**  
   Measures whether public `/r/[id]` URLs and dynamic Open Graph previews actually function as a growth loop inside engineering teams, Slack channels, and social feeds.

## What I'd Instrument First

Before building fancy dashboards, I would emit five lightweight server/client events into PostHog (or a tiny Postgres `events` table):
1. `intake_parsed` (`success` | `fallback_reason`, `provider`)
2. `audit_calculated` (`savings_band`, `workload_count`, `current_monthly_bucket`)
3. `report_saved` (`share_only: boolean`, `savings_band`, `wants_call: boolean`)
4. `share_link_copied` (`report_id`)
5. `public_report_viewed` (`report_id`, `referrer_domain`)

These five events give full funnel visibility from cold arrival to qualified lead in under an afternoon.

## What Number Would Make Me Change Direction

- If **Audit Completion Rate stays below 15%** after 300+ qualified visits, the input burden is still too high—pivot immediately toward **OpenAI/Anthropic usage CSV upload** (one-click import) instead of manual/prose intake.
- If **Saved-Report Conversion on high-savings audits stays below 8%**, users either don't trust the recommendations or don't want to talk to sales—pivot to adding **live prompt spot-checks** (side-by-side output comparison) so engineers can *verify* quality before believing the savings.
