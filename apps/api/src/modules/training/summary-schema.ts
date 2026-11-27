import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sessions } from "../../platform/schema";
export const summaries = pgTable("workout_summaries", {
  sessionId: uuid("session_id")
    .primaryKey()
    .references(() => sessions.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  status: text().notNull(),
  headline: text(),
  body: text(),
}).enableRLS();
