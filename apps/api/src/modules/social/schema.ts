import type { ChallengeMetric } from "@rigor/domain/challenge";
import {
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const groups = pgTable(
  "groups",
  {
    id: uuid().primaryKey(),
    owner: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    target: integer().notNull(),
    metric: text().$type<ChallengeMetric>().default("sessions").notNull(),
    invite: text().notNull().unique(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    /** Set only when the owner opts in to suggestions for members of the same gym. */
    gymKey: text("gym_key"),
  },
  (t) => [index("groups_gym_key_idx").on(t.gymKey)],
).enableRLS();
export const members = pgTable(
  "group_members",
  {
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    alias: text().notNull(),
    rankKey: uuid("rank_key").notNull().unique(),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.userId] })],
).enableRLS();

export const challengeSessions = pgTable(
  "challenge_sessions",
  {
    groupId: uuid("group_id").notNull(),
    userId: uuid("user_id").notNull(),
    sessionId: uuid("session_id").notNull(),
    volumeKg: real("volume_kg").default(0).notNull(),
    prs: integer().default(0).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId, t.sessionId] }),
    foreignKey({
      name: "challenge_sessions_membership_fk",
      columns: [t.groupId, t.userId],
      foreignColumns: [members.groupId, members.userId],
    }).onDelete("cascade"),
  ],
).enableRLS();
