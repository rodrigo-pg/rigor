import { timingSafeEqual } from "node:crypto";
import { freeQuota, normalizeCountry } from "@rigor/domain/billing";
import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { createLogger } from "../../platform/logger";
import { enqueue, publish } from "../../platform/work";
import { lockUser } from "../identity";
import { billingCustomers, billingEvents } from "./schema";

export type Subscriber = {
  productId: string;
  store: string | null;
  expiresAt: Date | null;
  lifetime: boolean;
  trial: boolean;
  willRenew: boolean;
  billingIssue: boolean;
} | null;
export type BillingOptions = {
  enforce?: boolean;
  subscriber?: (userId: string) => Promise<Subscriber>;
  webhookAuth?: string;
};
const subscription = z.object({
  store: z.string().optional(),
  period_type: z.string().optional(),
  unsubscribe_detected_at: z.string().nullish(),
  billing_issues_detected_at: z.string().nullish(),
  grace_period_expires_date: z.iso.datetime({ offset: true }).nullish(),
});
const response = z.object({
  subscriber: z.object({
    entitlements: z.record(
      z.string(),
      z.object({
        product_identifier: z.string(),
        expires_date: z.iso.datetime({ offset: true }).nullable(),
        grace_period_expires_date: z.iso.datetime({ offset: true }).nullish(),
      }),
    ),
    subscriptions: z.record(z.string(), subscription),
  }),
});
const log = createLogger("Billing");
/**
 * Reads the subscriber from RevenueCat. `entitlementId` must match the
 * entitlement identifier in the RevenueCat dashboard (default "premium").
 */
export function revenueCat(
  key: string,
  fetcher = fetch,
  entitlementId = "premium",
) {
  return async (userId: string): Promise<Subscriber> => {
    let stage = "request";
    try {
      const res = await fetcher(
        `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
        {
          headers: {
            authorization: `Bearer ${key}`,
            accept: "application/json",
          },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (res.status === 404) {
        log.warn("revenuecat_subscriber_not_found");
        return null;
      }
      if (!res.ok) {
        stage = `http_${res.status}`;
        throw new Error();
      }
      stage = "response_invalid";
      const { subscriber } = response.parse(await res.json());
      const entitlement = subscriber.entitlements[entitlementId];
      if (!entitlement) {
        // Ids only (no personal data): tells a misnamed entitlement apart from
        // a purchase that never reached this user.
        log.warn("revenuecat_entitlement_missing", {
          expected: entitlementId,
          found: Object.keys(subscriber.entitlements).join(",") || "none",
          subscriptions: Object.keys(subscriber.subscriptions).length,
        });
        return null;
      }
      const sub = subscriber.subscriptions[entitlement.product_identifier];
      const expiration = entitlement.expires_date;
      const expiresAt = expiration
        ? new Date(
            Math.max(
              Date.parse(expiration),
              Date.parse(
                entitlement.grace_period_expires_date ??
                  sub?.grace_period_expires_date ??
                  expiration,
              ),
            ),
          )
        : null;
      return {
        productId: entitlement.product_identifier,
        store: sub?.store ?? null,
        expiresAt,
        lifetime: expiration === null,
        trial: sub?.period_type === "trial",
        willRenew: Boolean(sub && expiration && !sub.unsubscribe_detected_at),
        billingIssue: Boolean(sub?.billing_issues_detected_at),
      };
    } catch {
      log.warn("revenuecat_unavailable", { reason: stage });
      throw new AppError(
        503,
        "BILLING_STORE_UNAVAILABLE",
        "A loja não respondeu. Tente novamente.",
      );
    }
  };
}
async function customer(db: Db | Tx, userId: string) {
  return (
    await db
      .select()
      .from(billingCustomers)
      .where(eq(billingCustomers.userId, userId))
  )[0];
}
export async function lockRegion(db: Db, userId: string, input: string) {
  const region = normalizeCountry(input);
  if (!region)
    throw new AppError(400, "BILLING_REGION_INVALID", "Região inválida.");
  await db
    .insert(billingCustomers)
    .values({ userId, region })
    .onConflictDoNothing();
  await db
    .update(billingCustomers)
    .set({ region })
    .where(
      and(eq(billingCustomers.userId, userId), isNull(billingCustomers.region)),
    );
  return { country: (await customer(db, userId))?.region ?? region };
}
export async function premiumAudience(db: Db, now: Date) {
  return db
    .select({ userId: billingCustomers.userId })
    .from(billingCustomers)
    .where(
      or(
        eq(billingCustomers.lifetime, true),
        gt(billingCustomers.expiresAt, now),
      ),
    );
}
export async function status(
  db: Db | Tx,
  id: string,
  used: number,
  options: BillingOptions,
) {
  const item = await customer(db, id);
  const premium = Boolean(
    item?.lifetime ||
      (item?.expiresAt && item.expiresAt.getTime() > Date.now()),
  );
  return {
    premium,
    trial: premium && (item?.trial ?? false),
    expiresAt: item?.expiresAt?.toISOString() ?? null,
    willRenew: premium && (item?.willRenew ?? false),
    billingIssue: item?.billingIssue ?? false,
    store: item?.store ?? null,
    productId: item?.productId ?? null,
    freeQuota: freeQuota(item?.region ?? null, used),
    quotaEnforced: Boolean(options.enforce),
    purchasesEnabled: Boolean(options.subscriber),
    manageUrl:
      item?.store === "app_store"
        ? "https://apps.apple.com/account/subscriptions"
        : item?.store === "play_store"
          ? "https://play.google.com/store/account/subscriptions"
          : null,
  };
}
export async function assertQuota(
  db: Tx,
  id: string,
  used: number,
  options: BillingOptions,
) {
  const result = await status(db, id, used, options);
  if (options.enforce && !result.premium && result.freeQuota.remaining === 0)
    throw new AppError(
      402,
      "BILLING_FREE_QUOTA_EXCEEDED",
      "Sua cota de treinos grátis acabou.",
    );
  return { countsForQuota: !result.premium };
}
export async function refresh(
  db: Db | Tx,
  id: string,
  options: BillingOptions,
) {
  if (!options.subscriber)
    throw new AppError(
      503,
      "BILLING_NOT_CONFIGURED",
      "Compras ainda não estão disponíveis.",
    );
  const checkedAt = new Date();
  const sub = await options.subscriber(id);
  const values = {
    productId: sub?.productId ?? null,
    store: sub?.store ?? null,
    expiresAt: sub?.expiresAt ?? null,
    lifetime: sub?.lifetime ?? false,
    trial: sub?.trial ?? false,
    willRenew: sub?.willRenew ?? false,
    billingIssue: sub?.billingIssue ?? false,
    checkedAt,
  };
  await db
    .insert(billingCustomers)
    .values({ userId: id, ...values })
    .onConflictDoUpdate({
      target: billingCustomers.userId,
      set: values,
      setWhere: or(
        isNull(billingCustomers.checkedAt),
        lt(billingCustomers.checkedAt, checkedAt),
      ),
    });
}
export function requireWebhook(header: string | null, secret?: string) {
  const actual = Buffer.from(header ?? "");
  const expected = Buffer.from(secret ?? "");
  if (
    !secret ||
    actual.length !== expected.length ||
    !timingSafeEqual(actual, expected)
  )
    throw new AppError(
      401,
      "BILLING_WEBHOOK_UNAUTHORIZED",
      "Webhook não autorizado.",
    );
}
const jobType = "billing.process_event";
const userIdSchema = z.uuid();
type WebhookEvent = {
  id: string;
  type: string;
  app_user_id?: string;
  aliases?: string[];
  transferred_from?: string[];
  transferred_to?: string[];
};
export async function queueWebhook(db: Db, event: WebhookEvent) {
  await db.transaction(async (tx) => {
    if (!(await recordEvent(tx, event.id)) || event.type === "TEST") return;
    const candidates =
      event.type === "TRANSFER"
        ? [...(event.transferred_from ?? []), ...(event.transferred_to ?? [])]
        : [event.app_user_id, ...(event.aliases ?? [])];
    const ids = new Set(
      candidates
        .filter(
          (id): id is string =>
            typeof id === "string" && userIdSchema.safeParse(id).success,
        )
        .map((id) => id.toLowerCase()),
    );
    for (const userId of ids)
      await enqueue(tx, { type: jobType, payload: { userId } });
  });
}
export function billingJobs(options: BillingOptions) {
  return new Map([
    [
      jobType,
      async (tx: Tx, job: { payload: unknown }) => {
        const { userId } = z
          .object({ userId: userIdSchema })
          .parse(job.payload);
        const user = await lockUser(tx, userId);
        if (!user || user.isAnonymous) return;
        const read = async () => {
          const [row] = await tx
            .select()
            .from(billingCustomers)
            .where(eq(billingCustomers.userId, userId));
          if (!row?.productId) return null;
          const {
            productId,
            store,
            expiresAt,
            lifetime,
            trial,
            willRenew,
            billingIssue,
          } = row;
          return {
            productId,
            store,
            expiresAt,
            lifetime,
            trial,
            willRenew,
            billingIssue,
          };
        };
        const before = await read();
        await refresh(tx, userId, options);
        const after = await read();
        if (JSON.stringify(before) !== JSON.stringify(after))
          await publish(tx, {
            id: crypto.randomUUID(),
            type: "billing.entitlement_changed",
            userId,
            payload: { previous: before, current: after },
            occurredAt: new Date(),
          });
      },
    ],
  ]);
}
async function recordEvent(tx: Tx, id: string) {
  return (
    (
      await tx
        .insert(billingEvents)
        .values({ id })
        .onConflictDoNothing()
        .returning()
    ).length > 0
  );
}
