import { cors } from "@elysiajs/cors";
import { openapi } from "@elysiajs/openapi";
import { exercises, placeEquipment } from "@rigor/domain";
import { activityTypes } from "@rigor/domain/activities";
import { muscleGroups, searchExercises } from "@rigor/domain/catalog";
import { creatorPlans } from "@rigor/domain/creator-plans";
import { responses } from "@rigor/domain/injury";
import { methodologyStudies } from "@rigor/domain/methodology";
import { progressOverview } from "@rigor/domain/muscle-volume";
import { defaultRecapZone, monthlyRecap } from "@rigor/domain/recap";
import { trainingRecords } from "@rigor/domain/records";
import {
  type CatalogId,
  supplementCatalog,
  supplementUnits,
} from "@rigor/domain/supplements";
import { waterLogLimits } from "@rigor/domain/water";
import {
  cardioTypes,
  equipment,
  modalities,
  presets,
  regions,
} from "@rigor/shared-types";
import { Elysia, t } from "elysia";
import {
  assertQuota,
  type BillingOptions,
  lockRegion,
  queueWebhook,
  refresh,
  requireWebhook,
  status,
} from "./modules/billing";
import { gamificationSummary, useProtection } from "./modules/gamification";
import {
  activateGym,
  activeGymId,
  activeGymName,
  adoptProfileGym,
  assertStackPhoto,
  gymKit,
  listGyms,
  nearbyGym,
  ownsGym,
  readStack,
  removeGym,
  type StackVision,
  saveGym,
  setGymLocation,
} from "./modules/gyms";
import {
  type AppleClient,
  type AuthAdmin,
  consentPurposes,
  deleteAccount,
  ensureUser,
  getExport,
  hasConsent,
  isDeleting,
  listConsents,
  lockUser,
  markClaimed,
  recordConsent,
  registerDevice,
  removeDevice,
  requestExport,
  scheduleExportDeletion,
  storeApple,
  transferConsents,
} from "./modules/identity";
import {
  acceptReview,
  addMeal,
  addSupplement,
  addWater,
  analyzeMealPhoto,
  barcodeLookup,
  checkShoppingItem,
  deleteSupplements,
  deleteWater,
  disableNutrition,
  getMealPhoto,
  getMealPlan,
  getReview,
  getShoppingList,
  type MealSelector,
  type MealVision,
  markSupplement,
  nutritionDay,
  queueMealPhoto,
  removeMeal,
  removeSupplement,
  removeWater,
  reserveMealPhoto,
  retryMealPhoto,
  reviewWeek,
  saveMealPlan,
  savePreferences,
  scheduleMealPhotoDeletion,
  searchFoods,
  setWaterReminder,
  suggestMealPlan,
  supplementDay,
  updateSupplement,
  waterDay,
} from "./modules/nutrition";
import {
  checkInInjury,
  claimProgram,
  getProgram,
  revokeHealthData,
  saveProgram,
  startCreatorPlan,
  updateRoutine,
} from "./modules/programming";
import {
  addPhoto,
  deletePhoto,
  deleteUserPhotos,
  deleteWeight,
  listPhotos,
  listWeights,
  type PhotoStorage,
  readRecap,
  saveWeight,
} from "./modules/progress";
import {
  blockAuthor,
  comment,
  createGroup,
  deleteUserPostMedia,
  feed,
  findProfile,
  follow,
  groupDetail,
  handlePattern,
  joinGroup,
  joinSuggestedGroup,
  leaveGroup,
  listBlocks,
  listComments,
  listGroups,
  moderationQueue,
  myProfile,
  publish,
  react,
  removePost,
  report,
  reviewReports,
  saveProfile,
  suggestedGroups,
  type TextScreening,
  unblock,
} from "./modules/social";
import {
  addActivity,
  exportSessions,
  getSession,
  getWorkoutSummary,
  hasActiveSession,
  history,
  listActivities,
  quotaUsed,
  removeActivity,
  requestWorkoutSummary,
  startSession,
  sync,
  today,
} from "./modules/training";
import { reserveAiCall, trackAiCall } from "./platform/ai-usage";
import type { Db } from "./platform/db";
import {
  commandBody,
  focusBody,
  literals,
  onboardingBody,
  startBody,
  uuid,
} from "./platform/dto";
import {
  type ErrorCode,
  errorCopy,
  preferredLanguage,
} from "./platform/error-copy";
import { AppError, requireRegistered, type Verify } from "./platform/http";
import { logRequest, reportError } from "./platform/observability";
import type { SummaryWriter } from "./platform/openai";

const stackNumbers = t.Optional(
  t.Array(t.Number({ exclusiveMinimum: 0, maximum: 1000 }), { maxItems: 80 }),
);
const coordinates = t.Object({
  lat: t.Number({ minimum: -90, maximum: 90 }),
  lng: t.Number({ minimum: -180, maximum: 180 }),
});
const gymBody = t.Object({
  stacks: t.Optional(
    t.Object(
      {
        pulldown: stackNumbers,
        cable: stackNumbers,
        leg_curl: stackNumbers,
        leg_extension: stackNumbers,
      },
      { additionalProperties: false },
    ),
  ),
  name: t.String({ minLength: 2, maxLength: 80 }),
  preset: t.Union([
    t.Literal(presets[0]),
    t.Literal(presets[1]),
    t.Literal(presets[2]),
  ]),
  equipment: t.Array(literals(equipment), {
    maxItems: equipment.length,
    uniqueItems: true,
  }),
  plates: t.Array(t.Number({ minimum: 1.25, maximum: 25 }), {
    maxItems: 7,
    uniqueItems: true,
  }),
});

export function makeApp({
  db,
  verify,
  production = false,
  origins = [],
  billing = {},
  summaryWriter,
  mealVision,
  mealVisionModel,
  mealPhotoStorage,
  mealSelector,
  mealSelectorModel,
  stackVision,
  stackVisionModel,
  textScreening,
  authAdmin,
  apple,
  photoStorage,
  socialStorage,
  exportStorage,
}: {
  db: Db;
  verify: Verify;
  production?: boolean;
  origins?: string[];
  billing?: BillingOptions;
  summaryWriter?: SummaryWriter;
  mealVision?: MealVision;
  mealVisionModel?: string;
  mealPhotoStorage?: import("./platform/storage").SignedObjectStorage;
  mealSelector?: MealSelector;
  mealSelectorModel?: string;
  stackVisionModel?: string;
  stackVision?: StackVision;
  textScreening?: TextScreening;
  authAdmin?: AuthAdmin;
  apple?: AppleClient;
  photoStorage?: PhotoStorage;
  socialStorage?: PhotoStorage;
  exportStorage?: PhotoStorage;
}) {
  const ids = new WeakMap<Request, string>();
  const started = new WeakMap<Request, number>();
  const failures = new WeakMap<Request, string>();
  const users = new WeakMap<Request, string>();
  const requirePremium = async (userId: string) => {
    if (!(await status(db, userId, 0, billing)).premium)
      throw new AppError(402, "BILLING_PREMIUM_REQUIRED", "Recurso Premium.");
  };
  const limits = new Map<string, { total: number; until: number }>();
  const app = new Elysia({ serve: { maxRequestBodySize: 1_048_576 } })
    .onRequest(({ request, set }) => {
      const id = Bun.randomUUIDv7();
      ids.set(request, id);
      started.set(request, performance.now());
      set.headers["x-request-id"] = id;
    })
    // One JSON line per request (docs/11): route template, status, latency and
    // error code only. Never query strings, bodies, tokens or personal data.
    .onAfterResponse(({ request, set, route }) => {
      if (route === "/health") return;
      const begin = started.get(request);
      logRequest({
        requestId: ids.get(request),
        method: request.method,
        route: route || "unmatched",
        status: typeof set.status === "number" ? set.status : 200,
        ms:
          begin === undefined
            ? undefined
            : Math.round(performance.now() - begin),
        code: failures.get(request),
        userId: users.get(request),
      });
    })
    .onError(({ error, code, set, request }) => {
      const respond = (status: number, key: ErrorCode, fallback: string) => {
        const { language, message } = errorCopy(
          request.headers.get("accept-language"),
          key,
          fallback,
        );
        set.status = status;
        failures.set(request, key);
        set.headers["content-language"] = language;
        set.headers["cache-control"] = "no-store";
        return { error: { code: key, message } };
      };
      if (error instanceof AppError)
        return respond(error.status, error.code, error.message);
      if (code === "VALIDATION" || code === "PARSE")
        return respond(400, "REQUEST_INVALID", "Confira os dados enviados.");
      if (code === "NOT_FOUND")
        return respond(404, "NOT_FOUND", "Rota não encontrada.");
      reportError(error, { requestId: ids.get(request) });
      return respond(500, "INTERNAL", "Não deu para concluir a solicitação.");
    });
  if (origins.length)
    app.use(
      cors({
        origin: origins,
        allowedHeaders: ["Authorization", "Content-Type"],
        methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        credentials: false,
      }),
    );
  if (!production) app.use(openapi({ path: "/docs" }));
  return app
    .get("/health", () => ({ ok: true as const }))
    .post(
      "/v1/billing/webhooks/revenuecat",
      async ({ request, body }) => {
        requireWebhook(
          request.headers.get("authorization"),
          billing.webhookAuth,
        );
        await queueWebhook(db, body.event);
        return { ok: true as const };
      },
      {
        body: t.Object({
          event: t.Object({
            id: t.String({ minLength: 1, maxLength: 128 }),
            type: t.String({ maxLength: 80 }),
            app_user_id: t.Optional(t.String({ maxLength: 200 })),
            aliases: t.Optional(
              t.Array(t.String({ maxLength: 200 }), { maxItems: 20 }),
            ),
            transferred_from: t.Optional(
              t.Array(t.String({ maxLength: 200 }), { maxItems: 20 }),
            ),
            transferred_to: t.Optional(
              t.Array(t.String({ maxLength: 200 }), { maxItems: 20 }),
            ),
          }),
        }),
      },
    )
    .group("/v1", (v1) =>
      v1
        .derive(async ({ request }) => {
          const auth = await verify(request.headers.get("authorization"));
          users.set(request, auth.userId);
          const now = Date.now();
          if (limits.size >= 10_000)
            for (const [key, bucket] of limits)
              if (bucket.until <= now) limits.delete(key);
          let bucket = limits.get(auth.userId);
          if (!bucket || bucket.until <= now) {
            if (!bucket && limits.size >= 10_000)
              throw new AppError(
                429,
                "RATE_LIMIT",
                "Tente novamente em um minuto.",
              );
            bucket = { total: 0, until: now + 60_000 };
            limits.set(auth.userId, bucket);
          }
          if (++bucket.total > 120)
            throw new AppError(
              429,
              "RATE_LIMIT",
              "Tente novamente em um minuto.",
            );
          const deleting = await isDeleting(db, auth.userId);
          if (
            deleting &&
            !(
              request.method === "DELETE" &&
              new URL(request.url).pathname === "/v1/me"
            )
          )
            throw new AppError(
              403,
              "AUTH_ACCOUNT_DELETING",
              "Esta conta está em exclusão.",
            );
          if (!deleting) await ensureUser(db, auth);
          return { auth };
        })
        .get(
          "/nutrition/days/:date",
          ({ auth, params, query }) => {
            requireRegistered(auth);
            let zone: string | undefined;
            try {
              if (query.zone)
                zone = new Intl.DateTimeFormat("en", {
                  timeZone: query.zone,
                }).resolvedOptions().timeZone;
            } catch {
              throw new AppError(
                422,
                "INVALID_TIMEZONE",
                "Fuso horário inválido.",
              );
            }
            return nutritionDay(db, auth.userId, params.date, zone);
          },
          {
            params: t.Object({ date: t.String({ format: "date" }) }),
            query: t.Object({
              zone: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
            }),
          },
        )
        .post(
          "/nutrition/profile",
          ({ auth, body }) => {
            requireRegistered(auth);
            const { consent: _, ...preferences } = body;
            return savePreferences(db, auth.userId, preferences);
          },
          {
            body: t.Object({
              mode: t.Union([
                t.Literal("surplus"),
                t.Literal("maintain"),
                t.Literal("deficit"),
              ]),
              pace: t.Optional(t.Number({ minimum: 0.25, maximum: 1 })),
              meals: t.Integer({ minimum: 3, maximum: 6 }),
              restrictions: t.Array(t.String({ maxLength: 40 }), {
                maxItems: 8,
              }),
              styles: t.Array(t.String({ maxLength: 40 }), { maxItems: 8 }),
              autoMealPlan: t.Optional(t.Boolean()),
              consent: t.Literal("v1"),
            }),
          },
        )
        .get(
          "/nutrition/meal-plans/:date",
          async ({ auth, params }) => {
            requireRegistered(auth);
            return { plan: await getMealPlan(db, auth.userId, params.date) };
          },
          { params: t.Object({ date: t.String({ format: "date" }) }) },
        )
        .post(
          "/nutrition/meal-plans/:date",
          async ({ auth, params, body }) => {
            requireRegistered(auth);
            await requirePremium(auth.userId);
            return saveMealPlan(db, auth.userId, params.date, body);
          },
          {
            params: t.Object({ date: t.String({ format: "date" }) }),
            body: t.Object({
              training: t.Boolean(),
              variants: t.Array(t.Integer({ minimum: 0, maximum: 3 }), {
                maxItems: 6,
              }),
            }),
          },
        )
        .post(
          "/nutrition/meal-plans/suggest",
          async ({ auth, body }) => {
            requireRegistered(auth);
            await requirePremium(auth.userId);
            if (mealSelector)
              await recordConsent(db, auth.userId, "ai_processing", true);
            const result = await suggestMealPlan(
              db,
              auth.userId,
              body.training,
              mealSelector,
              mealSelectorModel,
            );
            return {
              training: result.plan.training,
              variants: result.plan.variants,
              source: result.source,
            };
          },
          {
            body: t.Object({ training: t.Boolean(), consent: t.Literal("v1") }),
          },
        )
        .post("/nutrition/meal-photos/upload-url", async ({ auth, set }) => {
          requireRegistered(auth);
          await requirePremium(auth.userId);
          set.headers["cache-control"] = "private, no-store";
          if (!mealVision)
            throw new AppError(
              503,
              "NUTRITION_VISION_UNAVAILABLE",
              "Leitura por foto não configurada.",
            );
          return reserveMealPhoto(db, auth.userId, mealPhotoStorage);
        })
        .get(
          "/nutrition/meal-photos/:id",
          ({ auth, params, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            return getMealPhoto(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .post(
          "/nutrition/meal-photos/:id/retry",
          async ({ auth, params, body, set }) => {
            set.headers["cache-control"] = "private, no-store";
            requireRegistered(auth);
            const access = await status(db, auth.userId, 0, billing);
            if (!access.premium)
              throw new AppError(
                402,
                "BILLING_PREMIUM_REQUIRED",
                "Recurso Premium.",
              );
            if (!mealVision || !mealPhotoStorage)
              throw new AppError(
                503,
                "NUTRITION_VISION_UNAVAILABLE",
                "Leitura por foto não configurada.",
              );
            const analysis = await retryMealPhoto(
              db,
              auth.userId,
              params.id,
              body.corrections,
              body.note,
            );
            set.status = 202;
            return analysis;
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({
              note: t.Optional(t.String({ maxLength: 200 })),
              corrections: t.Array(
                t.Object({
                  foodId: t.String({ minLength: 1, maxLength: 40 }),
                  hint: t.String({ minLength: 1, maxLength: 80 }),
                }),
                { minItems: 1, maxItems: 8 },
              ),
            }),
          },
        )
        .post(
          "/nutrition/meal-photos/analyze",
          async ({ auth, body, set }) => {
            set.headers["cache-control"] = "private, no-store";
            requireRegistered(auth);
            const access = await status(db, auth.userId, 0, billing);
            if (!access.premium)
              throw new AppError(
                402,
                "BILLING_PREMIUM_REQUIRED",
                "Recurso Premium.",
              );
            if ("storagePath" in body) {
              if (!mealVision || !mealPhotoStorage)
                throw new AppError(
                  503,
                  "NUTRITION_VISION_UNAVAILABLE",
                  "Leitura por foto não configurada.",
                );
              const analysis = await queueMealPhoto(
                db,
                auth.userId,
                body.storagePath,
                body.mealSlot,
                body.note,
              );
              set.status = 202;
              return { ...analysis, items: [] };
            }
            const nutrition = await nutritionDay(
              db,
              auth.userId,
              new Date().toISOString().slice(0, 10),
            );
            if (!nutrition.profile)
              throw new AppError(
                403,
                "NUTRITION_CONSENT_REQUIRED",
                "Configure a alimentação antes de analisar uma foto.",
              );
            return analyzeMealPhoto(
              db,
              auth.userId,
              body.jpeg,
              mealVision,
              mealVisionModel,
              true,
              body.note,
            );
          },
          {
            body: t.Union([
              t.Object({
                storagePath: t.String({ minLength: 1, maxLength: 100 }),
                mealSlot: t.String({ minLength: 1, maxLength: 40 }),
                note: t.Optional(t.String({ maxLength: 200 })),
                consent: t.Literal("v1"),
              }),
              t.Object({
                jpeg: t.String({
                  minLength: 24,
                  maxLength: 950000,
                  pattern: "^[A-Za-z0-9+/]+={0,2}$",
                }),
                note: t.Optional(t.String({ maxLength: 200 })),
                consent: t.Literal("v1"),
              }),
            ]),
          },
        )
        .get(
          "/nutrition/foods",
          ({ auth, query }) => {
            requireRegistered(auth);
            return searchFoods(db, query.q);
          },
          { query: t.Object({ q: t.String({ minLength: 2, maxLength: 80 }) }) },
        )
        .get(
          "/nutrition/foods/barcode/:code",
          ({ auth, params }) => {
            requireRegistered(auth);
            return barcodeLookup(db, params.code);
          },
          {
            params: t.Object({ code: t.String({ pattern: "^[0-9]{8,14}$" }) }),
          },
        )
        .get(
          "/progress/overview",
          async ({ auth, query, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            const zone = query.zone ?? "America/Sao_Paulo";
            try {
              new Intl.DateTimeFormat("pt-BR", { timeZone: zone });
            } catch {
              throw new AppError(
                400,
                "INVALID_TIMEZONE",
                "Fuso horário inválido.",
              );
            }
            const [plan, history] = await Promise.all([
              getProgram(db, auth.userId),
              exportSessions(db, auth.userId),
            ]);
            return progressOverview(history, plan?.program, new Date(), zone);
          },
          {
            query: t.Object({
              zone: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
            }),
          },
        )
        .get(
          "/progress/recaps/:month",
          async ({ auth, params, query, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            if (!(await status(db, auth.userId, 0, billing)).premium)
              throw new AppError(
                402,
                "BILLING_PREMIUM_REQUIRED",
                "Recurso Premium.",
              );
            const zone = query.zone ?? defaultRecapZone;
            try {
              new Intl.DateTimeFormat("pt-BR", { timeZone: zone });
            } catch {
              throw new AppError(
                400,
                "INVALID_TIMEZONE",
                "Fuso horário inválido.",
              );
            }
            const month = `${params.month.slice(0, 4)}-${params.month.slice(4)}`;
            const saved = await readRecap(db, auth.userId, month, zone);
            return {
              recap:
                saved ??
                monthlyRecap(
                  await exportSessions(db, auth.userId),
                  month,
                  zone,
                ),
            };
          },
          {
            params: t.Object({
              month: t.String({ pattern: "^[1-9][0-9]{3}(0[1-9]|1[0-2])$" }),
            }),
            query: t.Object({
              zone: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
            }),
          },
        )
        .get("/progress/photos", ({ auth, set }) => {
          requireRegistered(auth);
          set.headers["cache-control"] = "private, no-store";
          return listPhotos(db, auth.userId, photoStorage);
        })
        .post(
          "/progress/photos",
          async ({ auth, body }) => {
            requireRegistered(auth);
            await recordConsent(db, auth.userId, "progress_photos", true);
            return addPhoto(db, auth.userId, body, photoStorage);
          },
          {
            body: t.Object({
              pose: literals(["front", "side", "back"]),
              takenOn: t.String({ format: "date" }),
              jpeg: t.String({
                minLength: 8,
                maxLength: 980000,
                pattern: "^[A-Za-z0-9+/]+={0,2}$",
              }),
              consent: t.Literal("v1"),
            }),
          },
        )
        .delete(
          "/progress/photos/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return deletePhoto(db, auth.userId, params.id, photoStorage);
          },
          { params: t.Object({ id: uuid }) },
        )
        .get("/progress/weights", async ({ auth }) => {
          requireRegistered(auth);
          return { items: await listWeights(db, auth.userId) };
        })
        .put(
          "/progress/weights/:day",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return saveWeight(db, auth.userId, params.day, body.kg);
          },
          {
            params: t.Object({ day: t.String({ format: "date" }) }),
            body: t.Object({
              kg: t.Number({ minimum: 25, maximum: 400 }),
              consent: t.Literal("v1"),
            }),
          },
        )
        .delete(
          "/progress/weights/:day",
          ({ auth, params }) => {
            requireRegistered(auth);
            return deleteWeight(db, auth.userId, params.day);
          },
          { params: t.Object({ day: t.String({ format: "date" }) }) },
        )
        .get(
          "/nutrition/weekly-reviews/latest",
          async ({ auth, query }) => {
            requireRegistered(auth);
            return {
              review: await getReview(db, auth.userId, reviewWeek(query.zone)),
            };
          },
          {
            query: t.Object({
              zone: t.String({ minLength: 1, maxLength: 80 }),
            }),
          },
        )
        .post(
          "/nutrition/weekly-reviews/:id/accept",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            if (params.id !== reviewWeek(body.zone))
              throw new AppError(
                409,
                "REVIEW_EXPIRED",
                "Abra a revisão mais recente.",
              );
            return acceptReview(
              db,
              auth.userId,
              params.id,
              body.decision,
              body.expectedChange,
            );
          },
          {
            params: t.Object({ id: t.String({ format: "date" }) }),
            body: t.Object({
              zone: t.String({ minLength: 1, maxLength: 80 }),
              decision: t.Union([t.Literal("keep"), t.Literal("apply")]),
              expectedChange: t.Integer({ minimum: -100, maximum: 100 }),
            }),
          },
        )
        .get(
          "/nutrition/shopping-lists/:week",
          ({ auth, params }) => {
            requireRegistered(auth);
            return getShoppingList(db, auth.userId, params.week);
          },
          { params: t.Object({ week: t.String({ format: "date" }) }) },
        )
        .patch(
          "/nutrition/shopping-lists/:week",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return checkShoppingItem(
              db,
              auth.userId,
              params.week,
              body.food,
              body.checked,
            );
          },
          {
            params: t.Object({ week: t.String({ format: "date" }) }),
            body: t.Object({
              food: t.String({ minLength: 1, maxLength: 100 }),
              checked: t.Boolean(),
            }),
          },
        )
        .get(
          "/nutrition/water/days/:date",
          ({ auth, params }) => {
            requireRegistered(auth);
            return waterDay(db, auth.userId, params.date);
          },
          { params: t.Object({ date: t.String({ format: "date" }) }) },
        )
        .post(
          "/nutrition/water",
          async ({ auth, body }) => {
            requireRegistered(auth);
            // Water intake is health data (LGPD art. 11).
            if (!(await hasConsent(db, auth.userId, "health_data")))
              throw new AppError(
                403,
                "WATER_CONSENT_REQUIRED",
                "Autorize o uso de dados de saúde para registrar água.",
              );
            return addWater(db, auth.userId, body.id, body.date, body.ml);
          },
          {
            body: t.Object({
              id: uuid,
              date: t.String({ format: "date" }),
              ml: t.Integer({
                minimum: waterLogLimits.min,
                maximum: waterLogLimits.max,
              }),
            }),
          },
        )
        .delete(
          "/nutrition/water/logs/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removeWater(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .put(
          "/nutrition/water/reminder",
          ({ auth, body }) => {
            requireRegistered(auth);
            return setWaterReminder(db, auth.userId, body.on);
          },
          { body: t.Object({ on: t.Boolean() }) },
        )
        .get(
          "/activities",
          ({ auth, query }) => {
            requireRegistered(auth);
            return listActivities(db, auth.userId, query.from);
          },
          { query: t.Object({ from: t.String({ format: "date" }) }) },
        )
        .post(
          "/activities",
          ({ auth, body }) => {
            requireRegistered(auth);
            const { today: day, ...activity } = body;
            return addActivity(db, auth.userId, activity, day);
          },
          {
            body: t.Object({
              id: uuid,
              type: literals(activityTypes),
              date: t.String({ format: "date" }),
              today: t.String({ format: "date" }),
              minutes: t.Integer({ minimum: 1, maximum: 600 }),
              rpe: t.Integer({ minimum: 1, maximum: 10 }),
              distanceKm: t.Optional(
                t.Number({ exclusiveMinimum: 0, maximum: 300 }),
              ),
            }),
          },
        )
        .delete(
          "/activities/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removeActivity(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .get(
          "/nutrition/supplements/days/:date",
          ({ auth, params }) => {
            requireRegistered(auth);
            return supplementDay(db, auth.userId, params.date);
          },
          { params: t.Object({ date: t.String({ format: "date" }) }) },
        )
        .post(
          "/nutrition/supplements",
          async ({ auth, body }) => {
            requireRegistered(auth);
            // Supplements are health data (LGPD art. 11).
            if (!(await hasConsent(db, auth.userId, "health_data")))
              throw new AppError(
                403,
                "SUPPLEMENT_CONSENT_REQUIRED",
                "Autorize o uso de dados de saúde para registrar suplementos.",
              );
            const { date, ...item } = body;
            return addSupplement(db, auth.userId, item, date);
          },
          {
            body: t.Object({
              id: uuid,
              date: t.String({ format: "date" }),
              name: t.String({ minLength: 1, maxLength: 60, pattern: "\\S" }),
              dose: t.Number({ minimum: 0.01, maximum: 10000 }),
              unit: literals(supplementUnits),
              reminderHour: t.Optional(t.Integer({ minimum: 0, maximum: 23 })),
              catalogId: t.Optional(
                literals(
                  supplementCatalog.map((item) => item.id) as [
                    CatalogId,
                    ...CatalogId[],
                  ],
                ),
              ),
            }),
          },
        )
        .patch(
          "/nutrition/supplements/items/:id",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return updateSupplement(db, auth.userId, params.id, body);
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({
              name: t.String({ minLength: 1, maxLength: 60, pattern: "\\S" }),
              dose: t.Number({ minimum: 0.01, maximum: 10000 }),
              unit: literals(supplementUnits),
              reminderHour: t.Union([
                t.Integer({ minimum: 0, maximum: 23 }),
                t.Null(),
              ]),
            }),
          },
        )
        .delete(
          "/nutrition/supplements/items/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removeSupplement(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .put(
          "/nutrition/supplements/items/:id/days/:date",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return markSupplement(
              db,
              auth.userId,
              params.id,
              params.date,
              body.taken,
            );
          },
          {
            params: t.Object({ id: uuid, date: t.String({ format: "date" }) }),
            body: t.Object({ taken: t.Boolean() }),
          },
        )
        .delete("/nutrition/profile", ({ auth }) => {
          requireRegistered(auth);
          return disableNutrition(db, auth.userId);
        })
        .post(
          "/nutrition/meal-logs",
          ({ auth, body }) => {
            requireRegistered(auth);
            const { date, ...meal } = body;
            return addMeal(db, auth.userId, date, meal);
          },
          {
            body: t.Object({
              date: t.String({ format: "date" }),
              title: t.String({ minLength: 1, maxLength: 100, pattern: "\\S" }),
              slot: t.String({ minLength: 1, maxLength: 30 }),
              kcal: t.Number({ exclusiveMinimum: 0, maximum: 5000 }),
              protein: t.Number({ minimum: 0, maximum: 999 }),
              carbs: t.Number({ minimum: 0, maximum: 999 }),
              fat: t.Number({ minimum: 0, maximum: 999 }),
            }),
          },
        )
        .delete(
          "/nutrition/meal-logs/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removeMeal(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .get(
          "/social/feed",
          ({ auth, query }) => {
            requireRegistered(auth);
            return feed(db, auth.userId, query.cursor, socialStorage);
          },
          { query: t.Object({ cursor: t.Optional(uuid) }) },
        )
        .post(
          "/social/posts",
          ({ auth, body }) => {
            requireRegistered(auth);
            return publish(db, auth.userId, body, textScreening, socialStorage);
          },
          {
            body: t.Object({
              groupId: t.Optional(uuid),
              body: t.String({ maxLength: 500 }),
              sessionId: t.Optional(uuid),
              jpeg: t.Optional(
                t.String({
                  minLength: 8,
                  maxLength: 980000,
                  pattern: "^[A-Za-z0-9+/]+={0,2}$",
                }),
              ),
            }),
          },
        )
        .delete(
          "/social/posts/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removePost(db, auth.userId, params.id, socialStorage);
          },
          { params: t.Object({ id: uuid }) },
        )
        .get(
          "/social/posts/:id/comments",
          ({ auth, params }) => {
            requireRegistered(auth);
            return listComments(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .post(
          "/social/posts/:id/comments",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return comment(
              db,
              auth.userId,
              params.id,
              body.body,
              textScreening,
            );
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({
              body: t.String({ minLength: 1, maxLength: 280, pattern: "\\S" }),
            }),
          },
        )
        .post(
          "/social/posts/:id/reaction",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return react(db, auth.userId, params.id, body.active);
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({ active: t.Boolean() }),
          },
        )
        .post(
          "/social/posts/:id/report",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return report(db, auth.userId, params.id, body.commentId);
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({ commentId: t.Optional(uuid) }),
          },
        )
        .get(
          "/social/groups/:id/moderation",
          ({ auth, params, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            return moderationQueue(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .post(
          "/social/groups/:id/moderation",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return reviewReports(
              db,
              auth.userId,
              params.id,
              body.postId,
              body.targetId,
              body.decision,
            );
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({
              postId: uuid,
              targetId: uuid,
              decision: literals(["hide", "keep"]),
            }),
          },
        )
        .post(
          "/social/posts/:id/block-author",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return blockAuthor(db, auth.userId, params.id, body.commentId);
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({ commentId: t.Optional(uuid) }),
          },
        )
        .get("/social/profile", ({ auth }) => {
          requireRegistered(auth);
          return myProfile(db, auth.userId);
        })
        .put(
          "/social/profile",
          ({ auth, body }) => {
            requireRegistered(auth);
            return saveProfile(db, auth.userId, body);
          },
          {
            body: t.Object({
              handle: t.String({ pattern: handlePattern }),
              displayName: t.String({ minLength: 2, maxLength: 40 }),
              public: t.Boolean(),
              autoPostRecords: t.Optional(t.Boolean()),
            }),
          },
        )
        .get(
          "/social/profiles/:handle",
          ({ auth, params }) => {
            requireRegistered(auth);
            return findProfile(db, auth.userId, params.handle);
          },
          { params: t.Object({ handle: t.String({ maxLength: 20 }) }) },
        )
        .put(
          "/social/follows/:handle",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return follow(db, auth.userId, params.handle, body.active);
          },
          {
            params: t.Object({ handle: t.String({ maxLength: 20 }) }),
            body: t.Object({ active: t.Boolean() }),
          },
        )
        .get("/social/blocks", ({ auth, set }) => {
          requireRegistered(auth);
          set.headers["cache-control"] = "private, no-store";
          return listBlocks(db, auth.userId);
        })
        .delete(
          "/social/blocks/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return unblock(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .get("/social/groups", ({ auth }) => {
          requireRegistered(auth);
          return listGroups(db, auth.userId);
        })
        .post(
          "/social/groups",
          async ({ auth, body }) => {
            requireRegistered(auth);
            const { suggestToGym, ...group } = body;
            const gymName = suggestToGym
              ? ((await db.transaction((tx) =>
                  activeGymName(tx, auth.userId),
                )) ?? "")
              : undefined;
            return createGroup(db, auth.userId, { ...group, gymName });
          },
          {
            body: t.Object({
              name: t.String({
                minLength: 2,
                maxLength: 60,
                pattern: "\\S.*\\S",
              }),
              alias: t.String({
                minLength: 2,
                maxLength: 40,
                pattern: "\\S.*\\S",
              }),
              target: t.Integer({ minimum: 1, maximum: 10_000_000 }),
              metric: t.Optional(literals(["sessions", "volume_kg", "prs"])),
              suggestToGym: t.Optional(t.Boolean()),
            }),
          },
        )
        .get("/social/groups/suggested", async ({ auth, set }) => {
          requireRegistered(auth);
          set.headers["cache-control"] = "private, no-store";
          const gymName = await db.transaction((tx) =>
            activeGymName(tx, auth.userId),
          );
          return suggestedGroups(db, auth.userId, gymName);
        })
        .post(
          "/social/groups/:id/join-suggested",
          async ({ auth, params, body }) => {
            requireRegistered(auth);
            const gymName = await db.transaction((tx) =>
              activeGymName(tx, auth.userId),
            );
            return joinSuggestedGroup(
              db,
              auth.userId,
              params.id,
              body.alias,
              gymName,
            );
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({
              alias: t.String({
                minLength: 2,
                maxLength: 40,
                pattern: "\\S.*\\S",
              }),
            }),
          },
        )
        .post(
          "/social/groups/join",
          ({ auth, body }) => {
            requireRegistered(auth);
            return joinGroup(db, auth.userId, body.code, body.alias);
          },
          {
            body: t.Object({
              code: t.String({ pattern: "^[0-9a-f]{24}$" }),
              alias: t.String({
                minLength: 2,
                maxLength: 40,
                pattern: "\\S.*\\S",
              }),
            }),
          },
        )
        .get(
          "/social/groups/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return groupDetail(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .delete(
          "/social/groups/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return leaveGroup(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .post(
          "/auth/apple/credential",
          async ({ auth, request, body }) => {
            requireRegistered(auth);
            if (!authAdmin || !apple)
              throw new AppError(
                503,
                "AUTH_APPLE_UNAVAILABLE",
                "Login Apple não configurado.",
              );
            return storeApple(
              db,
              auth.userId,
              await authAdmin.appleSubject(
                request.headers.get("authorization") ?? "",
                auth.userId,
              ),
              body.authorizationCode,
              body.fullName,
              apple,
            );
          },
          {
            body: t.Object({
              authorizationCode: t.String({ minLength: 1, maxLength: 2048 }),
              fullName: t.Optional(t.String({ maxLength: 120 })),
            }),
          },
        )
        .post(
          "/me/devices",
          ({ auth, body }) => {
            requireRegistered(auth);
            return registerDevice(db, auth.userId, body);
          },
          {
            body: t.Object({
              token: t.String({
                pattern:
                  "^(Exponent|Expo)PushToken\\[[A-Za-z0-9_-]{10,200}\\]$",
              }),
              platform: literals(["ios", "android"]),
              appVersion: t.String({ minLength: 1, maxLength: 30 }),
              timeZone: t.String({ minLength: 1, maxLength: 80 }),
              locale: t.Optional(
                t.Union([t.Literal("pt-BR"), t.Literal("en"), t.Literal("es")]),
              ),
            }),
          },
        )
        .delete(
          "/me/devices/:id",
          ({ auth, params }) => removeDevice(db, auth.userId, params.id),
          { params: t.Object({ id: uuid }) },
        )
        .get("/me/consents", ({ auth, set }) => {
          set.headers["cache-control"] = "private, no-store";
          return listConsents(db, auth.userId);
        })
        .post(
          "/me/consents",
          ({ auth, body }) =>
            db.transaction(async (tx) => {
              await lockUser(tx, auth.userId);
              await recordConsent(
                tx,
                auth.userId,
                body.purpose,
                body.granted,
                body.version,
              );
              if (!body.granted && body.purpose === "health_data") {
                await revokeHealthData(tx, auth.userId);
                await deleteWater(tx, auth.userId);
                await deleteSupplements(tx, auth.userId);
              }
              if (!body.granted && body.purpose === "progress_photos")
                await deleteUserPhotos(tx, auth.userId, photoStorage);
              return listConsents(tx, auth.userId);
            }),
          {
            body: t.Object({
              purpose: literals(consentPurposes),
              granted: t.Boolean(),
              version: t.Literal("v1"),
            }),
          },
        )
        .post("/me/export", async ({ auth, set }) => {
          requireRegistered(auth);
          set.headers["cache-control"] = "no-store";
          const job = await db.transaction(async (tx) => {
            await lockUser(tx, auth.userId);
            return requestExport(tx, auth.userId);
          });
          set.status = 202;
          return job;
        })
        .get(
          "/me/exports/:id",
          async ({ auth, params, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            const row = await getExport(db, auth.userId, params.id);
            const ready =
              row.status === "ready" &&
              row.path &&
              row.expiresAt &&
              row.expiresAt.getTime() > Date.now();
            if (ready && !exportStorage)
              throw new AppError(
                503,
                "ACCOUNT_EXPORT_UNAVAILABLE",
                "A exportação está indisponível.",
              );
            return {
              id: row.id,
              status: ready
                ? "ready"
                : row.status === "ready"
                  ? "expired"
                  : row.status,
              expiresAt: row.expiresAt?.toISOString() ?? null,
              url:
                ready && exportStorage && row.path
                  ? await exportStorage.sign(row.path)
                  : null,
            };
          },
          { params: t.Object({ id: uuid }) },
        )
        .delete("/me", ({ auth }) => {
          requireRegistered(auth);
          return deleteAccount(
            db,
            auth.userId,
            authAdmin,
            apple,
            async (tx, id) => {
              await deleteUserPhotos(tx, id, photoStorage);
              await deleteUserPostMedia(tx, id, socialStorage);
              await scheduleMealPhotoDeletion(tx, id);
              await scheduleExportDeletion(tx, id);
            },
          );
        })
        .post(
          "/gyms/:id/stack-scans",
          async ({ auth, params, body, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            if (!(await ownsGym(db, auth.userId, params.id)))
              throw new AppError(
                404,
                "GYM_NOT_FOUND",
                "Academia não encontrada.",
              );
            assertStackPhoto(body.jpeg);
            if (!stackVision) return readStack(body.jpeg, stackVision);
            const reserved = await db.transaction(async (tx) => {
              await lockUser(tx, auth.userId);
              await recordConsent(tx, auth.userId, "ai_processing", true);
              return reserveAiCall(
                tx,
                auth.userId,
                "stack_scan",
                stackVisionModel,
              );
            });
            if (!reserved)
              throw new AppError(
                429,
                "GYM_SCAN_LIMIT",
                "Você atingiu o limite diário de leituras. Informe as cargas manualmente ou tente amanhã.",
              );
            return trackAiCall(db, reserved, () =>
              readStack(body.jpeg, stackVision),
            );
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({
              jpeg: t.String({
                minLength: 24,
                maxLength: 950000,
                pattern: "^[A-Za-z0-9+/]+={0,2}$",
              }),
              consent: t.Literal("v1"),
            }),
          },
        )
        .get("/gyms", ({ auth }) => {
          requireRegistered(auth);
          return listGyms(db, auth.userId);
        })
        .post(
          "/gyms",
          ({ auth, body }) => {
            requireRegistered(auth);
            return saveGym(db, auth.userId, body);
          },
          { body: gymBody },
        )
        .patch(
          "/gyms/:id",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return saveGym(db, auth.userId, body, params.id);
          },
          { params: t.Object({ id: uuid }), body: gymBody },
        )
        .post(
          "/gyms/nearby",
          ({ auth, body, set }) => {
            requireRegistered(auth);
            set.headers["cache-control"] = "private, no-store";
            return nearbyGym(db, auth.userId, body);
          },
          { body: coordinates },
        )
        .put(
          "/gyms/:id/location",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return setGymLocation(db, auth.userId, params.id, body.location);
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({ location: t.Nullable(coordinates) }),
          },
        )
        .post(
          "/gyms/:id/activate",
          ({ auth, params }) => {
            requireRegistered(auth);
            return activateGym(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .delete(
          "/gyms/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removeGym(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .get(
          "/gamification/summary",
          async ({ auth, query }) => {
            requireRegistered(auth);
            return gamificationSummary(
              db,
              auth.userId,
              query.timeZone ?? "America/Sao_Paulo",
            );
          },
          {
            query: t.Object({
              timeZone: t.Optional(t.String({ maxLength: 60 })),
            }),
          },
        )
        .post(
          "/gamification/streak-freezes/use",
          ({ auth, body }) => {
            requireRegistered(auth);
            return useProtection(db, auth.userId, body.timeZone, body.week);
          },
          {
            body: t.Object({
              timeZone: t.String({ minLength: 1, maxLength: 60 }),
              week: t.String({ format: "date" }),
            }),
          },
        )
        .get("/me", async ({ auth }) => ({
          id: auth.userId,
          isAnonymous: auth.isAnonymous,
          hasActiveProgram: Boolean(await getProgram(db, auth.userId)),
        }))
        .post(
          "/auth/claim",
          async ({ auth, body }) => {
            requireRegistered(auth);
            const anon = await verify(`Bearer ${body.anonymousAccessToken}`);
            if (
              !anon.isAnonymous ||
              anon.userId === auth.userId ||
              Date.now() / 1000 - anon.issuedAt > 86400
            )
              throw new AppError(
                403,
                "AUTH_CLAIM_INVALID",
                "Sessão anônima inválida.",
              );
            return db.transaction(async (tx) => {
              const users = new Map();
              for (const id of [anon.userId, auth.userId].sort())
                users.set(id, await lockUser(tx, id));
              const from = users.get(anon.userId);
              if (!from?.isAnonymous || from.claimed) {
                if (from?.claimed)
                  throw new AppError(
                    409,
                    "AUTH_ALREADY_CLAIMED",
                    "Esta sessão já foi vinculada.",
                  );
                throw new AppError(
                  404,
                  "AUTH_ANONYMOUS_NOT_FOUND",
                  "Sessão anônima não encontrada.",
                );
              }
              if (
                body.strategy === "use_new" &&
                (await hasActiveSession(tx, auth.userId))
              )
                throw new AppError(
                  409,
                  "TRAINING_IN_PROGRESS",
                  "Finalize o treino em andamento antes de trocar de plano.",
                );
              const result = await claimProgram(
                tx,
                anon.userId,
                auth.userId,
                body.strategy,
              );
              if (result.replaced)
                await adoptProfileGym(tx, auth.userId, result.profile);
              await markClaimed(tx, anon.userId);
              await transferConsents(tx, anon.userId, auth.userId);
              return { ...result.program, profile: result.profile };
            });
          },
          {
            body: t.Object({
              anonymousAccessToken: t.String({
                minLength: 1,
                maxLength: 12000,
              }),
              strategy: t.Optional(literals(["keep_existing", "use_new"])),
            }),
          },
        )
        .post(
          "/onboarding",
          async ({ auth, body }) => {
            const { healthConsent, ...input } = body;
            const result = await saveProgram(db, auth, input, healthConsent);
            if (healthConsent)
              await recordConsent(db, auth.userId, "health_data", true);
            return result;
          },
          { body: onboardingBody },
        )
        .post(
          "/injuries/:id/checkins",
          ({ auth, params, body }) =>
            checkInInjury(db, auth.userId, params.id, body.answer, (tx) =>
              hasActiveSession(tx, auth.userId),
            ),
          {
            params: t.Object({ id: literals(regions) }),
            body: t.Object({ answer: literals(responses) }),
          },
        )
        .get("/catalog/creator-plans", () => ({
          items: creatorPlans.map(({ days: _, ...plan }) => plan),
        }))
        .get(
          "/catalog/creator-plans/:id",
          ({ params }) => {
            const plan = creatorPlans.find((item) => item.id === params.id);
            if (!plan)
              throw new AppError(
                404,
                "CREATOR_PLAN_NOT_FOUND",
                "Plano não encontrado.",
              );
            return {
              ...plan,
              days: plan.days.map((day) => ({
                title: day.title,
                focus: day.focus,
                exercises: day.slots.map((slot) => ({
                  ...slot,
                  name:
                    exercises.find((item) => item.id === slot.exerciseId)
                      ?.name ?? slot.exerciseId,
                })),
              })),
            };
          },
          { params: t.Object({ id: t.String({ maxLength: 60 }) }) },
        )
        .post(
          "/program/from-creator-plan/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return db.transaction(async (tx) => {
              await lockUser(tx, auth.userId);
              if (!(await status(tx, auth.userId, 0, billing)).premium)
                throw new AppError(
                  402,
                  "BILLING_PREMIUM_REQUIRED",
                  "Recurso Premium.",
                );
              return startCreatorPlan(tx, auth.userId, params.id, (work) =>
                hasActiveSession(work, auth.userId),
              );
            });
          },
          { params: t.Object({ id: t.String({ maxLength: 60 }) }) },
        )
        .put(
          "/program/routine",
          ({ auth, body }) =>
            db.transaction(async (tx) => {
              await lockUser(tx, auth.userId);
              return updateRoutine(tx, auth.userId, body, (work) =>
                hasActiveSession(work, auth.userId),
              );
            }),
          {
            body: t.Object({
              modalities: t.Array(literals(modalities), {
                minItems: 1,
                maxItems: modalities.length,
                uniqueItems: true,
              }),
              priority: t.Optional(literals(modalities)),
              cardio: t.Optional(literals(cardioTypes)),
              focus: t.Optional(focusBody),
              days: t.Optional(
                t.Array(t.Integer({ minimum: 1, maximum: 7 }), {
                  minItems: 2,
                  maxItems: 7,
                  uniqueItems: true,
                }),
              ),
              durationMin: t.Optional(t.Integer({ minimum: 30, maximum: 90 })),
            }),
          },
        )
        .get("/program", async ({ auth }) => {
          const result = await getProgram(db, auth.userId);
          return {
            program: result
              ? { ...result.program, profile: result.profile }
              : null,
          };
        })
        .get(
          "/catalog/exercises",
          async ({ query, auth }) => {
            if (!query.onlyMyGym) return searchExercises(query);
            const profile = (await getProgram(db, auth.userId))?.profile;
            return profile
              ? searchExercises(query, profile)
              : { items: [], nextCursor: null };
          },
          {
            query: t.Object({
              q: t.Optional(t.String({ maxLength: 120 })),
              muscle: t.Optional(t.String({ maxLength: 40 })),
              equipment: t.Optional(literals(equipment)),
              onlyMyGym: t.Optional(t.BooleanString()),
              limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
              cursor: t.Optional(t.Numeric({ minimum: 0, maximum: 1000 })),
            }),
          },
        )
        .get(
          "/catalog/exercises/:id",
          ({ params }) => {
            const result = exercises.find((item) => item.id === params.id);
            if (!result)
              throw new AppError(
                404,
                "CATALOG_EXERCISE_NOT_FOUND",
                "Exercício não encontrado.",
              );
            return result;
          },
          { params: t.Object({ id: t.String({ maxLength: 70 }) }) },
        )
        .get("/catalog/muscles", () => ({ items: muscleGroups }))
        .get("/catalog/methodology", () => ({ items: methodologyStudies }))
        .get(
          "/catalog/methodology/:slug",
          ({ params }) => {
            const study = methodologyStudies.find(
              (item) => item.slug === params.slug,
            );
            if (!study)
              throw new AppError(
                404,
                "METHODOLOGY_NOT_FOUND",
                "Princípio não encontrado.",
              );
            return study;
          },
          { params: t.Object({ slug: t.String({ maxLength: 40 }) }) },
        )
        .get("/catalog/equipment-types", () => ({ items: equipment }))
        .get("/billing/status", async ({ auth }) => {
          requireRegistered(auth);
          return status(
            db,
            auth.userId,
            await quotaUsed(db, auth.userId),
            billing,
          );
        })
        .post(
          "/billing/region",
          ({ auth, body }) => {
            requireRegistered(auth);
            return lockRegion(db, auth.userId, body.country);
          },
          {
            body: t.Object({
              country: t.String({ minLength: 2, maxLength: 3 }),
            }),
          },
        )
        .post("/billing/sync", async ({ auth }) => {
          requireRegistered(auth);
          await refresh(db, auth.userId, billing);
          return status(
            db,
            auth.userId,
            await quotaUsed(db, auth.userId),
            billing,
          );
        })
        .get("/training/today", async ({ auth }) => {
          const scheduled = await today(db, auth.userId);
          if (auth.isAnonymous || !billing.enforce)
            return { ...scheduled, quotaWarning: null };
          const result = await status(
            db,
            auth.userId,
            await quotaUsed(db, auth.userId),
            billing,
          );
          return {
            ...scheduled,
            quotaWarning:
              !result.premium && result.freeQuota.remaining === 1
                ? { remaining: 1 as const }
                : null,
          };
        })
        .get(
          "/training/sessions/:id/summary",
          ({ auth, params }) => {
            requireRegistered(auth);
            return getWorkoutSummary(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .post(
          "/training/sessions/:id/summary",
          async ({ auth, params, set, request }) => {
            requireRegistered(auth);
            await recordConsent(db, auth.userId, "ai_processing", true);
            const result = await requestWorkoutSummary(
              db,
              auth.userId,
              params.id,
              summaryWriter,
              preferredLanguage(request.headers.get("accept-language")),
            );
            if (result.status === "processing") set.status = 202;
            return result;
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({ consent: t.Literal("v1") }),
          },
        )
        .get(
          "/training/records",
          async ({ auth, query }) => {
            requireRegistered(auth);
            return {
              items: trainingRecords(
                await exportSessions(db, auth.userId),
                query.gymId,
              ),
            };
          },
          { query: t.Object({ gymId: t.Optional(uuid) }) },
        )
        .get("/training/sessions", ({ auth }) => {
          requireRegistered(auth);
          return history(db, auth.userId);
        })
        .post(
          "/training/sessions",
          ({ auth, body }) => {
            requireRegistered(auth);
            return startSession(
              db,
              auth.userId,
              body.clientId,
              body.durationMin,
              async (tx) => {
                const access = await assertQuota(
                  tx,
                  auth.userId,
                  await quotaUsed(tx, auth.userId),
                  billing,
                );
                // "Treinar em outro lugar": a saved gym or a ready-made kit.
                const where = body.place;
                const place = !where
                  ? undefined
                  : where.kind === "gym"
                    ? await gymKit(tx, auth.userId, where.gymId).then(
                        ({ id, ...kit }) => ({
                          ...kit,
                          kind: "gym" as const,
                          gymId: id,
                        }),
                      )
                    : {
                        kind: where.kind,
                        equipment: placeEquipment[where.kind],
                      };
                return {
                  ...access,
                  gymId: await activeGymId(tx, auth.userId),
                  ...(place ? { place } : {}),
                };
              },
              body.dayIndex,
            );
          },
          { body: startBody },
        )
        .get(
          "/training/sessions/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return getSession(db, auth.userId, params.id);
          },
          { params: t.Object({ id: uuid }) },
        )
        .post(
          "/training/sessions/:id/commands",
          ({ auth, params, body }) => {
            requireRegistered(auth);
            return sync(db, auth.userId, params.id, body.commands);
          },
          { params: t.Object({ id: uuid }), body: commandBody },
        ),
    );
}
export type App = ReturnType<typeof makeApp>;
