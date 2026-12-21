import { describe, expect, it } from "vitest";
import { parseAndValidateIntakeOutput } from "@/lib/llm-intake";
import {
  __resetRateLimitMemoryForTests,
  checkRateLimit,
  reserveDailyLlmBudget,
} from "@/lib/rate-limit";
import { toPublicReport } from "@/lib/storage";
import { auditWorkload } from "@/lib/cost-engine";
import { StoredReport } from "@/lib/types";

describe("LLM intake validation & graceful fallback", () => {
  it("accepts valid structured JSON (including markdown code fences) and preserves inferredFields", () => {
    const raw = `\`\`\`json
    {
      "workloads": [
        {
          "name": "Support bot",
          "provider": "openai",
          "modelId": "gpt-6.3-astra",
          "requestsPerMonth": 40000,
          "avgInputTokens": 2000,
          "avgOutputTokens": 300,
          "taskType": "chat",
          "qualityRequirement": "good_enough",
          "cachedPrefixPct": 60,
          "batchablePct": 0,
          "inferredFields": ["avgInputTokens", "avgOutputTokens", "cachedPrefixPct"]
        }
      ],
      "assumptionsSummary": "Mapped GPT-4-class chat bot to GPT-6.3 Astra."
    }
    \`\`\``;

    const result = parseAndValidateIntakeOutput(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.workloads).toHaveLength(1);
      expect(result.workloads[0]!.inferredFields).toContain("avgInputTokens");
      expect(result.workloads[0]!.modelId).toBe("gpt-6.3-astra");
    }
  });

  it("rejects malformed non-JSON LLM output cleanly", () => {
    const result = parseAndValidateIntakeOutput("Sure! Here is your estimate: about $400/mo.");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("valid JSON");
    }
  });

  it("rejects hallucinated model IDs not present in the verified catalog", () => {
    const raw = JSON.stringify({
      workloads: [
        {
          name: "Hallucinated job",
          provider: "openai",
          modelId: "gpt-99-ultra-imaginary",
          requestsPerMonth: 10000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          cachedPrefixPct: 0,
          batchablePct: 0,
          inferredFields: ["modelId"],
        },
      ],
    });

    const result = parseAndValidateIntakeOutput(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("supported catalog");
    }
  });

  it("rejects out-of-bounds token counts and negative percentages", () => {
    const raw = JSON.stringify({
      workloads: [
        {
          name: "Bad bounds",
          provider: "anthropic",
          modelId: "claude-sonnet-5.5",
          requestsPerMonth: 5, // below minimum 100
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "rag",
          qualityRequirement: "good_enough",
          cachedPrefixPct: 120, // above max 95
          batchablePct: 0,
          inferredFields: [],
        },
      ],
    });

    const result = parseAndValidateIntakeOutput(raw);
    expect(result.ok).toBe(false);
  });
});

describe("abuse protection & privacy stripping", () => {
  it("enforces per-IP rate limiting and hard daily spend cap", async () => {
    __resetRateLimitMemoryForTests();

    const r1 = await checkRateLimit("intake", "203.0.113.10", 2, 60);
    const r2 = await checkRateLimit("intake", "203.0.113.10", 2, 60);
    const r3 = await checkRateLimit("intake", "203.0.113.10", 2, 60);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);

    // Budget cap (defaults to $4.00/day, hard-capped <= $5.00)
    const b1 = await reserveDailyLlmBudget(3.5);
    const b2 = await reserveDailyLlmBudget(1.0);
    expect(b1.allowed).toBe(true);
    expect(b2.allowed).toBe(false);
  });

  it("strips email, company name, role, and lead fields from public reports", () => {
    const workload = [
      {
        id: "w1",
        name: "Support bot",
        provider: "openai" as const,
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 300,
        taskType: "chat" as const,
        qualityRequirement: "good_enough" as const,
        cachedPrefixPct: 50,
        batchablePct: 0,
      },
    ];
    const stored: StoredReport = {
      id: "abc123def4",
      createdAt: "2026-12-21T08:00:00.000Z",
      email: "founder@secretstartup.io",
      companyName: "Secret Startup Inc",
      role: "CTO",
      monthlySpendBand: "10k_50k",
      wantsCall: true,
      wantsPriceAlerts: true,
      workload,
      audit: auditWorkload(workload),
    };

    const pub = toPublicReport(stored);
    const serialized = JSON.stringify(pub);
    expect(serialized).not.toContain("founder@secretstartup.io");
    expect(serialized).not.toContain("Secret Startup Inc");
    expect(serialized).not.toContain("wantsCall");
    expect(pub.audit.totalAnnualSavings).toBe(stored.audit.totalAnnualSavings);
  });
});
