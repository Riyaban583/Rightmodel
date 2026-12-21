# Build Log

Honest daily log tracking work across the 6-day window (2026-12-21 to 2026-12-27). Update Days 2–6 genuinely as you commit, test, deploy, conduct real interviews, and iterate.

## Day 1 — 2026-12-21
**Hours worked:** 4
**Shipped today:** Researched official December 2026 pricing and caching/batch terms across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI (Llama). Named the product **RightModel** (by Meterline). Scaffolded the Next.js 15 + TypeScript + Tailwind v4 codebase with full deterministic cost engine (`src/lib/cost-engine.ts`), Zod-validated plain-English intake (`src/lib/llm-intake.ts`), per-IP rate limiting and hard daily spend cap (`src/lib/rate-limit.ts`), Supabase/dev storage with PII stripping, Resend email integration, dynamic `next/og` social card, landing/review/results/share UI, 14 Vitest unit tests, and GitHub Actions CI. Drafted initial engineering and GTM/economics docs.
**Learned:** DeepSeek uses automatic prefix caching and peak/off-peak time pricing rather than a separate Batch API, and Together AI doesn't guarantee serverless cached-input pricing for Llama 3.3 70B — modeling those honestly matters way more than showing inflated savings. Also learned how easy it is to accidentally double-count prompt caching on the old model unless you rebase immediately after model downgrade.
**Stuck on:** Setting up live external services (Supabase project, Resend domain verification, Vercel deployment, and an LLM API key for live intake testing) and scheduling the three real customer conversations required before submission.
**Tomorrow:** Verify production build, run live Lighthouse mobile audit, deploy initial preview to Vercel + Supabase, test plain-English intake with tricky real-world prompts, and start outreach for the 3 real customer interviews.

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
