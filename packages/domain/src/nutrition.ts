import type { OnboardingInput } from "@rigor/shared-types";
export const modes = ["surplus", "maintain", "deficit"] as const;
export type Mode = (typeof modes)[number];
export type Macros = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
export type NutritionProfile = {
  mode: Mode;
  meals: number;
  restrictions: string[];
  styles: string[];
  autoMealPlan?: boolean;
};
export type MealLog = Macros & { id: string; title: string; slot: string };
export const slots = [
  "Café",
  "Almoço",
  "Lanche",
  "Jantar",
  "Ceia",
  "Outro",
] as const;
export function nutritionTargets(
  profile: Pick<
    OnboardingInput,
    "age" | "sex" | "heightCm" | "weightKg" | "durationMin"
  >,
  mode: Mode,
  weeklyOffset = 0,
) {
  if (profile.age < 18) return null;
  const { age, sex, heightCm, weightKg, durationMin } = profile;
  const basal =
    10 * weightKg +
    6.25 * heightCm -
    5 * age +
    (sex === "male" ? 5 : sex === "female" ? -161 : -78);
  const protein = Math.round(2 * weightKg),
    fat = Math.round(0.9 * weightKg);
  const build = (activity: number): Macros => {
    const energy = basal * 1.4 + activity;
    const adjustment =
      mode === "surplus"
        ? 250
        : mode === "deficit"
          ? -Math.min(300, energy * 0.2)
          : 0;
    const kcal = Math.ceil(
      Math.max(
        energy + adjustment + weeklyOffset,
        energy * 0.8,
        basal,
        sex === "female" ? 1200 : 1500,
        protein * 4 + fat * 9,
      ),
    );
    return {
      kcal,
      protein,
      fat,
      carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)),
    };
  };
  return { training: build(Math.min(400, durationMin * 5)), rest: build(0) };
}
export function sumMeals(meals: readonly Macros[]): Macros {
  return meals.reduce(
    (sum, meal) => ({
      kcal: sum.kcal + meal.kcal,
      protein: sum.protein + meal.protein,
      carbs: sum.carbs + meal.carbs,
      fat: sum.fat + meal.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
export function mealsForDay(count: number) {
  return count === 3
    ? ["Café", "Almoço", "Jantar"]
    : count === 4
      ? ["Café", "Almoço", "Lanche", "Jantar"]
      : slots.slice(0, count);
}
