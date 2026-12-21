/**
 * Abuse protection: per-IP sliding-window rate limiting + hard daily LLM spend cap.
 *
 * Uses Upstash Redis REST API in production when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are provided. Falls back to an in-memory Map in
 * local dev or single-instance deployments (documented in ARCHITECTURE.md).
 */

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

interface BudgetResult {
  allowed: boolean;
  spentTodayUsd: number;
  capUsd: number;
  dayKey: string;
}

const memoryBuckets = new Map<string, { count: number; resetAtMs: number }>();
const memoryDailySpend = new Map<string, number>();

function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function upstashPipeline(commands: (string | number)[][]): Promise<unknown[] | null> {
  const cfg = getUpstashConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis error: ${res.status}`);
  }
  const data = (await res.json()) as { result: unknown }[];
  return data.map((row) => row.result);
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export async function checkRateLimit(
  namespace: string,
  identifier: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowKey = Math.floor(now / (windowSeconds * 1000));
  const resetAtMs = (windowKey + 1) * windowSeconds * 1000;
  const key = `rm:rl:${namespace}:${identifier}:${windowKey}`;

  if (getUpstashConfig()) {
    try {
      const results = await upstashPipeline([
        ["INCR", key],
        ["EXPIRE", key, windowSeconds + 5],
      ]);
      const count = Number(results?.[0] ?? 1);
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetAtMs,
      };
    } catch (err) {
      console.error("[rate-limit] Upstash fallback to memory:", err);
    }
  }

  // Prune expired entries opportunistically so memory stays bounded.
  if (memoryBuckets.size > 5000) {
    for (const [k, v] of memoryBuckets.entries()) {
      if (v.resetAtMs <= now) memoryBuckets.delete(k);
    }
  }

  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAtMs <= now) {
    memoryBuckets.set(key, { count: 1, resetAtMs });
    return { allowed: true, remaining: maxRequests - 1, resetAtMs };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= maxRequests,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAtMs: existing.resetAtMs,
  };
}

/**
 * Hard ceiling enforced in code regardless of misconfigured env vars:
 * never allow more than $5.00/day on the LLM intake key.
 */
export function getDailySpendCapUsd(): number {
  const raw = Number(process.env.LLM_DAILY_SPEND_CAP_USD ?? "4.00");
  if (!Number.isFinite(raw) || raw <= 0) return 4.0;
  return Math.min(raw, 5.0);
}

/**
 * Atomically checks and reserves `costUsd` against the UTC daily LLM spend budget.
 * Returns `allowed: false` immediately when the cap would be exceeded.
 */
export async function reserveDailyLlmBudget(costUsd: number): Promise<BudgetResult> {
  const capUsd = getDailySpendCapUsd();
  const dayKey = getUtcDayKey();
  const key = `rm:budget:${dayKey}`;
  const costMicros = Math.ceil(costUsd * 1_000_000);
  const capMicros = Math.floor(capUsd * 1_000_000);

  if (getUpstashConfig()) {
    try {
      const results = await upstashPipeline([
        ["INCRBY", key, costMicros],
        ["EXPIRE", key, 60 * 60 * 36],
      ]);
      const newTotalMicros = Number(results?.[0] ?? costMicros);
      if (newTotalMicros > capMicros) {
        // Revert failed reservation so spentToday stays accurate.
        await upstashPipeline([["INCRBY", key, -costMicros]]);
        return {
          allowed: false,
          spentTodayUsd: (newTotalMicros - costMicros) / 1_000_000,
          capUsd,
          dayKey,
        };
      }
      return {
        allowed: true,
        spentTodayUsd: newTotalMicros / 1_000_000,
        capUsd,
        dayKey,
      };
    } catch (err) {
      console.error("[budget] Upstash fallback to memory:", err);
    }
  }

  const current = memoryDailySpend.get(dayKey) ?? 0;
  if (current + costUsd > capUsd) {
    return {
      allowed: false,
      spentTodayUsd: current,
      capUsd,
      dayKey,
    };
  }
  const updated = current + costUsd;
  memoryDailySpend.set(dayKey, updated);
  return {
    allowed: true,
    spentTodayUsd: updated,
    capUsd,
    dayKey,
  };
}

/** Test-only helper to clear in-memory state cleanly between unit tests. */
export function __resetRateLimitMemoryForTests(): void {
  memoryBuckets.clear();
  memoryDailySpend.clear();
}
