import type { monthlyRecap } from "@rigor/domain/recap";
import {
  date,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const recaps = pgTable(
  "monthly_recaps",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    month: date().notNull(),
    timeZone: text("time_zone").notNull(),
    trainingVersion: uuid("training_version"),
    data: jsonb().$type<ReturnType<typeof monthlyRecap>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.month, table.timeZone] }),
  ],
).enableRLS();
