import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

/** Water intake logs (health data: requires the health_data consent). */
export const waterLogs = pgTable(
  "water_logs",
  {
    id: uuid().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date().notNull(),
    ml: integer().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("water_logs_user_day_idx").on(t.userId, t.day)],
).enableRLS();
/** Afternoon water reminder switch (on by default once the person logs water). */
export const waterSettings = pgTable("water_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  reminder: boolean().default(true).notNull(),
}).enableRLS();
