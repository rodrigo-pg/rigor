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
export const posts = pgTable(
  "posts",
  {
    id: uuid().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    author: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    workout: jsonb().$type<WorkoutCard>(),
    hidden: boolean().default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("posts_group_recent_idx").on(t.groupId, t.id)],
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
    reporter: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [
    index("reports_target_idx").on(t.targetId),
    uniqueIndex("reports_target_reporter_idx").on(t.targetId, t.reporter),
  ],
).enableRLS();
