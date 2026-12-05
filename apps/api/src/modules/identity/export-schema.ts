import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const dataExports = pgTable("data_exports", {
  id: uuid().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  status: text({ enum: ["processing", "ready", "failed"] }).notNull(),
  path: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}).enableRLS();
