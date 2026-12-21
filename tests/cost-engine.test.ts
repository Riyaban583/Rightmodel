import { describe, expect, it } from "vitest";
import {
  auditWorkload,
  auditWorkloadLine,
  classifySavingsBand,
  computeCostWithCaching,
  computeStandardMonthlyCost,
  METERLINE_COMMITTED_DISCOUNT_RATE,
} from "@/lib/cost-engine";
import { MODEL_BY_ID } from "@/lib/models";
import { WorkloadLine } from "@/lib/types";

const BASE_SUPPORT_LINE: WorkloadLine = {
  id: "test-support",
  name: "Support bot",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 2_800,
  avgOutputTokens: 350,
  taskType: "chat",
  qualityRequirement: "good_enough",
  cachedPrefixPct: 60,
  batchablePct: 0,
};

describe("cost-engine (deterministic math)", () => {
  it("computes standard monthly list cost accurately from published token prices", () => {
    const astra = MODEL_BY_ID["gpt-6.3-astra"]!;
    // 40,000 * 2,800 = 112M input tokens * $8 = $896
    // 40,000 * 350   = 14M output tokens * $40 = $560
    // Total = $1,456.00
    expect(computeStandardMonthlyCost(BASE_SUPPORT_LINE, astra)).toBeCloseTo(1456, 2);
  });

  it("never double-counts levers: current - sum(levers) === optimized exactly", () => {
    const multiLeverLine: WorkloadLine = {
      id: "test-combo",
      name: "Combined levers job",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 150_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 400,
      taskType: "classification",
      qualityRequirement: "good_enough",
      cachedPrefixPct: 70,
      batchablePct: 50,
    };

    const result = auditWorkloadLine(multiLeverLine);
    const leverSum = result.levers.reduce((sum, l) => sum + l.savingsPerMonth, 0);

    // Proof: caching is computed on recommendedModel, NOT the old gpt-6.3-astra model
    expect(result.recommendedModel.id).not.toBe("gpt-6.3-astra");
    expect(result.levers[1]!.reason).toContain(result.recommendedModel.name);
    expect(result.levers[1]!.reason).toContain(`not ${result.currentModel.name}`);

    // Penny-exact reconciliation invariant
    expect(result.currentMonthlyCost - leverSum).toBeCloseTo(result.optimizedMonthlyCost, 2);
    expect(result.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);

    // Caching savings must be strictly less than what caching on the replaced frontier model would have falsely claimed
    const fakeCachingOnOldModel =
      computeStandardMonthlyCost(multiLeverLine, MODEL_BY_ID["gpt-6.3-astra"]!) -
      computeCostWithCaching(multiLeverLine, MODEL_BY_ID["gpt-6.3-astra"]!).cost;
    expect(result.levers[1]!.savingsPerMonth).toBeLessThan(fakeCachingOnOldModel);
  });

  it("respects minimum prompt prefix length for provider caching thresholds", () => {
    const geminiCarbon = MODEL_BY_ID["gemini-4-carbon"]!;
    const shortPrefixLine: WorkloadLine = {
      ...BASE_SUPPORT_LINE,
      provider: "google",
      modelId: "gemini-4-carbon",
      avgInputTokens: 2_000,
      cachedPrefixPct: 50, // 1,000 prefix tokens < 4,096 minimum on Gemini 4
    };

    const shortRes = computeCostWithCaching(shortPrefixLine, geminiCarbon);
    expect(shortRes.applied).toBe(false);
    expect(shortRes.reason).toContain("4,096");

    const longPrefixLine: WorkloadLine = {
      ...shortPrefixLine,
      avgInputTokens: 10_000,
      cachedPrefixPct: 60, // 6,000 prefix tokens >= 4,096 minimum
    };
    const longRes = computeCostWithCaching(longPrefixLine, geminiCarbon);
    expect(longRes.applied).toBe(true);
    expect(longRes.cost).toBeLessThan(computeStandardMonthlyCost(longPrefixLine, geminiCarbon));
  });

  it("applies 0% caching savings when a model has no serverless cached-input tier", () => {
    const llama70b = MODEL_BY_ID["llama-3.3-70b-together"]!;
    const res = computeCostWithCaching(
      { ...BASE_SUPPORT_LINE, provider: "together", modelId: llama70b.id, cachedPrefixPct: 80 },
      llama70b,
    );
    expect(res.applied).toBe(false);
    expect(res.cost).toBeCloseTo(computeStandardMonthlyCost(BASE_SUPPORT_LINE, llama70b), 4);
  });

  it("disables downgrade to non-frontier and smart routing when must_stay_frontier is selected", () => {
    const frontierLine: WorkloadLine = {
      id: "test-frontier",
      name: "Critical coding agent",
      provider: "anthropic",
      modelId: "claude-opus-5.5",
      requestsPerMonth: 50_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 500,
      taskType: "code",
      qualityRequirement: "must_stay_frontier",
      cachedPrefixPct: 50,
      batchablePct: 0,
    };

    const res = auditWorkloadLine(frontierLine);
    expect(res.recommendedModel.taskRank.code).toBe(3);
    const routingLever = res.levers.find((l) => l.id === "routing")!;
    expect(routingLever.applied).toBe(false);
    expect(routingLever.savingsPerMonth).toBe(0);
  });

  it("models DeepSeek batch discount as 0% honestly instead of fabricating a Batch API discount", () => {
    const dsLine: WorkloadLine = {
      id: "test-deepseek",
      name: "Batch DeepSeek job",
      provider: "deepseek",
      modelId: "deepseek-flash",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "classification",
      qualityRequirement: "cheapest",
      cachedPrefixPct: 40,
      batchablePct: 100,
    };

    const res = auditWorkloadLine(dsLine);
    if (res.recommendedModel.provider === "deepseek") {
      const batchLever = res.levers.find((l) => l.id === "batch")!;
      expect(batchLever.applied).toBe(false);
      expect(batchLever.savingsPerMonth).toBe(0);
    } else {
      // If downgraded to an even cheaper non-DeepSeek model, that model's real batch rules apply.
      expect(res.optimizedMonthlyCost).toBeLessThanOrEqual(res.currentMonthlyCost);
    }
  });

  it("classifies savings bands honestly and applies Meterline's flat 20% committed discount overlay", () => {
    expect(classifySavingsBand(1_500)).toBe("high");
    expect(classifySavingsBand(250)).toBe("meaningful");
    expect(classifySavingsBand(22)).toBe("efficient");

    const report = auditWorkload([BASE_SUPPORT_LINE]);
    expect(report.meterlineCommittedDiscountMonthly).toBeCloseTo(
      report.totalOptimizedMonthly * METERLINE_COMMITTED_DISCOUNT_RATE,
      2,
    );
    expect(report.totalAnnualSavings).toBeCloseTo(report.totalMonthlySavings * 12, 2);
    expect(report.savingsBand).toBe("high");
  });

  it("returns efficient band with no invented savings on an already lean workload", () => {
    const leanLine: WorkloadLine = {
      id: "test-lean",
      name: "Tiny tagger",
      provider: "openai",
      modelId: "gpt-6-luna",
      requestsPerMonth: 50_000,
      avgInputTokens: 600,
      avgOutputTokens: 50,
      taskType: "classification",
      qualityRequirement: "cheapest",
      cachedPrefixPct: 0,
      batchablePct: 90,
    };
    const report = auditWorkload([leanLine]);
    expect(report.savingsBand).toBe("efficient");
    expect(report.totalMonthlySavings).toBeLessThan(50);
  });
});
