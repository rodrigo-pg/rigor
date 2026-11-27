import type { MealPlan } from "@rigor/domain/meal-plan";
import {
  date,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./schema";
export const dailyPlans = pgTable(
  "meal_plans",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    day: date().notNull(),
    plan: jsonb().$type<MealPlan>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
).enableRLS();
export const shoppingChecks = pgTable(
  "shopping_checks",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    week: date().notNull(),
    food: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.week, t.food] })],
).enableRLS();
