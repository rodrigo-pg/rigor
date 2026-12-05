import type { OnboardingInput, Program, Session } from "@rigor/shared-types";
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid().primaryKey(),
  isAnonymous: boolean("is_anonymous").notNull(),
  claimed: boolean().default(false).notNull(),
  trainingVersion: uuid("training_version"),
}).enableRLS();
export const programs = pgTable("programs", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  profile: jsonb().$type<OnboardingInput>().notNull(),
  program: jsonb().$type<Program>().notNull(),
  healthConsentAt: timestamp("health_consent_at", { withTimezone: true }),
  injuryReviews: jsonb("injury_reviews")
    .$type<
      Record<
        string,
        { at: string; answer: "better" | "same" | "worse" | "resolved" }
      >
    >()
    .notNull()
    .default({}),
}).enableRLS();
export const sessions = pgTable("workout_sessions", {
  id: uuid().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  data: jsonb().$type<Session>().notNull(),
  position: integer().notNull(),
  countsForQuota: boolean("counts_for_quota").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  abandonedAt: timestamp("abandoned_at", { withTimezone: true }),
}).enableRLS();
export const commands = pgTable(
  "training_commands",
  {
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.clientId] })],
).enableRLS();
