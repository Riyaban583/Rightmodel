import { z } from "zod";
import { MODEL_BY_ID } from "./models";

export const ProviderIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
]);

export const TaskTypeSchema = z.enum([
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
]);

export const QualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest",
]);

export const WorkloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1, "Give this workload a short name").max(80),
  provider: ProviderIdSchema,
  modelId: z.string().refine((id) => Boolean(MODEL_BY_ID[id]), {
    message: "Unknown model ID",
  }),
  requestsPerMonth: z.number().finite().min(100).max(500_000_000),
  avgInputTokens: z.number().finite().min(10).max(500_000),
  avgOutputTokens: z.number().finite().min(5).max(100_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  cachedPrefixPct: z.number().finite().min(0).max(95),
  batchablePct: z.number().finite().min(0).max(100),
  inferredFields: z.array(z.string()).optional(),
});

export const WorkloadArraySchema = z.array(WorkloadLineSchema).min(1).max(12);

/**
 * Schema specifically for validating untrusted LLM JSON output
 * during Plain-English Intake. Every field is strictly bounded.
 */
export const IntakeLLMResponseSchema = z.object({
  workloads: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        provider: ProviderIdSchema,
        modelId: z.string().refine((id) => Boolean(MODEL_BY_ID[id]), {
          message: "Model ID must exist in the supported catalog",
        }),
        requestsPerMonth: z.number().int().min(100).max(100_000_000),
        avgInputTokens: z.number().int().min(50).max(200_000),
        avgOutputTokens: z.number().int().min(20).max(32_000),
        taskType: TaskTypeSchema,
        qualityRequirement: QualityRequirementSchema,
        cachedPrefixPct: z.number().min(0).max(95),
        batchablePct: z.number().min(0).max(100),
        inferredFields: z.array(
          z.enum([
            "provider",
            "modelId",
            "requestsPerMonth",
            "avgInputTokens",
            "avgOutputTokens",
            "taskType",
            "qualityRequirement",
            "cachedPrefixPct",
            "batchablePct",
          ]),
        ),
      }),
    )
    .min(1)
    .max(6),
  assumptionsSummary: z.string().max(400).optional(),
});

export type IntakeLLMResponse = z.infer<typeof IntakeLLMResponseSchema>;

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(12, "Please describe your workload in at least a short sentence.")
    .max(2000, "Description must be 2,000 characters or fewer."),
});

export const SaveReportRequestSchema = z.object({
  workload: WorkloadArraySchema,
  email: z.string().trim().email("Enter a valid work or personal email").max(160).optional(),
  companyName: z.string().trim().max(120).optional(),
  role: z.string().trim().max(120).optional(),
  monthlySpendBand: z
    .enum(["under_500", "500_2k", "2k_10k", "10k_50k", "50k_plus"])
    .optional(),
  wantsPriceAlerts: z.boolean().optional(),
  wantsCall: z.boolean().optional(),
  /** Share-only save skips lead fields and creates a public permalink immediately */
  shareOnly: z.boolean().optional(),
});
