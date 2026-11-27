import { date, pgTable, primaryKey, real, uuid } from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
export const weights = pgTable(
  "body_metrics",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date().notNull(),
    kg: real().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day] })],
).enableRLS();
