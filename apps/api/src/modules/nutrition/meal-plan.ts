import { chooseMealPlan, mealOptions, mealPlan } from "@rigor/domain/meal-plan";
import { nutritionTargets } from "@rigor/domain/nutrition";
import { and, eq } from "drizzle-orm";
import { reserveAiCall, trackAiCall } from "../../platform/ai-usage";
import type { Db } from "../../platform/db";
import { AppError } from "../../platform/http";
import { lockUser } from "../identity";
import { getProgram } from "../programming";
import { dailyPlans } from "./meal-plan-schema";
import { profiles } from "./schema";
import type { MealSelector } from "./selector";

export async function getMealPlan(db: Db, userId: string, day: string) {
  const [saved] = await db
    .select({ plan: dailyPlans.plan })
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), eq(dailyPlans.day, day)));
  return saved?.plan ?? null;
}
export async function saveMealPlan(
  db: Db,
  userId: string,
  day: string,
  input: { training: boolean; variants: number[] },
) {
  const [stored] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  const program = await getProgram(db, userId);
  const targets =
    program && stored
      ? nutritionTargets(
          program.profile,
          stored.preferences.mode,
          stored.weeklyOffset,
        )
      : null;
  if (!stored || !targets)
    throw new AppError(
      403,
      "NUTRITION_CONSENT_REQUIRED",
      "Configure suas metas antes de montar o cardápio.",
    );
  const plan = mealPlan(
    stored.preferences,
    targets[input.training ? "training" : "rest"],
    input.training,
    input.variants,
  );
  await db
    .insert(dailyPlans)
    .values({ userId, day, plan })
    .onConflictDoUpdate({
      target: [dailyPlans.userId, dailyPlans.day],
      set: { plan },
    });
  return plan;
}
export async function suggestMealPlan(
  db: Db,
  userId: string,
  training: boolean,
  select?: MealSelector,
  model?: string,
) {
  const [stored] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  const program = await getProgram(db, userId);
  const targets =
    program && stored
      ? nutritionTargets(
          program.profile,
          stored.preferences.mode,
          stored.weeklyOffset,
        )
      : null;
  if (!stored || !targets)
    throw new AppError(
      403,
      "NUTRITION_CONSENT_REQUIRED",
      "Configure suas metas antes de montar o cardápio.",
    );
  const target = targets[training ? "training" : "rest"];
  const options = mealOptions(stored.preferences, target, training);
  // Over the daily AI ceiling the deterministic plan is used instead.
  const reserved = select
    ? await db.transaction(async (tx) => {
        await lockUser(tx, userId);
        return reserveAiCall(tx, userId, "meal_plan", model);
      })
    : null;
  const picked =
    select && reserved
      ? await trackAiCall(db, reserved, () =>
          select({
            styles: stored.preferences.styles,
            restrictions: stored.preferences.restrictions,
            slots: options.map(({ slot, options }) => ({
              slot,
              options: options.map(({ option, items }) => ({ option, items })),
            })),
          }),
        ).catch(() => undefined)
      : undefined;
  return chooseMealPlan(stored.preferences, target, training, picked);
}
