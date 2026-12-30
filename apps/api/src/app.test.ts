import { afterAll, describe, expect, test } from "bun:test";
import {
  latestReviewWeek,
  localDate,
  offsetDate,
} from "@rigor/domain/nutrition-review";
import type { OnboardingInput } from "@rigor/shared-types";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { unzipSync } from "fflate";
import { SignJWT } from "jose";
import { exportJobs } from "./account-export";
import { makeApp } from "./app";
import { eventHandlers } from "./events";
import { billingJobs } from "./modules/billing";
import { useProtection } from "./modules/gamification";
import { notificationJobs } from "./modules/identity";
import {
  acceptReview,
  barcodeLookup,
  getReview,
  mealPhotoJobs,
  mealPlanJobs,
  nutritionReviewJobs,
  scheduleMealPlans,
  seedFoods,
  supplementReminderNeeded,
  waterReminderNeeded,
} from "./modules/nutrition";
import { readRecap } from "./modules/progress";
import { expireInactiveSessions, summaryJobs } from "./modules/training";
import {
  configureAiPricing,
  openAiJson,
  reserveAiCall,
  trackAiCall,
} from "./platform/ai-usage";
import { connect, type Db } from "./platform/db";
import { verifier } from "./platform/http";
import { configureLogger, createLogger } from "./platform/logger";
import { sessions, users } from "./platform/schema";
import { dispatchEvent, publish, runJob } from "./platform/work";
import { recapJobs } from "./recap-jobs";
import { scheduleReminders } from "./reminders";

const secret = "integration-test-only-01234567890123456789";
const issuer = "https://rigor.example/auth/v1";
const verify = verifier("https://rigor.example", undefined, secret);
const token = (sub: string, is_anonymous = false) =>
  new SignJWT({ is_anonymous })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuer(issuer)
    .setAudience("authenticated")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(new TextEncoder().encode(secret));
const browser =
  (app: ReturnType<typeof makeApp>) =>
  (
    path: string,
    auth?: string,
    body?: unknown,
    method = body ? "POST" : "GET",
    authorization?: string,
  ) =>
    app.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: {
          ...(authorization
            ? { Authorization: authorization }
            : auth
              ? { Authorization: `Bearer ${auth}` }
              : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
const profile: OnboardingInput = {
  goal: "hypertrophy",
  experience: "intermediate",
  sex: "other",
  age: 29,
  heightCm: 175,
  weightKg: 80,
  days: [1, 2, 4, 5],
  durationMin: 60,
  gymName: "Academia do bairro",
  preset: "full",
  equipment: ["barbell", "bench", "rack", "dumbbells"],
  plates: [1.25, 2.5, 5, 10, 20, 25],
  injuries: [],
  lifts: {},
};

const premiumBilling = {
  subscriber: async () => ({
    productId: "rigor_premium_annual",
    store: "app_store",
    expiresAt: null,
    lifetime: true,
    trial: false,
    willRenew: false,
    billingIssue: false,
  }),
};
test("health is public and invalid access tokens are rejected", async () => {
  const call = browser(makeApp({ db: {} as Db, verify, production: true }));
  const health = await call("/health");
  expect(health.status).toBe(200);
  expect(await health.json()).toEqual({ ok: true });
  expect(health.headers.get("x-request-id")).toBeTruthy();
  const denied = await call("/v1/me", "invalid");
  expect(denied.status).toBe(401);
  expect(await denied.json()).toMatchObject({
    error: { code: "AUTH_INVALID" },
  });
});

test("each request writes one access log line without query or token", async () => {
  const lines: string[] = [];
  let healthId = "";
  let deniedId = "";
  const capture = (line: unknown) => {
    lines.push(String(line));
  };
  const original = { log: console.log, error: console.error };
  configureLogger({ format: "json", level: "log" });
  console.log = capture;
  console.error = capture;
  try {
    const call = browser(makeApp({ db: {} as Db, verify, production: true }));
    const health = await call("/health");
    healthId = health.headers.get("x-request-id") ?? "";
    const denied = await call(
      "/v1/me?email=pessoa@example.com",
      "secret-token",
    );
    deniedId = denied.headers.get("x-request-id") ?? "";
    await Bun.sleep(20);
  } finally {
    console.log = original.log;
    console.error = original.error;
    configureLogger({ format: "pretty" });
  }
  const entries = lines
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((entry) => entry.context === "HTTP");
  expect(entries.some((entry) => entry.req === healthId)).toBe(false);
  const mine = entries.filter((entry) => entry.req === deniedId);
  expect(mine).toHaveLength(1);
  expect(mine[0]).toMatchObject({ level: "warn", code: "AUTH_INVALID" });
  expect(String(mine[0]?.message)).toMatch(/^GET \/v1\/me 401 \d+ms$/);
  expect(lines.join()).not.toContain("example.com");
  expect(lines.join()).not.toContain("secret-token");
});

test("pretty logs read like Nest.js lines", () => {
  const lines: string[] = [];
  const original = console.log;
  configureLogger({ format: "pretty", colors: false, level: "log" });
  console.log = (line: unknown) => {
    lines.push(String(line));
  };
  try {
    createLogger("HTTP").log("GET /v1/me 200 12ms", { user: "u1", req: "r1" });
    createLogger("HTTP").debug("hidden at log level");
  } finally {
    console.log = original;
  }
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatch(
    /^\[Rigor\] \d+ {2}- .+ {5}LOG \[HTTP\] GET \/v1\/me 200 12ms user=u1 req=r1 \+\d+ms$/,
  );
});

test("common API errors negotiate language without changing status or code", async () => {
  const app = makeApp({ db: {} as Db, verify, production: true });
  const cases = [
    [
      "/v1/me",
      "en-US",
      401,
      "AUTH_INVALID",
      "en",
      "Your session is invalid or has expired.",
    ],
    [
      "/v1/me",
      "fr, es-MX;q=0.9, en;q=0.5",
      401,
      "AUTH_INVALID",
      "es",
      "Tu sesión no es válida o ha caducado.",
    ],
    [
      "/v1/me",
      "fr, en;q=0",
      401,
      "AUTH_INVALID",
      "pt-BR",
      "Sessão inválida ou expirada.",
    ],
    ["/route-does-not-exist", "en", 404, "NOT_FOUND", "en", "Route not found."],
  ] as const;
  for (const [path, accept, status, code, language, message] of cases) {
    const response = await app.handle(
      new Request(`http://localhost${path}`, {
        headers: { "Accept-Language": accept, Authorization: "Bearer invalid" },
      }),
    );
    expect(response.status).toBe(status);
    expect(response.headers.get("content-language")).toBe(language);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: { code, message } });
  }
});

test("request validation returns localized messages", async () => {
  const app = makeApp({ db: {} as Db, verify, production: true });
  const response = await app.handle(
    new Request("http://localhost/v1/billing/webhooks/revenuecat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": "es",
      },
      body: "{}",
    }),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: { code: "REQUEST_INVALID", message: "Revisa los datos enviados." },
  });
});

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("Postgres: onboarding and sync", () => {
  const db = url ? connect(url) : undefined;
  afterAll(async () => {
    await db?.$client.end();
  });
  test("catalog lists the methodology studies and returns details by slug", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const signer = await token(crypto.randomUUID(), true);
    const list = await call("/v1/catalog/methodology", signer);
    expect(list.status).toBe(200);
    expect(((await list.json()) as { items: unknown[] }).items).toHaveLength(
      20,
    );
    expect(
      await (await call("/v1/catalog/methodology/volume", signer)).json(),
    ).toMatchObject({ slug: "volume", doi: "10.1080/02640414.2016.1210197" });
    expect((await call("/v1/catalog/methodology/missing", signer)).status).toBe(
      404,
    );
  });
  test("module errors are localized for authenticated requests", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const app = makeApp({ db, verify, production: true });
    const user = await token(crypto.randomUUID());
    const missing = crypto.randomUUID();
    const cases = [
      [
        "GET",
        `/v1/training/sessions/${missing}`,
        "en",
        "TRAINING_SESSION_NOT_FOUND",
        "Workout not found.",
      ],
      [
        "DELETE",
        `/v1/gyms/${missing}`,
        "es",
        "GYM_NOT_FOUND",
        "No se encontró el gimnasio.",
      ],
      [
        "GET",
        "/v1/catalog/methodology/missing-principle",
        "es",
        "METHODOLOGY_NOT_FOUND",
        "No se encontró el principio de entrenamiento.",
      ],
      [
        "DELETE",
        `/v1/nutrition/meal-logs/${missing}`,
        "en",
        "NUTRITION_MEAL_NOT_FOUND",
        "Meal not found.",
      ],
      [
        "DELETE",
        `/v1/progress/photos/${missing}`,
        "es",
        "PHOTO_NOT_FOUND",
        "No se encontró la foto.",
      ],
      [
        "GET",
        `/v1/social/groups/${missing}`,
        "en",
        "SOCIAL_GROUP_NOT_FOUND",
        "Group or invitation not found.",
      ],
    ] as const;
    for (const [method, path, locale, code, message] of cases) {
      const response = await app.handle(
        new Request(`http://localhost${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${user}`,
            "Accept-Language": locale,
          },
        }),
      );
      expect(response.status).toBe(404);
      expect(response.headers.get("content-language")).toBe(locale);
      expect(await response.json()).toEqual({ error: { code, message } });
    }
  });
  test("migrates RLS, validates consent, claims anon plan and processes commands once", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const withoutRls = await db.$client`
      SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.classid = 'pg_class'::regclass AND d.deptype = 'e')
    `;
    expect([...withoutRls]).toEqual([]);
    let callsToAi = 0;
    const languages: (string | undefined)[] = [];
    const summaryWriter = async (
      facts: {
        exerciseCount: number;
        setCount: number;
        volumeKg: number;
      },
      language?: string,
    ) => {
      callsToAi++;
      languages.push(language);
      expect(facts).toEqual({
        exerciseCount: 1,
        setCount: 1,
        volumeKg: 320,
      });
      return {
        headline: "Treino registrado",
        body: "Confira os dados da série que você registrou.",
      };
    };
    const summaryApp = makeApp({ db, verify, production: true, summaryWriter });
    const call = browser(summaryApp);
    const anon = await token(crypto.randomUUID(), true),
      owner = await token(crypto.randomUUID()),
      stranger = await token(crypto.randomUUID());
    expect(
      (await call("/v1/onboarding", anon, { ...profile, goal: "invalid" }))
        .status,
    ).toBe(400);
    const injury = { region: "Ombro", side: "right", triggers: ["overhead"] };
    expect(
      (await call("/v1/onboarding", anon, { ...profile, injuries: [injury] }))
        .status,
    ).toBe(422);
    const generated = await call("/v1/onboarding", anon, {
      ...profile,
      injuries: [injury],
      healthConsent: "v1",
    });
    expect(generated.status).toBe(200);
    expect(
      (
        await call("/v1/training/sessions", anon, {
          clientId: Bun.randomUUIDv7(),
          date: "2026-11-26",
        })
      ).status,
    ).toBe(403);
    const claimed = await call("/v1/auth/claim", owner, {
      anonymousAccessToken: anon,
    });
    expect(claimed.status).toBe(200);
    expect(await claimed.json()).toMatchObject({
      profile: { gymName: profile.gymName },
    });
    expect(
      (await call("/v1/auth/claim", stranger, { anonymousAccessToken: anon }))
        .status,
    ).toBe(409);
    const id = Bun.randomUUIDv7();
    const route = `/v1/training/sessions/${id}`;
    const started = await call("/v1/training/sessions", owner, {
      clientId: id,
      date: "2026-11-26",
    });
    expect(started.status).toBe(200);
    const session = (await started.json()) as {
      day: { exercises: { exercise: { id: string } }[] };
    };
    const exerciseId = session.day.exercises[0]?.exercise.id;
    expect(exerciseId).toBeTruthy();
    expect((await call(route, stranger)).status).toBe(404);
    const stamp = new Date().toISOString();
    const batch = {
      commands: [
        {
          clientId: Bun.randomUUIDv7(),
          occurredAt: stamp,
          type: "log_set",
          entry: { exerciseId, set: 1, loadKg: 39, reps: 7 },
        },
        {
          clientId: Bun.randomUUIDv7(),
          occurredAt: stamp,
          type: "update_set",
          entry: { exerciseId, set: 1, loadKg: 40, reps: 8 },
        },
        {
          clientId: Bun.randomUUIDv7(),
          occurredAt: stamp,
          type: "log_set",
          entry: { exerciseId, set: 2, loadKg: 40, reps: 8 },
        },
        {
          clientId: Bun.randomUUIDv7(),
          occurredAt: stamp,
          type: "delete_set",
          exerciseId,
          set: 2,
        },
        { clientId: Bun.randomUUIDv7(), occurredAt: stamp, type: "complete" },
      ],
    };
    expect((await call(`${route}/commands`, stranger, batch)).status).toBe(404);
    const synced = await call(`${route}/commands`, owner, batch);
    expect(synced.status).toBe(200);
    const data = await synced.json();
    expect(data).toMatchObject({
      id,
      completedAt: stamp,
      entries: [{ exerciseId, set: 1, loadKg: 40, reps: 8 }],
    });
    const retry = await call(`${route}/commands`, owner, batch);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(data);
    expect(
      (await call(`${route}/summary`, stranger, { consent: "v1" })).status,
    ).toBe(404);
    expect(
      (await call(`${route}/summary`, owner, { consent: "invalid" })).status,
    ).toBe(400);
    const spanish = await summaryApp.handle(
      new Request(`http://localhost${route}/summary`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${owner}`,
          "Content-Type": "application/json",
          "Accept-Language": "es-MX,es;q=0.9,en;q=0.5",
        },
        body: JSON.stringify({ consent: "v1" }),
      }),
    );
    expect(await spanish.json()).toMatchObject({ status: "processing" });
    expect(callsToAi).toBe(0);
    const summaryHandlers = summaryJobs(summaryWriter);
    while (await runJob(db, summaryHandlers)) {}
    const summaryOwner = (await verify(`Bearer ${owner}`)).userId;
    expect(
      (
        await db.$client`select status from ai_requests where user_id = ${summaryOwner} and feature = 'workout_summary'`
      ).map((row) => row.status),
    ).toEqual(["succeeded"]);
    expect(await (await call(`${route}/summary`, owner)).json()).toMatchObject({
      status: "ready",
      headline: "Treino registrado",
    });
    expect(
      await (await call(`${route}/summary`, owner, { consent: "v1" })).json(),
    ).toMatchObject({ status: "ready" });
    expect(callsToAi).toBe(1);
    expect(languages).toEqual(["es"]);
  });

  test("enforces quota without blocking Premium and authenticates/deduplicates RC webhooks", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    let storeCalls = 0;
    const secret = "Bearer revenuecat-test-only";
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        billing: {
          enforce: true,
          webhookAuth: secret,
          subscriber: async () => {
            storeCalls++;
            return {
              productId: "rigor_premium_annual",
              store: "app_store",
              expiresAt: new Date(Date.now() + 60_000),
              lifetime: false,
              trial: true,
              willRenew: true,
              billingIssue: false,
            };
          },
        },
      }),
    );
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect(
      await (await call("/v1/billing/region", owner, { country: "US" })).json(),
    ).toEqual({ country: "US" });
    expect(
      await (
        await call("/v1/billing/region", owner, { country: "BRA" })
      ).json(),
    ).toEqual({ country: "US" });
    for (let i = 0; i < 3; i++) {
      const id = Bun.randomUUIDv7();
      const start = await call("/v1/training/sessions", owner, {
        clientId: id,
        date: "2026-11-26",
      });
      expect(start.status).toBe(200);
      const session = (await start.json()) as {
        day: { exercises: { exercise: { id: string } }[] };
      };
      const occurredAt = new Date().toISOString();
      expect(
        (
          await call(`/v1/training/sessions/${id}/commands`, owner, {
            commands: [
              {
                clientId: Bun.randomUUIDv7(),
                occurredAt,
                type: "log_set",
                entry: {
                  exerciseId: session.day.exercises[0]?.exercise.id,
                  set: 1,
                  loadKg: 40,
                  reps: 8,
                },
              },
              { clientId: Bun.randomUUIDv7(), occurredAt, type: "complete" },
            ],
          })
        ).status,
      ).toBe(200);
    }
    const next = { clientId: Bun.randomUUIDv7(), date: "2026-11-26" };
    expect((await call("/v1/training/sessions", owner, next)).status).toBe(402);
    const webhook = "/v1/billing/webhooks/revenuecat";
    const event = {
      event: {
        id: crypto.randomUUID(),
        type: "INITIAL_PURCHASE",
        app_user_id: userId,
      },
    };
    expect((await call(webhook, undefined, event)).status).toBe(401);
    expect((await call(webhook, undefined, event, "POST", secret)).status).toBe(
      200,
    );
    expect((await call(webhook, undefined, event, "POST", secret)).status).toBe(
      200,
    );
    expect(storeCalls).toBe(0);
    const handler = billingJobs({
      subscriber: async (id) => {
        expect(id).toBe(userId);
        storeCalls++;
        return {
          productId: "rigor_premium_annual",
          store: "app_store",
          expiresAt: new Date(Date.now() + 60_000),
          lifetime: false,
          trial: true,
          willRenew: true,
          billingIssue: false,
        };
      },
    });
    while (await runJob(db, handler)) {}
    expect(storeCalls).toBe(1);
    expect(
      await (await call("/v1/billing/status", owner)).json(),
    ).toMatchObject({
      premium: true,
      trial: true,
      freeQuota: { remaining: 0 },
    });
    expect((await call("/v1/training/sessions", owner, next)).status).toBe(200);
  });

  test("nutrition requires consent and deletes only the owner’s records", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(
      makeApp({ db, verify, production: true, billing: premiumBilling }),
    );
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    await call("/v1/onboarding", owner, profile);
    const day = "2026-11-26";
    const meal = {
      date: day,
      title: "Arroz e feijão",
      slot: "Almoço",
      kcal: 350,
      protein: 15,
      carbs: 66,
      fat: 3,
    };
    expect((await call("/v1/nutrition/meal-logs", owner, meal)).status).toBe(
      403,
    );
    expect(
      (
        await call("/v1/nutrition/profile", owner, {
          consent: "v1",
          meals: 4,
          mode: "maintain",
          restrictions: [],
          styles: [],
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await call(`/v1/nutrition/meal-plans/${day}`, owner, {
          training: true,
          variants: [],
        })
      ).status,
    ).toBe(402);
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    const planRoute = `/v1/nutrition/meal-plans/${day}`;
    expect((await call("/v1/billing/sync", other, {}, "POST")).status).toBe(
      200,
    );
    expect(
      (await call(planRoute, other, { training: true, variants: [] })).status,
    ).toBe(403);
    expect(
      await (
        await call(planRoute, owner, { training: true, variants: [1, 1, 1, 1] })
      ).json(),
    ).toMatchObject({ training: true, variants: [1, 1, 1, 1] });
    expect(await (await call(planRoute, other)).json()).toEqual({ plan: null });
    expect(await (await call(planRoute, owner)).json()).toMatchObject({
      plan: { training: true },
    });
    const added = await call("/v1/nutrition/meal-logs", owner, meal);
    expect(added.status).toBe(200);
    const { id } = (await added.json()) as { id: string };
    expect(
      (await call(`/v1/nutrition/meal-logs/${id}`, other, undefined, "DELETE"))
        .status,
    ).toBe(404);
    expect(
      await (await call(`/v1/nutrition/days/${day}`, owner)).json(),
    ).toMatchObject({ items: [{ id, kcal: 350 }] });
    expect(
      (await call("/v1/nutrition/profile", owner, undefined, "DELETE")).status,
    ).toBe(200);
    expect(
      await (await call(`/v1/nutrition/days/${day}`, owner)).json(),
    ).toEqual({
      profile: null,
      weeklyOffset: 0,
      items: [],
      workoutCompleted: false,
    });
    expect(await (await call(planRoute, owner)).json()).toEqual({ plan: null });
  });
  test("AI calls record tokens and cost and stop at the monthly budget", async () => {
    if (!db) return;
    const database = db;
    await migrate(database, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const auth = await token(crypto.randomUUID());
    const call = browser(makeApp({ db: database, verify, production: true }));
    expect((await call("/v1/onboarding", auth, profile)).status).toBe(200);
    const { userId } = await verify(`Bearer ${auth}`);
    configureAiPricing({
      inputPerMillion: 1_000,
      outputPerMillion: 2_000,
      monthlyBudgetUsd: 0.05,
    });
    try {
      const reserve = () =>
        database.transaction((tx) =>
          reserveAiCall(tx, userId, "workout_summary", "test-model"),
        );
      const id = await reserve();
      if (!id) throw new Error("expected reservation");
      const result = await trackAiCall(database, id, async () => {
        await openAiJson(
          Response.json({ usage: { input_tokens: 20, output_tokens: 15 } }),
        );
        return "ok";
      });
      expect(result).toBe("ok");
      const [row] =
        await database.$client`select input_tokens, output_tokens, cost_usd, status from ai_requests where id = ${id}`;
      expect(row).toMatchObject({
        input_tokens: 20,
        output_tokens: 15,
        cost_usd: "0.05000",
        status: "succeeded",
      });
      expect(await reserve()).toBeNull();
    } finally {
      configureAiPricing({});
    }
  });
  test("meal plan suggestion only accepts listed options that stay on target", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    let reply: number[] = [];
    const seen: unknown[] = [];
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        billing: premiumBilling,
        mealSelector: async (input) => {
          seen.push(input);
          return reply;
        },
      }),
    );
    const owner = await token(crypto.randomUUID());
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect(
      (
        await call("/v1/nutrition/profile", owner, {
          mode: "maintain",
          meals: 4,
          restrictions: [],
          styles: ["Caseira"],
          consent: "v1",
        })
      ).status,
    ).toBe(200);
    const route = "/v1/nutrition/meal-plans/suggest";
    expect(
      (await call(route, owner, { training: true, consent: "v1" })).status,
    ).toBe(402);
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    expect((await call(route, owner, { training: true })).status).toBe(400);
    reply = [9, 9, 9, 9];
    const fallback = (await (
      await call(route, owner, { training: true, consent: "v1" })
    ).json()) as { variants: number[]; source: string };
    expect(fallback.source).toBe("deterministic");
    expect(fallback.variants.every((value) => value >= 0 && value <= 3)).toBe(
      true,
    );
    reply = fallback.variants;
    expect(
      await (
        await call(route, owner, { training: true, consent: "v1" })
      ).json(),
    ).toMatchObject({ source: "selected", variants: fallback.variants });
    expect(JSON.stringify(seen[0])).not.toContain("kcal");
    const { userId } = await verify(`Bearer ${owner}`);
    const usage = async () =>
      (
        await db.$client`select status from ai_requests where user_id = ${userId} and feature = 'meal_plan'`
      ).map((row) => row.status);
    expect(await usage()).toEqual(["succeeded", "succeeded"]);
    await db.$client`insert into ai_requests (user_id, feature, model, prompt_version, latency_ms, status) select ${userId}, 'meal_plan', 'test', 'v1', 0, 'succeeded' from generate_series(1, 9)`;
    const calls = seen.length;
    expect(
      await (
        await call(route, owner, { training: true, consent: "v1" })
      ).json(),
    ).toMatchObject({ source: "deterministic" });
    expect(seen).toHaveLength(calls);
  });
  test("shopping consolidates two saved days and keeps checkmarks private", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const call = browser(
      makeApp({ db, verify, production: true, billing: premiumBilling }),
    );
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    expect(
      (
        await call("/v1/nutrition/profile", owner, {
          mode: "maintain",
          meals: 4,
          restrictions: [],
          styles: [],
          consent: "v1",
        })
      ).status,
    ).toBe(200);
    const path = "/v1/nutrition/shopping-lists/2026-11-23";
    const plan = { training: false, variants: [0, 0, 0, 0] };
    expect(
      (await call("/v1/nutrition/meal-plans/2026-11-23", owner, plan)).status,
    ).toBe(200);
    const single = (await (await call(path, owner)).json()) as {
      days: number;
      items: { id: string; grams: number; checked: boolean }[];
    };
    expect(single.days).toBe(1);
    const item = single.items[0];
    if (!item) throw new Error("Expected shopping item");
    expect(
      (await call("/v1/nutrition/meal-plans/2026-11-24", owner, plan)).status,
    ).toBe(200);
    expect(
      (await call(path, owner, { food: item.id, checked: true }, "PATCH"))
        .status,
    ).toBe(200);
    expect(await (await call(path, owner)).json()).toMatchObject({
      days: 2,
      items: expect.arrayContaining([
        expect.objectContaining({
          id: item.id,
          grams: item.grams * 2,
          checked: true,
        }),
      ]),
    });
    expect(await (await call(path, other)).json()).toMatchObject({
      days: 0,
      items: [],
    });
    expect(
      (await call(path, other, { food: item.id, checked: true }, "PATCH"))
        .status,
    ).toBe(404);
  });

  test("progress photos are private, require consent and are purged on account deletion", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const other = await token(crypto.randomUUID());
    const anonymous = await token(crypto.randomUUID(), true);
    const objects = new Set<string>();
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        authAdmin: { remove: async () => {}, appleSubject: async () => "" },
        photoStorage: {
          put: async (path) => {
            objects.add(path);
          },
          sign: async (path) => {
            if (!objects.has(path)) throw new Error("Missing photo");
            return `https://storage.example/${path}?token=test`;
          },
          remove: async (path) => {
            objects.delete(path);
          },
        },
      }),
    );
    const path = "/v1/progress/photos";
    const jpeg = Buffer.from([255, 216, 255, 224, 0, 0, 255, 217]).toString(
      "base64",
    );
    const input = { pose: "front", takenOn: "2026-11-16", jpeg, consent: "v1" };
    expect((await call(path, anonymous, input)).status).toBe(403);
    expect(
      (await call(path, owner, { ...input, consent: "missing" })).status,
    ).toBe(400);
    expect(
      (await call(path, owner, { ...input, jpeg: "AAAAAAAA" })).status,
    ).toBe(422);
    const created = await call(path, owner, input);
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: string };
    expect([...objects]).toEqual([`${userId}/${id}.jpg`]);
    expect(await (await call(path, other)).json()).toEqual({ items: [] });
    expect(
      (await call(`${path}/${id}`, other, undefined, "DELETE")).status,
    ).toBe(404);
    const listed = await call(path, owner);
    expect(listed.headers.get("cache-control")).toContain("no-store");
    expect(await listed.json()).toMatchObject({
      items: [{ id, pose: "front", url: expect.stringContaining("?token=") }],
    });
    expect(
      (await call(`${path}/${id}`, owner, undefined, "DELETE")).status,
    ).toBe(200);
    expect(objects.size).toBe(0);
    expect((await call(path, owner, input)).status).toBe(200);
    expect((await call("/v1/me", owner, undefined, "DELETE")).status).toBe(200);
    expect(objects.size).toBe(0);
  });

  test("abandoned timeout permits a pre-deadline workout to sync unless replaced", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const client = db.$client;
    const call = browser(makeApp({ db, verify, production: true }));
    const stamp = new Date(Date.now() - 7 * 3600_000).toISOString();
    for (const replace of [false, true]) {
      const owner = await token(crypto.randomUUID());
      expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
      const id = Bun.randomUUIDv7();
      const start = await call("/v1/training/sessions", owner, {
        clientId: id,
        date: stamp.slice(0, 10),
      });
      expect(start.status).toBe(200);
      const data = (await start.json()) as {
        day: { exercises: { exercise: { id: string } }[] };
      };
      const exerciseId = data.day.exercises[0]?.exercise.id;
      if (!exerciseId) throw new Error("Missing exercise");
      await client`update workout_sessions set created_at=${stamp}::timestamptz, data=jsonb_set(data,'{startedAt}',to_jsonb(${stamp}::text)) where id=${id}`;
      await expireInactiveSessions(db);
      const url = `/v1/training/sessions/${id}`;
      expect(await (await call(url, owner)).json()).toMatchObject({
        abandonedReason: "timeout",
      });
      if (replace)
        expect(
          (
            await call("/v1/training/sessions", owner, {
              clientId: Bun.randomUUIDv7(),
              date: new Date().toISOString().slice(0, 10),
            })
          ).status,
        ).toBe(200);
      const batch = {
        commands: [
          {
            clientId: Bun.randomUUIDv7(),
            type: "log_set",
            occurredAt: stamp,
            entry: { exerciseId, set: 1, loadKg: 40, reps: 8 },
          },
          { clientId: Bun.randomUUIDv7(), type: "complete", occurredAt: stamp },
        ],
      };
      const synced = await call(`${url}/commands`, owner, batch);
      expect(synced.status).toBe(200);
      expect(await synced.json()).toMatchObject(
        replace ? { abandonedReason: "timeout" } : { completedAt: stamp },
      );
    }
  });

  test("injury check-ins adapt the owner plan and enforce the interval", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const call = browser(makeApp({ db, verify, production: true }));
    const path = "/v1/injuries/Ombro/checkins";
    expect(
      (
        await call("/v1/onboarding", owner, {
          ...profile,
          healthConsent: "v1",
          injuries: [
            { region: "Ombro", side: "right", triggers: ["overhead"] },
          ],
        })
      ).status,
    ).toBe(200);
    expect((await call(path, other, { answer: "worse" })).status).toBe(404);
    const review = await call(path, owner, { answer: "worse" });
    expect(review.status).toBe(200);
    expect(await review.json()).toMatchObject({
      profile: {
        injuries: [
          {
            region: "Ombro",
            triggers: ["overhead", "push"],
            lastCheckInAt: expect.any(String),
          },
        ],
      },
    });
    expect((await call(path, owner, { answer: "resolved" })).status).toBe(409);
  });

  test("streak protection is private and concurrent redemption is idempotent", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const other = crypto.randomUUID();
    await db.insert(users).values([
      { id: userId, isAnonymous: false },
      { id: other, isAnonymous: false },
    ]);
    const rows = Array.from({ length: 8 }, (_, position) => {
      const day = offsetDate(
        "2026-10-26",
        Math.floor(position / 2) * 7 + (position % 2),
      );
      const stamp = `${day}T18:00:00.000Z`;
      const id = Bun.randomUUIDv7();
      return {
        id,
        userId,
        position,
        completedAt: new Date(stamp),
        data: {
          id,
          startedAt: stamp,
          completedAt: stamp,
          day: {
            label: "A",
            focus: "",
            weekday: 1,
            durationMin: 30,
            exercises: [],
          },
          entries: [],
          efforts: {},
          pain: [],
        },
      };
    });
    await db.insert(sessions).values(rows);
    const now = new Date("2026-11-30T14:30:00Z");
    const zone = "America/Sao_Paulo";
    const target = "2026-11-23";
    await expect(useProtection(db, other, zone, target, now)).rejects.toThrow(
      "Não há proteção",
    );
    const attempts = await Promise.all([
      useProtection(db, userId, zone, target, now),
      useProtection(db, userId, zone, target, now),
    ]);
    for (const result of attempts)
      expect(result).toMatchObject({
        streak: 5,
        protection: { available: 0, eligibleWeek: null },
      });
    await expect(
      useProtection(db, userId, zone, "2026-11-30", now),
    ).rejects.toThrow("Não há proteção");
  });

  test("weekly adjustments are consent-gated, owner-scoped and idempotent", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const call = browser(makeApp({ db, verify, production: true }));
    const zone = "America/Sao_Paulo";
    const week = latestReviewWeek(new Date(), zone);
    const latest = `/v1/nutrition/weekly-reviews/latest?zone=${encodeURIComponent(zone)}`;
    expect(await (await call(latest, owner)).json()).toEqual({ review: null });
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect(
      (
        await call("/v1/nutrition/profile", owner, {
          mode: "maintain",
          meals: 4,
          restrictions: [],
          styles: [],
          consent: "v1",
        })
      ).status,
    ).toBe(200);
    expect(
      (await call(`/v1/progress/weights/${week}`, owner, { kg: 80 }, "PUT"))
        .status,
    ).toBe(400);
    for (let i = -14; i <= 6; i++) {
      const day = offsetDate(week, i);
      if (i % 2 === 0)
        expect(
          (
            await call(
              `/v1/progress/weights/${day}`,
              owner,
              { kg: 80 - i * 0.2, consent: "v1" },
              "PUT",
            )
          ).status,
        ).toBe(200);
      if (i >= -7)
        expect(
          (
            await call("/v1/nutrition/meal-logs", owner, {
              date: day,
              title: "Registro",
              slot: "Almoço",
              kcal: 2200,
              protein: 160,
              carbs: 250,
              fat: 80,
            })
          ).status,
        ).toBe(200);
    }
    expect(await (await call("/v1/progress/weights", other)).json()).toEqual({
      items: [],
    });
    expect(await (await call(latest, owner)).json()).toMatchObject({
      review: { id: week, change: 100, accepted: null },
    });
    const path = `/v1/nutrition/weekly-reviews/${week}/accept`;
    const apply = { zone, decision: "apply", expectedChange: 100 };
    expect((await call(path, other, apply)).status).toBe(404);
    expect(
      (await call(path, owner, { ...apply, expectedChange: -100 })).status,
    ).toBe(409);
    const decisions = await Promise.all([
      call(path, owner, apply),
      call(path, owner, apply),
    ]);
    for (const result of decisions)
      expect(await result.json()).toMatchObject({
        accepted: "apply",
        change: 100,
      });
    expect(
      await (await call(`/v1/nutrition/days/${week}`, owner)).json(),
    ).toMatchObject({ weeklyOffset: 100 });
    expect(
      (await call("/v1/nutrition/profile", owner, undefined, "DELETE")).status,
    ).toBe(200);
    expect(await (await call(latest, owner)).json()).toEqual({ review: null });
    // "Ok, manter" on a review without enough data yet.
    const fresh = await token(crypto.randomUUID());
    await call("/v1/onboarding", fresh, profile);
    await call("/v1/nutrition/profile", fresh, {
      mode: "maintain",
      meals: 4,
      restrictions: [],
      styles: [],
      consent: "v1",
    });
    const pending = await (await call(latest, fresh)).json();
    expect(pending).toMatchObject({
      review: { id: week, change: 0, status: "insufficient" },
    });
    const kept = await call(path, fresh, {
      zone,
      decision: "keep",
      expectedChange: 0,
    });
    expect({ status: kept.status, body: await kept.json() }).toMatchObject({
      status: 200,
      body: { accepted: "keep" },
    });
  });

  test("Apple credentials bind to the authenticated subject, are revoked on deletion and the deleted token cannot recreate the account", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const revoked: string[] = [];
    const removed: string[] = [];
    const removedPhotos: string[] = [];
    const archives = new Map<string, Uint8Array>();
    const exportStorage = {
      put: async (path: string, bytes: Uint8Array) => {
        archives.set(path, bytes);
      },
      sign: async (path: string) =>
        `https://storage.example/exports/${path}?token=signed`,
      remove: async (path: string) => {
        archives.delete(path);
      },
    };
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        exportStorage,
        photoStorage: {
          put: async () => {},
          sign: async (path: string) =>
            `https://storage.example/photos/${path}`,
          remove: async (path: string) => {
            removedPhotos.push(path);
          },
        },
        authAdmin: {
          appleSubject: async () => "apple-subject",
          remove: async (id) => {
            removed.push(id);
          },
        },
        apple: {
          key: Buffer.alloc(32, 7),
          async exchange(code) {
            return { subject: code, refreshToken: "private-token" };
          },
          async revoke(value) {
            revoked.push(value);
          },
        },
      }),
    );
    expect(
      (
        await call("/v1/auth/apple/credential", owner, {
          authorizationCode: "different-user",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call("/v1/auth/apple/credential", owner, {
          authorizationCode: "apple-subject",
        })
      ).status,
    ).toBe(200);
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    const photoId = crypto.randomUUID();
    await db.$client`insert into progress_photos (id, user_id, pose, taken_on, consent_version, ready) values (${photoId}, ${userId}, 'front', '2026-11-01', 'v1', true)`;
    const photoBytes = Uint8Array.from([255, 216, 255, 224, 1, 2, 255, 217]);
    const photos = {
      download: async (path: string) => {
        expect(path).toBe(`${userId}/${photoId}.jpg`);
        return photoBytes;
      },
    };
    const exported = await call("/v1/me/export", owner, {}, "POST");
    expect(exported.status).toBe(202);
    expect(exported.headers.get("cache-control")).toBe("no-store");
    const { id: exportId } = (await exported.json()) as { id: string };
    expect(
      await (await call("/v1/me/export", owner, {}, "POST")).json(),
    ).toMatchObject({ id: exportId, status: "processing" });
    const statusRoute = `/v1/me/exports/${exportId}`;
    expect(await (await call(statusRoute, owner)).json()).toMatchObject({
      status: "processing",
      url: null,
    });
    expect(
      (await call(statusRoute, await token(crypto.randomUUID()))).status,
    ).toBe(404);
    const mail: { to: string; text: string; idempotencyKey: string }[] = [];
    const handlers = new Map([
      ...exportJobs(exportStorage, photos, {
        mailer: {
          send: async (message) => {
            mail.push(message);
          },
        },
        email: async (id) => (id === userId ? "pessoa@example.com" : null),
      }),
      ...notificationJobs(),
      ...billingJobs({}),
      ...summaryJobs(),
    ]);
    while (await runJob(db, handlers)) {}
    const ready = (await (await call(statusRoute, owner)).json()) as {
      status: string;
      url: string;
    };
    expect(ready.status).toBe("ready");
    const path = `${userId}/${exportId}.zip`;
    expect(ready.url).toContain(path);
    const contents = unzipSync(archives.get(path) ?? new Uint8Array());
    expect(Object.keys(contents)).toContain("plano.json");
    expect(Object.keys(contents)).toEqual(
      expect.arrayContaining([
        "social.json",
        "consentimentos.json",
        "fotos.json",
        `fotos/2026-11-01-front-${photoId}.jpg`,
      ]),
    );
    expect(contents[`fotos/2026-11-01-front-${photoId}.jpg`]).toEqual(
      photoBytes,
    );
    expect(Buffer.from(contents["conta.json"] ?? []).toString()).toContain(
      userId,
    );
    expect(
      Object.values(contents).some((file) =>
        Buffer.from(file).toString().includes("private-token"),
      ),
    ).toBe(false);
    expect(
      await db.$client`select 1 from notification_receipts where user_id = ${userId} and key = ${`export:${exportId}`}`,
    ).toHaveLength(1);
    expect(mail).toEqual([
      expect.objectContaining({
        to: "pessoa@example.com",
        idempotencyKey: `export:${exportId}`,
      }),
    ]);
    expect(mail[0]?.text).not.toContain("http");
    expect(mail[0]?.text).toContain("7 dias");
    expect((await call("/v1/me", owner, undefined, "DELETE")).status).toBe(200);
    expect(revoked).toEqual(["private-token"]);
    expect(removed).toEqual([userId]);
    while (await runJob(db, handlers)) {}
    expect(archives.size).toBe(0);
    expect(removedPhotos).toEqual([`${userId}/${photoId}.jpg`]);
    expect((await call("/v1/me", owner)).status).toBe(403);
    expect(
      await db.$client`select id from users where id=${userId}`,
    ).toHaveLength(0);
  });

  test("stack scan is private and changes loads only after confirmation", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    let scans = 0;
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        stackVision: async () => {
          scans++;
          return { unit: "lb", values: [30, 10, 30, 20], confidence: 0.9 };
        },
      }),
    );
    const gymProfile = {
      ...profile,
      equipment: [...profile.equipment, "pulldown"],
    };
    expect((await call("/v1/onboarding", owner, gymProfile)).status).toBe(200);
    const list = (await (await call("/v1/gyms", owner)).json()) as {
      items: { id: string }[];
    };
    const path = `/v1/gyms/${list.items[0]?.id}`;
    const jpeg = Buffer.from([
      255, 216, 255, 224, 0, 7, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 255, 217,
    ]).toString("base64");
    expect(
      (await call(`${path}/stack-scans`, other, { jpeg, consent: "v1" }))
        .status,
    ).toBe(404);
    expect((await call(`${path}/stack-scans`, owner, { jpeg })).status).toBe(
      400,
    );
    expect(
      (
        await call(`${path}/stack-scans`, owner, {
          jpeg: "AAAAAAAAAAAAAAAAAAAAAAAA",
          consent: "v1",
        })
      ).status,
    ).toBe(400);
    expect(scans).toBe(0);
    expect(
      await (
        await call(`${path}/stack-scans`, owner, { jpeg, consent: "v1" })
      ).json(),
    ).toMatchObject({
      unit: "lb",
      values: [10, 20, 30],
      increments: [10, 10],
      kg: [4.54, 9.07, 13.61],
    });
    expect(await (await call("/v1/gyms", owner)).json()).toMatchObject({
      items: [{ stacks: {} }],
    });
    const gym = {
      name: profile.gymName,
      preset: profile.preset,
      plates: profile.plates,
      equipment: gymProfile.equipment,
    };
    expect(
      (
        await call(
          path,
          owner,
          { ...gym, stacks: { pulldown: [12, 5, 12, 7.5] } },
          "PATCH",
        )
      ).status,
    ).toBe(200);
    expect((await call(path, owner, gym, "PATCH")).status).toBe(200);
    expect(await (await call("/v1/program", owner)).json()).toMatchObject({
      program: { profile: { stacks: { pulldown: [5, 7.5, 12] } } },
    });
    expect(scans).toBe(1);
    const { userId } = await verify(`Bearer ${owner}`);
    await db.$client`insert into ai_requests (user_id, feature, model, prompt_version, latency_ms, status) select ${userId}, 'stack_scan', 'test', 'v1', 0, 'succeeded' from generate_series(1, 8)`;
    const responses = await Promise.all([
      call(`${path}/stack-scans`, owner, { jpeg, consent: "v1" }),
      call(`${path}/stack-scans`, owner, { jpeg, consent: "v1" }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 429,
    ]);
    expect(scans).toBe(2);
  });
  test("gym activation changes only the owner program and an active gym cannot be removed", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect(await (await call("/v1/gyms", owner)).json()).toMatchObject({
      items: [{ name: profile.gymName, active: true }],
    });
    const input = {
      name: "Em casa",
      preset: "home",
      equipment: ["dumbbells", "bands"],
      plates: [],
    };
    const result = await call("/v1/gyms", owner, input);
    expect(result.status).toBe(200);
    const { id } = (await result.json()) as { id: string };
    expect((await call(`/v1/gyms/${id}/activate`, other, {})).status).toBe(404);
    expect((await call(`/v1/gyms/${id}/activate`, owner, {})).status).toBe(200);
    expect(await (await call("/v1/program", owner)).json()).toMatchObject({
      program: {
        profile: { gymName: "Em casa", equipment: ["dumbbells", "bands"] },
      },
    });
    expect(
      (await call(`/v1/gyms/${id}`, owner, undefined, "DELETE")).status,
    ).toBe(409);
  });
  test("gym location is rounded, owner-scoped and suggests switching only to a nearby inactive gym", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    const list = (await (await call("/v1/gyms", owner)).json()) as {
      items: { id: string; location: unknown }[];
    };
    const first = list.items[0]?.id;
    expect(list.items[0]?.location).toBeNull();
    const created = await call("/v1/gyms", owner, {
      name: "Academia do trabalho",
      preset: "small",
      equipment: ["dumbbells"],
      plates: [],
    });
    const { id } = (await created.json()) as { id: string };
    const here = { lat: -23.561684, lng: -46.655981 };
    const save = await call(
      `/v1/gyms/${id}/location`,
      owner,
      { location: here },
      "PUT",
    );
    expect(await save.json()).toEqual({
      location: { lat: -23.562, lng: -46.656 },
    });
    expect(
      (await call(`/v1/gyms/${id}/location`, other, { location: here }, "PUT"))
        .status,
    ).toBe(404);
    expect(
      (
        await call(
          `/v1/gyms/${id}/location`,
          owner,
          { location: { lat: 95, lng: 0 } },
          "PUT",
        )
      ).status,
    ).toBe(400);
    expect(await (await call("/v1/gyms", owner)).json()).toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({
          id,
          location: { lat: -23.562, lng: -46.656 },
        }),
      ]),
    });
    const nearby = await call("/v1/gyms/nearby", owner, {
      lat: -23.5625,
      lng: -46.6561,
    });
    expect(nearby.headers.get("cache-control")).toContain("no-store");
    expect(await nearby.json()).toEqual({
      gym: { id, name: "Academia do trabalho" },
    });
    expect(
      await (
        await call("/v1/gyms/nearby", owner, { lat: -23.6, lng: -46.656 })
      ).json(),
    ).toEqual({ gym: null });
    expect(await (await call("/v1/gyms/nearby", other, here)).json()).toEqual({
      gym: null,
    });
    expect((await call(`/v1/gyms/${id}/activate`, owner, {})).status).toBe(200);
    expect(await (await call("/v1/gyms/nearby", owner, here)).json()).toEqual({
      gym: null,
    });
    expect((await call(`/v1/gyms/${first}/activate`, owner, {})).status).toBe(
      200,
    );
    expect(
      (await call(`/v1/gyms/${id}/location`, owner, { location: null }, "PUT"))
        .status,
    ).toBe(200);
    expect(await (await call("/v1/gyms/nearby", owner, here)).json()).toEqual({
      gym: null,
    });
  });
  test("consents are recorded per purpose and withdrawal removes the related data", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const objects = new Set<string>();
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        photoStorage: {
          put: async (path) => {
            objects.add(path);
          },
          sign: async (path) => `https://storage.example/${path}`,
          remove: async (path) => {
            objects.delete(path);
          },
        },
      }),
    );
    const anonId = crypto.randomUUID();
    const anon = await token(anonId, true);
    const owner = await token(crypto.randomUUID());
    const injury = { region: "Ombro", side: "right", triggers: ["overhead"] };
    expect(
      (
        await call("/v1/onboarding", anon, {
          ...profile,
          injuries: [injury],
          healthConsent: "v1",
        })
      ).status,
    ).toBe(200);
    expect(
      (await call("/v1/auth/claim", owner, { anonymousAccessToken: anon }))
        .status,
    ).toBe(200);
    const after = (await (await call("/v1/me/consents", owner)).json()) as {
      items: { purpose: string; granted: boolean }[];
    };
    expect(
      after.items.find((item) => item.purpose === "health_data"),
    ).toMatchObject({ granted: true });
    const jpeg = Buffer.from([255, 216, 255, 224, 0, 0, 255, 217]).toString(
      "base64",
    );
    expect(
      (
        await call("/v1/progress/photos", owner, {
          pose: "front",
          takenOn: "2026-11-16",
          jpeg,
          consent: "v1",
        })
      ).status,
    ).toBe(200);
    expect(objects.size).toBe(1);
    expect(
      (
        await call("/v1/me/consents", owner, {
          purpose: "health_data",
          granted: false,
        })
      ).status,
    ).toBe(400);
    const revoked = await call("/v1/me/consents", owner, {
      purpose: "health_data",
      granted: false,
      version: "v1",
    });
    expect(await revoked.json()).toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({ purpose: "health_data", granted: false }),
      ]),
    });
    expect(await (await call("/v1/program", owner)).json()).toMatchObject({
      program: { profile: { injuries: [] } },
    });
    expect(
      (await call("/v1/injuries/Ombro/checkins", owner, { answer: "same" }))
        .status,
    ).toBe(404);
    expect(
      (
        await call("/v1/me/consents", owner, {
          purpose: "progress_photos",
          granted: false,
          version: "v1",
        })
      ).status,
    ).toBe(200);
    expect(objects.size).toBe(0);
    expect(await (await call("/v1/progress/photos", owner)).json()).toEqual({
      items: [],
    });
    const history = (await (await call("/v1/me/consents", owner)).json()) as {
      history: unknown[];
    };
    expect(history.history).toHaveLength(4);
  });
  test("followers see posts of public profiles and lose access on unfollow or block", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const author = await token(crypto.randomUUID());
    const fan = await token(crypto.randomUUID());
    const stranger = await token(crypto.randomUUID());
    const handle = `atleta${Math.floor(Math.random() * 1e9)}`;
    expect(
      (await call("/v1/social/posts", author, { body: "Sem perfil" })).status,
    ).toBe(422);
    expect(
      (
        await call(
          "/v1/social/profile",
          author,
          { handle: "No", displayName: "A", public: true },
          "PUT",
        )
      ).status,
    ).toBe(400);
    expect(
      await (
        await call(
          "/v1/social/profile",
          author,
          { handle, displayName: "Atleta Teste", public: false },
          "PUT",
        )
      ).json(),
    ).toMatchObject({ profile: { handle, public: false, followers: 0 } });
    expect(
      (await call(`/v1/social/follows/${handle}`, fan, { active: true }, "PUT"))
        .status,
    ).toBe(404);
    expect((await call(`/v1/social/profiles/${handle}`, fan)).status).toBe(404);
    expect(
      (
        await call(
          "/v1/social/profile",
          author,
          { handle, displayName: "Atleta Teste", public: true },
          "PUT",
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          "/v1/social/profile",
          fan,
          { handle, displayName: "Outra", public: true },
          "PUT",
        )
      ).status,
    ).toBe(409);
    expect(
      await (
        await call(`/v1/social/follows/${handle}`, fan, { active: true }, "PUT")
      ).json(),
    ).toEqual({ following: true });
    const created = await call("/v1/social/posts", author, {
      body: "Treino para seguidores.",
    });
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: string };
    expect(await (await call("/v1/social/feed", fan)).json()).toMatchObject({
      items: [{ id, author: "Atleta Teste", group: null }],
    });
    expect(await (await call("/v1/social/feed", stranger)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    expect(
      (await call(`/v1/social/posts/${id}/comments`, stranger, { body: "Oi" }))
        .status,
    ).toBe(404);
    expect(
      (await call(`/v1/social/posts/${id}/comments`, fan, { body: "Boa!" }))
        .status,
    ).toBe(200);
    expect(
      (
        await call(
          `/v1/social/follows/${handle}`,
          fan,
          { active: false },
          "PUT",
        )
      ).status,
    ).toBe(200);
    expect(await (await call("/v1/social/feed", fan)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    expect(
      (await call(`/v1/social/follows/${handle}`, fan, { active: true }, "PUT"))
        .status,
    ).toBe(200);
    expect(
      (await call(`/v1/social/posts/${id}/block-author`, fan, {})).status,
    ).toBe(200);
    expect(await (await call("/v1/social/feed", fan)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    expect((await call(`/v1/social/profiles/${handle}`, fan)).status).toBe(404);
    expect(
      await (await call("/v1/social/profile", author)).json(),
    ).toMatchObject({ profile: { followers: 0 } });
  });
  test("reminders queue once, push to owned devices and forget invalid tokens", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const other = await token(crypto.randomUUID());
    const call = browser(makeApp({ db, verify, production: true }));
    expect(
      (
        await call("/v1/onboarding", owner, {
          ...profile,
          healthConsent: "v1",
          injuries: [
            { region: "Joelho", side: "left", triggers: ["deep_flexion"] },
          ],
        })
      ).status,
    ).toBe(200);
    const tokenA = `ExponentPushToken[${"a".repeat(22)}]`;
    const tokenB = `ExponentPushToken[${"b".repeat(22)}]`;
    expect(
      (
        await call("/v1/me/devices", owner, {
          token: "bad",
          platform: "ios",
          appVersion: "1",
          timeZone: "UTC",
        })
      ).status,
    ).toBe(400);
    for (const [value, locale] of [
      [tokenA, undefined],
      [tokenB, "es"],
    ] as const)
      expect(
        (
          await call("/v1/me/devices", owner, {
            token: value,
            platform: "ios",
            appVersion: "0.1.0",
            timeZone: "UTC",
            ...(locale ? { locale } : {}),
          })
        ).status,
      ).toBe(200);
    expect(
      (
        await call("/v1/me/devices", owner, {
          token: tokenA,
          platform: "ios",
          appVersion: "0.1.0",
          timeZone: "UTC",
          locale: "fr",
        })
      ).status,
    ).toBe(400);
    const nine = new Date("2026-11-25T09:15:00Z");
    // Relative to the fixed clock, not now(): the test must not age.
    await db.$client`update programs set health_consent_at = ${new Date(nine.getTime() - 20 * 86_400_000).toISOString()} where user_id = ${userId}`;
    await scheduleReminders(db, nine);
    await scheduleReminders(db, nine);
    const sent: string[][] = [];
    const titles = new Map<string, string>();
    const handlers = notificationJobs(async (messages) => {
      sent.push(messages.map((message) => message.to));
      for (const message of messages) titles.set(message.to, message.title);
      expect(
        messages.every((message) => !message.body.includes("Joelho")),
      ).toBe(true);
      return { invalid: [tokenB] };
    });
    while (await runJob(db, handlers)) {}
    expect(sent.filter((batch) => batch.includes(tokenA))).toHaveLength(1);
    expect(titles.get(tokenA)).toBe("Check-in quinzenal");
    expect(titles.get(tokenB)).toBe("Control quincenal");
    const [row] =
      await db.$client`select count(*)::int as total from devices where user_id = ${userId}`;
    expect(row?.total).toBe(1);
    const [device] =
      await db.$client`select id from devices where user_id = ${userId}`;
    expect(
      (await call(`/v1/me/devices/${device?.id}`, other, undefined, "DELETE"))
        .status,
    ).toBe(200);
    const [still] =
      await db.$client`select count(*)::int as total from devices where user_id = ${userId}`;
    expect(still?.total).toBe(1);
  });
  test("barcode facts are cached in foods and refreshed after expiry", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(
      10,
      "0",
    );
    const id = `off:${code}`;
    const fetchProduct = async (url: string, kcal = 390) => {
      expect(new URL(url).pathname).toContain(code);
      return Response.json({
        status: 1,
        product: {
          product_name: "Aveia em flocos",
          nutriments: {
            "energy-kcal_100g": kcal,
            proteins_100g: 15,
            carbohydrates_100g: 64,
            fat_100g: 7,
          },
        },
      });
    };
    const initial = await barcodeLookup(db, code, (url) => fetchProduct(url));
    expect(initial).toEqual({
      name: "Aveia em flocos",
      kcal: 390,
      protein: 15,
      carbs: 64,
      fat: 7,
    });
    const [stored] =
      await db.$client`select source, fiber from foods where id = ${id}`;
    expect(stored).toMatchObject({ source: "off", fiber: null });
    const unavailable = async () => {
      throw new Error("network");
    };
    expect(await barcodeLookup(db, code, unavailable)).toEqual(initial);
    await db.$client`update foods set barcode_cached_at = now() - interval '2 hours' where id = ${id}`;
    await expect(barcodeLookup(db, code, unavailable)).rejects.toMatchObject({
      status: 503,
    });
    await expect(
      barcodeLookup(db, code, async () => Response.json({ status: 0 })),
    ).rejects.toMatchObject({ status: 404 });
    const updated = await barcodeLookup(db, code, (url) =>
      fetchProduct(url, 380),
    );
    expect(updated.kcal).toBe(380);
    expect(await barcodeLookup(db, code, unavailable)).toEqual(updated);
  });
  test("TACO foods seed idempotently and search ignores accents", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    expect(await seedFoods(db)).toBe(597);
    expect(await seedFoods(db)).toBe(597);
    const [count] =
      await db.$client`select count(*)::int as total from foods where source = 'taco'`;
    expect(count?.total).toBe(597);
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    const result = (await (
      await call("/v1/nutrition/foods?q=feijao%20carioca", owner)
    ).json()) as { items: { name: string; kcal: number }[] };
    expect(result.items.length).toBeGreaterThan(0);
    expect(
      result.items.every(
        (item) =>
          item.name.toLowerCase().includes("feijão") &&
          item.name.toLowerCase().includes("carioca"),
      ),
    ).toBe(true);
    expect(
      await (
        await call("/v1/nutrition/foods?q=arroz%20integral%20cozido", owner)
      ).json(),
    ).toMatchObject({
      items: [{ name: "Arroz, integral, cozido", kcal: 123.5 }],
    });
    expect((await call("/v1/nutrition/foods?q=a", owner)).status).toBe(400);
  });
  test("image posts are screened, signed for viewers and removed with the post or account", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const objects = new Set<string>();
    const signed: string[] = [];
    const socialStorage = {
      put: async (path: string) => {
        objects.add(path);
      },
      sign: async (path: string) => {
        signed.push(path);
        return `https://storage.example/${path}?token=t`;
      },
      remove: async (path: string) => {
        objects.delete(path);
      },
    };
    const screened: string[] = [];
    const textScreening = Object.assign(async () => false, {
      image: async (jpeg: string) => {
        screened.push(jpeg);
        return jpeg === bad;
      },
    });
    const good = Buffer.from([255, 216, 255, 224, 0, 1, 255, 217]).toString(
      "base64",
    );
    const bad = Buffer.from([255, 216, 255, 224, 0, 2, 255, 217]).toString(
      "base64",
    );
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        socialStorage,
        textScreening,
        authAdmin: { remove: async () => {}, appleSubject: async () => "" },
      }),
    );
    const owner = await token(crypto.randomUUID());
    const group = await call("/v1/social/groups", owner, {
      name: "Fotos",
      alias: "Dona",
      target: 12,
    });
    const { id: groupId } = (await group.json()) as { id: string };
    expect(
      (
        await call("/v1/social/posts", owner, {
          groupId,
          body: "",
          jpeg: "AAAAAAAA",
        })
      ).status,
    ).toBe(422);
    expect(
      (await call("/v1/social/posts", owner, { groupId, body: "", jpeg: bad }))
        .status,
    ).toBe(422);
    expect(objects.size).toBe(0);
    const created = await call("/v1/social/posts", owner, {
      groupId,
      body: "",
      jpeg: good,
    });
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: string };
    expect(objects.has(`posts/${id}.jpg`)).toBe(true);
    expect(await (await call("/v1/social/feed", owner)).json()).toMatchObject({
      items: [{ id, imageUrl: expect.stringContaining(`posts/${id}.jpg`) }],
    });
    expect(signed).toEqual([`posts/${id}.jpg`]);
    const outsider = await token(crypto.randomUUID());
    expect(
      await (await call("/v1/social/feed", outsider)).json(),
    ).toMatchObject({ items: [] });
    expect(signed).toEqual([`posts/${id}.jpg`]);
    expect(
      (await call(`/v1/social/posts/${id}`, owner, undefined, "DELETE")).status,
    ).toBe(200);
    expect(objects.size).toBe(0);
    const second = await call("/v1/social/posts", owner, {
      groupId,
      body: "Outra",
      jpeg: good,
    });
    expect(second.status).toBe(200);
    expect(objects.size).toBe(1);
    expect((await call("/v1/me", owner, undefined, "DELETE")).status).toBe(200);
    expect(objects.size).toBe(0);
    expect(screened).toEqual([bad, good, good]);
  });
  test("opted-in records are posted once per session for followers", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    const fan = await token(crypto.randomUUID());
    const handle = `pr${Math.floor(Math.random() * 1e9)}`;
    expect(
      (await call("/v1/onboarding", owner, { ...profile, days: [1, 4] }))
        .status,
    ).toBe(200);
    expect(
      (
        await call(
          "/v1/social/profile",
          owner,
          {
            handle,
            displayName: "Recordista",
            public: true,
            autoPostRecords: true,
          },
          "PUT",
        )
      ).status,
    ).toBe(200);
    expect(
      (await call(`/v1/social/follows/${handle}`, fan, { active: true }, "PUT"))
        .status,
    ).toBe(200);
    for (const loadKg of [40, 40, 45]) {
      const id = Bun.randomUUIDv7();
      const started = await call("/v1/training/sessions", owner, {
        clientId: id,
        date: new Date().toISOString().slice(0, 10),
      });
      const session = (await started.json()) as {
        day: { exercises: { exercise: { id: string } }[] };
      };
      const exerciseId = session.day.exercises[0]?.exercise.id;
      const occurredAt = new Date().toISOString();
      expect(
        (
          await call(`/v1/training/sessions/${id}/commands`, owner, {
            commands: [
              {
                type: "log_set",
                clientId: Bun.randomUUIDv7(),
                occurredAt,
                entry: { exerciseId, set: 1, loadKg, reps: 5 },
              },
              { type: "complete", clientId: Bun.randomUUIDv7(), occurredAt },
            ],
          })
        ).status,
      ).toBe(200);
    }
    const handlers = eventHandlers();
    while (await dispatchEvent(db, handlers)) {}
    const feed = (await (await call("/v1/social/feed", fan)).json()) as {
      items: {
        body: string;
        group: string | null;
        records: { exerciseId: string; loadKg: number }[] | null;
      }[];
    };
    expect(
      feed.items.filter((item) => item.body.startsWith("Novo recorde:")),
    ).toHaveLength(1);
    expect(feed.items[0]?.body).toContain("45 kg");
    expect(feed.items[0]?.group).toBeNull();
    expect(feed.items[0]?.records).toEqual([
      expect.objectContaining({ loadKg: 45 }),
    ]);
    expect(typeof feed.items[0]?.records?.[0]?.exerciseId).toBe("string");
  });
  test("claim asks which plan to keep when the account already has one", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect((await call("/v1/gyms", owner)).status).toBe(200);
    const anon = await token(crypto.randomUUID(), true);
    expect(
      (
        await call("/v1/onboarding", anon, {
          ...profile,
          gymName: "Casa nova",
          preset: "home",
          equipment: ["dumbbells", "bands"],
          plates: [],
        })
      ).status,
    ).toBe(200);
    const conflict = await call("/v1/auth/claim", owner, {
      anonymousAccessToken: anon,
    });
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({
      error: { code: "AUTH_CLAIM_CONFLICT" },
    });
    expect(
      await (
        await call("/v1/auth/claim", owner, {
          anonymousAccessToken: anon,
          strategy: "use_new",
        })
      ).json(),
    ).toMatchObject({ profile: { gymName: "Casa nova" } });
    expect(await (await call("/v1/gyms", owner)).json()).toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({ name: "Casa nova", active: true }),
        expect.objectContaining({ name: profile.gymName, active: false }),
      ]),
    });
    // Redoing onboarding with the same place reuses the gym, no copies.
    const again = await token(crypto.randomUUID(), true);
    expect(
      (
        await call("/v1/onboarding", again, {
          ...profile,
          gymName: "casa nova ",
          preset: "home",
          equipment: ["dumbbells"],
          plates: [],
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await call("/v1/auth/claim", owner, {
          anonymousAccessToken: again,
          strategy: "use_new",
        })
      ).status,
    ).toBe(200);
    const listed = (await (await call("/v1/gyms", owner)).json()) as {
      items: { name: string; active: boolean; equipment: string[] }[];
    };
    expect(listed.items).toHaveLength(2);
    expect(listed.items.find((gym) => gym.active)?.equipment).toEqual([
      "dumbbells",
    ]);
    const keeper = await token(crypto.randomUUID());
    expect((await call("/v1/onboarding", keeper, profile)).status).toBe(200);
    const second = await token(crypto.randomUUID(), true);
    expect(
      (
        await call("/v1/onboarding", second, {
          ...profile,
          gymName: "Descartada",
        })
      ).status,
    ).toBe(200);
    expect(
      await (
        await call("/v1/auth/claim", keeper, {
          anonymousAccessToken: second,
          strategy: "keep_existing",
        })
      ).json(),
    ).toMatchObject({ profile: { gymName: profile.gymName } });
  });
  test("completed workouts mark the consenting owner's nutrition day in the requested time zone", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const other = await token(crypto.randomUUID());
    const preferences = {
      mode: "maintain",
      meals: 4,
      restrictions: [],
      styles: [],
      consent: "v1",
    };
    for (const auth of [owner, other]) {
      expect((await call("/v1/onboarding", auth, profile)).status).toBe(200);
      expect(
        (await call("/v1/nutrition/profile", auth, preferences)).status,
      ).toBe(200);
    }
    const id = Bun.randomUUIDv7();
    const start = await call("/v1/training/sessions", owner, {
      clientId: id,
      date: new Date().toISOString().slice(0, 10),
    });
    expect(start.status).toBe(200);
    const session = (await start.json()) as {
      day: { exercises: { exercise: { id: string } }[] };
    };
    const exerciseId = session.day.exercises[0]?.exercise.id;
    const occurredAt = new Date().toISOString();
    const commands = {
      commands: [
        {
          type: "log_set",
          clientId: Bun.randomUUIDv7(),
          occurredAt,
          entry: { exerciseId, set: 1, loadKg: 40, reps: 5 },
        },
        { type: "complete", clientId: Bun.randomUUIDv7(), occurredAt },
      ],
    };
    const path = `/v1/training/sessions/${id}/commands`;
    expect((await call(path, owner, commands)).status).toBe(200);
    expect((await call(path, owner, commands)).status).toBe(200);
    while (
      await dispatchEvent(db, eventHandlers(), new Date(Date.now() + 1000))
    ) {}
    const instant = new Date(occurredAt);
    for (const zone of ["UTC", "Pacific/Kiritimati"]) {
      const day = localDate(instant, zone);
      const route = `/v1/nutrition/days/${day}?zone=${encodeURIComponent(zone)}`;
      expect(await (await call(route, owner)).json()).toMatchObject({
        workoutCompleted: true,
        items: [],
      });
      expect(await (await call(route, other)).json()).toMatchObject({
        workoutCompleted: false,
      });
      expect(
        await (
          await call(
            `/v1/nutrition/days/${offsetDate(day, -1)}?zone=${encodeURIComponent(zone)}`,
            owner,
          )
        ).json(),
      ).toMatchObject({ workoutCompleted: false });
    }
    expect(
      (
        await call(
          `/v1/nutrition/days/${occurredAt.slice(0, 10)}?zone=Invalid%2FZone`,
          owner,
        )
      ).status,
    ).toBe(422);
    expect(
      await db.$client`select 1 from nutrition_completed_workouts where user_id = ${userId}`,
    ).toHaveLength(1);
    expect(
      (await call("/v1/nutrition/profile", owner, undefined, "DELETE")).status,
    ).toBe(200);
    expect(
      await db.$client`select 1 from nutrition_completed_workouts where user_id = ${userId}`,
    ).toHaveLength(0);
  });
  test("automatic meal plans require opt-in and Premium and preserve a manual plan", async () => {
    if (!db) return;
    const database = db;
    await migrate(database, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(
      makeApp({ db, verify, production: true, billing: premiumBilling }),
    );
    const preferences = {
      mode: "maintain",
      meals: 4,
      restrictions: [],
      styles: [],
      consent: "v1",
      autoMealPlan: true,
    };
    const account = async (premium: boolean) => {
      const id = crypto.randomUUID();
      const auth = await token(id);
      expect((await call("/v1/onboarding", auth, profile)).status).toBe(200);
      expect(
        (await call("/v1/nutrition/profile", auth, preferences)).status,
      ).toBe(200);
      if (premium)
        expect((await call("/v1/billing/sync", auth, {}, "POST")).status).toBe(
          200,
        );
      return { id, auth };
    };
    const automatic = await account(true);
    const manual = await account(true);
    const disabled = await account(true);
    const free = await account(false);
    const date = "2026-12-01";
    const route = `/v1/nutrition/meal-plans/${date}`;
    const jobs = async (id: string) =>
      database.$client`select status from jobs where type = 'nutrition.generate_meal_plan' and payload->>'userId' = ${id}`;
    const zones = new Map<string, string>();
    await scheduleMealPlans(db, new Date("2026-11-30T22:59:00Z"), zones);
    expect(await jobs(automatic.id)).toHaveLength(0);
    await scheduleMealPlans(db, new Date("2026-11-30T23:00:00Z"), zones);
    await scheduleMealPlans(db, new Date("2026-11-30T23:30:00Z"), zones);
    expect(await jobs(automatic.id)).toHaveLength(1);
    expect(await jobs(free.id)).toHaveLength(0);
    expect(
      (await call(route, manual.auth, { training: false, variants: [1] }))
        .status,
    ).toBe(200);
    expect(
      (
        await call("/v1/nutrition/profile", disabled.auth, {
          ...preferences,
          autoMealPlan: false,
        })
      ).status,
    ).toBe(200);
    const handlers = new Map([
      ...mealPlanJobs(),
      ...recapJobs(),
      ...nutritionReviewJobs(),
      ...notificationJobs(),
      ...billingJobs(premiumBilling),
      ...summaryJobs(),
    ]);
    const pollAt = new Date(
      Math.max(Date.now(), Date.parse("2026-12-01T03:00:00Z")),
    );
    while (await runJob(db, handlers, pollAt)) {}
    expect(await (await call(route, automatic.auth)).json()).toMatchObject({
      plan: { training: true },
    });
    expect(await (await call(route, manual.auth)).json()).toMatchObject({
      plan: { training: false },
    });
    expect(await (await call(route, disabled.auth)).json()).toEqual({
      plan: null,
    });
    expect(await (await call(route, free.auth)).json()).toEqual({ plan: null });
    await scheduleMealPlans(db, new Date("2026-12-01T00:30:00Z"), zones);
    expect(await jobs(automatic.id)).toHaveLength(1);
  });
  test("monthly recap and weekly review reminders respect Premium and setup", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        billing: premiumBilling,
        authAdmin: { remove: async () => {}, appleSubject: async () => "" },
      }),
    );
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect(
      (
        await call("/v1/nutrition/profile", owner, {
          mode: "maintain",
          meals: 4,
          restrictions: [],
          styles: [],
          consent: "v1",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await call("/v1/me/devices", owner, {
          token: `ExponentPushToken[${userId.replaceAll("-", "")}]`,
          platform: "android",
          appVersion: "0.1.0",
          timeZone: "America/Sao_Paulo",
        })
      ).status,
    ).toBe(200);
    const insertWorkout = async (database: Db, completed: string) => {
      const id = crypto.randomUUID();
      await database.$client`insert into workout_sessions (id, user_id, data, position, completed_at) values (${id}, ${userId}, ${JSON.stringify({ id, startedAt: completed, completedAt: completed, day: { label: "A", focus: "", weekday: 1, durationMin: 30, exercises: [] }, entries: [{ exerciseId: "squat", set: 1, loadKg: 40, reps: 5 }], efforts: {}, pain: [] })}::jsonb, 0, ${completed})`;
    };
    await insertWorkout(db, "2026-11-10T10:00:00.000Z");
    const receipts = async () =>
      (
        await db.$client`select key from notification_receipts where user_id = ${userId} order by key`
      ).map((row) => row.key as string);
    const noDeviceId = crypto.randomUUID();
    const noDevice = await token(noDeviceId);
    expect((await call("/v1/onboarding", noDevice, profile)).status).toBe(200);
    expect(
      (
        await call("/v1/nutrition/profile", noDevice, {
          mode: "maintain",
          meals: 4,
          restrictions: [],
          styles: [],
          consent: "v1",
        })
      ).status,
    ).toBe(200);
    const weeklyJobsForOwner = async (database: Db) =>
      database.$client`select status from jobs where type = 'nutrition.generate_weekly_review' and payload->>'userId' = ${userId}`;
    await scheduleReminders(db, new Date("2026-11-30T08:59:00Z"));
    expect(await weeklyJobsForOwner(db)).toHaveLength(0);
    await scheduleReminders(db, new Date("2026-11-30T09:00:00Z"));
    await scheduleReminders(db, new Date("2026-11-30T09:35:00Z"));
    expect(await weeklyJobsForOwner(db)).toHaveLength(1);
    const jobsForOwner = async (database: Db) =>
      database.$client`select status from jobs where type = 'progress.generate_recap' and payload->>'userId' = ${userId}`;
    await scheduleReminders(db, new Date("2026-12-01T13:05:00Z"));
    expect(await jobsForOwner(db)).toHaveLength(0);
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    expect((await call("/v1/billing/sync", noDevice, {}, "POST")).status).toBe(
      200,
    );
    await scheduleReminders(db, new Date("2026-12-01T12:35:00Z"));
    expect(await jobsForOwner(db)).toHaveLength(0);
    await scheduleReminders(db, new Date("2026-12-01T13:05:00Z"));
    await scheduleReminders(db, new Date("2026-12-01T14:35:00Z"));
    expect(await jobsForOwner(db)).toHaveLength(1);
    expect(await receipts()).toEqual([]);
    const handlers = new Map([
      ...recapJobs(),
      ...nutritionReviewJobs(),
      ...notificationJobs(),
      ...billingJobs(premiumBilling),
      ...summaryJobs(),
    ]);
    const pollAt = new Date(
      Math.max(Date.now(), Date.parse("2026-12-01T15:00:00Z")),
    );
    while (await runJob(db, handlers, pollAt)) {}
    const [job] = await jobsForOwner(db);
    expect(job?.status).toBe("done");
    const week = "2026-11-23";
    const [draft] =
      await db.$client`select review from nutrition_weekly_reviews where user_id = ${userId} and week = ${week}`;
    expect(draft?.review).toMatchObject({
      id: week,
      loggedDays: 0,
      accepted: null,
    });
    const weighIn = `/v1/progress/weights/${week}`;
    for (let i = 0; i < 2; i++) {
      expect(
        (await call(weighIn, owner, { kg: 80, consent: "v1" }, "PUT")).status,
      ).toBe(200);
    }
    const changes =
      await db.$client`select payload from outbox_events where user_id = ${userId} and type = 'progress.body_weight_recorded'`;
    expect(changes).toHaveLength(1);
    expect(changes[0]?.payload).toEqual({ day: week });
    // Postgres timestamps have microsecond precision, unlike Date.
    const readyThrough = () => new Date(Date.now() + 1000);
    while (await dispatchEvent(db, eventHandlers(), readyThrough())) {}
    const [updatedDraft] =
      await db.$client`select review from nutrition_weekly_reviews where user_id = ${userId} and week = ${week}`;
    expect(updatedDraft?.review).toMatchObject({
      chart: expect.arrayContaining([{ start: week, kg: 80 }]),
    });
    expect((await call(weighIn, owner, undefined, "DELETE")).status).toBe(200);
    while (await dispatchEvent(db, eventHandlers(), readyThrough())) {}
    const [removedWeight] =
      await db.$client`select review from nutrition_weekly_reviews where user_id = ${userId} and week = ${week}`;
    expect(removedWeight?.review).toMatchObject({
      chart: expect.arrayContaining([{ start: week, kg: null }]),
    });
    const [silentDraft] =
      await db.$client`select review from nutrition_weekly_reviews where user_id = ${noDeviceId} and week = ${week}`;
    expect(silentDraft?.review).toMatchObject({ id: week, accepted: null });
    expect(
      await db.$client`select 1 from notification_receipts where user_id = ${noDeviceId} and key = ${`nutrition-review:${week}`}`,
    ).toHaveLength(0);
    expect(await receipts()).toContain(`nutrition-review:${week}`);
    await scheduleReminders(db, new Date("2026-11-30T12:00:00Z"));
    expect(await weeklyJobsForOwner(db)).toHaveLength(1);
    expect(
      (
        await call("/v1/nutrition/meal-logs", owner, {
          date: week,
          title: "Registro tardio",
          slot: "Almoço",
          kcal: 400,
          protein: 30,
          carbs: 50,
          fat: 8,
        })
      ).status,
    ).toBe(200);
    expect(await getReview(db, userId, week)).toMatchObject({
      loggedDays: 1,
      accepted: null,
    });
    expect(await acceptReview(db, userId, week, "keep", 0)).toMatchObject({
      loggedDays: 1,
      accepted: "keep",
    });
    expect(await getReview(db, userId, week)).toMatchObject({
      loggedDays: 1,
      accepted: "keep",
    });
    await scheduleReminders(db, new Date("2026-12-01T16:05:00Z"));
    expect(await jobsForOwner(db)).toHaveLength(1);
    const [stored] =
      await db.$client`select time_zone, data from monthly_recaps where user_id = ${userId} and month = '2026-11-01'`;
    expect(stored).toMatchObject({
      time_zone: "America/Sao_Paulo",
      data: { workouts: 1, volumeKg: 200 },
    });
    expect(
      await readRecap(db, userId, "2026-11", "America/Sao_Paulo"),
    ).toMatchObject({ workouts: 1, volumeKg: 200 });
    expect(await readRecap(db, userId, "2026-11", "UTC")).toBeUndefined();
    const route = "/v1/progress/recaps/202611?zone=America%2FSao_Paulo";
    expect(await (await call(route, owner)).json()).toMatchObject({
      recap: { workouts: 1, volumeKg: 200 },
    });
    while (await dispatchEvent(db, eventHandlers(), readyThrough())) {}
    expect(
      (await receipts()).filter((key) => key === "recap:2026-11"),
    ).toHaveLength(1);
    expect(
      await readRecap(db, noDeviceId, "2026-11", "America/Sao_Paulo"),
    ).toMatchObject({ workouts: 0 });
    expect(
      await db.$client`select 1 from notification_receipts where user_id = ${noDeviceId} and key = 'recap:2026-11'`,
    ).toHaveLength(0);
    await insertWorkout(db, "2026-11-11T10:00:00.000Z");
    expect(
      await readRecap(db, userId, "2026-11", "America/Sao_Paulo"),
    ).toBeUndefined();
    expect(await (await call(route, owner)).json()).toMatchObject({
      recap: { workouts: 2, volumeKg: 400 },
    });
    expect((await call("/v1/me", owner, undefined, "DELETE")).status).toBe(200);
    expect(
      await db.$client`select 1 from monthly_recaps where user_id = ${userId}`,
    ).toHaveLength(0);
  });
  test("creator plans are public to read and Premium to start", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    let premium = false;
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        billing: {
          subscriber: async () =>
            premium
              ? {
                  productId: "rigor_premium_annual",
                  store: "app_store",
                  expiresAt: null,
                  lifetime: true,
                  trial: false,
                  willRenew: false,
                  billingIssue: false,
                }
              : null,
        },
      }),
    );
    const owner = await token(crypto.randomUUID());
    const list = (await (
      await call("/v1/catalog/creator-plans", owner)
    ).json()) as { items: { id: string }[] };
    expect(list.items.map((item) => item.id)).toEqual([
      "gluteo-de-aco",
      "forca-5x5",
    ]);
    const detail = (await (
      await call("/v1/catalog/creator-plans/forca-5x5", owner)
    ).json()) as {
      weeks: number;
      days: { exercises: { exerciseId: string; name: string }[] }[];
    };
    expect(detail.weeks).toBe(12);
    expect(detail.days[0]?.exercises[0]).toEqual(
      expect.objectContaining({
        exerciseId: "squat",
        name: "Agachamento livre",
      }),
    );
    expect(
      (await call("/v1/catalog/creator-plans/missing", owner)).status,
    ).toBe(404);
    const start = "/v1/program/from-creator-plan/forca-5x5";
    expect((await call(start, owner, {})).status).toBe(402);
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    expect((await call(start, owner, {})).status).toBe(402);
    premium = true;
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    expect(
      (await call("/v1/program/from-creator-plan/missing", owner, {})).status,
    ).toBe(404);
    expect(await (await call(start, owner, {})).json()).toMatchObject({
      creatorPlanId: "forca-5x5",
      weeks: 12,
      profile: { gymName: profile.gymName },
    });
    expect(await (await call("/v1/program", owner)).json()).toMatchObject({
      program: { creatorPlanId: "forca-5x5" },
    });
    const gyms = (await (await call("/v1/gyms", owner)).json()) as {
      items: { id: string }[];
    };
    const gym = {
      name: "Casa",
      preset: "home",
      equipment: ["dumbbells", "bands"],
      plates: [],
    };
    expect(
      (await call(`/v1/gyms/${gyms.items[0]?.id}`, owner, gym, "PATCH")).status,
    ).toBe(200);
    expect(await (await call("/v1/program", owner)).json()).toMatchObject({
      program: { creatorPlanId: "forca-5x5", profile: { preset: "home" } },
    });
  });
  test("records are scoped by the owner and the gym assigned on session start", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const call = browser(makeApp({ db, verify, production: true }));
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    const id = Bun.randomUUIDv7();
    const stamp = new Date().toISOString();
    const start = await call("/v1/training/sessions", owner, {
      clientId: id,
      date: stamp.slice(0, 10),
    });
    expect(start.status).toBe(200);
    const session = (await start.json()) as {
      gymId: string;
      day: { exercises: { exercise: { id: string } }[] };
    };
    expect(session.gymId).toBeTruthy();
    const exerciseId = session.day.exercises[0]?.exercise.id;
    expect(exerciseId).toBeTruthy();
    const synced = await call(`/v1/training/sessions/${id}/commands`, owner, {
      commands: [
        {
          type: "log_set",
          clientId: Bun.randomUUIDv7(),
          occurredAt: stamp,
          entry: { exerciseId, set: 1, loadKg: 40, reps: 8 },
        },
        { type: "complete", clientId: Bun.randomUUIDv7(), occurredAt: stamp },
      ],
    });
    expect(synced.status).toBe(200);
    const overview = await call("/v1/progress/overview?zone=UTC", owner);
    expect(overview.status).toBe(200);
    expect(overview.headers.get("cache-control")).toBe("private, no-store");
    expect(await overview.json()).toMatchObject({ workouts: 1, volumeKg: 320 });
    expect(
      await (await call("/v1/progress/overview?zone=UTC", other)).json(),
    ).toMatchObject({ workouts: 0, volumeKg: 0 });
    const route = `/v1/training/records?gymId=${session.gymId}`;
    expect(await (await call(route, owner)).json()).toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({
          exerciseId,
          metric: "heaviest",
          value: 40,
          sessionId: id,
        }),
      ]),
    });
    expect(await (await call(route, other)).json()).toEqual({ items: [] });
    expect(
      await (
        await call(`/v1/training/records?gymId=${crypto.randomUUID()}`, owner)
      ).json(),
    ).toEqual({ items: [] });
  });
  test("meal vision requires Premium and explicit consent, and resolves nutrients from the food catalog", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    let calls = 0;
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        billing: {
          subscriber: async () => ({
            productId: "rigor_premium_annual",
            store: "app_store",
            expiresAt: null,
            lifetime: true,
            trial: false,
            willRenew: false,
            billingIssue: false,
          }),
        },
        mealVision: async () => {
          calls++;
          return [
            { foodId: "taco-3", grams: 100, confidence: 0.8 },
            { foodId: "unlisted", grams: 25, confidence: 1 },
          ];
        },
      }),
    );
    await call("/v1/onboarding", owner, profile);
    await call("/v1/nutrition/profile", owner, {
      consent: "v1",
      meals: 4,
      mode: "maintain",
      restrictions: [],
      styles: [],
    });
    const jpeg = Buffer.from([
      255, 216, 255, 224, 0, 7, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 255, 217,
    ]).toString("base64");
    const route = "/v1/nutrition/meal-photos/analyze";
    expect((await call(route, owner, { jpeg, consent: "v1" })).status).toBe(
      402,
    );
    const recapRoute = "/v1/progress/recaps/202611";
    expect((await call(recapRoute, owner)).status).toBe(402);
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    const recap = await call(recapRoute, owner);
    expect(recap.status).toBe(200);
    expect(recap.headers.get("cache-control")).toBe("private, no-store");
    expect(await recap.json()).toMatchObject({
      recap: { workouts: 0, volumeKg: 0 },
    });
    expect(
      (await call(`${recapRoute}?zone=Invalid%2FZone`, owner)).status,
    ).toBe(400);
    const stamp = new Date().toISOString();
    const id = Bun.randomUUIDv7();
    const started = await call("/v1/training/sessions", owner, {
      clientId: id,
      date: stamp.slice(0, 10),
    });
    expect(started.status).toBe(200);
    const session = (await started.json()) as {
      day: { exercises: { exercise: { id: string } }[] };
    };
    const exerciseId = session.day.exercises[0]?.exercise.id;
    if (!exerciseId) throw new Error("Expected a planned exercise");
    const synced = await call(`/v1/training/sessions/${id}/commands`, owner, {
      commands: [
        {
          type: "log_set",
          clientId: Bun.randomUUIDv7(),
          occurredAt: stamp,
          entry: { exerciseId, set: 1, loadKg: 40, reps: 8 },
        },
        { type: "complete", clientId: Bun.randomUUIDv7(), occurredAt: stamp },
      ],
    });
    expect(synced.status).toBe(200);
    const currentRecap = `/v1/progress/recaps/${stamp.slice(0, 7).replace("-", "")}?zone=UTC`;
    expect(await (await call(currentRecap, owner)).json()).toMatchObject({
      recap: { workouts: 1, volumeKg: 320, sets: 1, exercises: 1 },
    });
    const other = await token(crypto.randomUUID());
    expect((await call("/v1/billing/sync", other, {}, "POST")).status).toBe(
      200,
    );
    expect(await (await call(currentRecap, other)).json()).toMatchObject({
      recap: { workouts: 0, volumeKg: 0 },
    });
    expect((await call(route, owner, { jpeg })).status).toBe(400);
    expect(
      await (await call(route, owner, { jpeg, consent: "v1" })).json(),
    ).toMatchObject({
      items: [{ foodId: "taco-3", grams: 100, macros: { kcal: 128.3 } }],
    });
    expect(calls).toBe(1);
    const userId = (await verify(`Bearer ${owner}`)).userId;
    const [logged] =
      await db.$client`select status, latency_ms from ai_requests where user_id = ${userId} and feature = 'meal_photo'`;
    expect(logged).toMatchObject({
      status: "succeeded",
      latency_ms: expect.any(Number),
    });
    await db.$client`insert into ai_requests (user_id, feature, model, prompt_version, latency_ms, status) select ${userId}, 'meal_photo', 'test', 'v1', 0, 'succeeded' from generate_series(1,18)`;
    await db.$client`insert into ai_requests (user_id, feature, model, prompt_version, latency_ms, status, created_at) values (${userId}, 'meal_photo', 'test', 'v1', 0, 'succeeded', now() - interval '1 day')`;
    const responses = await Promise.all([
      call(route, owner, { jpeg, consent: "v1" }),
      call(route, owner, { jpeg, consent: "v1" }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 429,
    ]);
    expect(calls).toBe(2);
  });
  test("signed meal photos queue once, return only to the owner and are purged when nutrition is disabled", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const removed: string[] = [];
    const storage = {
      put: async () => {},
      sign: async () => "",
      signUpload: async (path: string) =>
        `https://storage.example/${path}?token=signed`,
      download: async () =>
        Uint8Array.from([
          255, 216, 255, 224, 0, 7, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 255, 217,
        ]),
      remove: async (path: string) => {
        removed.push(path);
      },
    };
    let calls = 0;
    const notes: (string | undefined)[] = [];
    const fixed: unknown[] = [];
    const vision = async (
      _jpeg: string,
      note?: string,
      corrections: { name: string; hint: string }[] = [],
    ) => {
      calls++;
      if (corrections.length) fixed.push(corrections);
      else notes.push(note);
      return [{ foodId: "taco-3", grams: 100, confidence: 0.8 }];
    };
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        billing: premiumBilling,
        mealPhotoStorage: storage,
        mealVision: vision,
      }),
    );
    const base = "/v1/nutrition/meal-photos";
    expect((await call(`${base}/upload-url`, owner, {})).status).toBe(402);
    for (const auth of [owner, other]) {
      expect((await call("/v1/onboarding", auth, profile)).status).toBe(200);
      expect((await call("/v1/billing/sync", auth, {}, "POST")).status).toBe(
        200,
      );
      expect(
        (
          await call("/v1/nutrition/profile", auth, {
            mode: "maintain",
            meals: 4,
            restrictions: [],
            styles: [],
            consent: "v1",
          })
        ).status,
      ).toBe(200);
    }
    const upload = await call(`${base}/upload-url`, owner, {});
    expect(upload.status).toBe(200);
    const { id, storagePath, uploadUrl } = (await upload.json()) as {
      id: string;
      storagePath: string;
      uploadUrl: string;
    };
    expect(uploadUrl).toContain(storagePath);
    const body = {
      storagePath,
      mealSlot: "Almoço",
      note: "  arroz integral\n e frango   grelhado ",
      consent: "v1",
    };
    expect(
      (
        await call(`${base}/analyze`, owner, {
          ...body,
          note: "x".repeat(201),
        })
      ).status,
    ).toBe(400);
    expect((await call(`${base}/analyze`, other, body)).status).toBe(404);
    for (let i = 0; i < 2; i++)
      expect((await call(`${base}/analyze`, owner, body)).status).toBe(202);
    expect(calls).toBe(0);
    expect((await call(`${base}/${id}`, other)).status).toBe(404);
    expect(await (await call(`${base}/${id}`, owner)).json()).toMatchObject({
      status: "processing",
    });
    const handlers = new Map([
      ...mealPhotoJobs(storage, vision),
      ...billingJobs(premiumBilling),
      ...notificationJobs(),
      ...mealPlanJobs(),
      ...nutritionReviewJobs(),
      ...recapJobs(),
      ...summaryJobs(),
    ]);
    while (await runJob(db, handlers, new Date(Date.now() + 1000))) {}
    expect(await (await call(`${base}/${id}`, owner)).json()).toMatchObject({
      status: "ready",
      result: { items: [{ foodId: "taco-3", grams: 100 }] },
    });
    expect(calls).toBe(1);
    // The description reaches the model cleaned up, and is not stored.
    expect(notes).toEqual(["arroz integral e frango grelhado"]);
    // Retry with a correction: same photo, the model gets the TACO name and hint.
    const retry = `${base}/${id}/retry`;
    const fix = {
      corrections: [{ foodId: "taco-3", hint: " batata-doce\n " }],
    };
    expect((await call(retry, other, fix)).status).toBe(404);
    expect(
      (
        await call(retry, owner, {
          corrections: [{ foodId: "taco-3", hint: " " }],
        })
      ).status,
    ).toBe(422);
    expect((await call(retry, owner, fix)).status).toBe(202);
    expect(await (await call(`${base}/${id}`, owner)).json()).toMatchObject({
      status: "processing",
    });
    while (await runJob(db, handlers, new Date(Date.now() + 1000))) {}
    expect(calls).toBe(2);
    expect(fixed).toEqual([
      [{ name: "Arroz, tipo 1, cozido", hint: "batata-doce" }],
    ]);
    expect(await (await call(`${base}/${id}`, owner)).json()).toMatchObject({
      status: "ready",
    });
    expect(
      JSON.stringify(await (await call(`${base}/${id}`, owner)).json()),
    ).not.toContain("arroz integral");
    expect(
      (await call("/v1/nutrition/profile", owner, undefined, "DELETE")).status,
    ).toBe(200);
    expect((await call(`${base}/${id}`, owner)).status).toBe(404);
    while (await runJob(db, handlers, new Date(Date.now() + 1000))) {}
    expect(removed).toContain(storagePath);
  });
  test("rejects flagged social text and does not send text from non-members for screening", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const guest = await token(crypto.randomUUID());
    const screened: string[] = [];
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        textScreening: async (text) => {
          screened.push(text);
          if (text === "indisponível") throw new Error("provider unavailable");
          return text === "reprovado";
        },
      }),
    );
    const group = await call("/v1/social/groups", owner, {
      name: "Grupo teste",
      alias: "Atleta",
      target: 12,
    });
    expect(group.status).toBe(200);
    const { id: groupId } = (await group.json()) as { id: string };
    const route = "/v1/social/posts";
    expect(
      (await call(route, guest, { groupId, body: "sem acesso" })).status,
    ).toBe(404);
    expect(
      (await call(route, owner, { groupId, body: "reprovado" })).status,
    ).toBe(422);
    expect(
      (await call(route, owner, { groupId, body: "indisponível" })).status,
    ).toBe(503);
    const post = await call(route, owner, {
      groupId,
      body: "Treino concluído.",
    });
    expect(post.status).toBe(200);
    const { id } = (await post.json()) as { id: string };
    expect(
      (await call(`${route}/${id}/comments`, owner, { body: "reprovado" }))
        .status,
    ).toBe(422);
    expect(await (await call(`${route}/${id}/comments`, owner)).json()).toEqual(
      { items: [] },
    );
    expect(screened).toEqual([
      "reprovado",
      "indisponível",
      "Treino concluído.",
      "reprovado",
    ]);
  });
  test("volume and record challenges rank from completed workout events", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    const create = async (metric: string, target: number) =>
      call("/v1/social/groups", owner, {
        name: `Desafio ${metric}`,
        alias: "Capitão",
        target,
        metric,
      });
    expect((await create("sessions", 31)).status).toBe(422);
    expect((await create("prs", 301)).status).toBe(422);
    const volume = (await (await create("volume_kg", 50_000)).json()) as {
      id: string;
    };
    const records = (await (await create("prs", 5)).json()) as { id: string };
    expect(
      (await call("/v1/onboarding", owner, { ...profile, days: [1, 4] }))
        .status,
    ).toBe(200);
    for (const loadKg of [40, 40, 50]) {
      const id = Bun.randomUUIDv7();
      const started = await call("/v1/training/sessions", owner, {
        clientId: id,
        date: new Date().toISOString().slice(0, 10),
      });
      const session = (await started.json()) as {
        day: { exercises: { exercise: { id: string } }[] };
      };
      const exerciseId = session.day.exercises[0]?.exercise.id;
      const occurredAt = new Date().toISOString();
      expect(
        (
          await call(`/v1/training/sessions/${id}/commands`, owner, {
            commands: [
              {
                type: "log_set",
                clientId: Bun.randomUUIDv7(),
                occurredAt,
                entry: { exerciseId, set: 1, loadKg, reps: 5 },
              },
              { type: "complete", clientId: Bun.randomUUIDv7(), occurredAt },
            ],
          })
        ).status,
      ).toBe(200);
    }
    while (
      await dispatchEvent(db, eventHandlers(), new Date(Date.now() + 1000))
    ) {}
    expect(
      await (await call(`/v1/social/groups/${volume.id}`, owner)).json(),
    ).toMatchObject({
      metric: "volume_kg",
      ranking: [{ mine: true, total: 650 }],
    });
    const recordDetail = (await (
      await call(`/v1/social/groups/${records.id}`, owner)
    ).json()) as { metric: string; ranking: { total: number }[] };
    expect(recordDetail.metric).toBe("prs");
    expect(recordDetail.ranking[0]?.total).toBeGreaterThanOrEqual(1);
    expect(await (await call("/v1/social/groups", owner)).json()).toMatchObject(
      {
        items: expect.arrayContaining([
          expect.objectContaining({
            id: volume.id,
            metric: "volume_kg",
            target: 50_000,
          }),
        ]),
      },
    );
  });
  test("opt-in gym groups are suggested only to people with the same named gym", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const gym = `Smart Fit Paulista ${crypto.randomUUID().slice(0, 8)}`;
    const account = async (gymName: string) => {
      const auth = await token(crypto.randomUUID());
      expect(
        (await call("/v1/onboarding", auth, { ...profile, gymName })).status,
      ).toBe(200);
      return auth;
    };
    const owner = await account(gym);
    const sameGym = await account(` ${gym.toUpperCase()} `);
    const otherGym = await account(`${gym} Norte`);
    const generic = await account("Minha academia");
    const create = (auth: string, name: string, suggestToGym?: boolean) =>
      call("/v1/social/groups", auth, {
        name,
        alias: "Dono",
        target: 12,
        suggestToGym,
      });
    expect((await create(generic, "Sem academia", true)).status).toBe(422);
    const shared = (await (
      await create(owner, "Turma das 6h", true)
    ).json()) as { id: string };
    expect((await create(owner, "Privado")).status).toBe(200);
    const list = async (auth: string) =>
      (
        (await (await call("/v1/social/groups/suggested", auth)).json()) as {
          items: { id: string; name: string; members: number }[];
        }
      ).items;
    expect(await list(sameGym)).toEqual([
      expect.objectContaining({
        id: shared.id,
        name: "Turma das 6h",
        members: 1,
      }),
    ]);
    expect(await list(otherGym)).toEqual([]);
    expect(await list(generic)).toEqual([]);
    expect(await list(owner)).toEqual([]);
    const join = `/v1/social/groups/${shared.id}/join-suggested`;
    expect((await call(join, otherGym, { alias: "Intruso" })).status).toBe(404);
    expect((await call(join, sameGym, { alias: "Vizinha" })).status).toBe(200);
    expect(await list(sameGym)).toEqual([]);
    const detail = (await (
      await call(`/v1/social/groups/${shared.id}`, sameGym)
    ).json()) as { invite: string | null; ranking: unknown[] };
    expect(detail.invite).toBeNull();
    expect(detail.ranking).toHaveLength(2);
  });
  test("hourly maintenance closes expired challenges and notifies members only once", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const outsider = await token(crypto.randomUUID());
    const call = browser(makeApp({ db, verify, production: true }));
    const create = async (name: string) => {
      const response = await call("/v1/social/groups", owner, {
        name,
        alias: "Capitão",
        target: 12,
      });
      expect(response.status).toBe(200);
      return ((await response.json()) as { id: string }).id;
    };
    const expired = await create("Fim do mês");
    const active = await create("Novo desafio");
    const now = new Date(Date.now() + 1000);
    await db.$client`update groups set ends_at = ${now.toISOString()} where id = ${expired}`;
    const route = `/v1/social/groups/${expired}`;
    expect(await (await call(route, owner)).json()).toMatchObject({
      closedAt: null,
    });
    await scheduleReminders(db, new Date(now.getTime() - 1));
    expect(await (await call(route, owner)).json()).toMatchObject({
      closedAt: null,
    });
    await Promise.all([scheduleReminders(db, now), scheduleReminders(db, now)]);
    await scheduleReminders(db, new Date(now.getTime() + 1));
    expect(await (await call(route, owner)).json()).toMatchObject({
      closedAt: now.toISOString(),
    });
    expect(
      await (await call(`/v1/social/groups/${active}`, owner)).json(),
    ).toMatchObject({ closedAt: null });
    expect((await call(route, outsider)).status).toBe(404);
    const [receipt] =
      await db.$client`select user_id from notification_receipts where key = ${`challenge-closed:${expired}`}`;
    expect(receipt?.user_id).toBe(userId);
    const jobs =
      await db.$client`select payload from jobs where type = 'push.send' and payload->>'route' = ${`/social/grupo/${expired}`}`;
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.payload).toMatchObject({
      userId,
      kind: "challenge_closed",
    });
    const xp = async () =>
      (
        (await (
          await call("/v1/gamification/summary?timeZone=UTC", owner)
        ).json()) as { xp: number }
      ).xp;
    const before = await xp();
    const winning = await call("/v1/social/groups", owner, {
      name: "Meta fácil",
      alias: "Capitão",
      target: 1,
    });
    const won = ((await winning.json()) as { id: string }).id;
    const losing = await call("/v1/social/groups", owner, {
      name: "Meta alta",
      alias: "Capitão",
      target: 5,
    });
    const lost = ((await losing.json()) as { id: string }).id;
    for (const groupId of [won, lost])
      await db.$client`insert into challenge_sessions (group_id, user_id, session_id) values (${groupId}, ${userId}, ${crypto.randomUUID()})`;
    const later = new Date(Date.now() + 2000);
    await db.$client`update groups set ends_at = ${later.toISOString()} where id in (${won}, ${lost})`;
    await scheduleReminders(db, later);
    while (
      await dispatchEvent(db, eventHandlers(), new Date(Date.now() + 5000))
    ) {}
    await scheduleReminders(db, new Date(later.getTime() + 1));
    while (
      await dispatchEvent(db, eventHandlers(), new Date(Date.now() + 5000))
    ) {}
    const wins =
      await db.$client`select group_id from challenge_wins where user_id = ${userId}`;
    expect(wins.map((row) => row.group_id)).toEqual([won]);
    expect(await xp()).toBe(before + 300);
  });
  test("private challenge rankings require membership and hide invitation from guests", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const created = await call("/v1/social/groups", owner, {
      name: "Turma da manhã",
      alias: "Capitão",
      target: 12,
    });
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: string };
    const route = `/v1/social/groups/${id}`;
    expect((await call(route, other)).status).toBe(404);
    const { invite } = (await (await call(route, owner)).json()) as {
      invite: string;
    };
    expect(invite).toMatch(/^[0-9a-f]{24}$/);
    expect(
      (
        await call("/v1/social/groups/join", other, {
          code: invite,
          alias: "Corredor",
        })
      ).status,
    ).toBe(200);
    expect(await (await call(route, other)).json()).toMatchObject({
      invite: null,
      ranking: [
        { alias: "Capitão", mine: false, total: 0 },
        { alias: "Corredor", mine: true, total: 0 },
      ],
    });
    expect((await call("/v1/onboarding", other, profile)).status).toBe(200);
    const sessionId = Bun.randomUUIDv7();
    const stamp = new Date().toISOString();
    const started = await call("/v1/training/sessions", other, {
      clientId: sessionId,
      date: stamp.slice(0, 10),
    });
    expect(started.status).toBe(200);
    const session = (await started.json()) as {
      day: { exercises: { exercise: { id: string } }[] };
    };
    const exerciseId = session.day.exercises[0]?.exercise.id;
    const occurredAt = new Date().toISOString();
    const commands = {
      commands: [
        {
          type: "log_set",
          clientId: Bun.randomUUIDv7(),
          occurredAt,
          entry: { exerciseId, set: 1, loadKg: 40, reps: 5 },
        },
        { type: "complete", clientId: Bun.randomUUIDv7(), occurredAt },
      ],
    };
    const trainingRoute = `/v1/training/sessions/${sessionId}/commands`;
    expect((await call(trainingRoute, other, commands)).status).toBe(200);
    expect((await call(trainingRoute, other, commands)).status).toBe(200);
    const { userId } = await verify(`Bearer ${other}`);
    await db.transaction(async (tx) => {
      const type = "training.session_completed";
      await publish(tx, {
        id: crypto.randomUUID(),
        type,
        userId,
        payload: { sessionId },
        occurredAt: new Date(occurredAt),
      });
      await publish(tx, {
        id: crypto.randomUUID(),
        type,
        userId,
        payload: { sessionId: crypto.randomUUID() },
        occurredAt: new Date(Date.now() - 86_400_000),
      });
      await publish(tx, {
        id: crypto.randomUUID(),
        type,
        userId,
        payload: { sessionId: crypto.randomUUID() },
        occurredAt: new Date(Date.now() + 31 * 86_400_000),
      });
    });
    while (
      await dispatchEvent(db, eventHandlers(), new Date(Date.now() + 1000))
    ) {}
    expect(await (await call(route, owner)).json()).toMatchObject({
      ranking: [
        { alias: "Corredor", mine: false, total: 1 },
        { alias: "Capitão", mine: true, total: 0 },
      ],
    });
    const post = await call("/v1/social/posts", owner, {
      groupId: id,
      body: "Treino feito.",
    });
    expect(post.status).toBe(200);
    const postId = ((await post.json()) as { id: string }).id;
    const postRoute = `/v1/social/posts/${postId}`;
    const visitor = await token(crypto.randomUUID());
    expect(await (await call("/v1/social/feed", visitor)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    expect(
      (await call(`${postRoute}/comments`, visitor, { body: "Não participa" }))
        .status,
    ).toBe(404);
    expect(
      (await call(`${postRoute}/comments`, other, { body: "Boa!" })).status,
    ).toBe(200);
    for (let i = 0; i < 2; i++)
      expect(
        (await call(`${postRoute}/reaction`, other, { active: true })).status,
      ).toBe(200);
    expect(await (await call("/v1/social/feed", other)).json()).toMatchObject({
      items: [
        {
          id: postId,
          author: "Capitão",
          reactions: 1,
          reacted: true,
          comments: 1,
        },
      ],
    });
    expect(
      await (await call(`${postRoute}/comments`, other)).json(),
    ).toMatchObject({
      items: [{ author: "Corredor", body: "Boa!", mine: true }],
    });
    for (const member of [
      other,
      await token(crypto.randomUUID()),
      await token(crypto.randomUUID()),
    ]) {
      await call("/v1/social/groups/join", member, {
        code: invite,
        alias: "Atleta",
      });
      expect((await call(`${postRoute}/report`, member, {})).status).toBe(200);
    }
    expect(await (await call("/v1/social/feed", owner)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    const moderation = `${route}/moderation`;
    expect((await call(moderation, other)).status).toBe(404);
    const queue = await call(moderation, owner);
    expect(queue.headers.get("cache-control")).toBe("private, no-store");
    expect(await queue.json()).toEqual({
      items: [
        {
          postId,
          targetId: postId,
          kind: "post",
          body: "Treino feito.",
          hidden: true,
          mine: true,
          total: 3,
        },
      ],
    });
    expect(
      (
        await call(moderation, owner, {
          postId,
          targetId: postId,
          decision: "keep",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call(moderation, owner, {
          postId,
          targetId: postId,
          decision: "hide",
        })
      ).status,
    ).toBe(200);
    expect(await (await call(moderation, owner)).json()).toEqual({ items: [] });
    const postByMember = await call("/v1/social/posts", other, {
      groupId: id,
      body: "Conteúdo para revisão.",
    });
    expect(postByMember.status).toBe(200);
    const targetId = ((await postByMember.json()) as { id: string }).id;
    const blockRoute = `/v1/social/posts/${targetId}/block-author`;
    expect((await call(blockRoute, visitor, {})).status).toBe(404);
    expect((await call(blockRoute, owner, {})).status).toBe(200);
    expect(await (await call("/v1/social/feed", owner)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    expect(
      (await call(`/v1/social/posts/${targetId}/comments`, owner)).status,
    ).toBe(404);
    const blocked = (await (await call("/v1/social/blocks", owner)).json()) as {
      items: { id: string }[];
    };
    expect(blocked.items).toHaveLength(1);
    const removeBlock = `/v1/social/blocks/${blocked.items[0]?.id}`;
    expect((await call(removeBlock, other, undefined, "DELETE")).status).toBe(
      200,
    );
    expect(
      (await call(`/v1/social/posts/${targetId}/comments`, owner)).status,
    ).toBe(404);
    expect((await call(removeBlock, owner, undefined, "DELETE")).status).toBe(
      200,
    );
    expect(
      (await call(`/v1/social/posts/${targetId}/comments`, owner)).status,
    ).toBe(200);
    expect(
      (await call(`/v1/social/posts/${targetId}/report`, owner, {})).status,
    ).toBe(200);
    expect(
      (
        await call(moderation, owner, {
          postId: targetId,
          targetId,
          decision: "keep",
        })
      ).status,
    ).toBe(200);
    expect(await (await call(moderation, owner)).json()).toEqual({ items: [] });
    expect((await call(postRoute, other, undefined, "DELETE")).status).toBe(
      404,
    );
    expect((await call(postRoute, owner, undefined, "DELETE")).status).toBe(
      200,
    );
    expect((await call(route, other, undefined, "DELETE")).status).toBe(200);
    expect((await call(route, other)).status).toBe(404);
  });
  test("the session starts the plan day the app showed; a new plan restarts the cycle", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    expect(
      (
        await call("/v1/onboarding", owner, {
          ...profile,
          modalities: ["strength"],
        })
      ).status,
    ).toBe(200);
    const plan = (await (await call("/v1/program", owner)).json()) as {
      program: { startedAt?: string; days: { label: string }[] };
    };
    expect(plan.program.startedAt).toBeDefined();
    const started = await call("/v1/training/sessions", owner, {
      clientId: Bun.randomUUIDv7(),
      date: "2026-12-29",
      dayIndex: 1,
    });
    expect(started.status).toBe(200);
    expect(
      ((await started.json()) as { day: { label: string } }).day.label,
    ).toBe(plan.program.days[1]?.label ?? "B");
    expect(
      (
        await call("/v1/training/sessions", owner, {
          clientId: Bun.randomUUIDv7(),
          date: "2026-12-29",
          dayIndex: 99,
        })
      ).status,
    ).toBe(400);
  });
  test("training elsewhere adapts only that session to the place", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    expect(
      (
        await call("/v1/onboarding", owner, {
          ...profile,
          modalities: ["strength"],
        })
      ).status,
    ).toBe(200);
    const start = (place: unknown) =>
      call("/v1/training/sessions", owner, {
        clientId: Bun.randomUUIDv7(),
        date: "2026-12-29",
        place,
      });
    expect((await start({ kind: "beach" })).status).toBe(400);
    expect(
      (await start({ kind: "gym", gymId: crypto.randomUUID() })).status,
    ).toBe(404);
    const away = await start({ kind: "bodyweight" });
    expect(away.status).toBe(200);
    const session = (await away.json()) as {
      gymId?: string;
      place?: { kind: string; equipment: string[] };
      day: { exercises: { exercise: { equipment: string[] } }[] };
    };
    expect(session.place).toEqual({ kind: "bodyweight", equipment: [] });
    expect(session.gymId).toBeUndefined();
    expect(session.day.exercises.length).toBeGreaterThan(0);
    expect(
      session.day.exercises.every(
        (item) => item.exercise.equipment.length === 0,
      ),
    ).toBe(true);
    // The plan itself keeps the gym exercises.
    const plan = (await (await call("/v1/program", owner)).json()) as {
      program: {
        days: { exercises: { exercise: { equipment: string[] } }[] }[];
      };
    };
    expect(
      plan.program.days.some((day) =>
        day.exercises.some((item) => item.exercise.equipment.length > 0),
      ),
    ).toBe(true);
  });
  test("hybrid plans: cardio-only days start, log blocks and complete", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const owner = await token(crypto.randomUUID());
    expect(
      (
        await call("/v1/onboarding", owner, {
          ...profile,
          modalities: ["cardio", "unknown"],
        })
      ).status,
    ).toBe(400);
    const generated = await call("/v1/onboarding", owner, {
      ...profile,
      modalities: ["cardio", "mobility"],
      priority: "cardio",
      cardio: "bike",
    });
    expect(generated.status).toBe(200);
    const id = Bun.randomUUIDv7();
    const start = await call("/v1/training/sessions", owner, {
      clientId: id,
      date: "2026-11-26",
    });
    expect(start.status).toBe(200);
    const session = (await start.json()) as {
      day: {
        exercises: unknown[];
        blocks: { id: string; kind: string; minutes: number }[];
      };
    };
    expect(session.day.exercises).toEqual([]);
    const cardio = session.day.blocks.find((block) => block.kind === "cardio");
    expect(cardio).toBeDefined();
    const occurredAt = new Date().toISOString();
    const sync = await call(`/v1/training/sessions/${id}/commands`, owner, {
      commands: [
        {
          clientId: Bun.randomUUIDv7(),
          occurredAt,
          type: "log_block",
          blockId: cardio?.id,
          minutes: 40,
          rpe: 6,
          distanceKm: 18.5,
        },
        { clientId: Bun.randomUUIDv7(), occurredAt, type: "complete" },
      ],
    });
    expect(sync.status).toBe(200);
    const done = (await (
      await call(`/v1/training/sessions/${id}`, owner)
    ).json()) as { completedAt?: string; blockLogs?: Record<string, unknown> };
    expect(done.completedAt).toBeDefined();
    expect(done.blockLogs?.[cardio?.id ?? ""]).toEqual({
      minutes: 40,
      rpe: 6,
      distanceKm: 18.5,
    });
    const changed = await call(
      "/v1/program/routine",
      owner,
      { modalities: ["strength", "mobility"], priority: "strength" },
      "PUT",
    );
    expect(changed.status).toBe(200);
    const routine = (await changed.json()) as {
      name: string;
      profile: { modalities: string[] };
      days: { exercises: unknown[] }[];
    };
    expect(routine.name).toBe("Musculação + Mobilidade");
    expect(routine.profile.modalities).toEqual(["strength", "mobility"]);
    expect(routine.days.every((day) => day.exercises.length > 0)).toBe(true);
    expect(
      (await call("/v1/program/routine", owner, { modalities: [] }, "PUT"))
        .status,
    ).toBe(400);
    // 7 days: fine with mobility (one light day), refused with lifting only.
    const seven = { ...profile, days: [1, 2, 3, 4, 5, 6, 7] };
    const weekly = await token(crypto.randomUUID());
    expect(
      (
        await call("/v1/onboarding", weekly, {
          ...seven,
          modalities: ["strength", "mobility"],
        })
      ).status,
    ).toBe(200);
    const week = (await (await call("/v1/program", weekly)).json()) as {
      program: {
        days: { focus: string; exercises: unknown[]; blocks?: unknown[] }[];
      };
    };
    expect(week.program.days).toHaveLength(7);
    expect(
      week.program.days.every(
        (day) => day.exercises.length || day.blocks?.length,
      ),
    ).toBe(true);
    expect(week.program.days.some((day) => day.focus === "Mobilidade")).toBe(
      true,
    );
    expect(
      (
        await call(
          "/v1/program/routine",
          weekly,
          { modalities: ["strength"] },
          "PUT",
        )
      ).status,
    ).toBe(422);
    expect(
      (await call("/v1/onboarding", await token(crypto.randomUUID()), seven))
        .status,
    ).toBe(422);
    // "Foco extra": up to two areas, stored in the profile; [] clears it.
    const focused = (await (
      await call(
        "/v1/program/routine",
        owner,
        { modalities: ["strength"], focus: ["arms", "core"] },
        "PUT",
      )
    ).json()) as {
      profile: { focus?: string[] };
      days: {
        exercises: { priority?: boolean; exercise: { pattern: string } }[];
      }[];
    };
    expect(focused.profile.focus).toEqual(["arms", "core"]);
    expect(
      focused.days.flatMap((day) =>
        day.exercises.filter(
          (item) => item.priority && item.exercise.pattern !== "core",
        ),
      ).length,
    ).toBeGreaterThan(0);
    for (const focus of [["arms", "core", "neck"], ["wings"], ["arms", "arms"]])
      expect(
        (
          await call(
            "/v1/program/routine",
            owner,
            { modalities: ["strength"], focus },
            "PUT",
          )
        ).status,
      ).toBe(400);
    // Days and session length change without redoing the onboarding.
    const moved = (await (
      await call(
        "/v1/program/routine",
        owner,
        {
          modalities: ["strength", "mobility"],
          days: [2, 4, 6],
          durationMin: 45,
        },
        "PUT",
      )
    ).json()) as {
      profile: { days: number[]; durationMin: number };
      days: { weekday: number }[];
    };
    expect(moved.profile.days).toEqual([2, 4, 6]);
    expect(moved.profile.durationMin).toBe(45);
    expect(moved.days.map((day) => day.weekday)).toEqual([2, 4, 6]);
    expect(
      (
        await call(
          "/v1/program/routine",
          owner,
          { modalities: ["strength"], days: [1] },
          "PUT",
        )
      ).status,
    ).toBe(400);
    const cleared = (await (
      await call(
        "/v1/program/routine",
        owner,
        { modalities: ["strength"], focus: [] },
        "PUT",
      )
    ).json()) as { profile: { focus?: string[] } };
    expect(cleared.profile.focus).toEqual([]);
  });
  test("water: health consent, owner-scoped logs, reminder and revocation", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const other = await token(crypto.randomUUID());
    expect(
      (await call("/v1/onboarding", owner, { ...profile, weightKg: 80 }))
        .status,
    ).toBe(200);
    const day = "2026-12-10";
    const log = (who: string, ml: number, id = Bun.randomUUIDv7()) =>
      call("/v1/nutrition/water", who, { id, date: day, ml });
    expect((await log(owner, 250)).status).toBe(403);
    await call("/v1/me/consents", owner, {
      purpose: "health_data",
      granted: true,
      version: "v1",
    });
    expect((await log(owner, 20)).status).toBe(400);
    const id = Bun.randomUUIDv7();
    expect((await log(owner, 500, id)).status).toBe(200);
    expect((await log(owner, 500, id)).status).toBe(200);
    const listed = (await (
      await call(`/v1/nutrition/water/days/${day}`, owner)
    ).json()) as {
      totalMl: number;
      items: { id: string }[];
      reminder: boolean;
    };
    expect(listed).toMatchObject({ totalMl: 500, reminder: true });
    expect(listed.items).toHaveLength(1);
    expect(
      (
        (await (
          await call(`/v1/nutrition/water/days/${day}`, other)
        ).json()) as {
          totalMl: number;
        }
      ).totalMl,
    ).toBe(0);
    expect(
      (await call(`/v1/nutrition/water/logs/${id}`, other, undefined, "DELETE"))
        .status,
    ).toBe(404);
    // 500 ml of a 2,750 ml target (80 kg, rest day) → reminder.
    expect(await waterReminderNeeded(db, userId, day, 7)).toBe(true);
    await log(owner, 750);
    expect(await waterReminderNeeded(db, userId, day, 7)).toBe(false);
    await call("/v1/nutrition/water/reminder", owner, { on: false }, "PUT");
    await call(`/v1/nutrition/water/logs/${id}`, owner, undefined, "DELETE");
    expect(await waterReminderNeeded(db, userId, day, 7)).toBe(false);
    await call("/v1/me/consents", owner, {
      purpose: "health_data",
      granted: false,
      version: "v1",
    });
    expect(
      (
        (await (
          await call(`/v1/nutrition/water/days/${day}`, owner)
        ).json()) as {
          totalMl: number;
        }
      ).totalMl,
    ).toBe(0);
  });
  test("supplements: consent, owner-scoped checklist, reminder and revocation", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const other = await token(crypto.randomUUID());
    const day = "2026-12-10";
    const id = Bun.randomUUIDv7();
    const body = {
      id,
      date: day,
      name: "Creatina",
      dose: 5,
      unit: "g",
      reminderHour: 8,
      catalogId: "creatine",
    };
    expect((await call("/v1/nutrition/supplements", owner, body)).status).toBe(
      403,
    );
    await call("/v1/me/consents", owner, {
      purpose: "health_data",
      granted: true,
      version: "v1",
    });
    expect(
      (await call("/v1/nutrition/supplements", owner, { ...body, unit: "kg" }))
        .status,
    ).toBe(400);
    const added = await call("/v1/nutrition/supplements", owner, body);
    expect(added.status).toBe(200);
    expect(
      ((await added.json()) as { items: { taken: boolean }[] }).items,
    ).toMatchObject([{ name: "Creatina", dose: 5, unit: "g", taken: false }]);
    expect(await supplementReminderNeeded(db, userId, day, 8)).toBe(true);
    expect(await supplementReminderNeeded(db, userId, day, 9)).toBe(false);
    const route = `/v1/nutrition/supplements/items/${id}/days/${day}`;
    expect((await call(route, other, { taken: true }, "PUT")).status).toBe(404);
    const marked = (await (
      await call(route, owner, { taken: true }, "PUT")
    ).json()) as { items: { taken: boolean }[] };
    expect(marked.items[0]?.taken).toBe(true);
    expect(await supplementReminderNeeded(db, userId, day, 8)).toBe(false);
    await call(route, owner, { taken: false }, "PUT");
    const edit = `/v1/nutrition/supplements/items/${id}`;
    const changes = {
      name: "Creatina",
      dose: 3,
      unit: "g",
      reminderHour: null,
    };
    expect((await call(edit, other, changes, "PATCH")).status).toBe(404);
    expect(
      (await call(edit, owner, { ...changes, name: "   " }, "PATCH")).status,
    ).toBe(400);
    expect((await call(edit, owner, changes, "PATCH")).status).toBe(200);
    expect(
      (
        (await (
          await call(`/v1/nutrition/supplements/days/${day}`, owner)
        ).json()) as {
          items: { name: string; dose: number; reminderHour?: number }[];
        }
      ).items[0],
    ).toMatchObject({ name: "Creatina", dose: 3 });
    expect(await supplementReminderNeeded(db, userId, day, 8)).toBe(false);
    expect(
      (
        (await (
          await call(`/v1/nutrition/supplements/days/${day}`, other)
        ).json()) as { items: unknown[] }
      ).items,
    ).toEqual([]);
    await call("/v1/me/consents", owner, {
      purpose: "health_data",
      granted: false,
      version: "v1",
    });
    expect(
      (
        (await (
          await call(`/v1/nutrition/supplements/days/${day}`, owner)
        ).json()) as { items: unknown[] }
      ).items,
    ).toEqual([]);
  });
  test("activities outside the plan: owner-scoped, idempotent, streak and export", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const call = browser(makeApp({ db, verify, production: true }));
    const userId = crypto.randomUUID();
    const owner = await token(userId);
    const other = await token(crypto.randomUUID());
    expect((await call("/v1/onboarding", owner, profile)).status).toBe(200);
    const today = new Date().toISOString().slice(0, 10);
    const id = Bun.randomUUIDv7();
    const body = {
      id,
      type: "football",
      date: today,
      today,
      minutes: 60,
      rpe: 7,
    };
    expect((await call("/v1/activities", owner, body)).status).toBe(200);
    expect((await call("/v1/activities", owner, body)).status).toBe(200);
    expect((await call("/v1/activities", other, body)).status).toBe(409);
    expect(
      (
        await call("/v1/activities", owner, {
          ...body,
          id: Bun.randomUUIDv7(),
          distanceKm: 3,
        })
      ).status,
    ).toBe(422);
    const tomorrowPlus = new Date(Date.now() + 3 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(
      (
        await call("/v1/activities", owner, {
          ...body,
          id: Bun.randomUUIDv7(),
          date: tomorrowPlus,
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await call("/v1/activities", owner, {
          ...body,
          id: Bun.randomUUIDv7(),
          type: "run",
          distanceKm: 5,
          rpe: 4,
        })
      ).status,
    ).toBe(200);
    const listed = (await (
      await call(`/v1/activities?from=${today}`, owner)
    ).json()) as { items: { id: string; type: string }[] };
    expect(listed.items).toHaveLength(2);
    expect(
      (
        (await (await call(`/v1/activities?from=${today}`, other)).json()) as {
          items: unknown[];
        }
      ).items,
    ).toEqual([]);
    for (let i = 0; i < 8; i++)
      await call("/v1/activities", owner, { ...body, id: Bun.randomUUIDv7() });
    expect(
      (await call("/v1/activities", owner, { ...body, id: Bun.randomUUIDv7() }))
        .status,
    ).toBe(422);
    const summary = (await (
      await call("/v1/gamification/summary?timeZone=UTC", owner)
    ).json()) as { protection: { remaining: number } };
    expect(summary.protection.remaining).toBe(0);
    const [exported] =
      await db.$client`select count(*)::int as n from activities where user_id = ${userId}`;
    expect(exported?.n).toBe(10);
    expect(
      (await call(`/v1/activities/${id}`, other, undefined, "DELETE")).status,
    ).toBe(404);
    expect(
      (await call(`/v1/activities/${id}`, owner, undefined, "DELETE")).status,
    ).toBe(200);
  });
});
