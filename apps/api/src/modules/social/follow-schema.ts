import {
  boolean,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const profiles = pgTable(
  "social_profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    handle: text().notNull(),
    displayName: text("display_name").notNull(),
    public: boolean().default(false).notNull(),
    autoPostRecords: boolean("auto_post_records").default(false).notNull(),
  },
  (t) => [uniqueIndex("social_profiles_handle_idx").on(t.handle)],
).enableRLS();
export const follows = pgTable(
  "follows",
  {
    follower: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followee: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.follower, t.followee] })],
).enableRLS();
