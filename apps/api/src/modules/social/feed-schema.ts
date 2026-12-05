import {
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
import { groups } from "./schema";
export type WorkoutCard = { focus: string; volume: number; sets: number };
/** Structured load records so clients render them in their own language. */
export type RecordCard = { exerciseId: string; loadKg: number }[];
export const posts = pgTable(
  "posts",
  {
    id: uuid().primaryKey(),
    groupId: uuid("group_id").references(() => groups.id, {
      onDelete: "cascade",
    }),
    author: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    workout: jsonb().$type<WorkoutCard>(),
    records: jsonb().$type<RecordCard>(),
    image: boolean().default(false).notNull(),
    sourceSessionId: uuid("source_session_id"),
    hidden: boolean().default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("posts_group_recent_idx").on(t.groupId, t.id),
    uniqueIndex("posts_author_source_session_idx").on(
      t.author,
      t.sourceSessionId,
    ),
  ],
).enableRLS();
export const comments = pgTable(
  "comments",
  {
    id: uuid().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    author: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    hidden: boolean().default(false).notNull(),
  },
  (t) => [index("comments_post_idx").on(t.postId, t.id)],
).enableRLS();
export const reactions = pgTable(
  "reactions",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId] })],
).enableRLS();
export const reports = pgTable(
  "reports",
  {
    id: uuid().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    targetId: uuid("target_id").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    decision: text().$type<"hide" | "keep">(),
    reporter: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [
    index("reports_target_idx").on(t.targetId),
    uniqueIndex("reports_target_reporter_idx").on(t.targetId, t.reporter),
  ],
).enableRLS();
