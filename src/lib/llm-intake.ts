import { IntakeLLMResponse, IntakeLLMResponseSchema } from "./schemas";
import {
  INTAKE_MAX_OUTPUT_TOKENS,
  INTAKE_SYSTEM_PROMPT,
  INTAKE_TIMEOUT_MS,
} from "./prompts";
import { WorkloadLine } from "./types";

export type IntakeErrorCode =
  | "disabled"
  | "daily_cap_reached"
  | "rate_limited"
  | "timeout"
  | "invalid_output"
  | "provider_error";

export type IntakeResult =
  | {
      ok: true;
      workloads: WorkloadLine[];
      assumptionsSummary?: string;
      provider: string;
      model: string;
    }
  | {
      ok: false;
      code: IntakeErrorCode;
      message: string;
    };

/**
 * Extracts raw JSON from a model response, tolerating accidental markdown fences.
 */
export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? trimmed;
  return JSON.parse(candidate);
}

/**
 * Validates and converts raw untrusted LLM text into strictly typed WorkloadLine[].
 * Exported directly so unit tests can verify malformed / hallucinated model outputs.
 */
export function parseAndValidateIntakeOutput(rawText: string): {
  ok: true;
  data: IntakeLLMResponse;
  workloads: WorkloadLine[];
} | {
  ok: false;
  error: string;
} {
  let json: unknown;
  try {
    json = extractJsonFromText(rawText);
  } catch {
    return { ok: false, error: "Response was not valid JSON." };
  }

  const parsed = IntakeLLMResponseSchema.safeParse(json);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue
        ? `${firstIssue.path.join(".")}: ${firstIssue.message}`
        : "Response failed schema validation.",
    };
  }

  const workloads: WorkloadLine[] = parsed.data.workloads.map((w, idx) => ({
    id: `ai-${Date.now().toString(36)}-${idx}`,
    name: w.name,
    provider: w.provider,
    modelId: w.modelId,
    requestsPerMonth: w.requestsPerMonth,
    avgInputTokens: w.avgInputTokens,
    avgOutputTokens: w.avgOutputTokens,
    taskType: w.taskType,
    qualityRequirement: w.qualityRequirement,
    cachedPrefixPct: w.cachedPrefixPct,
    batchablePct: w.batchablePct,
    inferredFields: w.inferredFields,
  }));

  return { ok: true, data: parsed.data, workloads };
}

function resolveConfiguredProvider(): {
  provider: "openai" | "anthropic" | "gemini";
  apiKey: string;
  model: string;
} | null {
  if (process.env.LLM_ENABLED?.toLowerCase() === "false") {
    return null;
  }

  const preferred = (process.env.LLM_PROVIDER || "openai").toLowerCase();
  const candidates: ("openai" | "anthropic" | "gemini")[] = [
    preferred === "anthropic" || preferred === "gemini" ? preferred : "openai",
    "openai",
    "anthropic",
    "gemini",
  ];

  for (const p of candidates) {
    if (p === "openai" && process.env.OPENAI_API_KEY?.trim()) {
      return {
        provider: "openai",
        apiKey: process.env.OPENAI_API_KEY.trim(),
        model: process.env.OPENAI_INTAKE_MODEL?.trim() || "gpt-6-luna",
      };
    }
    if (p === "anthropic" && process.env.ANTHROPIC_API_KEY?.trim()) {
      return {
        provider: "anthropic",
        apiKey: process.env.ANTHROPIC_API_KEY.trim(),
        model: process.env.ANTHROPIC_INTAKE_MODEL?.trim() || "claude-haiku-5-5",
      };
    }
    if (p === "gemini" && process.env.GEMINI_API_KEY?.trim()) {
      return {
        provider: "gemini",
        apiKey: process.env.GEMINI_API_KEY.trim(),
        model: process.env.GEMINI_INTAKE_MODEL?.trim() || "gemini-3.5-flash-lite",
      };
    }
  }
  return null;
}

export function isLlmIntakeConfigured(): boolean {
  return resolveConfiguredProvider() !== null;
}

async function callOpenAI(
  apiKey: string,
  model: string,
  userDescription: string,
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: INTAKE_MAX_OUTPUT_TOKENS,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `Extract the LLM workload JSON from this description:\n\n"""${userDescription}"""`,
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content ?? "";
}

async function callAnthropic(
  apiKey: string,
  model: string,
  userDescription: string,
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal,
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: INTAKE_MAX_OUTPUT_TOKENS,
      temperature: 0,
      system: INTAKE_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Extract the LLM workload JSON from this description:\n\n"""${userDescription}"""`,
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Anthropic HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    content?: { type?: string; text?: string }[];
  };
  return data.content?.find((b) => b.type === "text")?.text ?? "";
}

async function callGemini(
  apiKey: string,
  model: string,
  userDescription: string,
  signal: AbortSignal,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: INTAKE_SYSTEM_PROMPT }] },
      generationConfig: {
        temperature: 0,
        maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
        responseMimeType: "application/json",
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Extract the LLM workload JSON from this description:\n\n"""${userDescription}"""`,
            },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

export async function runPlainEnglishIntake(
  description: string,
): Promise<IntakeResult> {
  const cfg = resolveConfiguredProvider();
  if (!cfg) {
    return {
      ok: false,
      code: "disabled",
      message:
        "AI intake is currently turned off or unconfigured. Please fill in your workload manually below — the cost engine works 100% deterministically without AI.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), INTAKE_TIMEOUT_MS);

  try {
    let rawText = "";
    if (cfg.provider === "openai") {
      rawText = await callOpenAI(cfg.apiKey, cfg.model, description, controller.signal);
    } else if (cfg.provider === "anthropic") {
      rawText = await callAnthropic(cfg.apiKey, cfg.model, description, controller.signal);
    } else {
      rawText = await callGemini(cfg.apiKey, cfg.model, description, controller.signal);
    }

    const validated = parseAndValidateIntakeOutput(rawText);
    if (!validated.ok) {
      return {
        ok: false,
        code: "invalid_output",
        message:
          "The AI parser returned data that failed validation. Please review and enter your workload manually below.",
      };
    }

    return {
      ok: true,
      workloads: validated.workloads,
      assumptionsSummary: validated.data.assumptionsSummary,
      provider: cfg.provider,
      model: cfg.model,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
    if (isAbort) {
      return {
        ok: false,
        code: "timeout",
        message:
          "The AI intake request timed out after 10 seconds. Please use the manual form below.",
      };
    }
    console.error("[llm-intake] Provider error:", err);
    return {
      ok: false,
      code: "provider_error",
      message:
        "Could not reach the AI intake service right now. Please enter your workload manually below.",
    };
  } finally {
    clearTimeout(timer);
  }
}
