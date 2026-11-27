import type { MealLog, NutritionProfile } from "@rigor/domain/nutrition";
import type { WeeklyReview } from "@rigor/domain/nutrition-review";
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
export const profiles = pgTable("nutrition_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  preferences: jsonb().$type<NutritionProfile>().notNull(),
  weeklyOffset: integer("weekly_offset").default(0).notNull(),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull(),
}).enableRLS();
export const logs = pgTable(
  "meal_logs",
  {
    id: uuid().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    day: date().notNull(),
    data: jsonb().$type<Omit<MealLog, "id">>().notNull(),
  },
  (t) => [index("meal_logs_user_day_idx").on(t.userId, t.day)],
).enableRLS();
export const reviews = pgTable(
  "nutrition_weekly_reviews",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    week: date().notNull(),
    review: jsonb().$type<WeeklyReview>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.week] })],
).enableRLS();
