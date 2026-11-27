import { afterAll, describe, expect, test } from "bun:test";
import { latestReviewWeek, offsetDate } from "@rigor/domain/nutrition-review";
import type { OnboardingInput } from "@rigor/shared-types";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { unzipSync } from "fflate";
import { SignJWT } from "jose";
import { makeApp } from "./app";
import { expireInactiveSessions } from "./modules/training";
import { connect, type Db } from "./platform/db";
import { verifier } from "./platform/http";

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

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("Postgres: onboarding and sync", () => {
  const db = url ? connect(url) : undefined;
  afterAll(async () => {
    await db?.$client.end();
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
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
        summaryWriter: async (facts) => {
          callsToAi++;
          expect(facts).toEqual({
            exerciseCount: 1,
            setCount: 1,
            volumeKg: 320,
          });
          return {
            headline: "Treino registrado",
            body: "Confira os dados da série que você registrou.",
          };
        },
      }),
    );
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
          entry: { exerciseId, set: 1, loadKg: 40, reps: 8 },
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
    expect(
      await (await call(`${route}/summary`, owner, { consent: "v1" })).json(),
    ).toMatchObject({ status: "ready", headline: "Treino registrado" });
    expect(
      await (await call(`${route}/summary`, owner, { consent: "v1" })).json(),
    ).toMatchObject({ status: "ready" });
    expect(callsToAi).toBe(1);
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
    const call = browser(makeApp({ db, verify, production: true }));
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
    const planRoute = `/v1/nutrition/meal-plans/${day}`;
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
    ).toEqual({ profile: null, weeklyOffset: 0, items: [] });
    expect(await (await call(planRoute, owner)).json()).toEqual({ plan: null });
  });
  test("shopping consolidates two saved days and keeps checkmarks private", async () => {
    if (!db) return;
    await migrate(db, {
      migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    });
    const owner = await token(crypto.randomUUID());
    const other = await token(crypto.randomUUID());
    const call = browser(makeApp({ db, verify, production: true }));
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
    const call = browser(
      makeApp({
        db,
        verify,
        production: true,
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
    const exported = await call("/v1/me/export", owner, {}, "POST");
    expect(exported.status).toBe(200);
    expect(exported.headers.get("cache-control")).toBe("no-store");
    const { zip } = (await exported.json()) as { zip: string };
    const contents = unzipSync(Buffer.from(zip, "base64"));
    expect(Object.keys(contents)).toContain("plano.json");
    expect(Buffer.from(contents["conta.json"] ?? []).toString()).toContain(
      userId,
    );
    expect(
      Object.values(contents).some((file) =>
        Buffer.from(file).toString().includes("private-token"),
      ),
    ).toBe(false);
    expect((await call("/v1/me", owner, undefined, "DELETE")).status).toBe(200);
    expect(revoked).toEqual(["private-token"]);
    expect(removed).toEqual([userId]);
    expect((await call("/v1/me", owner)).status).toBe(403);
    expect(
      await db.$client`select id from users where id=${userId}`,
    ).toHaveLength(0);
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
            { foodId: "rice", grams: 100, confidence: 0.8 },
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
    expect((await call("/v1/billing/sync", owner, {}, "POST")).status).toBe(
      200,
    );
    expect((await call(route, owner, { jpeg })).status).toBe(400);
    expect(
      await (await call(route, owner, { jpeg, consent: "v1" })).json(),
    ).toMatchObject({
      items: [{ foodId: "rice", grams: 100, macros: { kcal: 128 } }],
    });
    expect(calls).toBe(1);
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
    expect((await call(postRoute, other, undefined, "DELETE")).status).toBe(
      404,
    );
    expect((await call(postRoute, owner, undefined, "DELETE")).status).toBe(
      200,
    );
    expect((await call(route, other, undefined, "DELETE")).status).toBe(200);
    expect((await call(route, other)).status).toBe(404);
  });
});
