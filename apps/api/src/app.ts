import { cors } from "@elysiajs/cors";
import { openapi } from "@elysiajs/openapi";
import { exercises } from "@rigor/domain";
import { achievements } from "@rigor/domain/gamification";
import { responses } from "@rigor/domain/injury";
import { equipment, presets, regions } from "@rigor/shared-types";
import { Elysia, t } from "elysia";
import {
  assertQuota,
  type BillingOptions,
  lockRegion,
  recordEvent,
  refresh,
  requireWebhook,
  status,
} from "./modules/billing";
import { activateGym, listGyms, removeGym, saveGym } from "./modules/gyms";
import {
  type AppleClient,
  type AuthAdmin,
  deleteAccount,
  ensureUser,
  isDeleting,
  lockUser,
  markClaimed,
  storeApple,
} from "./modules/identity";
import {
  acceptReview,
  addMeal,
  barcodeLookup,
  checkShoppingItem,
  disableNutrition,
  exportNutrition,
  getMealPlan,
  getReview,
  getShoppingList,
  type MealVision,
  nutritionDay,
  recognizeMeal,
  removeMeal,
  reviewWeek,
  saveMealPlan,
  savePreferences,
} from "./modules/nutrition";
import {
  checkInInjury,
  claimProgram,
  getProgram,
  saveProgram,
} from "./modules/programming";
import {
  addPhoto,
  deletePhoto,
  deleteUserPhotos,
  deleteWeight,
  listPhotos,
  listWeights,
  type PhotoStorage,
  photoMetadata,
  saveWeight,
} from "./modules/progress";
import {
  comment,
  createGroup,
  feed,
  groupDetail,
  joinGroup,
  leaveGroup,
  listComments,
  listGroups,
  publish,
  react,
  removePost,
  report,
} from "./modules/social";
import {
  exportSessions,
  getSession,
  getWorkoutSummary,
  hasActiveSession,
  history,
  quotaUsed,
  requestWorkoutSummary,
  startSession,
  sync,
  today,
} from "./modules/training";
import { makeArchive } from "./platform/data-export";
import type { Db } from "./platform/db";
import {
  commandBody,
  literals,
  onboardingBody,
  startBody,
  uuid,
} from "./platform/dto";
import { AppError, requireRegistered, type Verify } from "./platform/http";
import type { SummaryWriter } from "./platform/openai";

const gymBody = t.Object({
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
  authAdmin,
  apple,
  photoStorage,
}: {
  db: Db;
  verify: Verify;
  production?: boolean;
  origins?: string[];
  billing?: BillingOptions;
  summaryWriter?: SummaryWriter;
  mealVision?: MealVision;
  authAdmin?: AuthAdmin;
  apple?: AppleClient;
  photoStorage?: PhotoStorage;
}) {
  const ids = new WeakMap<Request, string>();
  const limits = new Map<string, { total: number; until: number }>();
  const app = new Elysia({ serve: { maxRequestBodySize: 1_048_576 } })
    .onRequest(({ request, set }) => {
      const id = Bun.randomUUIDv7();
      ids.set(request, id);
      set.headers["x-request-id"] = id;
    })
    .onError(({ error, code, set, request }) => {
      if (error instanceof AppError) {
        set.status = error.status;
        return { error: { code: error.code, message: error.message } };
      }
      if (code === "VALIDATION" || code === "PARSE") {
        set.status = 400;
        return {
          error: {
            code: "REQUEST_INVALID",
            message: "Confira os dados enviados.",
          },
        };
      }
      if (code === "NOT_FOUND") {
        set.status = 404;
        return {
          error: { code: "NOT_FOUND", message: "Rota não encontrada." },
        };
      }
      console.error(
        JSON.stringify({
          message: "Erro interno",
          requestId: ids.get(request),
        }),
      );
      set.status = 500;
      return {
        error: {
          code: "INTERNAL",
          message: "Não deu para concluir a solicitação.",
        },
      };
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
        const event = body.event;
        await db.transaction(async (tx) => {
          if (!(await recordEvent(tx, event.id)) || event.type === "TEST")
            return;
          const targets =
            event.type === "TRANSFER"
              ? [
                  ...(event.transferred_from ?? []),
                  ...(event.transferred_to ?? []),
                ]
              : [event.app_user_id, ...(event.aliases ?? [])];
          for (const id of [...new Set(targets)].sort()) {
            if (!id || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
              continue;
            const user = await lockUser(tx, id);
            if (user && !user.isAnonymous) await refresh(tx, id, billing);
          }
        });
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
          ({ auth, params }) => {
            requireRegistered(auth);
            return nutritionDay(db, auth.userId, params.date);
          },
          { params: t.Object({ date: t.String({ format: "date" }) }) },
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
              meals: t.Integer({ minimum: 3, maximum: 6 }),
              restrictions: t.Array(t.String({ maxLength: 40 }), {
                maxItems: 8,
              }),
              styles: t.Array(t.String({ maxLength: 40 }), { maxItems: 8 }),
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
          ({ auth, params, body }) => {
            requireRegistered(auth);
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
          "/nutrition/meal-photos/analyze",
          async ({ auth, body }) => {
            requireRegistered(auth);
            const access = await status(db, auth.userId, 0, billing);
            if (!access.premium)
              throw new AppError(
                402,
                "BILLING_PREMIUM_REQUIRED",
                "Recurso Premium.",
              );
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
            return recognizeMeal(body.jpeg, mealVision);
          },
          {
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
        .get(
          "/nutrition/foods/barcode/:code",
          ({ auth, params }) => {
            requireRegistered(auth);
            return barcodeLookup(params.code);
          },
          {
            params: t.Object({ code: t.String({ pattern: "^[0-9]{8,14}$" }) }),
          },
        )
        .get("/progress/photos", ({ auth, set }) => {
          requireRegistered(auth);
          set.headers["cache-control"] = "private, no-store";
          return listPhotos(db, auth.userId, photoStorage);
        })
        .post(
          "/progress/photos",
          ({ auth, body }) => {
            requireRegistered(auth);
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
            return feed(db, auth.userId, query.cursor);
          },
          { query: t.Object({ cursor: t.Optional(uuid) }) },
        )
        .post(
          "/social/posts",
          ({ auth, body }) => {
            requireRegistered(auth);
            return publish(db, auth.userId, body);
          },
          {
            body: t.Object({
              groupId: uuid,
              body: t.String({ maxLength: 500 }),
              sessionId: t.Optional(uuid),
            }),
          },
        )
        .delete(
          "/social/posts/:id",
          ({ auth, params }) => {
            requireRegistered(auth);
            return removePost(db, auth.userId, params.id);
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
            return comment(db, auth.userId, params.id, body.body);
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
        .get("/social/groups", ({ auth }) => {
          requireRegistered(auth);
          return listGroups(db, auth.userId);
        })
        .post(
          "/social/groups",
          ({ auth, body }) => {
            requireRegistered(auth);
            return createGroup(db, auth.userId, body);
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
              target: t.Integer({ minimum: 1, maximum: 30 }),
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
        .post("/me/export", async ({ auth, set }) => {
          requireRegistered(auth);
          set.headers["cache-control"] = "no-store";
          const [
            plan,
            training,
            alimentacao,
            academias,
            grupos,
            assinatura,
            medidas,
          ] = await Promise.all([
            getProgram(db, auth.userId),
            exportSessions(db, auth.userId),
            exportNutrition(db, auth.userId),
            listGyms(db, auth.userId),
            listGroups(db, auth.userId),
            status(db, auth.userId, 0, billing),
            listWeights(db, auth.userId),
          ]);
          return makeArchive({
            conta: { id: auth.userId },
            plano: plan ?? null,
            treinos: training,
            alimentacao,
            medidas,
            fotos: await photoMetadata(db, auth.userId),
            academias: academias.items,
            grupos: grupos.items,
            assinatura,
          });
        })
        .delete("/me", ({ auth }) => {
          requireRegistered(auth);
          return deleteAccount(db, auth.userId, authAdmin, apple, (tx, id) =>
            deleteUserPhotos(tx, id, photoStorage),
          );
        })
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
            const zone = query.timeZone ?? "America/Sao_Paulo";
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
            return achievements(
              history,
              plan?.profile.days.length ?? 3,
              new Date(),
              zone,
            );
          },
          {
            query: t.Object({
              timeZone: t.Optional(t.String({ maxLength: 60 })),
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
              const result = await claimProgram(tx, anon.userId, auth.userId);
              await markClaimed(tx, anon.userId);
              return { ...result.program, profile: result.profile };
            });
          },
          {
            body: t.Object({
              anonymousAccessToken: t.String({
                minLength: 1,
                maxLength: 12000,
              }),
            }),
          },
        )
        .post(
          "/onboarding",
          ({ auth, body }) => {
            const { healthConsent, ...input } = body;
            return saveProgram(db, auth, input, healthConsent);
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
          ({ query }) => {
            const normal = (s: string) =>
              s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
            const items = exercises.filter(
              (item) =>
                (!query.q || normal(item.name).includes(normal(query.q))) &&
                (!query.muscle || normal(item.muscle) === normal(query.muscle)),
            );
            const cursor = query.cursor ?? 0;
            const limit = query.limit ?? 30;
            return {
              items: items.slice(cursor, cursor + limit),
              nextCursor:
                cursor + limit < items.length ? String(cursor + limit) : null,
            };
          },
          {
            query: t.Object({
              q: t.Optional(t.String({ maxLength: 120 })),
              muscle: t.Optional(t.String({ maxLength: 40 })),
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
          ({ auth, params }) => {
            requireRegistered(auth);
            return requestWorkoutSummary(
              db,
              auth.userId,
              params.id,
              summaryWriter,
            );
          },
          {
            params: t.Object({ id: uuid }),
            body: t.Object({ consent: t.Literal("v1") }),
          },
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
              async (tx) =>
                assertQuota(
                  tx,
                  auth.userId,
                  await quotaUsed(tx, auth.userId),
                  billing,
                ),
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
