import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
export const billingCustomers = pgTable("billing_customers", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  region: text(),
  productId: text("product_id"),
  store: text(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  lifetime: boolean().default(false).notNull(),
  trial: boolean().default(false).notNull(),
  willRenew: boolean("will_renew").default(false).notNull(),
  billingIssue: boolean("billing_issue").default(false).notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
}).enableRLS();
export const billingEvents = pgTable("billing_events", {
  id: text().primaryKey(),
  receivedAt: timestamp("received_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
}).enableRLS();
