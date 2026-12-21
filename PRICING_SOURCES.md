# Pricing Sources

Every model price in `src/lib/models.ts` traces to the official provider pricing pages below. All rates are per **1 million tokens (USD)** unless noted otherwise.

> Note on DeepSeek: DeepSeek publishes two core API tiers (`deepseek-v4-pro` and `deepseek-flash`) with peak/off-peak pricing rather than a separate Batch API. We conservatively model **Peak** rates in the calculator and note that off-peak scheduling (outside 01:00–04:00 and 06:00–10:00 UTC weekdays) cuts prices by 50%.

## OpenAI
- `gpt-6.3-astra`: input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-21
  - Prompt caching: write $10.00 / read $0.40 per 1M tokens (min prefix 1,024 tokens, short context <=272K) — https://openai.com/api/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard input & output (24h window) — https://openai.com/api/pricing/ — checked 2026-12-21
- `gpt-6.2-sol`: input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-21
  - Prompt caching: write $2.50 / read $0.10 per 1M tokens (min prefix 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard — https://openai.com/api/pricing/ — checked 2026-12-21
- `gpt-6-luna`: input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-21
  - Prompt caching: write $0.125 / read $0.01 per 1M tokens (min prefix 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard — https://openai.com/api/pricing/ — checked 2026-12-21

## Anthropic
- `claude-opus-5.5`: input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-21
  - Prompt caching: write $5.00 (5m TTL, 1.25x) / read $0.20 (0.05x) per 1M tokens (min 1,024 tokens) — https://www.anthropic.com/pricing — checked 2026-12-21
  - Batch API: 50% off (Message Batches API, stacks with caching) — https://www.anthropic.com/pricing — checked 2026-12-21
- `claude-sonnet-5.5`: input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-21
  - Prompt caching: write $2.50 (5m TTL) / read $0.10 (0.05x) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-21
  - Batch API: 50% off — https://www.anthropic.com/pricing — checked 2026-12-21
- `claude-haiku-5.5`: input $0.10 / output $0.50 per 1M tokens (<=100K token tier) — https://www.anthropic.com/pricing — checked 2026-12-21
  - Prompt caching: write $0.125 (5m TTL) / read $0.01 (0.10x) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-21
  - Batch API: 50% off — https://www.anthropic.com/pricing — checked 2026-12-21

## Google Gemini
- `gemini-4-carbon`: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Prompt caching: write $5.00 / read $0.20 per 1M tokens (min prefix 4,096 tokens, 95% off read) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Batch API: 50% off standard — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
- `gemini-helium`: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Prompt caching: write $1.875 / read $0.075 per 1M tokens (min prefix 4,096 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Batch API: 50% off standard — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
- `gemini-3.5-flash-lite`: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Prompt caching: implicit write $0.30 / read $0.03 per 1M tokens (up to 90% off read) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Batch API: 50% off standard — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21

## Mistral
- `mistral-large-4`: input $0.70 / output $2.10 per 1M tokens (global endpoint) — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
  - Prompt caching: write $0.70 / read $0.07 per 1M tokens (10% of base input) — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
  - Batch API: 50% off on global endpoints — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
- `mistral-medium-3.5`: input $1.50 / output $7.50 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
  - Prompt caching: write $1.50 / read $0.15 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
  - Batch API: 50% off on global endpoints — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
- `mistral-small-4`: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
  - Prompt caching: write $0.15 / read $0.015 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21
  - Batch API: 50% off on global endpoints — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-21

## DeepSeek
- `deepseek-v4-pro` (Peak): input $1.32 (cache miss) / output $3.96 per 1M tokens — https://api-docs.deepseek.com/ — checked 2026-12-21
  - Prompt caching: automatic prefix caching; read $0.044 / miss $1.32 per 1M tokens (off-peak is 50% cheaper: $0.66 miss / $0.022 hit / $1.98 out) — https://api-docs.deepseek.com/ — checked 2026-12-21
  - Batch API: None (0% modeled; off-peak window saves 50% instead) — https://api-docs.deepseek.com/ — checked 2026-12-21
- `deepseek-flash` (DeepSeek-V4.1-Flash, Peak): input $0.30 (cache miss) / output $1.20 per 1M tokens — https://api-docs.deepseek.com/ — checked 2026-12-21
  - Prompt caching: automatic prefix caching; read $0.006 / miss $0.30 per 1M tokens (off-peak: $0.15 miss / $0.003 hit / $0.60 out) — https://api-docs.deepseek.com/ — checked 2026-12-21
  - Batch API: None (0% modeled) — https://api-docs.deepseek.com/ — checked 2026-12-21

## Open-Weight Hosted: Meta Llama (Together AI)
- `llama-3.3-70b-together`: input $1.04 / output $1.04 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-21
  - Prompt caching: Not guaranteed on standard serverless tier (0% modeled) — https://www.together.ai/pricing — checked 2026-12-21
  - Batch API: Up to 50% off for 24h async JSONL batches — https://www.together.ai/pricing — checked 2026-12-21
- `llama-3.1-8b-together`: input $0.18 / output $0.18 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-21
  - Prompt caching: None modeled on serverless — https://www.together.ai/pricing — checked 2026-12-21
  - Batch API: Up to 50% off — https://www.together.ai/pricing — checked 2026-12-21
- `llama-3.2-3b-together`: input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-21
  - Prompt caching: None modeled on serverless — https://www.together.ai/pricing — checked 2026-12-21
  - Batch API: Up to 50% off — https://www.together.ai/pricing — checked 2026-12-21
