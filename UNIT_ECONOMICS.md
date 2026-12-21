# Unit Economics

All figures below are directional planning estimates with explicit assumptions so every step can be challenged and sensitivity-tested.

## 1. What a Converted Customer Is Worth to Meterline

Meterline sells committed-use LLM capacity at a discount (assumed **20% off list price**) plus a routing gateway.

- **Average target customer spend (post-optimization):** **$10,000/month** ($120,000/year API throughput)
- **Meterline net margin / take-rate:** **12% gross margin** on committed capacity + gateway routing (e.g., Meterline negotiates ~30–32% volume discount with providers/compute partners, passes 20% to the customer, keeps ~12% spread)
- **Gross profit (ARR) per customer:** `$120,000 × 12% = $14,400/year` (`$1,200/month`)
- **Assumed average retention / lifetime:** **18 months** (conservative for switching-cost API infrastructure)
- **Customer Lifetime Value (LTV):** `$1,200 × 18 = $21,600 gross profit`

*(If Meterline earns a lower 8% spread on smaller $5K/mo accounts, LTV drops to `$5,000 × 0.08 × 18 = $7,200`. Still healthy for low-CAC product-led acquisition.)*

## 2. Customer Acquisition Cost (CAC) by Channel

| Channel | Direct Monthly Spend | Est. Founder/Dev Hours | Blended Cost (at $60/hr) | Est. Audits / mo | Est. Paying Customers / mo | Implied CAC |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Organic (`Show HN` / X / newsletters) | $20 (hosting + LLM key) | 12 hrs | ~$740 | 150 | 0.9 | ~$820 |
| Shareable `/r/[id]` loop | $0 | 2 hrs | ~$120 | 60 | 0.4 | ~$300 |
| Gateway customer referral / peer benchmark | $0 | 4 hrs | ~$240 | 40 | 0.8 | ~$300 |
| Targeted outbound to high-savings leads | $100 (email tools) | 10 hrs | ~$700 | 30 | 0.5 | ~$1,400 |

Because RightModel runs with an economy intake model (`~$0.0006`/parse) and deterministic math, marginal tool cost per visitor is **under $0.01**—nearly pure software leverage.

## 3. Required Conversion Funnel (Report → Call → Customer)

Using conservative B2B self-serve benchmarks on **1,000 completed audits/month**:

- **Audit → Email saved:** `20%` → `200` saved reports
- **Saved reports that are high-savings (`>$1,000/mo`):** `25%` → `50` qualified leads
- **Qualified lead → Call booked:** `18%` → `9` calls booked
- **Call booked → Paying Meterline customer:** `25%` → `2.25` new customers/month

**Effective conversion from all completed audits to paying customer:** `0.225%` (roughly 1 customer per 445 audits).

**Breakeven check:** At `$21,600` LTV and a target **3:1 LTV:CAC**, Meterline can afford up to **$7,200 CAC** per customer—or roughly **$16 of marketing spend per completed audit**. Organic distribution at `~$300–$820` CAC clears that bar by roughly **9–24×**.

## 4. What Must Be True to Drive $1M ARR in 18 Months

Here "$1M ARR" means **$1M/year in Meterline gross profit** (net revenue kept by Meterline):

- **Customers needed:** `$1,000,000 ÷ $14,400/customer/year ≈ 70 active paying customers`
- Accounting for ~15% gross logo churn over 18 months: **~82 closed customers** in 18 months (**~4.6 new customers/month average**)
- At `0.225%` audit-to-customer conversion: **`~2,050` completed audits/month** (total `~37,000` audits over 18 months)
- **What must be true operationally:**
  1. RightModel becomes a top-3 organic result for `"LLM cost calculator"` / `"reduce OpenAI API bill"` + triggers 2–3 viral pricing-news spikes/year when major models launch.
  2. Shareable `/r/[id]` links bring a **≥0.35× viral factor** (every 3 saved reports generate at least 1 new audit from a colleague, CFO, or X reader).
  3. **High-savings qualification stays real:** ≥25% of completed audits represent `$3K+/mo` production spend, not hobbyists.
  4. Meterline actually delivers ≥15–20% net savings on top of list-price levers with reliable latency—otherwise Month-1 POC churn destroys the LTV math.
