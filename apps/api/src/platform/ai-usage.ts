import { AsyncLocalStorage } from "node:async_hooks";
import { and, count, eq, gte, sql } from "drizzle-orm";
import type { Db, Tx } from "./db";
import { reportEvent } from "./observability";
import { prompts } from "./prompts";
import { aiRequests } from "./work-schema";

export type AiFeature =
  | "workout_summary"
  | "meal_photo"
  | "stack_scan"
  | "meal_plan";
/** Per-user daily ceilings from docs/08-ia.md; null means bounded elsewhere. */
export const aiDailyLimits: Record<AiFeature, number | null> = {
  workout_summary: null,
  meal_photo: 20,
  stack_scan: 10,
  // One generation plus ten swaps; the app requests both through /suggest.
  meal_plan: 11,
};
type Pricing = {
  inputPerMillion?: number;
  outputPerMillion?: number;
  monthlyBudgetUsd?: number;
};
let pricing: Pricing = {};
/** Set once at startup from env; prices are USD per million tokens. */
export function configureAiPricing(value: Pricing) {
  pricing = value;
}
export function aiCost(
  usage: { input: number; output: number },
  price: Pricing = pricing,
) {
  if (
    price.inputPerMillion === undefined ||
    price.outputPerMillion === undefined
  )
    return null;
  return (
    (usage.input * price.inputPerMillion +
      usage.output * price.outputPerMillion) /
    1_000_000
  );
}
type Usage = { input: number; output: number };
const usageScope = new AsyncLocalStorage<Usage>();
/**
 * Parses an OpenAI response body and adds its token usage to the tracked call.
 * Adapters use this instead of response.json() so no call goes unaccounted.
 */
export async function openAiJson(response: Response): Promise<unknown> {
  const json: unknown = await response.json();
  const usage =
    json && typeof json === "object" && "usage" in json
      ? json.usage
      : undefined;
  const scope = usageScope.getStore();
  if (scope && usage && typeof usage === "object") {
    const read = (key: string) => {
      const value = key in usage ? (usage as Record<string, unknown>)[key] : 0;
      return typeof value === "number" && Number.isFinite(value) ? value : 0;
    };
    scope.input += read("input_tokens");
    scope.output += read("output_tokens");
  }
  return json;
}
const startOfUtcMonth = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
const startOfUtcDay = (now: Date) => {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  return start;
};

/**
 * Reserves one AI call in `ai_requests`. Call under a lock on the user row so
 * concurrent requests cannot exceed the daily ceiling. Returns null when the
 * ceiling is reached. No prompt, image or output is stored.
 */
export async function reserveAiCall(
  tx: Tx,
  userId: string,
  feature: AiFeature,
  model = "unreported",
  now = new Date(),
) {
  if (pricing.monthlyBudgetUsd !== undefined) {
    const [spent] = await tx
      .select({ total: sql<string | null>`sum(${aiRequests.costUsd})` })
      .from(aiRequests)
      .where(
        and(
          eq(aiRequests.userId, userId),
          gte(aiRequests.createdAt, startOfUtcMonth(now)),
        ),
      );
    if (Number(spent?.total ?? 0) >= pricing.monthlyBudgetUsd) {
      reportEvent("ai_budget_exhausted", { feature });
      return null;
    }
  }
  const limit = aiDailyLimits[feature];
  if (limit !== null) {
    const [used] = await tx
      .select({ total: count() })
      .from(aiRequests)
      .where(
        and(
          eq(aiRequests.userId, userId),
          eq(aiRequests.feature, feature),
          gte(aiRequests.createdAt, startOfUtcDay(now)),
        ),
      );
    if ((used?.total ?? 0) >= limit) return null;
  }
  const id = crypto.randomUUID();
  await tx.insert(aiRequests).values({
    id,
    userId,
    feature,
    model,
    promptVersion: prompts[feature].version,
    latencyMs: 0,
    status: "processing",
    createdAt: now,
  });
  return id;
}

/** Runs the provider call and records its outcome and latency. */
export async function trackAiCall<T>(
  db: Db | Tx,
  id: string,
  call: () => Promise<T>,
) {
  const started = performance.now();
  const usage: Usage = { input: 0, output: 0 };
  const finish = (status: "succeeded" | "failed", error: string | null) => {
    const cost = aiCost(usage);
    return db
      .update(aiRequests)
      .set({
        status,
        error,
        latencyMs: Math.round(performance.now() - started),
        inputTokens: usage.input,
        outputTokens: usage.output,
        costUsd: cost === null ? null : cost.toFixed(5),
      })
      .where(eq(aiRequests.id, id));
  };
  try {
    const result = await usageScope.run(usage, call);
    await finish("succeeded", null);
    return result;
  } catch (error) {
    await finish("failed", "AI_UNAVAILABLE");
    throw error;
  }
}
