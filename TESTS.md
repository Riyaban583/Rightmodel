# Automated Tests

RightModel ships **14 automated unit tests** built with **Vitest**, covering the deterministic cost engine (8 tests), untrusted LLM intake JSON validation (4 tests), abuse protection (1 test), and public-report PII stripping (1 test).

## How to Run

```bash
# Run all tests once (also runs in GitHub Actions CI)
npm test

# Watch mode during development
npm run test:watch
```

## Test Inventory

### 1. `tests/cost-engine.test.ts` (8 tests)

| # | Test Name | What It Covers |
| --- | --- | --- |
| 1 | `computes standard monthly list cost accurately from published token prices` | Verifies baseline monthly spend math (`requests × tokens / 1M × published price`) for `gpt-6.3-astra` equals `$1,456.00`. |
| 2 | `never double-counts levers: current - sum(levers) === optimized exactly` | **Anti-double-counting proof:** verifies caching runs on the *recommended* model rather than the replaced flagship model, confirms savings are strictly lower than fake caching on the old model, and asserts penny-exact reconciliation. |
| 3 | `respects minimum prompt prefix length for provider caching thresholds` | Confirms Gemini 4 Carbon (`4,096`-token minimum) returns `$0` caching savings below the threshold and activates caching above it. |
| 4 | `applies 0% caching savings when a model has no serverless cached-input tier` | Verifies Together AI's `llama-3.3-70b-together` does not invent serverless caching savings. |
| 5 | `disables downgrade to non-frontier and smart routing when must_stay_frontier is selected` | Ensures `must_stay_frontier` keeps the recommended model at capability rank `3` and disables smart routing to smaller models. |
| 6 | `models DeepSeek batch discount as 0% honestly instead of fabricating a Batch API discount` | Checks that DeepSeek does not claim a fictional 50% Batch API discount when it stays the recommended provider. |
| 7 | `classifies savings bands honestly and applies Meterline's flat 20% committed discount overlay` | Checks `high` (`>= $1,000/mo`), `meaningful` (`$50–$1,000/mo`), and `efficient` (`< $50/mo`) bands plus Meterline's separate 20% committed-capacity overlay. |
| 8 | `returns efficient band with no invented savings on an already lean workload` | Verifies a small `gpt-6-luna` workload lands in the honest `efficient` band (`< $50/mo`). |

### 2. `tests/intake-and-safety.test.ts` (6 tests)

| # | Test Name | What It Covers |
| --- | --- | --- |
| 9 | `accepts valid structured JSON (including markdown code fences) and preserves inferredFields` | Validates clean parsing of fenced JSON output and preservation of `inferredFields`. |
| 10 | `rejects malformed non-JSON LLM output cleanly` | Confirms plain-text/malformed responses fail safely so the UI falls back to the manual form. |
| 11 | `rejects hallucinated model IDs not present in the verified catalog` | Rejects fabricated IDs like `gpt-99-ultra-imaginary` via catalog lookup refinement. |
| 12 | `rejects out-of-bounds token counts and negative percentages` | Ensures Zod catches requests below `100` or `cachedPrefixPct` above `95`. |
| 13 | `enforces per-IP rate limiting and hard daily spend cap` | Confirms sliding-window per-IP rejection on request #3 of a 2/min limit and blocks LLM spend once the daily cap would be exceeded. |
| 14 | `strips email, company name, role, and lead fields from public reports` | Serializes `toPublicReport()` output and asserts zero leakage of private email, company name, or call-request fields. |

## Continuous Integration

Every push to `main` (and pull request) runs `.github/workflows/ci.yml`:
1. `npm ci`
2. `npm run lint`
3. `npm run typecheck`
4. `npm test`
