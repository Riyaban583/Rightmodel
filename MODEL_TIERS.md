# Model Quality Tiers

The deterministic cost engine maps every workload's `qualityRequirement` to a minimum capability rank per task type:

- `must_stay_frontier` → rank `3` (**Frontier**)
- `good_enough` → rank `2` (**Strong / Mid**)
- `cheapest` → rank `1` (**Economy**)

## Tier Matrix by Task Type

| Model | Chat | Classification | Summarisation | Code | RAG / Q&A | Agentic | Primary Source |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| `gpt-6.3-astra` | 3 | 3 | 3 | 3 | 3 | 3 | [LiveBench 2.0](https://livebench.ai/) (88.6 Coding / 85.0 Overall), LMArena Coding (~1581 Elo) |
| `claude-opus-5.5` | 3 | 3 | 3 | 3 | 3 | 3 | [LiveBench 2.0](https://livebench.ai/) (79.3 Coding / 82.3 Overall), [Artificial Analysis](https://artificialanalysis.ai/) |
| `gemini-4-carbon` | 3 | 3 | 3 | 3 | 3 | 3 | [LiveBench 2.0](https://livebench.ai/) (83.3 Coding / 82.2 Overall), [Google AI Docs](https://ai.google.dev/gemini-api/docs/pricing) |
| `gpt-6.2-sol` | 2 | 3 | 2 | 2 | 2 | 2 | [OpenAI Pricing & Tier Docs](https://openai.com/api/pricing/) |
| `claude-sonnet-5.5` | 2 | 3 | 2 | 2 | 2 | 2 | [Anthropic Docs](https://www.anthropic.com/pricing), [Artificial Analysis](https://artificialanalysis.ai/) |
| `gemini-helium` | 2 | 3 | 2 | 2 | 2 | 2 | [Google AI Docs](https://ai.google.dev/gemini-api/docs/pricing) |
| `mistral-large-4` | 2 | 3 | 2 | 2 | 2 | 2 | [Artificial Analysis](https://artificialanalysis.ai/) (~38 AA Intelligence Index) |
| `mistral-medium-3.5` | 2 | 2 | 2 | 2 | 2 | 2 | [Mistral Pricing Docs](https://docs.mistral.ai/inference/pricing/) |
| `deepseek-v4-pro` | 2 | 3 | 2 | 2 | 2 | 2 | [Artificial Analysis](https://artificialanalysis.ai/), [DeepSeek Docs](https://api-docs.deepseek.com/) |
| `llama-3.3-70b-together` | 2 | 2 | 2 | 1 | 2 | 1 | [Artificial Analysis](https://artificialanalysis.ai/) |
| `deepseek-flash` | 1 | 2 | 2 | 2 | 2 | 1 | [Artificial Analysis](https://artificialanalysis.ai/), Requesty Coding (~87.6%) |
| `gemini-3.5-flash-lite` | 1 | 2 | 2 | 1 | 2 | 1 | [Google AI Docs](https://ai.google.dev/gemini-api/docs/pricing) (1M context) |
| `gpt-6-luna` | 1 | 2 | 1 | 1 | 1 | 1 | [OpenAI Docs](https://openai.com/api/pricing/) |
| `claude-haiku-5.5` | 1 | 2 | 1 | 1 | 1 | 1 | [Anthropic Docs](https://www.anthropic.com/pricing) |
| `mistral-small-4` | 1 | 2 | 1 | 1 | 1 | 1 | [Mistral Docs](https://docs.mistral.ai/inference/pricing/), [Artificial Analysis](https://artificialanalysis.ai/) |
| `llama-3.1-8b-together` | 1 | 1 | 1 | 1 | 1 | 1 | [Together AI Pricing](https://www.together.ai/pricing) |
| `llama-3.2-3b-together` | 1 | 1 | 1 | 1 | 1 | 1 | [Together AI Pricing](https://www.together.ai/pricing) |

## Where Judgment Was Required

1. **Classification ceilings saturate early:** Public leaderboards focus on coding and multi-step reasoning, not 5-label ticket tagging. In practice, modern economy models (`gpt-6-luna`, `claude-haiku-5.5`, `mistral-small-4`, `deepseek-flash`, `gemini-3.5-flash-lite`) achieve near-frontier accuracy on constrained schema classification when given clear few-shot examples—so I ranked them `2` (`good_enough`) for `classification`, while keeping tiny 3B/8B Llama checkpoints at `1` (`cheapest`) until validated on a team's golden eval set.
2. **DeepSeek-V4.1-Flash in `code` and `rag`:** Because Flash shows unexpectedly high coding benchmark scores (~87.6% on Requesty Coding) and a 1M context window, I promoted it to `2` for `code`, `rag`, and `summarisation`, while holding it at `1` for open-ended `agentic` planning and nuanced `chat` tone where frontier/mid proprietary models are safer defaults.
3. **Llama 3.3 70B downgrade on `code` and `agentic`:** Despite being a flagship open-weight model from its release window, it trails 2026 coding/agentic models significantly on LiveBench/SWE-bench style tasks, so I rated it `1` for `code`/`agentic` and `2` for `chat`/`summarisation`/`rag`.
4. **Regional / data-residency caveats are surfaced in trade-off text, not hidden in ranks:** Ranking strictly by capability + price would over-recommend DeepSeek for regulated US/EU teams, so every comparison row displays its explicit trade-off note alongside the benchmark link.
