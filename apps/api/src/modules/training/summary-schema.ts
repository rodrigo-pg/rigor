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
  /** Language requested by the client (Accept-Language) for the AI text. */
  locale: text().$type<"pt-BR" | "en" | "es">().notNull().default("pt-BR"),
  headline: text(),
  body: text(),
}).enableRLS();
