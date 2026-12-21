# Dev Log

Concise chronological engineering log complementing [`BUILD_LOG.md`](./BUILD_LOG.md). Every entry reflects real work committed and verified on that date.

## 2026-12-21 — Day 1: MVP, Live Services, Verification & CI

- **Product & pricing research:** Named the tool **RightModel** (by Meterline). Checked official December 2026 per-token pricing, prompt caching thresholds, and batch API rules across 6 providers (`OpenAI`, `Anthropic`, `Google Gemini`, `Mistral`, `DeepSeek`, `Meta Llama via Together AI`) and documented all sources in `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- **Architecture & cost engine:** Built a Next.js 15 + TypeScript + Tailwind v4 app keeping the LLM strictly isolated to plain-English intake parsing (`src/lib/llm-intake.ts`, Zod-validated) and keeping all cost math deterministic (`src/lib/cost-engine.ts`) with strict sequential lever ordering (`Downgrade → Caching → Batch → Routing → Meterline 20% overlay`) so savings are never double-counted.
- **Abuse protection & privacy:** Added per-IP sliding-window rate limiting and an atomic daily USD spend cap (`<= $5.00/day` hard-clamped in code) backed by Upstash Redis REST API, Supabase Postgres storage with RLS enabled, and explicit PII stripping on public `/r/[id]` pages + dynamic `next/og` social cards.
- **Testing & CI:** Added 14 Vitest unit tests covering cost-engine math, anti-double-counting invariants, caching thresholds, LLM JSON validation, rate limiting, daily spend cap, and PII stripping. Configured `.github/workflows/ci.yml` (lint + typecheck + test) — verified green on `main` (`conclusion: success`).
- **Live deployment & debugging:**
  - Verified Upstash Redis (`PONG`), Resend (`200 OK`), and Gemini (`gemini-3.5-flash-lite`, `200 OK`) live.
  - Caught and fixed `SUPABASE_URL` trailing `/rest/v1` (`404 PGRST125`) → verified `reports` table (`200 OK`).
  - Caught that Vercel's immutable preview URL was auth-locked (`HTTP 302`) and that `getSiteUrl()` fell back to `VERCEL_URL`; updated `src/lib/format.ts` to prefer `VERCEL_PROJECT_PRODUCTION_URL` (`9aa3064`) and configured `NEXT_PUBLIC_SITE_URL=https://rightmodel.vercel.app`.
  - Verified end-to-end live flow on `https://rightmodel.vercel.app`: plain-English Gemini intake parsing (`200`), real Supabase persistence (`201`, test rows cleaned up), PII-stripped `/api/reports/[id]` (`200`), dynamic `1200×630` PNG OG image (`200 image/png`), and real Resend email delivery to inbox.
