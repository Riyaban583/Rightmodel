# Architecture

## System Diagram

```mermaid
flowchart TD
    Visitor["Visitor (cold from X / HN / newsletter)"]
    Browser["Next.js Client UI (localStorage persistence)"]
    IntakeAPI["POST /api/intake (Node runtime)"]
    RL["Rate Limiter & Daily Budget Ledger (Upstash Redis / memory fallback)"]
    LLM["Cheap Intake LLM (gpt-6-luna / haiku-5.5 / flash-lite)"]
    Zod["Zod Schema Validation + Catalog Check"]
    Engine["Deterministic Cost Engine (src/lib/cost-engine.ts)"]
    ReportsAPI["POST /api/reports (recomputes audit server-side)"]
    DB["Supabase Postgres (RLS enabled, private PII columns)"]
    Email["Resend Transactional Email API"]
    SharePage["SSR /r/[id] (email & company stripped)"]
    OG["Dynamic OG Image (/r/[id]/opengraph-image)"]

    Visitor --> Browser
    Browser -->|"Plain-English text (<=2000 chars)"| IntakeAPI
    IntakeAPI --> RL
    RL -->|"Allowed & budget < $4/day"| LLM
    LLM -->|"Raw JSON"| Zod
    Zod -->|"Validated WorkloadLine[] + inferredFields"| Browser
    Zod -.->|"Fail / timeout / invalid JSON"| Browser
    Browser -->|"User reviews & edits fields"| Engine
    Engine -->|"Instant deterministic audit"| Browser
    Browser -->|"Save / Share after results"| ReportsAPI
    ReportsAPI --> Engine
    ReportsAPI --> DB
    ReportsAPI --> Email
    SharePage --> DB
    OG --> DB
```

## Data Flow: Plain-English Input to Final Report

1. **Cold arrival:** Visitor loads `/` (SSR shell with zero login required) and either clicks a sample workload, fills the manual form, or types prose into the plain-English intake box.
2. **Bounded AI parsing (`POST /api/intake`):**
   - Rejects payloads > 2,000 chars or < 12 chars via Zod.
   - Checks per-IP sliding-window rate limit (8 req/min).
   - Atomically reserves worst-case call cost (`$0.005`) against the UTC daily budget cap (default `$4.00/day`, hard-clamped `<= $5.00/day` in code).
   - Calls a fast, economy-tier LLM with `temperature: 0`, `max_tokens: 900`, and a 10s `AbortController` timeout.
   - Extracts JSON, validates every field against `IntakeLLMResponseSchema`, and enforces that every `modelId` exists in `MODEL_CATALOG`.
   - On any failure (disabled key, timeout, invalid JSON, cap hit, rate limit), returns a typed error code and clear message so the UI drops seamlessly into the manual form.
3. **Human-in-the-loop review:** Parsed fields populate the editable form with **Inferred** badges on every estimated value. Cost calculation is gated behind explicit user confirmation. Form state auto-persists in `localStorage`.
4. **Deterministic calculation (`auditWorkload`):** Pure TypeScript calculates baseline monthly spend and applies levers strictly in order (`Downgrade → Prompt Caching → Batch Pricing → Smart Routing → Meterline 20% committed overlay`) to guarantee zero double-counting.
5. **Lead capture & public sharing (`POST /api/reports`):**
   - Shown only *after* the user has seen their results.
   - Rate-limited per IP (10 req/min).
   - Re-runs `auditWorkload()` on the server (never trusts client math).
   - Inserts private lead columns + public audit JSON into Supabase Postgres (RLS enabled; `.data/reports.json` fallback only in local dev).
   - Sends a transactional email via Resend with the permalink when `email` is provided and `RESEND_API_KEY` is configured.
6. **Public growth loop (`/r/[id]`):** SSR page fetches only non-PII columns, renders full shareable breakdown, and serves a dynamic `1200×630` Open Graph image via `next/og` (`ImageResponse`) showing the exact savings figure for X/Slack/LinkedIn unfurls.

## Why This Stack

- **Next.js 15 App Router + TypeScript:** Single deployment gives us SSR for crawlers on `/r/[id]` (mandatory for rich link previews), first-class dynamic OG image generation (`next/og`), and server-only route handlers so LLM/DB/Resend secrets never enter the client bundle.
- **Tailwind CSS v4 + zero chart library:** Keeps client bundle lean and typography crisp (`Inter` + `JetBrains Mono` with tabular numerals), making mobile Lighthouse Performance ≥ 85 straightforward.
- **Zod:** Runtime schema validation at every trust boundary (untrusted browser inputs *and* untrusted LLM JSON outputs).
- **Supabase Postgres:** Real persistent database with Row Level Security locking down direct anon reads.
- **Resend via plain `fetch`:** Reliable free-tier transactional email without pulling a heavy SDK into the bundle.
- **Vitest:** Fast, zero-config TypeScript unit testing for CI.

## Keeping LLM Cost and Latency Bounded

| Control | Value | What happens when hit |
| --- | --- | --- |
| Model tier | Economy (`gpt-6-luna` / `claude-haiku-5-5` / `gemini-3.5-flash-lite`) | Keeps real cost ≈ `$0.0005–$0.001` per parse |
| Input cap | `2,000` characters | HTTP `400` before calling provider |
| Output cap | `max_tokens = 900` | Bounds latency and worst-case output bill |
| Timeout | `10,000 ms` `AbortController` | HTTP `504` → falls back to manual form |
| Per-IP rate limit | `8 req / 60s` on intake, `10 req / 60s` on reports | HTTP `429` with `Retry-After` header |
| Daily spend cap | `$4.00/day` default (hard-clamped `<= $5.00/day` in code) | Reserves `$0.005` atomically *before* calling provider; HTTP `429` once exhausted, manual form stays 100% available |

Note on serverless scaling: the in-memory limiter is explicitly a single-instance dev fallback; production deployments should set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so rate limits and the daily spend ledger stay atomic across all Vercel edge/serverless instances.

## What I'd Change for 10,000 Reports a Day

1. **Mandatory distributed Redis + Cloudflare Turnstile:** Require Upstash Redis (fail-closed instead of memory fallback) and invisible Turnstile on `POST /api/reports` to stop automated lead spam and email bombing.
2. **Async email & OG caching:** Move Resend delivery onto a durable queue (Inngest / SQS / Upstash QStash) with retries, and cache generated OG images in a CDN / R2 bucket keyed by report ID since saved reports are immutable.
3. **Database partitioning & analytics:** Move historical lead/event metrics (`report_created`, `call_requested`, `share_copied`) to PostHog/ClickHouse and keep Postgres hot rows indexed cleanly with PgBouncer connection pooling.
4. **Live pricing catalog table:** Move `MODEL_CATALOG` from static TypeScript into a versioned Postgres table (`pricing_snapshots`) with a daily drift-checker job and automated price-drop alert emails for users who opted in.
5. **Intake result caching:** Hash normalized plain-English descriptions (`SHA-256`) and cache parsed JSON for 24h in Redis to eliminate duplicate LLM calls from viral sample prompts on Hacker News.
