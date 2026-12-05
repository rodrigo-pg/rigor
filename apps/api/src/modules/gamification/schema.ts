import { jsonb, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

export const streakLedger = pgTable("streak_freeze_ledger", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  zone: text().notNull(),
  redeemed: jsonb().$type<string[]>().notNull(),
}).enableRLS();
export const challengeWins = pgTable(
  "challenge_wins",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.groupId] })],
).enableRLS();
