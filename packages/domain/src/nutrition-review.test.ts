import { expect, test } from "bun:test";
import { nutritionTargets } from "./nutrition";
import {
  latestReviewWeek,
  offsetDate,
  scheduledReviewWeek,
  weeklyReview,
} from "./nutrition-review";

const week = "2026-11-16";
const macro = { kcal: 2200, protein: 160, carbs: 230, fat: 70 };
const dates = Array.from({ length: 21 }, (_, i) => offsetDate(week, i - 14));
const input = {
  week,
  weights: dates.map((day, i) => ({ day, kg: 80 - i * 0.2 })),
  intake: Object.fromEntries(dates.map((day) => [day, macro])),
  targets: { training: macro, rest: macro },
  trainingDays: [],
  mode: "maintain" as const,
  weightKg: 80,
  allowLower: true,
};
test("review closes on Monday at six local time", () => {
  expect(
    latestReviewWeek(new Date("2026-11-23T08:59:00Z"), "America/Sao_Paulo"),
  ).toBe("2026-11-09");
  expect(
    latestReviewWeek(new Date("2026-11-23T09:00:00Z"), "America/Sao_Paulo"),
  ).toBe(week);
});
test("weekly worker waits for Monday at six local time", () => {
  const zone = "America/Sao_Paulo";
  expect(
    scheduledReviewWeek(new Date("2026-11-23T08:59:00Z"), zone),
  ).toBeNull();
  expect(scheduledReviewWeek(new Date("2026-11-23T09:00:00Z"), zone)).toBe(
    week,
  );
  expect(scheduledReviewWeek(new Date("2026-11-24T02:59:00Z"), zone)).toBe(
    week,
  );
  expect(
    scheduledReviewWeek(new Date("2026-11-24T03:00:00Z"), zone),
  ).toBeNull();
});
test("reviews two weeks, requires adequate data and enforces calorie floors", () => {
  expect(weeklyReview(input)).toMatchObject({
    change: 100,
    loggedDays: 7,
    onTarget: 7,
    protein: 160,
    proposedKcal: 2300,
  });
  expect(
    weeklyReview({ ...input, weights: input.weights.slice(-3) }),
  ).toMatchObject({ change: 0, status: "insufficient" });
  expect(weeklyReview({ ...input, intake: {} })).toMatchObject({
    change: 0,
    status: "insufficient",
  });
  const gaining = {
    ...input,
    weights: dates.map((day, i) => ({ day, kg: 80 + i * 0.2 })),
  };
  expect(weeklyReview(gaining).change).toBe(-100);
  expect(weeklyReview({ ...gaining, allowLower: false }).change).toBe(0);
  expect(
    nutritionTargets(
      { sex: "female", age: 24, heightCm: 155, weightKg: 55, durationMin: 45 },
      "deficit",
      -400,
    )?.rest.kcal,
  ).toBeGreaterThanOrEqual(1200);
});
