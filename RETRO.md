# Retrospective

> *Note: Update questions 1, 2, and 5 with your own firsthand debugging experiences and final self-scores after deploying and completing your 6-day build + customer interviews.*

## 1. The hardest bug you hit, and how you found it
*(150–400 words)*

The subtlest issue in building RightModel wasn't a crashing stack trace—it was silent double-counting in the cost engine math when stacking prompt caching, batch pricing, and smart routing on top of a model downgrade. My initial draft computed each lever independently against the baseline monthly cost, which looked clean in isolation but broke down on combined workloads: a nightly ticket tagger running on a flagship model could show caching savings calculated at `$8.00/1M` even though Lever 1 had already replaced that model with one costing `$0.10/1M`. The sum of levers exceeded 100% of the actual spend drop.

I caught it while writing the reconciliation invariant test (`currentMonthlyCost - sum(levers) === optimizedMonthlyCost`) before wiring up the UI. Fixing it required restructuring `auditWorkloadLine()` into a strict sequential pipeline where each step takes only the remaining spend from the prior step: downgrade rebases the model first, prompt caching computes read/write amortization strictly on that *new* model, batch pricing discounts only the batchable slice of post-cache spend, and smart routing applies only to the remaining *synchronous* easy slice. I added an explicit unit test asserting that caching savings on a downgraded workload must be strictly smaller than fake caching on the replaced frontier model so the bug can never regress.

## 2. A decision you reversed during the week, and what changed your mind
*(150–400 words)*

Early in design, I planned to use a third-party charting library (Recharts) for the lever breakdown chart because it offers prebuilt tooltips and responsive wrappers. Halfway through planning the landing and shareable report pages, I reversed that decision and built a custom semantic HTML/SVG stacked bar and horizontal comparison breakdown instead.

Two factors changed my mind. First, the assignment requires strong mobile Lighthouse scores (Performance ≥ 85, Accessibility ≥ 90) on the deployed URL, and shipping ~100 KB+ of charting JS for a single four-bar breakdown adds unnecessary parse/hydration cost on cold mobile visits from X or Hacker News. Second, SSR shareable pages look noticeably crisper and more screenshot-friendly when built directly in our exact typography (`Inter` + `JetBrains Mono` with tabular numerals) and Tailwind tokens rather than fighting SVG label clipping inside a library container. The custom chart takes roughly 90 lines of readable React, works with zero hydration flashes, carries an explicit `role="img"` aria summary, and stays easy to explain during a code walkthrough.

## 3. How your intake prompt evolved
*(150–400 words)*

An early draft of the plain-English intake prompt allowed users to reference everyday names like *"GPT-4-class models"* without constraining the LLM's output to our exact catalog identifiers. Feeding the brief's own example—`"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."`—broke validation immediately because the parser returned `"modelId": "gpt-4o"` and left `avgInputTokens` as `null` when the user didn't give a number. Both failed downstream catalog lookup and forced awkward `null` handling in the review form.

I fixed this in three ways. First, I dynamically injected the exact `MODEL_CATALOG` IDs into the system prompt via `buildCatalogReferenceForPrompt()`, so the prompt and Zod validator share a single source of truth. Second, I added an explicit mapping instruction telling the model to translate legacy/generic names (`"GPT-4"`, `"Claude 3.5 Sonnet"`, `"Llama 70B"`) to the closest current equivalent tier *and* add `"modelId"` to `inferredFields`. Third, I replaced `null` defaults with realistic task-specific heuristics (for instance, `"long system prompt" → cachedPrefixPct: 60`, `"nightly" → batchablePct: 100`) while requiring every guessed value to appear in `inferredFields` so the amber review badges force human verification before any math runs.

## 4. How you used AI coding tools
*(150–400 words)*

I used an AI coding assistant to speed up initial scaffolding, research official provider pricing/caching documentation across six vendors, draft TypeScript types and UI layout components, and brainstorm edge cases for Vitest unit tests. Using it like a fast pair programmer let me spend more time thinking through product positioning, strict lever ordering, privacy guarantees, and failure states rather than typing repetitive form markup.

What I did *not* trust AI with blindly was live pricing accuracy, benchmark claims, and core business artifacts. Early in the session, relying on stale model memory would have seeded outdated 2024/2025 model names (`gpt-4o`, `claude-3-5-sonnet`) instead of December 2026 rate cards—we verified current official tiers via live web search before locking `PRICING_SOURCES.md`. Similarly, I caught that DeepSeek doesn't offer a conventional 50% Batch API (it uses peak/off-peak windows instead) and that Together AI doesn't guarantee serverless cached-input pricing for Llama 3.3 70B, so I explicitly modeled those as `0%` / `null` rather than letting generic boilerplate apply blanket discounts across every provider. Finally, I refused to let AI fabricate `CUSTOMER_CONVERSATIONS.md` or fake multi-day git commit history; those require real human work and honest timestamps.

## 5. Self-rating (1–10)
*(150–400 words)*

- **Discipline (7/10):** Day 1 shipped a complete, well-structured foundation with clear specs and tests, and final score depends on spreading real commits, deployment polish, and interview learnings steadily across the remaining five days.
- **Code quality (9/10):** Strict TypeScript with `noUncheckedIndexedAccess`, pure deterministic cost functions separated cleanly from I/O, Zod validation at every boundary, and 14 focused unit tests keep the codebase easy to read and change.
- **Design sense (8/10):** The editorial fintech aesthetic—crisp off-white paper surfaces, tabular numerals, high-contrast emerald savings accents, and screenshot-ready share cards—feels credible for CTOs without generic AI-gradient clutter, though real user feedback will sharpen microcopy further.
- **Problem-solving (8/10):** Identifying and enforcing the non-overlapping lever invariant, column-scoped public PII stripping, and atomic pre-call spend budgeting eliminated the three highest-risk failure modes early.
- **Product thinking (8/10):** Putting the review gate between AI parsing and math, honestly flagging `<$50/mo` efficient stacks instead of inventing savings, and gating email capture strictly *after* value delivery directly serve user trust and Meterline's lead-gen goal.
