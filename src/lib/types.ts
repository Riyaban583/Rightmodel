export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type ModelTierLabel = "flagship" | "mid-tier" | "smallest";

/**
 * Capability rank per task type:
 * - 3 = frontier (meets "must_stay_frontier", "good_enough", "cheapest")
 * - 2 = strong/mid (meets "good_enough", "cheapest")
 * - 1 = economy (meets "cheapest")
 */
export type CapabilityRank = 1 | 2 | 3;

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code"
  | "rag"
  | "agentic";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest";

export interface ModelPricing {
  /** Standard input price per 1M tokens (USD) */
  inputPer1M: number;
  /** Standard output price per 1M tokens (USD) */
  outputPer1M: number;
  /** Prompt caching configuration (null if provider/model does not offer cached input pricing) */
  caching: {
    readPer1M: number;
    /** Write price per 1M tokens when writing a cold prefix. Equals inputPer1M if no write surcharge. */
    writePer1M: number;
    /** Minimum repeated prefix length required for caching to trigger */
    minPrefixTokens: number;
    /** Assumed fraction of prefix tokens that hit cache vs miss/rewrite (e.g. 0.92) */
    assumedHitRate: number;
    notes: string;
  } | null;
  /** Batch API discount fraction (e.g. 0.5 means 50% off standard/cached rates) */
  batchDiscount: number;
  batchNotes: string;
  sourceUrl: string;
  checkedDate: string;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  tierLabel: ModelTierLabel;
  contextWindow: number;
  isOpenWeight: boolean;
  pricing: ModelPricing;
  /** Task-specific capability rank used deterministically by the cost engine */
  taskRank: Record<TaskType, CapabilityRank>;
  /** Short trade-off summary shown in the top-3 comparison table */
  strengthNote: string;
  tradeoffNote: string;
  /** Official benchmark or docs URL justifying task tiers */
  benchmarkSourceUrl: string;
}

export interface WorkloadLine {
  id: string;
  name: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0 to 100 — percentage of input tokens that form a repeated prefix */
  cachedPrefixPct: number;
  /** 0 to 100 — percentage of requests that can wait up to 24 hours */
  batchablePct: number;
  /** Optional list of field names that were inferred by the AI intake parser */
  inferredFields?: string[];
}

export interface LeverStep {
  id: "downgrade" | "caching" | "batch" | "routing";
  label: string;
  savingsPerMonth: number;
  remainingSpendPerMonth: number;
  applied: boolean;
  reason: string;
}

export interface ModelComparisonOption {
  modelId: string;
  provider: ProviderId;
  providerLabel: string;
  modelName: string;
  tierLabel: ModelTierLabel;
  capabilityRank: CapabilityRank;
  monthlyCostStandard: number;
  monthlyCostWithCachingAndBatch: number;
  deltaVsCurrent: number;
  isCurrent: boolean;
  isRecommended: boolean;
  tradeoff: string;
}

export interface LineAuditResult {
  line: WorkloadLine;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routerSmallModel: ModelSpec | null;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  /** Ordered sequence of non-overlapping levers; sum(levers.savings) + optimized === current */
  levers: LeverStep[];
  /** Overlay: flat 20% Meterline committed capacity discount on post-lever spend */
  meterlineCommittedDiscountPerMonth: number;
  spendWithMeterlinePerMonth: number;
  /** One-sentence deterministic recommendation summary */
  headlineReason: string;
  /** Assumed fraction of remaining sync traffic routed to small model */
  assumedRoutingEasyShare: number;
  routingRationale: string;
  /** Top 3 eligible model options for this line */
  topThreeOptions: ModelComparisonOption[];
}

export type SavingsBand = "high" | "meaningful" | "efficient";

export interface AuditReportResult {
  lines: LineAuditResult[];
  totalCurrentMonthly: number;
  totalOptimizedMonthly: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  totalSavingsPct: number;
  leverTotals: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
  };
  meterlineCommittedDiscountMonthly: number;
  totalWithMeterlineMonthly: number;
  totalAnnualWithMeterlineSavings: number;
  savingsBand: SavingsBand;
  methodologyNote: string;
}

export interface StoredReport {
  id: string;
  createdAt: string;
  /** Stripped from public view */
  email?: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  wantsPriceAlerts?: boolean;
  wantsCall?: boolean;
  /** Safe public fields */
  workload: WorkloadLine[];
  audit: AuditReportResult;
}

export interface PublicReport {
  id: string;
  createdAt: string;
  workload: WorkloadLine[];
  audit: AuditReportResult;
}
