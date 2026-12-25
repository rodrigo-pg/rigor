import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  APPLE_CLIENT_ID: z.string().min(1).optional(),
  APPLE_TEAM_ID: z.string().min(1).optional(),
  APPLE_KEY_ID: z.string().min(1).optional(),
  APPLE_PRIVATE_KEY: z.string().min(1).optional(),
  APPLE_CREDENTIAL_KEY: z.string().min(1).optional(),
  SUPABASE_JWKS_URL: z.url().optional(),
  SUPABASE_JWT_SECRET: z.string().min(32).optional(),
  CORS_ORIGINS: z.string().default(""),
  BILLING_ENFORCE_QUOTA: z.enum(["true", "false"]).default("false"),
  REVENUECAT_SECRET_API_KEY: z.string().min(1).optional(),
  REVENUECAT_WEBHOOK_AUTH: z.string().min(16).optional(),
  REVENUECAT_ENTITLEMENT: z.string().min(1).max(60).default("premium"),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL_TEXT: z.string().min(1).optional(),
  OPENAI_MODEL_VISION: z.string().min(1).optional(),
  OPENAI_MODEL_MODERATION: z.string().min(1).optional(),
  AI_PRICE_INPUT_USD_PER_MTOK: z.coerce.number().nonnegative().optional(),
  AI_PRICE_OUTPUT_USD_PER_MTOK: z.coerce.number().nonnegative().optional(),
  AI_MONTHLY_BUDGET_USD_PER_USER: z.coerce.number().positive().optional(),
  SENTRY_DSN: z.url().optional(),
  PUSH_ENABLED: z.enum(["true", "false"]).default("false"),
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).optional(),
});
export function loadConfig() {
  const result = schema.safeParse(process.env);
  if (!result.success)
    throw new Error(
      `Configuração inválida: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  return result.data;
}
export function migrationUrl() {
  return z
    .url()
    .parse(process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL);
}
/** Applies AI prices and budget from env (USD per million tokens). */
export function aiPricing(env: ReturnType<typeof loadConfig>) {
  return {
    inputPerMillion: env.AI_PRICE_INPUT_USD_PER_MTOK,
    outputPerMillion: env.AI_PRICE_OUTPUT_USD_PER_MTOK,
    monthlyBudgetUsd: env.AI_MONTHLY_BUDGET_USD_PER_USER,
  };
}
