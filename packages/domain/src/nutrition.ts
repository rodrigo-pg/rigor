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
  /** Weekly change in kg (magnitude) for deficit/surplus; unset = legacy. */
  pace?: number;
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
/**
 * Weekly pace choices (kg/week). Loss is capped at 0.75% of body weight per
 * week (safety floor in docs/09 §6.1).
 */
export const paces = {
  deficit: [0.25, 0.5, 0.75, 1],
  surplus: [0.25, 0.5],
} as const;
export const defaultPace = { deficit: 0.5, surplus: 0.25 } as const;
/** ~7700 kcal per kg of body weight, spread over 7 days. */
const kcalPerWeeklyKg = 1100;
export function availablePaces(mode: Mode, weightKg: number): number[] {
  if (mode === "maintain") return [];
  if (mode === "surplus") return [...paces.surplus];
  return paces.deficit.filter(
    (pace, index) => index === 0 || pace <= weightKg * 0.0075,
  );
}
/** Keeps a pace only when it is one of the options for that mode. */
export function normalizePace(
  mode: Mode,
  pace: number | undefined,
  weightKg: number,
) {
  if (mode === "maintain" || pace === undefined) return undefined;
  const options = availablePaces(mode, weightKg);
  return options.includes(pace) ? pace : defaultPace[mode];
}
export type Goal = Mode | { mode: Mode; pace?: number };
export function nutritionTargets(
  profile: Pick<
    OnboardingInput,
    "age" | "sex" | "heightCm" | "weightKg" | "durationMin"
  >,
  goal: Goal,
  weeklyOffset = 0,
) {
  if (profile.age < 18) return null;
  const mode = typeof goal === "string" ? goal : goal.mode;
  const pace =
    typeof goal === "string"
      ? undefined
      : normalizePace(mode, goal.pace, profile.weightKg);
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
    // With a chosen pace: ~1100 kcal/day per kg/week; deficits may reach 25%
    // of expenditure. Without one, the original mild steps apply.
    const adjustment =
      pace !== undefined
        ? (mode === "surplus" ? 1 : -1) * pace * kcalPerWeeklyKg
        : mode === "surplus"
          ? 250
          : mode === "deficit"
            ? -Math.min(300, energy * 0.2)
            : 0;
    const kcal = Math.ceil(
      Math.max(
        energy + adjustment + weeklyOffset,
        energy * (pace !== undefined ? 0.75 : 0.8),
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
  const rest = build(0);
  // Expected weekly change (kg) from the rest-day balance, to 0.05 kg.
  const weeklyKg =
    Math.round(((rest.kcal - basal * 1.4) * 7) / 7700 / 0.05) * 0.05;
  return {
    training: build(Math.min(400, durationMin * 5)),
    rest,
    weeklyKg: Math.round(weeklyKg * 100) / 100,
  };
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
