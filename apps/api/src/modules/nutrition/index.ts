import {
  type MealLog,
  type NutritionProfile,
  nutritionTargets,
} from "@rigor/domain/nutrition";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../../platform/db";
import { AppError } from "../../platform/http";
import { getProgram } from "../programming";
import { dailyPlans, shoppingChecks } from "./meal-plan-schema";
import { logs, profiles, reviews } from "./schema";

export { barcodeLookup } from "./barcode";
export { getMealPlan, saveMealPlan } from "./meal-plan";
export { type MealVision, openAiMealVision, recognizeMeal } from "./photo";
export { checkShoppingItem, getShoppingList } from "./shopping";
export { acceptReview, getReview, reviewWeek } from "./weekly";

async function getProfile(db: Db, userId: string) {
  return (
    await db.select().from(profiles).where(eq(profiles.userId, userId))
  )[0];
}
export async function savePreferences(
  db: Db,
  userId: string,
  profile: NutritionProfile,
) {
  const program = await getProgram(db, userId);
  if (!program || program.profile.age < 18)
    throw new AppError(
      422,
      "NUTRITION_NOT_ELIGIBLE",
      "Alimentação está disponível apenas para adultos com plano de treino.",
    );
  const values = { preferences: profile, consentedAt: new Date() };
  const [saved] = await db
    .insert(profiles)
    .values({ userId, ...values })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: {
        ...values,
        weeklyOffset: sql`case when ${profiles.preferences}->>'mode' = ${profile.mode} then ${profiles.weeklyOffset} else 0 end`,
      },
    })
    .returning({ weeklyOffset: profiles.weeklyOffset });
  return {
    profile,
    targets: nutritionTargets(
      program.profile,
      profile.mode,
      saved?.weeklyOffset ?? 0,
    ),
  };
}
export async function nutritionDay(db: Db, userId: string, day: string) {
  const stored = await getProfile(db, userId);
  const profile = stored?.preferences ?? null;
  const weeklyOffset = stored?.weeklyOffset ?? 0;
  if (!profile) return { profile, weeklyOffset, items: [] as MealLog[] };
  const rows = await db
    .select()
    .from(logs)
    .where(and(eq(logs.userId, userId), eq(logs.day, day)))
    .orderBy(logs.id)
    .limit(100);
  return {
    profile,
    weeklyOffset,
    items: rows.map(({ id, data }) => ({ id, ...data })),
  };
}
export async function addMeal(
  db: Db,
  userId: string,
  day: string,
  data: Omit<MealLog, "id">,
) {
  if (!(await getProfile(db, userId)))
    throw new AppError(
      403,
      "NUTRITION_CONSENT_REQUIRED",
      "Configure a alimentação antes de registrar.",
    );
  const id = Bun.randomUUIDv7();
  await db.insert(logs).values({ userId, day, id, data });
  return { id, ...data };
}
export async function removeMeal(db: Db, userId: string, id: string) {
  const removed = await db
    .delete(logs)
    .where(and(eq(logs.userId, userId), eq(logs.id, id)))
    .returning({ id: logs.id });
  if (!removed.length)
    throw new AppError(
      404,
      "NUTRITION_MEAL_NOT_FOUND",
      "Refeição não encontrada.",
    );
  return { ok: true as const };
}
export async function exportNutrition(db: Db, userId: string) {
  const [profile, meals, plans, weeklyReviews, checkedItems] =
    await Promise.all([
      getProfile(db, userId),
      db
        .select({ id: logs.id, day: logs.day, data: logs.data })
        .from(logs)
        .where(eq(logs.userId, userId)),
      db
        .select({ day: dailyPlans.day, plan: dailyPlans.plan })
        .from(dailyPlans)
        .where(eq(dailyPlans.userId, userId)),
      db
        .select({ review: reviews.review })
        .from(reviews)
        .where(eq(reviews.userId, userId)),
      db
        .select({ week: shoppingChecks.week, food: shoppingChecks.food })
        .from(shoppingChecks)
        .where(eq(shoppingChecks.userId, userId)),
    ]);
  return {
    profile: profile?.preferences ?? null,
    consentedAt: profile?.consentedAt ?? null,
    meals,
    plans,
    weeklyOffset: profile?.weeklyOffset ?? 0,
    weeklyReviews,
    checkedItems,
  };
}
export async function disableNutrition(db: Db, userId: string) {
  await db.delete(profiles).where(eq(profiles.userId, userId));
  return { ok: true as const };
}
