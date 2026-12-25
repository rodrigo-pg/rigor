import { describe, expect, test } from "bun:test";
import {
  availablePaces,
  defaultPace,
  normalizePace,
  nutritionTargets,
} from "./nutrition";
import { weeklyReview } from "./nutrition-review";

const man = {
  age: 30,
  sex: "male" as const,
  heightCm: 180,
  weightKg: 85,
  durationMin: 60,
};

describe("pace", () => {
  test("options per mode, loss capped at 0.75% of body weight", () => {
    expect(availablePaces("maintain", 80)).toEqual([]);
    expect(availablePaces("surplus", 80)).toEqual([0.25, 0.5]);
    expect(availablePaces("deficit", 140)).toEqual([0.25, 0.5, 0.75, 1]);
    expect(availablePaces("deficit", 100)).toEqual([0.25, 0.5, 0.75]);
    expect(availablePaces("deficit", 70)).toEqual([0.25, 0.5]);
    expect(availablePaces("deficit", 20)).toEqual([0.25]);
  });
  test("normalizes unknown or missing paces", () => {
    expect(normalizePace("maintain", 0.5, 80)).toBeUndefined();
    expect(normalizePace("deficit", undefined, 80)).toBeUndefined();
    expect(normalizePace("deficit", 0.75, 100)).toBe(0.75);
    expect(normalizePace("deficit", 1, 60)).toBe(defaultPace.deficit);
    expect(normalizePace("surplus", 2, 80)).toBe(defaultPace.surplus);
  });
  test("targets follow the chosen pace, within the safety floor", () => {
    const legacy = nutritionTargets(man, "deficit");
    const half = nutritionTargets(man, { mode: "deficit", pace: 0.5 });
    const fast = nutritionTargets(
      { ...man, weightKg: 105 },
      { mode: "deficit", pace: 0.75 },
    );
    expect(half?.rest.kcal).toBeLessThan(legacy?.rest.kcal ?? 0);
    expect(half?.weeklyKg).toBe(-0.5);
    // 0.75 kg/week would pass 25% of expenditure: capped by the floor.
    expect(fast?.weeklyKg).toBeGreaterThan(-0.75);
    expect(fast?.weeklyKg).toBeLessThan(-0.5);
    const gain = nutritionTargets(man, { mode: "surplus", pace: 0.25 });
    expect(gain?.weeklyKg).toBe(0.25);
    expect(nutritionTargets(man, { mode: "maintain" })?.weeklyKg).toBe(0);
    expect(nutritionTargets(man, "surplus")?.weeklyKg).toBeCloseTo(0.25, 1);
  });
  test("weekly review range centers on the pace", () => {
    const base = {
      week: "2026-12-07",
      weights: [],
      intake: {},
      targets: {
        training: { kcal: 2500, protein: 170, carbs: 250, fat: 76 },
        rest: { kcal: 2200, protein: 170, carbs: 175, fat: 76 },
      },
      trainingDays: [],
      weightKg: 85,
      allowLower: true,
    };
    const loss = weeklyReview({ ...base, mode: "deficit", pace: 0.5 });
    expect([loss.low, loss.high]).toEqual([-0.7, -0.3]);
    const gain = weeklyReview({ ...base, mode: "surplus", pace: 0.25 });
    expect([gain.low, gain.high]).toEqual([0.1, 0.4]);
    const keep = weeklyReview({ ...base, mode: "maintain", pace: 0.5 });
    expect([keep.low, keep.high]).toEqual([-0.2, 0.2]);
  });
});
