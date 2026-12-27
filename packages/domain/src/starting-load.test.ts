import { describe, expect, test } from "bun:test";
import type { Exercise, OnboardingInput } from "@rigor/shared-types";
import { exercises, startingPrescription } from "./index";
import { estimatedLoad } from "./starting-load";

const find = (id: string) => {
  const ex = exercises.find((item) => item.id === id);
  if (!ex) throw new Error(id);
  return ex;
};
const slot = { role: "main", sets: 4, reps: 8, restSec: 150 } as const;
const input: Pick<
  OnboardingInput,
  "lifts" | "injuries" | "plates" | "sex" | "weightKg" | "experience" | "age"
> = {
  lifts: {},
  injuries: [],
  plates: [1.25, 2.5, 5, 10, 15, 20, 25],
  sex: "male",
  weightKg: 86,
  experience: "intermediate",
  age: 29,
};

describe("starting load", () => {
  test("estimates a plausible bench for an intermediate man", () => {
    const load = startingPrescription(find("bench-press"), input, slot).loadKg;
    expect(load).toBeGreaterThanOrEqual(45);
    expect(load).toBeLessThanOrEqual(60);
  });
  test("is lower for women, beginners and older people", () => {
    const bench = find("bench-press");
    const man = estimatedLoad(bench, input, 8) ?? 0;
    expect(estimatedLoad(bench, { ...input, sex: "female" }, 8)).toBeLessThan(
      man,
    );
    expect(estimatedLoad(bench, { ...input, sex: "other" }, 8)).toBeLessThan(
      man,
    );
    expect(
      estimatedLoad(bench, { ...input, experience: "new" }, 8),
    ).toBeLessThan(man);
    expect(estimatedLoad(bench, { ...input, age: 55 }, 8)).toBeLessThan(man);
    expect(estimatedLoad(bench, { ...input, age: 70 }, 8)).toBeLessThan(
      estimatedLoad(bench, { ...input, age: 55 }, 8) ?? 0,
    );
    const squat = find("squat");
    expect(estimatedLoad(squat, { ...input, sex: "female" }, 8)).toBeLessThan(
      estimatedLoad(squat, input, 8) ?? 0,
    );
    expect(estimatedLoad(squat, { ...input, sex: "other" }, 8)).toBeLessThan(
      estimatedLoad(squat, input, 8) ?? 0,
    );
  });
  test("caps the reference body weight", () => {
    const bench = find("bench-press");
    expect(estimatedLoad(bench, { ...input, weightKg: 180 }, 8)).toBe(
      estimatedLoad(bench, { ...input, weightKg: 120 }, 8),
    );
  });
  test("rounds dumbbells to 2 kg and machines to 5 kg", () => {
    const db = startingPrescription(find("incline-press"), input, {
      ...slot,
      reps: 12,
    }).loadKg;
    expect(db % 2).toBe(0);
    expect(db).toBeGreaterThan(2);
    const press = startingPrescription(find("leg-press"), input, slot).loadKg;
    expect(press % 5).toBe(0);
    expect(
      startingPrescription(find("lateral-raise"), input, slot).loadKg,
    ).toBeLessThan(10);
  });
  test("falls back without a profile, for body weight and unknown kinds", () => {
    const bare = { lifts: {}, injuries: [], plates: [] };
    expect(startingPrescription(find("bench-press"), bare, slot).loadKg).toBe(
      20,
    );
    expect(startingPrescription(find("curl"), bare, slot).loadKg).toBe(2);
    expect(estimatedLoad(find("push-up"), input, 8)).toBeUndefined();
    const odd: Exercise = { ...find("curl"), pattern: "carry" };
    expect(estimatedLoad(odd, input, 8)).toBeUndefined();
  });
  test("a tested lift still wins over the estimate", () => {
    const load = startingPrescription(
      find("bench-press"),
      { ...input, lifts: { "bench-press": { loadKg: 100, reps: 5 } } },
      slot,
    ).loadKg;
    expect(load).toBeGreaterThan(70);
  });
});
