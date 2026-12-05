import { makeApp } from "./app";
import { revenueCat } from "./modules/billing";
import { openAiStackVision } from "./modules/gyms";
import { appleClient, supabaseAdmin } from "./modules/identity";
import { openAiMealSelector, openAiMealVision } from "./modules/nutrition";
import { supabasePhotoStorage } from "./modules/progress";
import { openAiTextScreening } from "./modules/social";
import { configureAiPricing } from "./platform/ai-usage";
import { aiPricing, loadConfig } from "./platform/config";
import { connect } from "./platform/db";
import { verifier } from "./platform/http";
import { initErrorReporting } from "./platform/observability";
import { openAiSummary } from "./platform/openai";
import { supabaseStorage } from "./platform/storage";

const env = loadConfig();
configureAiPricing(aiPricing(env));
initErrorReporting(env.SENTRY_DSN, "api", env.NODE_ENV);
const app = makeApp({
  db: connect(env.DATABASE_URL),
  verify: verifier(
    env.SUPABASE_URL,
    env.SUPABASE_JWKS_URL,
    env.SUPABASE_JWT_SECRET,
  ),
  production: env.NODE_ENV === "production",
  photoStorage: env.SUPABASE_SERVICE_ROLE_KEY
    ? supabasePhotoStorage(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
    : undefined,
  exportStorage: env.SUPABASE_SERVICE_ROLE_KEY
    ? supabaseStorage(
        env.SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        "exports",
      )
    : undefined,
  socialStorage: env.SUPABASE_SERVICE_ROLE_KEY
    ? supabaseStorage(
        env.SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        "social-media",
      )
    : undefined,
  authAdmin: env.SUPABASE_SERVICE_ROLE_KEY
    ? supabaseAdmin(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
    : undefined,
  apple:
    env.APPLE_CLIENT_ID &&
    env.APPLE_TEAM_ID &&
    env.APPLE_KEY_ID &&
    env.APPLE_PRIVATE_KEY &&
    env.APPLE_CREDENTIAL_KEY
      ? appleClient({
          clientId: env.APPLE_CLIENT_ID,
          teamId: env.APPLE_TEAM_ID,
          keyId: env.APPLE_KEY_ID,
          privateKey: env.APPLE_PRIVATE_KEY,
          encryptionKey: env.APPLE_CREDENTIAL_KEY,
        })
      : undefined,
  textScreening:
    env.OPENAI_API_KEY && env.OPENAI_MODEL_MODERATION
      ? openAiTextScreening(env.OPENAI_API_KEY, env.OPENAI_MODEL_MODERATION)
      : undefined,
  stackVision:
    env.OPENAI_API_KEY && env.OPENAI_MODEL_VISION
      ? openAiStackVision(env.OPENAI_API_KEY, env.OPENAI_MODEL_VISION)
      : undefined,
  mealSelector:
    env.OPENAI_API_KEY && env.OPENAI_MODEL_TEXT
      ? openAiMealSelector(env.OPENAI_API_KEY, env.OPENAI_MODEL_TEXT)
      : undefined,
  mealPhotoStorage: env.SUPABASE_SERVICE_ROLE_KEY
    ? supabaseStorage(
        env.SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        "meal-photos",
      )
    : undefined,
  mealVisionModel: env.OPENAI_MODEL_VISION,
  stackVisionModel: env.OPENAI_MODEL_VISION,
  mealSelectorModel: env.OPENAI_MODEL_TEXT,
  mealVision:
    env.OPENAI_API_KEY && env.OPENAI_MODEL_VISION
      ? openAiMealVision(env.OPENAI_API_KEY, env.OPENAI_MODEL_VISION)
      : undefined,
  summaryWriter:
    env.OPENAI_API_KEY && env.OPENAI_MODEL_TEXT
      ? openAiSummary(env.OPENAI_API_KEY, env.OPENAI_MODEL_TEXT)
      : undefined,
  billing: {
    enforce: env.BILLING_ENFORCE_QUOTA === "true",
    subscriber: env.REVENUECAT_SECRET_API_KEY
      ? revenueCat(env.REVENUECAT_SECRET_API_KEY)
      : undefined,
    webhookAuth: env.REVENUECAT_WEBHOOK_AUTH,
  },
  origins: env.CORS_ORIGINS.split(",")
    .map((s) => s.trim())
    .filter(Boolean),
});
app.listen(env.PORT);
console.info(JSON.stringify({ message: "Rigor API iniciada", port: env.PORT }));
