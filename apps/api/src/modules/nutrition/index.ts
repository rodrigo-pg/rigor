import {
  type MealLog,
  type NutritionProfile,
  normalizePace,
  nutritionTargets,
} from "@rigor/domain/nutrition";
import { and, eq, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { getProgram } from "../programming";
import { dailyPlans, shoppingChecks } from "./meal-plan-schema";
import { completedWorkouts, logs, profiles, reviews } from "./schema";
import { exportSupplements } from "./supplements";
import { exportWater } from "./water";

export { barcodeLookup } from "./barcode";
export { searchFoods, seedFoods } from "./foods";

import { scheduleMealPhotoDeletion } from "./meal-photo-jobs";

export {
  getMealPhoto,
  mealPhotoJobs,
  queueMealPhoto,
  reserveMealPhoto,
  retryMealPhoto,
  scheduleMealPhotoDeletion,
} from "./meal-photo-jobs";
export { getMealPlan, saveMealPlan, suggestMealPlan } from "./meal-plan";
export { mealPlanJobs, scheduleMealPlans } from "./meal-plan-jobs";
export { analyzeMealPhoto, type MealVision, openAiMealVision } from "./photo";
export { type MealSelector, openAiMealSelector } from "./selector";
export { checkShoppingItem, getShoppingList } from "./shopping";
export {
  addSupplement,
  deleteSupplements,
  markSupplement,
  removeSupplement,
  supplementDay,
  supplementReminderNeeded,
  updateSupplement,
} from "./supplements";
export {
  addWater,
  deleteWater,
  exportWater,
  removeWater,
  setWaterReminder,
  waterDay,
  waterReminderNeeded,
} from "./water";
export {
  acceptReview,
  getReview,
  nutritionReviewJobs,
  refreshWeightReviewDrafts,
  reviewWeek,
  scheduleNutritionReviews,
} from "./weekly";

async function getProfile(db: Db | Tx, userId: string) {
  return (
    await db.select().from(profiles).where(eq(profiles.userId, userId))
  )[0];
}
export async function savePreferences(
  db: Db,
  userId: string,
  input: NutritionProfile,
) {
  const program = await getProgram(db, userId);
  if (!program || program.profile.age < 18)
    throw new AppError(
      422,
      "NUTRITION_NOT_ELIGIBLE",
      "Alimentação está disponível apenas para adultos com plano de treino.",
    );
  const pace = normalizePace(input.mode, input.pace, program.profile.weightKg);
  const { pace: _pace, ...rest } = input;
  // Only keep a pace that is valid for the mode and body weight.
  const profile: NutritionProfile =
    pace === undefined ? rest : { ...rest, pace };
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
      profile,
      saved?.weeklyOffset ?? 0,
    ),
  };
}
export async function recordCompletedWorkout(
  tx: Tx,
  userId: string,
  sessionId: string,
  completedAt: Date,
) {
  const [profile] = await tx
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .for("key share");
  if (!profile) return;
  await tx
    .insert(completedWorkouts)
    .values({ userId, sessionId, completedAt })
    .onConflictDoNothing();
}
export async function nutritionDay(
  db: Db,
  userId: string,
  day: string,
  zone = "America/Sao_Paulo",
) {
  const stored = await getProfile(db, userId);
  const profile = stored?.preferences ?? null;
  const weeklyOffset = stored?.weeklyOffset ?? 0;
  if (!profile)
    return {
      profile,
      weeklyOffset,
      items: [] as MealLog[],
      workoutCompleted: false,
    };
  const [workout] = await db
    .select({ sessionId: completedWorkouts.sessionId })
    .from(completedWorkouts)
    .where(
      and(
        eq(completedWorkouts.userId, userId),
        sql`${completedWorkouts.completedAt} >= (${day}::date::timestamp at time zone ${zone}::text)`,
        sql`${completedWorkouts.completedAt} < ((${day}::date + 1)::timestamp at time zone ${zone}::text)`,
      ),
    )
    .limit(1);
  const rows = await db
    .select()
    .from(logs)
    .where(and(eq(logs.userId, userId), eq(logs.day, day)))
    .orderBy(logs.id)
    .limit(100);
  return {
    profile,
    weeklyOffset,
    workoutCompleted: Boolean(workout),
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
export async function exportNutrition(db: Db | Tx, userId: string) {
  const [
    profile,
    meals,
    plans,
    weeklyReviews,
    checkedItems,
    water,
    supplements,
  ] = await Promise.all([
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
    exportWater(db, userId),
    exportSupplements(db, userId),
  ]);
  return {
    profile: profile?.preferences ?? null,
    consentedAt: profile?.consentedAt ?? null,
    meals,
    plans,
    weeklyOffset: profile?.weeklyOffset ?? 0,
    weeklyReviews,
    checkedItems,
    water,
    supplements,
  };
}
export async function disableNutrition(db: Db, userId: string) {
  await db.transaction(async (tx) => {
    await tx
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .for("update");
    await scheduleMealPhotoDeletion(tx, userId);
    await tx.delete(profiles).where(eq(profiles.userId, userId));
  });
  return { ok: true as const };
}
