import { MODEL_CATALOG, MODEL_BY_ID, TASK_LABELS } from "./models";
import {
  AuditReportResult,
  CapabilityRank,
  LeverStep,
  LineAuditResult,
  ModelComparisonOption,
  ModelSpec,
  QualityRequirement,
  SavingsBand,
  WorkloadLine,
} from "./types";

/** Flat committed-capacity discount assumed for Meterline's overlay. */
export const METERLINE_COMMITTED_DISCOUNT_RATE = 0.2;

export const HIGH_SAVINGS_THRESHOLD_USD = 1000;
export const EFFICIENT_THRESHOLD_USD = 50;

export function minRankForRequirement(req: QualityRequirement): CapabilityRank {
  switch (req) {
    case "must_stay_frontier":
      return 3;
    case "good_enough":
      return 2;
    case "cheapest":
      return 1;
  }
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure list-price monthly spend for a workload line on a given model (no caching, no batch).
 */
export function computeStandardMonthlyCost(
  line: WorkloadLine,
  model: ModelSpec,
): number {
  const inputTokensM = (line.requestsPerMonth * line.avgInputTokens) / 1_000_000;
  const outputTokensM = (line.requestsPerMonth * line.avgOutputTokens) / 1_000_000;
  return (
    inputTokensM * model.pricing.inputPer1M +
    outputTokensM * model.pricing.outputPer1M
  );
}

/**
 * Computes monthly cost with prompt caching applied to the repeated prefix.
 * Respects minimum prefix length thresholds and realistic cache write/hit amortization.
 */
export function computeCostWithCaching(
  line: WorkloadLine,
  model: ModelSpec,
): { cost: number; applied: boolean; reason: string } {
  const standard = computeStandardMonthlyCost(line, model);
  const caching = model.pricing.caching;
  const prefixTokens = (line.avgInputTokens * line.cachedPrefixPct) / 100;

  if (line.cachedPrefixPct <= 0) {
    return {
      cost: standard,
      applied: false,
      reason: "No repeated prefix specified (0% cached prefix).",
    };
  }
  if (!caching) {
    return {
      cost: standard,
      applied: false,
      reason: `${model.name} has no published serverless cached-input tier.`,
    };
  }
  if (prefixTokens < caching.minPrefixTokens) {
    return {
      cost: standard,
      applied: false,
      reason: `Repeated prefix (~${Math.round(prefixTokens)} tokens) is below ${model.name}'s ${caching.minPrefixTokens.toLocaleString()}-token caching minimum.`,
    };
  }

  const inputTokensM = (line.requestsPerMonth * line.avgInputTokens) / 1_000_000;
  const outputTokensM = (line.requestsPerMonth * line.avgOutputTokens) / 1_000_000;
  const repeatedFraction = line.cachedPrefixPct / 100;
  const freshInputM = inputTokensM * (1 - repeatedFraction);
  const prefixInputM = inputTokensM * repeatedFraction;

  const hitRate = caching.assumedHitRate;
  const effectivePrefixRate =
    hitRate * caching.readPer1M + (1 - hitRate) * caching.writePer1M;

  const cachedCost =
    freshInputM * model.pricing.inputPer1M +
    prefixInputM * effectivePrefixRate +
    outputTokensM * model.pricing.outputPer1M;

  // Never "apply" caching if write overhead exceeds read savings
  if (cachedCost >= standard) {
    return {
      cost: standard,
      applied: false,
      reason: "Cache write overhead offsets read savings at this hit-rate assumption.",
    };
  }

  return {
    cost: cachedCost,
    applied: true,
    reason: `Caches ${line.cachedPrefixPct}% prefix (~${Math.round(prefixTokens).toLocaleString()} tokens) at $${caching.readPer1M}/1M read (${Math.round(hitRate * 100)}% assumed hit rate, ${Math.round((1 - hitRate) * 100)}% write/refresh).`,
  };
}

/**
 * Deterministic cost calculation for a single workload line.
 *
 * STRICT LEVER ORDER (prevents double-counting):
 *   1. Model Downgrade  -> pick cheapest eligible model for task + quality tier; rebase here
 *   2. Prompt Caching   -> applied ONLY to the target model (never to the replaced model)
 *   3. Batch Pricing    -> applied ONLY to the batchable share of the post-cache spend
 *   4. Smart Routing    -> routes an assumed share of remaining synchronous easy requests to smallest tier
 *   5. Meterline 20%    -> transparent overlay on top of remaining post-lever spend
 *
 * Invariant:
 *   currentMonthlyCost - sum(levers.savingsPerMonth) === optimizedMonthlyCost
 */
export function auditWorkloadLine(line: WorkloadLine): LineAuditResult {
  const currentModel = MODEL_BY_ID[line.modelId];
  if (!currentModel) {
    throw new Error(`Unknown model ID in workload line: ${line.modelId}`);
  }

  const requiredRank = minRankForRequirement(line.qualityRequirement);
  const currentMonthlyCostRaw = computeStandardMonthlyCost(line, currentModel);

  // Eligible models must meet the user's quality requirement for this specific task type.
  const eligibleModels = MODEL_CATALOG.filter(
    (m) => m.taskRank[line.taskType] >= requiredRank,
  );

  // Compare standard list cost first to choose recommended target model deterministically.
  const sortedEligible = [...eligibleModels].sort(
    (a, b) =>
      computeStandardMonthlyCost(line, a) - computeStandardMonthlyCost(line, b),
  );

  const cheapestEligible = sortedEligible[0] ?? currentModel;
  const cheapestEligibleCost = computeStandardMonthlyCost(line, cheapestEligible);

  // Only recommend switching if it actually lowers standard list cost (or matches current).
  const recommendedModel =
    cheapestEligibleCost < currentMonthlyCostRaw - 0.0001
      ? cheapestEligible
      : currentModel;

  // ── Lever 1: Model Downgrade ─────────────────────────────
  const afterDowngradeRaw = computeStandardMonthlyCost(line, recommendedModel);
  const downgradeSavingsRaw = Math.max(0, currentMonthlyCostRaw - afterDowngradeRaw);
  const downgradeApplied = recommendedModel.id !== currentModel.id && downgradeSavingsRaw > 0.01;

  // ── Lever 2: Prompt Caching (on recommended model only!) ──
  const cachingResult = computeCostWithCaching(line, recommendedModel);
  const afterCachingRaw = cachingResult.applied ? cachingResult.cost : afterDowngradeRaw;
  const cachingSavingsRaw = Math.max(0, afterDowngradeRaw - afterCachingRaw);

  // ── Lever 3: Batch Pricing (on remaining post-cache cost) ─
  const batchDiscountRate = recommendedModel.pricing.batchDiscount;
  const batchShare = Math.min(1, Math.max(0, line.batchablePct / 100));
  const batchApplied = batchShare > 0 && batchDiscountRate > 0;
  const batchSavingsRaw = batchApplied
    ? afterCachingRaw * batchShare * batchDiscountRate
    : 0;
  const afterBatchRaw = afterCachingRaw - batchSavingsRaw;

  // ── Lever 4: Smart Routing (on remaining SYNC easy share) ─
  // Find cheapest tier-1+ model for this task type as the routing destination.
  const routerCandidates = [...MODEL_CATALOG]
    .filter((m) => m.taskRank[line.taskType] >= 1)
    .sort(
      (a, b) =>
        computeCostWithCaching(line, a).cost - computeCostWithCaching(line, b).cost,
    );
  const routerSmallModel = routerCandidates[0] ?? null;
  const taskMeta = TASK_LABELS[line.taskType];

  // Routing only applies to the synchronous fraction (1 - batchShare) so we NEVER double-discount
  // traffic that already moved to 24h batch pricing.
  const syncShare = 1 - batchShare;
  const easySyncShare = syncShare * taskMeta.easyRoutingShare;

  const targetCachedMonthlyRaw = afterCachingRaw;
  const smallModelCachedMonthlyRaw = routerSmallModel
    ? computeCostWithCaching(line, routerSmallModel).cost
    : targetCachedMonthlyRaw;

  // Note: If the user chose "must_stay_frontier", we still show routing savings conservatively
  // ONLY if the router destination is strictly cheaper; otherwise $0.
  const routingDeltaPerFullVolume = Math.max(
    0,
    targetCachedMonthlyRaw - smallModelCachedMonthlyRaw,
  );
  const routingCanHelp =
    routerSmallModel !== null &&
    routerSmallModel.id !== recommendedModel.id &&
    easySyncShare > 0 &&
    routingDeltaPerFullVolume > 0.01 &&
    line.qualityRequirement !== "must_stay_frontier";

  const routingSavingsRaw = routingCanHelp
    ? routingDeltaPerFullVolume * easySyncShare
    : 0;
  const optimizedMonthlyCostRaw = Math.max(0, afterBatchRaw - routingSavingsRaw);

  const levers: LeverStep[] = [
    {
      id: "downgrade",
      label: "Model downgrade",
      savingsPerMonth: roundCurrency(downgradeSavingsRaw),
      remainingSpendPerMonth: roundCurrency(afterDowngradeRaw),
      applied: downgradeApplied,
      reason: downgradeApplied
        ? `Switches from ${currentModel.name} to ${recommendedModel.name} while meeting your "${line.qualityRequirement.replaceAll("_", " ")}" bar for ${taskMeta.label.toLowerCase()}.`
        : `${currentModel.name} is already the cheapest model meeting your quality requirement for ${taskMeta.label.toLowerCase()}.`,
    },
    {
      id: "caching",
      label: "Prompt caching",
      savingsPerMonth: roundCurrency(cachingSavingsRaw),
      remainingSpendPerMonth: roundCurrency(afterCachingRaw),
      applied: cachingResult.applied && cachingSavingsRaw > 0.01,
      reason: `${cachingResult.reason}${downgradeApplied ? ` Calculated on ${recommendedModel.name}, not ${currentModel.name}.` : ""}`,
    },
    {
      id: "batch",
      label: "Batch pricing",
      savingsPerMonth: roundCurrency(batchSavingsRaw),
      remainingSpendPerMonth: roundCurrency(afterBatchRaw),
      applied: batchApplied && batchSavingsRaw > 0.01,
      reason: batchApplied
        ? `Moves ${line.batchablePct}% async traffic to ${recommendedModel.providerLabel}'s ${Math.round(batchDiscountRate * 100)}% Batch discount on post-cache cost.`
        : line.batchablePct <= 0
          ? "0% of traffic marked as 24h-batchable."
          : recommendedModel.pricing.batchNotes,
    },
    {
      id: "routing",
      label: "Smart routing",
      savingsPerMonth: roundCurrency(routingSavingsRaw),
      remainingSpendPerMonth: roundCurrency(optimizedMonthlyCostRaw),
      applied: routingCanHelp && routingSavingsRaw > 0.01,
      reason:
        line.qualityRequirement === "must_stay_frontier"
          ? "Disabled because you marked this workload as 'must stay frontier'."
          : routerSmallModel && routingCanHelp
            ? `Routes ${Math.round(easySyncShare * 100)}% of total volume (easy slice of the ${Math.round(syncShare * 100)}% sync traffic) to ${routerSmallModel.name}.`
            : syncShare <= 0
              ? "All traffic is already batched asynchronously."
              : `${recommendedModel.name} is already the cheapest option for this task.`,
    },
  ];

  // Enforce penny-accurate rounding invariant:
  const currentMonthlyCost = roundCurrency(currentMonthlyCostRaw);
  const totalLeverSavings = roundCurrency(
    levers.reduce((acc, l) => acc + l.savingsPerMonth, 0),
  );
  const optimizedMonthlyCost = roundCurrency(
    Math.max(0, currentMonthlyCost - totalLeverSavings),
  );
  const monthlySavings = roundCurrency(currentMonthlyCost - optimizedMonthlyCost);
  const annualSavings = roundCurrency(monthlySavings * 12);
  const savingsPct =
    currentMonthlyCost > 0
      ? Math.round((monthlySavings / currentMonthlyCost) * 1000) / 10
      : 0;

  // Overlay: flat 20% Meterline committed capacity discount on post-lever spend
  const meterlineCommittedDiscountPerMonth = roundCurrency(
    optimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT_RATE,
  );
  const spendWithMeterlinePerMonth = roundCurrency(
    optimizedMonthlyCost - meterlineCommittedDiscountPerMonth,
  );

  // Build top 3 eligible model options for comparison table
  const uniqueComparisonCandidates: ModelSpec[] = [];
  const pushUnique = (m: ModelSpec) => {
    if (!uniqueComparisonCandidates.some((x) => x.id === m.id)) {
      uniqueComparisonCandidates.push(m);
    }
  };
  for (const m of sortedEligible.slice(0, 3)) {
    pushUnique(m);
  }
  if (uniqueComparisonCandidates.length < 3) {
    // Backfill with overall cheapest models clearly showing their rank
    const fallbackSorted = [...MODEL_CATALOG].sort(
      (a, b) =>
        computeStandardMonthlyCost(line, a) - computeStandardMonthlyCost(line, b),
    );
    for (const m of fallbackSorted) {
      if (uniqueComparisonCandidates.length >= 3) break;
      pushUnique(m);
    }
  }

  const topThreeOptions: ModelComparisonOption[] = uniqueComparisonCandidates
    .slice(0, 3)
    .map((m) => {
      const std = computeStandardMonthlyCost(line, m);
      const cached = computeCostWithCaching(line, m).cost;
      const withBatch =
        cached * (1 - batchShare * m.pricing.batchDiscount);
      return {
        modelId: m.id,
        provider: m.provider,
        providerLabel: m.providerLabel,
        modelName: m.name,
        tierLabel: m.tierLabel,
        capabilityRank: m.taskRank[line.taskType],
        monthlyCostStandard: roundCurrency(std),
        monthlyCostWithCachingAndBatch: roundCurrency(withBatch),
        deltaVsCurrent: roundCurrency(withBatch - currentMonthlyCost),
        isCurrent: m.id === currentModel.id,
        isRecommended: m.id === recommendedModel.id,
        tradeoff: m.tradeoffNote,
      };
    });

  // One-sentence deterministic explanation
  let headlineReason = "";
  if (monthlySavings < 5) {
    headlineReason = `${currentModel.name} is already near the cost floor for ${taskMeta.label.toLowerCase()} with your constraints.`;
  } else if (downgradeApplied) {
    headlineReason = `Move to ${recommendedModel.name} first (saves $${roundCurrency(downgradeSavingsRaw).toLocaleString()}/mo), then stack applicable caching, batch, and routing levers without double-counting.`;
  } else {
    const biggestLever = [...levers].sort(
      (a, b) => b.savingsPerMonth - a.savingsPerMonth,
    )[0];
    headlineReason = `Keep ${currentModel.name} as the base model and capture $${biggestLever?.savingsPerMonth.toLocaleString() ?? 0}/mo primarily via ${biggestLever?.label.toLowerCase() ?? "pricing levers"}.`;
  }

  return {
    line,
    currentModel,
    recommendedModel,
    routerSmallModel,
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPct,
    levers,
    meterlineCommittedDiscountPerMonth,
    spendWithMeterlinePerMonth,
    headlineReason,
    assumedRoutingEasyShare: routingCanHelp ? easySyncShare : 0,
    routingRationale: taskMeta.routingRationale,
    topThreeOptions,
  };
}

export function classifySavingsBand(monthlySavings: number): SavingsBand {
  if (monthlySavings >= HIGH_SAVINGS_THRESHOLD_USD) return "high";
  if (monthlySavings < EFFICIENT_THRESHOLD_USD) return "efficient";
  return "meaningful";
}

export function auditWorkload(lines: WorkloadLine[]): AuditReportResult {
  const results = lines.map(auditWorkloadLine);

  const totalCurrentMonthly = roundCurrency(
    results.reduce((acc, r) => acc + r.currentMonthlyCost, 0),
  );
  const totalOptimizedMonthly = roundCurrency(
    results.reduce((acc, r) => acc + r.optimizedMonthlyCost, 0),
  );
  const totalMonthlySavings = roundCurrency(
    totalCurrentMonthly - totalOptimizedMonthly,
  );
  const totalAnnualSavings = roundCurrency(totalMonthlySavings * 12);
  const totalSavingsPct =
    totalCurrentMonthly > 0
      ? Math.round((totalMonthlySavings / totalCurrentMonthly) * 1000) / 10
      : 0;

  const leverTotals = {
    downgrade: roundCurrency(
      results.reduce((acc, r) => acc + (r.levers[0]?.savingsPerMonth ?? 0), 0),
    ),
    caching: roundCurrency(
      results.reduce((acc, r) => acc + (r.levers[1]?.savingsPerMonth ?? 0), 0),
    ),
    batch: roundCurrency(
      results.reduce((acc, r) => acc + (r.levers[2]?.savingsPerMonth ?? 0), 0),
    ),
    routing: roundCurrency(
      results.reduce((acc, r) => acc + (r.levers[3]?.savingsPerMonth ?? 0), 0),
    ),
  };

  const meterlineCommittedDiscountMonthly = roundCurrency(
    results.reduce((acc, r) => acc + r.meterlineCommittedDiscountPerMonth, 0),
  );
  const totalWithMeterlineMonthly = roundCurrency(
    totalOptimizedMonthly - meterlineCommittedDiscountMonthly,
  );
  const totalAnnualWithMeterlineSavings = roundCurrency(
    (totalCurrentMonthly - totalWithMeterlineMonthly) * 12,
  );

  return {
    lines: results,
    totalCurrentMonthly,
    totalOptimizedMonthly,
    totalMonthlySavings,
    totalAnnualSavings,
    totalSavingsPct,
    leverTotals,
    meterlineCommittedDiscountMonthly,
    totalWithMeterlineMonthly,
    totalAnnualWithMeterlineSavings,
    savingsBand: classifySavingsBand(totalMonthlySavings),
    methodologyNote:
      "Levers are applied strictly in order: (1) Model Downgrade → (2) Prompt Caching on the new model → (3) Batch Pricing on remaining async share → (4) Smart Routing on remaining synchronous easy requests. Meterline's flat 20% committed-capacity discount is modeled separately on top of the post-lever list price.",
  };
}

export const SAMPLE_WORKLOADS: { label: string; description: string; lines: WorkloadLine[] }[] = [
  {
    label: "Support bot + ticket tagger",
    description:
      "40K support chats on GPT-6.3 Astra with long system prompt + 200K nightly ticket tagging jobs.",
    lines: [
      {
        id: "sample-support",
        name: "Customer support bot",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 40000,
        avgInputTokens: 2800,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good_enough",
        cachedPrefixPct: 60,
        batchablePct: 0,
      },
      {
        id: "sample-tagger",
        name: "Nightly ticket tagger",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 200000,
        avgInputTokens: 900,
        avgOutputTokens: 80,
        taskType: "classification",
        qualityRequirement: "cheapest",
        cachedPrefixPct: 35,
        batchablePct: 100,
      },
    ],
  },
  {
    label: "AI coding & RAG SaaS",
    description:
      "120K PR review / code jobs on Claude Opus 5.5 + 80K grounded doc Q&A calls.",
    lines: [
      {
        id: "sample-code",
        name: "PR review assistant",
        provider: "anthropic",
        modelId: "claude-opus-5.5",
        requestsPerMonth: 120000,
        avgInputTokens: 4500,
        avgOutputTokens: 600,
        taskType: "code",
        qualityRequirement: "must_stay_frontier",
        cachedPrefixPct: 50,
        batchablePct: 30,
      },
      {
        id: "sample-rag",
        name: "Knowledge base Q&A",
        provider: "anthropic",
        modelId: "claude-opus-5.5",
        requestsPerMonth: 80000,
        avgInputTokens: 3200,
        avgOutputTokens: 300,
        taskType: "rag",
        qualityRequirement: "good_enough",
        cachedPrefixPct: 55,
        batchablePct: 0,
      },
    ],
  },
  {
    label: "Already-efficient stack",
    description:
      "Small indie app already using GPT-6 Luna + batching (tests honest <$50/mo state).",
    lines: [
      {
        id: "sample-lean",
        name: "Digest categoriser",
        provider: "openai",
        modelId: "gpt-6-luna",
        requestsPerMonth: 50000,
        avgInputTokens: 700,
        avgOutputTokens: 60,
        taskType: "classification",
        qualityRequirement: "cheapest",
        cachedPrefixPct: 0,
        batchablePct: 80,
      },
    ],
  },
];
