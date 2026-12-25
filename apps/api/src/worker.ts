import { lt } from "drizzle-orm";
import { exportJobs } from "./account-export";
import { eventHandlers } from "./events";
import { billingJobs, revenueCat } from "./modules/billing";
import { notificationJobs, supabaseEmailLookup } from "./modules/identity";
import {
  mealPhotoJobs,
  mealPlanJobs,
  nutritionReviewJobs,
  openAiMealVision,
} from "./modules/nutrition";
import {
  purgeIncompletePhotos,
  supabasePhotoStorage,
} from "./modules/progress";
import { expireInactiveSessions, summaryJobs } from "./modules/training";
import { configureAiPricing } from "./platform/ai-usage";
import { aiPricing, loadConfig } from "./platform/config";
import { connect } from "./platform/db";
import { resendMailer } from "./platform/email";
import { createLogger } from "./platform/logger";
import { initErrorReporting, reportError } from "./platform/observability";
import { openAiSummary } from "./platform/openai";
import { expoPush } from "./platform/push";
import { supabaseStorage } from "./platform/storage";
import { dispatchEvent, runJob } from "./platform/work";
import { idempotencyKeys } from "./platform/work-schema";
import { recapJobs } from "./recap-jobs";
import { scheduleReminders } from "./reminders";

const env = loadConfig();
configureAiPricing(aiPricing(env));
initErrorReporting(env.SENTRY_DSN, "worker", env.NODE_ENV);
const db = connect(env.DATABASE_URL);
const billingSubscriber = env.REVENUECAT_SECRET_API_KEY
  ? revenueCat(env.REVENUECAT_SECRET_API_KEY, fetch, env.REVENUECAT_ENTITLEMENT)
  : undefined;
const billingHandlers = billingJobs({ subscriber: billingSubscriber });
const exportArchives = env.SUPABASE_SERVICE_ROLE_KEY
  ? supabaseStorage(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, "exports")
  : undefined;
const exportPhotos = env.SUPABASE_SERVICE_ROLE_KEY
  ? supabaseStorage(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      "progress-photos",
    )
  : undefined;
const handlers = new Map([
  ...exportJobs(
    exportArchives,
    exportPhotos,
    env.RESEND_API_KEY && env.EMAIL_FROM && env.SUPABASE_SERVICE_ROLE_KEY
      ? {
          mailer: resendMailer(env.RESEND_API_KEY, env.EMAIL_FROM),
          email: supabaseEmailLookup(
            env.SUPABASE_URL,
            env.SUPABASE_SERVICE_ROLE_KEY,
          ),
        }
      : undefined,
  ),
  ...billingHandlers,
  ...recapJobs(),
  ...nutritionReviewJobs(),
  ...mealPlanJobs(),
  ...mealPhotoJobs(
    env.SUPABASE_SERVICE_ROLE_KEY
      ? supabaseStorage(
          env.SUPABASE_URL,
          env.SUPABASE_SERVICE_ROLE_KEY,
          "meal-photos",
        )
      : undefined,
    env.OPENAI_API_KEY && env.OPENAI_MODEL_VISION
      ? openAiMealVision(env.OPENAI_API_KEY, env.OPENAI_MODEL_VISION)
      : undefined,
    env.OPENAI_MODEL_VISION,
  ),
  ...notificationJobs(
    env.PUSH_ENABLED === "true" ? expoPush(env.EXPO_ACCESS_TOKEN) : undefined,
  ),
  ...summaryJobs(
    env.OPENAI_API_KEY && env.OPENAI_MODEL_TEXT
      ? openAiSummary(env.OPENAI_API_KEY, env.OPENAI_MODEL_TEXT)
      : undefined,
    env.OPENAI_MODEL_TEXT,
  ),
]);
const photoStorage = env.SUPABASE_SERVICE_ROLE_KEY
  ? supabasePhotoStorage(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
  : undefined;
const log = createLogger("Worker");
let stopped = false;
let nextCleanup = 0;
let nextTrainingSweep = 0;
let reminderHour = -1;
const events = eventHandlers();
const stop = (signal: string) => () => {
  log.log(`${signal} recebido, encerrando após a tarefa atual`);
  stopped = true;
};
process.once("SIGINT", stop("SIGINT"));
process.once("SIGTERM", stop("SIGTERM"));
for (const [name, active] of Object.entries({
  "Push (Expo)": env.PUSH_ENABLED === "true" && Boolean(env.EXPO_ACCESS_TOKEN),
  "OpenAI texto": Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL_TEXT),
  "OpenAI visão": Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL_VISION),
  "Storage (exportação e fotos)": Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
  "E-mail (Resend)": Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
  RevenueCat: Boolean(env.REVENUECAT_SECRET_API_KEY),
  Sentry: Boolean(env.SENTRY_DSN),
}))
  (active ? log.log : log.warn)(`${name}: ${active ? "ativo" : "desligado"}`);
log.log(
  `Worker iniciado: ${handlers.size} tipos de job, ${events.size} tipos de evento`,
);
log.debug(`Jobs: ${[...handlers.keys()].sort().join(", ")}`);
log.debug(`Eventos: ${[...events.keys()].sort().join(", ")}`);
try {
  while (!stopped) {
    try {
      const now = Date.now();
      if (now >= nextCleanup) {
        await db
          .delete(idempotencyKeys)
          .where(
            lt(idempotencyKeys.createdAt, new Date(now - 48 * 60 * 60 * 1000)),
          );
        nextCleanup = now + 30 * 60 * 1000;
        if (photoStorage)
          await purgeIncompletePhotos(db, photoStorage, new Date(now)).catch(
            (error) => reportError(error, { task: "progress_photo_cleanup" }),
          );
      }
      if (now >= nextTrainingSweep) {
        const processed = await expireInactiveSessions(db, now);
        if (processed) log.log(`${processed} treinos abandonados encerrados`);
        nextTrainingSweep = now + (processed >= 100 ? 1000 : 30 * 60 * 1000);
      }
      const hour = Math.floor(now / 3_600_000);
      if (hour !== reminderHour) {
        reminderHour = hour;
        log.debug("Agendando lembretes da hora");
        await scheduleReminders(db, new Date(now)).catch((error) =>
          reportError(error, { task: "reminder_schedule" }),
        );
      }
      const event = await dispatchEvent(db, events);
      const job = await runJob(db, handlers);
      if (!event && !job) await Bun.sleep(1000);
    } catch (error) {
      reportError(error, { task: "worker_poll" });
      await Bun.sleep(5000);
    }
  }
} finally {
  await db.$client.end({ timeout: 5 });
  log.log("Worker encerrado");
}
