import { NextRequest, NextResponse } from "next/server";
import { isLlmIntakeConfigured, runPlainEnglishIntake } from "@/lib/llm-intake";
import { INTAKE_RESERVED_COST_USD } from "@/lib/prompts";
import {
  checkRateLimit,
  getClientIp,
  reserveDailyLlmBudget,
} from "@/lib/rate-limit";
import { IntakeRequestSchema } from "@/lib/schemas";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    enabled: isLlmIntakeConfigured(),
  });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);

  // 1. Per-IP sliding window limit: 8 intake requests per 60 seconds
  const rl = await checkRateLimit("intake", ip, 8, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message:
          "Too many AI intake requests from your network. Wait a minute or fill in the manual form below.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, Math.ceil((rl.resetAtMs - Date.now()) / 1000))),
        },
      },
    );
  }

  // 2. Validate payload length & shape before touching the LLM key
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "invalid_output", message: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = IntakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_output",
        message: parsed.error.issues[0]?.message ?? "Please check your description length.",
      },
      { status: 400 },
    );
  }

  // 3. Check if AI intake is enabled before reserving daily spend
  if (!isLlmIntakeConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "disabled",
        message:
          "AI intake is turned off on this deployment. Please fill in your workload manually below — cost math runs 100% deterministically.",
      },
      { status: 503 },
    );
  }

  // 4. Hard daily spend cap check (atomic reservation before external API call)
  const budget = await reserveDailyLlmBudget(INTAKE_RESERVED_COST_USD);
  if (!budget.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "daily_cap_reached",
        message: `Today's AI intake safety budget ($${budget.capUsd.toFixed(2)}/day) has been reached. Please use the manual form below — it works without limits.`,
      },
      { status: 429 },
    );
  }

  // 5. Execute bounded LLM call with strict Zod output validation
  const result = await runPlainEnglishIntake(parsed.data.description);
  if (!result.ok) {
    const status =
      result.code === "timeout"
        ? 504
        : result.code === "disabled"
          ? 503
          : 502;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 200 });
}
