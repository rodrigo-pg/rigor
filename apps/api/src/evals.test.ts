import { expect, test } from "bun:test";
import { evaluate } from "./evals";

const cases = (feature: string) =>
  Bun.file(new URL(`../evals/${feature}/cases.json`, import.meta.url)).json();

test("summary eval passes valid copy and fails rejected output", async () => {
  let call = 0;
  const seen: (string | undefined)[] = [];
  const results = await evaluate(
    "workout_summary",
    await cases("workout_summary"),
    {
      summary: async (_facts, language) => {
        call++;
        seen.push(language);
        if (call === 2) throw new Error("Resumo citou números");
        return { headline: "Treino registrado", body: "Séries salvas." };
      },
    },
  );
  expect(results).toHaveLength(6);
  expect(results.filter((item) => item.passed)).toHaveLength(5);
  expect(seen.slice(-2)).toEqual(["en", "es"]);
});

test("meal plan eval accepts only listed options", async () => {
  const valid = await evaluate("meal_plan", await cases("meal_plan"), {
    selector: async (input) => input.slots.map(() => 0),
  });
  // Option 0 is on target for two cases; the vegetarian deficit drifts off it.
  expect(valid.map((item) => item.passed)).toEqual([true, false, true]);
  const invalid = await evaluate("meal_plan", await cases("meal_plan"), {
    selector: async (input) => input.slots.map(() => 99),
  });
  expect(invalid.some((item) => item.passed)).toBe(false);
});

test("vision evals score recall, grams and stack values", async () => {
  const photo = await evaluate(
    "meal_photo",
    [
      {
        name: "prato",
        image: "a.jpg",
        expected: [
          { foodId: "rice", grams: 100 },
          { foodId: "beans", grams: 80 },
        ],
      },
    ],
    {
      mealVision: async () => [
        { foodId: "rice", grams: 110, confidence: 0.9 },
        { foodId: "beans", grams: 90, confidence: 0.8 },
      ],
    },
  );
  expect(photo[0]).toMatchObject({ passed: true, score: 1 });
  const stack = await evaluate(
    "stack_scan",
    [
      {
        name: "coluna",
        image: "b.jpg",
        expected: { unit: "kg", values: [5, 10, 15] },
      },
    ],
    {
      stackVision: async () => ({
        unit: "kg",
        values: [15, 5, 10, 10],
        confidence: 0.9,
      }),
    },
  );
  expect(stack[0]?.passed).toBe(true);
  await expect(evaluate("stack_scan", [], {})).rejects.toThrow();
});
