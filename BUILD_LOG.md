# Build Log

Honest daily log tracking work across the 6-day window (2026-12-21 to 2026-12-27). Update Days 2–6 genuinely as you commit, test, deploy, conduct real interviews, and iterate.

## Day 1 — 2026-12-21
**Hours worked:** 6
**Shipped today:** Researched official December 2026 pricing and caching/batch terms across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI (Llama). Named the product **RightModel** (by Meterline). Built and pushed the full Next.js 15 + TypeScript + Tailwind v4 MVP to https://github.com/Riyaban583/Rightmodel with deterministic cost engine (`src/lib/cost-engine.ts`), Zod-validated Gemini plain-English intake (`src/lib/llm-intake.ts`), Upstash Redis rate limiting and hard daily spend cap (`src/lib/rate-limit.ts`), Supabase Postgres persistence with RLS and PII stripping, Resend email integration, dynamic `next/og` social card, 14 Vitest unit tests, and green GitHub Actions CI. Deployed live to https://rightmodel.vercel.app and verified live intake, Supabase writes, dynamic OG PNG, and real email delivery. Added `DEVLOG.md` to match the submission form checklist.
**Learned:** DeepSeek uses automatic prefix caching and peak/off-peak pricing instead of a separate Batch API, and Together AI doesn't guarantee serverless cached-input pricing for Llama 3.3 70B. Also caught two real deployment bugs: a trailing `/rest/v1` on `SUPABASE_URL` causing `404 PGRST125`, and `getSiteUrl()` falling back to an auth-locked Vercel preview URL (`VERCEL_URL`) instead of `VERCEL_PROJECT_PRODUCTION_URL`.
**Stuck on:** Still need to complete the three real customer conversations (`CUSTOMER_CONVERSATIONS.md`), collect 3+ screenshots and a short demo video link for `README.md`, and run a mobile Lighthouse audit on the live URL.
**Tomorrow:** Capture screenshots, run mobile Lighthouse, and begin outreach for the three real customer interviews.

## Day 2 — 2026-12-22
**Hours worked:** 0
**Shipped today:** *(fill in what you shipped and committed today)*
**Learned:** *(fill in what you learned)*
**Stuck on:** *(fill in blockers/assumptions)*
**Tomorrow:** *(fill in next step)*

## Day 3 — 2026-12-23
**Hours worked:** 0
**Shipped today:** *(fill in what you shipped and committed today)*
**Learned:** *(fill in what you learned)*
**Stuck on:** *(fill in blockers/assumptions)*
**Tomorrow:** *(fill in next step)*

## Day 4 — 2026-12-24
**Hours worked:** 0
**Shipped today:** *(fill in what you shipped and committed today)*
**Learned:** *(fill in what you learned)*
**Stuck on:** *(fill in blockers/assumptions)*
**Tomorrow:** *(fill in next step)*

## Day 5 — 2026-12-25
**Hours worked:** 0
**Shipped today:** *(fill in what you shipped and committed today)*
**Learned:** *(fill in what you learned)*
**Stuck on:** *(fill in blockers/assumptions)*
**Tomorrow:** *(fill in next step)*

## Day 6 — 2026-12-26
**Hours worked:** 0
**Shipped today:** *(fill in final polish, Lighthouse scores, screenshots, demo video, and submission check)*
**Learned:** *(fill in final reflection)*
**Stuck on:** *(fill in anything left out intentionally)*
**Tomorrow:** Submit final Google Form before 2026-12-27 11:59 PM IST.
