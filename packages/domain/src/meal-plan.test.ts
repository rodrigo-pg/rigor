import { expect, test } from "bun:test";
import {
  chooseMealPlan,
  foods,
  mealOptions,
  mealPlan,
  shoppingList,
} from "./meal-plan";
import { type NutritionProfile, sumMeals } from "./nutrition";

const profile: NutritionProfile = {
  mode: "maintain",
  meals: 4,
  restrictions: [],
  styles: [],
};
const target = { kcal: 2760, protein: 165, fat: 74, carbs: 358 };

test("meal options are deterministic and respect vegetarian restrictions", () => {
  const vegetarian = { ...profile, meals: 6, restrictions: ["Vegetariano"] };
  const variants = [-1, 4, 1, 2, 3, 0];
  const plan = mealPlan(vegetarian, target, false, variants);
  expect(plan).toEqual(mealPlan(vegetarian, target, false, variants));
  expect(plan.variants).toEqual([3, 0, 1, 2, 3, 0]);
  expect(plan.meals).toHaveLength(6);
  expect(plan.totals).toEqual(sumMeals(plan.meals));
  for (const item of plan.meals.flatMap((meal) => meal.items)) {
    expect(foods.find((food) => food.id === item.id)?.vegetarian).toBe(true);
    expect(item.grams).toBeGreaterThan(0);
  }
});

test("shopping quantities add across saved plans by ingredient ID", () => {
  const plan = mealPlan(profile, target, true);
  const grocery = shoppingList([plan]);
  expect(grocery.length).toBeGreaterThan(0);
  expect(shoppingList([plan, plan])).toEqual(
    grocery.map((item) => ({ ...item, grams: item.grams * 2 })),
  );
  expect(shoppingList([])).toEqual([]);
});

test("selector accepts a valid on-target choice and falls back for invalid or off-target choices", () => {
  const variants = [0, 0, 0, 0];
  expect(
    mealOptions(profile, target, true).every(
      ({ options }) => options.length === 4,
    ),
  ).toBe(true);
  const viableTarget = mealPlan(profile, target, true, variants).totals;
  expect(chooseMealPlan(profile, viableTarget, true, variants).source).toBe(
    "selected",
  );
  const fallback = chooseMealPlan(profile, target, true);
  expect(fallback.source).toBe("deterministic");
  expect(chooseMealPlan(profile, target, true, [0, 1, 2, 4])).toEqual(fallback);
  expect(
    chooseMealPlan(profile, { ...target, kcal: 10000 }, true, variants).source,
  ).toBe("deterministic");
});
