import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const appleCredentials = pgTable("apple_credentials", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  encryptedToken: text("encrypted_token").notNull(),
  fullName: text("full_name"),
}).enableRLS();
export const accountDeletions = pgTable("account_deletions", {
  userId: uuid("user_id").primaryKey(),
  requestedAt: timestamp("requested_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}).enableRLS();
