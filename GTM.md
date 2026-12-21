# Go-To-Market Plan

## The Exact Target User

**Title:** Head of Engineering, VP Engineering, or Technical Co-founder  
**Company stage:** Seed to Series B B2B SaaS company (10–80 employees) with at least one LLM feature in production for 3–12 months and **$3,000–$50,000/month** in LLM API spend.

Why not "AI startups"? Pre-revenue builders spend $40/month and don't need committed capacity. Enterprises have procurement teams and negotiated cloud credits. Seed–Series B engineering leaders feel real gross-margin pain *and* still have direct authority to swap models, turn on prompt caching, and book a 15-minute call without six months of vendor review.

## The Moment They Need RightModel

Something concrete triggers the search:
1. Monthly OpenAI/Anthropic invoice jumps 40%+ after a customer launch or new agentic feature, and their CFO/investor asks *"why is AI COGS eating our margin?"* during board prep.
2. A new frontier model drops and someone posts on X or Slack: *"We cut our bill 60% just by enabling caching and routing classification."*

They search Google/Perplexity for: `"LLM API cost calculator"`, `"reduce OpenAI Anthropic API bill"`, `"prompt caching savings calculator"`, or `"GPT vs Claude vs Gemini pricing comparison"`.

## Where They Spend Time Online

- **Hacker News** (`Show HN`, FinOps/pricing threads)
- **X / Twitter** (AI engineering & devtools lists following practitioners like Simon Willison, Swyx, Hamel Husain, Jason Liu)
- **Newsletters:** *Latent Space*, *TLDR AI*, *Pointer*, *The Pragmatic Engineer*
- **Communities & Discords:** *Latent Space Discord*, *LLMops Slack/Discord*, *Indie Hackers*, YC Bookface founder Slack (for YC alumni teams)

## First 100 Users in 30 Days ($0 Paid Budget)

1. **Days 1–7 — Direct outreach from 3 real interviews & warm network (15 users):** Ask each interviewed founder/lead to run their real numbers, share one screenshot or critique, and forward the public link to two peer CTOs.
2. **Days 8–14 — `Show HN` + companion technical post (40–60 users):** Publish *"We audited why teams double-count LLM savings (and built a deterministic calculator)"* focusing on the non-overlapping lever order (`Downgrade → Caching → Batch → Routing`) and open benchmark citations. HN rewards honest math and zero-login utility.
3. **Days 15–21 — X teardown thread using public `/r/[id]` cards (20–30 users):** Run 3 anonymized, realistic workload archetypes (support bot, nightly ticket tagger, PR review assistant), post the dynamic OG cards as clean visual teardowns, and reply thoughtfully in high-signal threads complaining about rising API bills.
4. **Days 22–30 — Newsletter & community pitches (15–25 users):** Pitch *TLDR AI* / *Latent Space* / *Console.dev* with a 2-sentence free-tool submission (no sales pitch) and post a practical breakdown in `r/LocalLLaMA` / `r/SaaS` / *LLMops* Discord highlighting the honest `"<$50/mo — don't bother switching"` guard.

## One Distribution Channel Only Meterline Could Use

**Anonymized "Peer Benchmark" emails triggered by Meterline's live routing gateway telemetry.** Because Meterline actually operates a production multi-model gateway, it can tell existing customers (and consenting waitlist users): *"Teams with similar RAG token shapes pay 38% less per 1K requests after caching + routing—run your exact numbers in RightModel."* No generic blog calculator has real-world routing distribution data to back that hook.

## What Good Week-1 Numbers Look Like

- **300–500** unique landing page visits
- **90–140** completed audits (≥30% visitor-to-audit completion)
- **20–35** saved reports with email (≥20% of audits)
- **5–10** high-savings reports (`>$1,000/mo`)
- **2–4** Meterline review calls booked
- **10+** public share links copied or opened by a second visitor
