import { expect, test } from "bun:test";
import { freeQuota, normalizeCountry } from "./billing";
import { nutritionTargets, sumMeals } from "./nutrition";

test("quota varies by region and cannot become negative", () => {
  expect(normalizeCountry("bra")).toBe("BR");
  expect(normalizeCountry("x")).toBeUndefined();
  expect(freeQuota("BR", 4)).toEqual({ limit: 5, used: 4, remaining: 1 });
  expect(freeQuota("US", 6)).toEqual({ limit: 3, used: 6, remaining: 0 });
});
test("nutrition targets respect age and safety floors; calories and protein track independently", () => {
  const person = {
    age: 35,
    sex: "female" as const,
    heightCm: 150,
    weightKg: 48,
    durationMin: 60,
  };
  expect(nutritionTargets({ ...person, age: 17 }, "deficit")).toBeNull();
  const targets = nutritionTargets(person, "deficit");
  expect(targets?.rest.kcal).toBeGreaterThanOrEqual(1200);
  expect(targets?.training.kcal).toBeGreaterThan(targets?.rest.kcal ?? 0);
  expect(targets?.training.protein).toEqual(targets?.rest.protein);
  expect(
    sumMeals([
      { kcal: 230, protein: 15, carbs: 20, fat: 10 },
      { kcal: 170, protein: 5, carbs: 24, fat: 6 },
    ]),
  ).toEqual({ kcal: 400, protein: 20, carbs: 44, fat: 16 });
});
