# RightModel — Free LLM Cost Audit by Meterline

RightModel is a free, no-login web app that helps engineering leads and technical founders find out whether they are overpaying for frontier LLM tokens. Users describe their workload in plain English (or enter it manually) and instantly get a deterministic, defensible cost breakdown across 6 providers—showing model downgrades, prompt caching, batch pricing, and smart routing without double-counting.

## Live Demo

- **Deployed URL:** `https://<your-vercel-app>.vercel.app` *(replace after deploying to Vercel)*
- **Demo Video:** `https://<your-loom-or-youtube-link>` *(record a 60–90s walkthrough before submitting)*
- **Screenshots:** *(add 3+ screenshots in `public/screenshots/` and link them here before submitting)*
  1. `Landing & Plain-English Intake` — `public/screenshots/01-intake.png`
  2. `Review Inferred Fields` — `public/screenshots/02-review.png`
  3. `Results & Lever Breakdown Chart` — `public/screenshots/03-results.png`
  4. `Public Shareable Report (/r/[id]) & OG Preview` — `public/screenshots/04-share.png`

## Quick Start

### 1. Install & run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app works **100% deterministically with zero API keys** (plain-English intake gracefully falls back to the manual form when no LLM key is set, and reports store in `.data/reports.json` during local dev).

### 2. Verify quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 3. Deploy (Vercel + Supabase + Resend)

1. Create a **Supabase** project and run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor.
2. Push this repo to a **public GitHub repository**.
3. Import the repo into **Vercel**, configure the environment variables below, and deploy.
4. Set `NEXT_PUBLIC_SITE_URL` to your production URL so Open Graph images and emailed report links resolve cleanly.

### Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Prod | Base URL for shareable links and Open Graph image metadata |
| `LLM_ENABLED` | No | Set `false` to disable plain-English AI intake completely |
| `LLM_PROVIDER` | No | `openai` (default), `anthropic`, or `gemini` |
| `OPENAI_API_KEY` | Optional | Server-only key for plain-English intake (`gpt-6-luna` default) |
| `OPENAI_INTAKE_MODEL` | Optional | Override default OpenAI intake model |
| `ANTHROPIC_API_KEY` | Optional | Alternative intake key (`claude-haiku-5-5` default) |
| `GEMINI_API_KEY` | Optional | Alternative intake key (`gemini-3.5-flash-lite` default) |
| `LLM_DAILY_SPEND_CAP_USD` | No | Daily spend cap in USD (hard-clamped `<= 5.00` in code; default `4.00`) |
| `SUPABASE_URL` | Prod | Supabase project URL for storing reports and leads |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod | Server-only key used exclusively in Next.js API routes |
| `UPSTASH_REDIS_REST_URL` | Recommended | Distributed rate limiting & daily spend ledger across serverless instances |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended | Auth token for Upstash Redis REST API |
| `RESEND_API_KEY` | Optional | Transactional email API key for sending report links |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address (e.g. `RightModel <reports@yourdomain.com>`) |

## Decisions (5 Trade-offs)

1. **Deterministic cost engine, LLM strictly isolated to plain-English intake.**
   I refused to let an LLM calculate bills or pick cheaper models. Users lose trust immediately if a dollar figure shifts between reloads or looks hallucinated. Keeping the LLM strictly as a schema-validated parser—and putting a mandatory review gate before any math runs—gives users the speed of natural language with the auditability of a spreadsheet.

2. **Sequential lever ordering (`Downgrade → Caching → Batch → Routing`) over independent percentages.**
   Many calculators sum "save 50% with caching + save 50% with batch + save 80% by downgrading" and promise impossible 100%+ reductions. Applying levers sequentially on the remaining spend guarantees `current - sum(levers) === optimized` to the penny, and explicitly computes caching on the *recommended* model rather than the expensive model being replaced.

3. **Custom inline SVG stacked/horizontal bar chart instead of Recharts/Chart.js.**
   Adding a heavy charting library would inflate client JS and hurt mobile Lighthouse performance. A lightweight semantic SVG/HTML bar chart with `role="img"` and exact tabular numerals gives sharper screenshots, cleaner accessibility, zero hydration mismatch, and faster mobile loads.

4. **Server-recomputed totals and column-scoped public queries for shareable reports.**
   The `POST /api/reports` route ignores any precomputed totals from the browser and re-runs `auditWorkload()` on the server. When rendering `/r/[id]`, Supabase explicitly selects only `id, created_at, workload_json, audit_json` (plus RLS blocks anonymous direct table access), making accidental PII leakage structurally impossible.

5. **Conservative published rates (DeepSeek peak pricing, cache write amortization, hard $5 cap).**
   It is tempting to showcase best-case off-peak or 100%-cache-hit savings to create dramatic numbers. I modeled conservative peak rates on DeepSeek, included cache-write/refresh overhead (92% hit / 8% write on major providers), and avoided inventing a Batch API discount where providers don't offer one. Engineers who manage real LLM budgets spot inflated math instantly.
