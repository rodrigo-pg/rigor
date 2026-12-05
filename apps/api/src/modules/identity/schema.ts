import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const appleCredentials = pgTable("apple_credentials", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  encryptedToken: text("encrypted_token").notNull(),
  fullName: text("full_name"),
}).enableRLS();
export const consentPurposes = [
  "terms",
  "privacy",
  "health_data",
  "progress_photos",
  "ai_processing",
  "marketing",
] as const;
export type ConsentPurpose = (typeof consentPurposes)[number];
export const consents = pgTable(
  "consents",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text().$type<ConsentPurpose>().notNull(),
    granted: boolean().notNull(),
    version: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    index("consents_user_purpose_idx").on(t.userId, t.purpose, t.createdAt),
  ],
).enableRLS();
export const accountDeletions = pgTable("account_deletions", {
  userId: uuid("user_id").primaryKey(),
  requestedAt: timestamp("requested_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}).enableRLS();
export const devices = pgTable(
  "devices",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text().notNull(),
    platform: text().$type<"ios" | "android">().notNull(),
    appVersion: text("app_version").notNull(),
    timeZone: text("time_zone").notNull(),
    /** Device language for push texts (pt-BR, en, es). */
    locale: text().notNull().default("pt-BR"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("devices_token_idx").on(t.token),
    index("devices_user_idx").on(t.userId),
  ],
).enableRLS();
export const notificationReceipts = pgTable(
  "notification_receipts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
).enableRLS();
