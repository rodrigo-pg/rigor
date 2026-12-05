import {
  type Macros,
  mealsForDay,
  type NutritionProfile,
  sumMeals,
} from "./nutrition";
import { localDate, offsetDate } from "./nutrition-review";

export function scheduledMealPlanDate(now: Date, timeZone: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return hour >= 20 ? offsetDate(localDate(now, timeZone), 1) : null;
}

export function shouldSuggestPostWorkoutDinner(
  trainingDay: boolean,
  workoutCompleted: boolean,
  loggedSlots: readonly string[],
) {
  return trainingDay && workoutCompleted && !loggedSlots.includes("Jantar");
}

export function isMealPlanTrainingDay(
  day: string,
  trainingDays: readonly number[],
) {
  return trainingDays.includes(new Date(`${day}T00:00:00Z`).getUTCDay() || 7);
}

type Food = {
  id: string;
  name: string;
  category: string;
  macros: Macros;
  vegetarian: boolean;
};
const food = (
  id: string,
  name: string,
  category: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  vegetarian = true,
): Food => ({
  id,
  name,
  category,
  macros: { kcal, protein, carbs, fat },
  vegetarian,
});
// Initial estimates per 100 g of edible food, as prepared. Not a full TACO import.
export const foods = [
  food(
    "chicken",
    "Peito de frango grelhado",
    "Proteínas",
    159,
    32,
    0,
    2.5,
    false,
  ),
  food("beef", "Patinho grelhado", "Proteínas", 219, 36, 0, 7.3, false),
  food("tofu", "Tofu", "Proteínas", 76, 8, 1.9, 4.8),
  food("egg", "Ovo cozido", "Proteínas", 146, 13.3, 0.6, 9.5),
  food("rice", "Arroz cozido", "Carboidratos", 128, 2.5, 28.1, 0.2),
  food("potato", "Batata-doce cozida", "Carboidratos", 77, 0.6, 18.4, 0.1),
  food("banana", "Banana-prata", "Hortifruti", 98, 1.3, 26, 0.1),
  food("papaya", "Mamão formosa", "Hortifruti", 45, 0.8, 11.6, 0.1),
  food("beans", "Feijão carioca cozido", "Leguminosas", 76, 4.8, 13.6, 0.5),
  food("lentils", "Lentilha cozida", "Leguminosas", 93, 6.3, 16.3, 0.5),
  food("olive", "Azeite de oliva", "Despensa", 884, 0, 0, 100),
  food("peanuts", "Amendoim torrado", "Despensa", 606, 22.5, 18.7, 54),
];
const byId = new Map(foods.map((item) => [item.id, item]));
export type Ingredient = {
  id: string;
  name: string;
  category: string;
  grams: number;
};
export type PlannedMeal = Macros & { slot: string; items: Ingredient[] };
export type MealPlan = {
  training: boolean;
  variants: number[];
  meals: PlannedMeal[];
  totals: Macros;
  target: Macros;
  closeToTarget: boolean;
};
const round = (value: number) => Math.round(value * 10) / 10;
export function mealPlan(
  profile: NutritionProfile,
  target: Macros,
  training: boolean,
  variants: readonly number[] = [],
): MealPlan {
  const slots = mealsForDay(profile.meals).map((slot) =>
    slot === "Outro" ? "Lanche extra" : slot,
  );
  const vegetarian = profile.restrictions.includes("Vegetariano");
  const chosen = slots.map((_, i) => (((variants[i] ?? 0) % 4) + 4) % 4);
  const meals = slots.map((slot, index) => {
    const option = chosen[index] ?? 0;
    const main = slot === "Almoço" || slot === "Jantar";
    const w = main ? 2 : 1;
    const weightTotal = slots.length + 2;
    const ideal = {
      kcal: (target.kcal * w) / weightTotal,
      protein: (target.protein * w) / weightTotal,
      fat: (target.fat * w) / weightTotal,
    };
    const protein = main
      ? vegetarian
        ? ["tofu", "egg"]
        : ["chicken", "beef"]
      : ["egg", "tofu"];
    const starch = main ? ["rice", "potato"] : ["banana", "papaya"];
    const ids = [
      protein[option % 2],
      starch[Math.floor(option / 2)],
      main ? (option % 2 ? "lentils" : "beans") : undefined,
      main ? "olive" : "peanuts",
    ];
    const ingredients = ids.flatMap((id) => {
      const found = id && byId.get(id);
      return found ? [found] : [];
    });
    const ranges = ingredients.map((item, i) =>
      item.id === "olive"
        ? [0, 30, 2]
        : item.id === "peanuts"
          ? [0, 45, 5]
          : i === 0
            ? [40, item.id === "tofu" ? 300 : 220, 10]
            : i === 1
              ? [50, 350, 20]
              : [60, 160, 20],
    );
    function evalPortions(grams: readonly number[]) {
      return sumMeals(
        ingredients.map((item, i) => {
          const f = (grams[i] ?? 0) / 100;
          return {
            kcal: item.macros.kcal * f,
            protein: item.macros.protein * f,
            carbs: item.macros.carbs * f,
            fat: item.macros.fat * f,
          };
        }),
      );
    }
    const score = (value: Macros) =>
      ((value.kcal - ideal.kcal) / Math.max(1, ideal.kcal)) ** 2 * 3 +
      ((value.protein - ideal.protein) / Math.max(1, ideal.protein)) ** 2 * 2 +
      ((value.fat - ideal.fat) / Math.max(1, ideal.fat)) ** 2 * 0.25;
    let grams = ranges.map(([min, max]) =>
      Math.round(((min ?? 0) + (max ?? 0)) / 2),
    );
    for (let pass = 0; pass < 6; pass++)
      for (const [i, [min = 0, max = 0, step = 1]] of ranges.entries()) {
        let best = score(evalPortions(grams));
        let result = grams[i] ?? 0;
        for (let g = min; g <= max; g += step) {
          const next = grams.map((value, j) => (j === i ? g : value));
          const cost = score(evalPortions(next));
          if (cost + 1e-10 < best) {
            best = cost;
            result = g;
          }
        }
        grams = grams.map((value, j) => (j === i ? result : value));
      }
    const metrics = evalPortions(grams);
    return {
      slot,
      kcal: round(metrics.kcal),
      protein: round(metrics.protein),
      carbs: round(metrics.carbs),
      fat: round(metrics.fat),
      items: ingredients.flatMap(({ id, name, category }, i) => {
        const amount = grams[i] ?? 0;
        return amount ? [{ id, name, category, grams: amount }] : [];
      }),
    };
  });
  const totals = sumMeals(meals);
  return {
    training,
    variants: chosen,
    meals,
    totals,
    target,
    closeToTarget:
      Math.abs(totals.kcal - target.kcal) <= target.kcal * 0.05 &&
      Math.abs(totals.protein - target.protein) <= target.protein * 0.1,
  };
}
export function shoppingList(plans: readonly MealPlan[]) {
  const result = new Map<string, Ingredient>();
  for (const plan of plans)
    for (const meal of plan.meals)
      for (const item of meal.items) {
        const before = result.get(item.id);
        result.set(item.id, {
          ...item,
          grams: item.grams + (before?.grams ?? 0),
        });
      }
  return [...result.values()].sort(
    (a, b) =>
      a.category.localeCompare(b.category, "pt-BR") ||
      a.name.localeCompare(b.name, "pt-BR"),
  );
}
/** Every pre-validated option per slot, with its deviation from the slot share of the target (lower is closer). */
export function mealOptions(
  profile: NutritionProfile,
  target: Macros,
  training: boolean,
) {
  const plans = [0, 1, 2, 3].map((variant) =>
    mealPlan(profile, target, training, Array(6).fill(variant)),
  );
  const weights =
    plans[0]?.meals.map((meal) =>
      meal.slot === "Almoço" || meal.slot === "Jantar" ? 2 : 1,
    ) ?? [];
  const total = weights.reduce((sum, value) => sum + value, 0) || 1;
  return (plans[0]?.meals ?? []).map((meal, slotIndex) => ({
    slot: meal.slot,
    options: plans.map((plan, option) => {
      const chosen = plan.meals[slotIndex] ?? meal;
      const share = (weights[slotIndex] ?? 1) / total;
      const deviation =
        Math.abs(chosen.kcal - target.kcal * share) /
          Math.max(1, target.kcal * share) +
        Math.abs(chosen.protein - target.protein * share) /
          Math.max(1, target.protein * share);
      return {
        option,
        items: chosen.items.map((item) => item.name),
        deviation: Math.round(deviation * 1000) / 1000,
      };
    }),
  }));
}
/** Uses the selector's choice per slot only when it is a listed option and the resulting day stays on target. */
export function chooseMealPlan(
  profile: NutritionProfile,
  target: Macros,
  training: boolean,
  picked?: readonly number[],
) {
  const options = mealOptions(profile, target, training);
  const best = options.map(
    (slot) =>
      [...slot.options].sort((a, b) => a.deviation - b.deviation)[0]?.option ??
      0,
  );
  if (
    picked &&
    picked.length === options.length &&
    picked.every((value) => Number.isInteger(value) && value >= 0 && value <= 3)
  ) {
    const plan = mealPlan(profile, target, training, picked);
    if (plan.closeToTarget) return { plan, source: "selected" as const };
  }
  return {
    plan: mealPlan(profile, target, training, best),
    source: "deterministic" as const,
  };
}
