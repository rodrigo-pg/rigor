import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./schema";

const time = (name: string) => timestamp(name, { withTimezone: true });
export const outbox = pgTable(
  "outbox_events",
  {
    id: uuid().primaryKey(),
    type: text().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    payload: jsonb().notNull(),
    version: integer().default(1).notNull(),
    occurredAt: time("occurred_at").notNull(),
    status: text({ enum: ["pending", "dispatched", "dead"] })
      .default("pending")
      .notNull(),
    attempts: integer().default(0).notNull(),
    nextAttemptAt: time("next_attempt_at").defaultNow().notNull(),
    lastError: text("last_error"),
  },
  (t) => [index().on(t.status, t.nextAttemptAt)],
).enableRLS();
export const processedEvents = pgTable(
  "processed_events",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => outbox.id, { onDelete: "cascade" }),
    handler: text().notNull(),
    processedAt: time("processed_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.handler] })],
).enableRLS();
export const jobs = pgTable(
  "jobs",
  {
    id: uuid().defaultRandom().primaryKey(),
    type: text().notNull(),
    payload: jsonb().notNull(),
    status: text({ enum: ["queued", "running", "done", "dead"] })
      .default("queued")
      .notNull(),
    runAt: time("run_at").defaultNow().notNull(),
    attempts: integer().default(0).notNull(),
    maxAttempts: integer("max_attempts").default(8).notNull(),
    dedupeKey: text("dedupe_key"),
    lastError: text("last_error"),
    createdAt: time("created_at").defaultNow().notNull(),
  },
  (t) => [
    index().on(t.status, t.runAt),
    uniqueIndex()
      .on(t.dedupeKey)
      .where(sql`${t.status} in ('queued','running')`),
  ],
).enableRLS();
export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    key: text().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    route: text().notNull(),
    responseStatus: integer("response_status").notNull(),
    responseBody: jsonb("response_body"),
    createdAt: time("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] }), index().on(t.createdAt)],
).enableRLS();
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    feature: text().notNull(),
    model: text().notNull(),
    promptVersion: text("prompt_version").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    costUsd: numeric("cost_usd", { precision: 10, scale: 5 }),
    latencyMs: integer("latency_ms").notNull(),
    status: text().notNull(),
    error: text(),
    createdAt: time("created_at").defaultNow().notNull(),
  },
  (t) => [
    index().on(t.userId, t.createdAt),
    index().on(t.feature, t.createdAt),
  ],
).enableRLS();
