import { expect, test } from "bun:test";
import type { OnboardingInput } from "@rigor/shared-types";
import { needsLightDay } from "./hybrid";
import { adaptDay, canUse, makeProgram, placeEquipment } from "./index";

const input = {
  goal: "hypertrophy",
  experience: "intermediate",
  sex: "male",
  age: 30,
  heightCm: 178,
  weightKg: 80,
  days: [1, 2, 4, 5],
  durationMin: 75,
  equipment: [
    "barbell",
    "dumbbells",
    "bench",
    "bands",
    "rack",
    "leg_press",
    "pulldown",
    "cable",
  ],
  plates: [20, 10, 5, 2.5],
  stacks: {},
  lifts: {},
  injuries: [],
  modalities: ["strength"],
} as unknown as OnboardingInput;

test("a day adapts to the place: same movement, loaded first, no repeats", () => {
  const [upper, lower] = makeProgram(input).days;
  if (!upper || !lower) throw new Error("days");
  for (const kind of ["hotel", "dumbbells", "bodyweight"] as const) {
    const kit = { equipment: placeEquipment[kind] };
    for (const day of [upper, lower]) {
      const adapted = adaptDay(day, kit, input);
      const ids = adapted.exercises.map((item) => item.exercise.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(
        adapted.exercises.every((item) =>
          canUse(item.exercise, { ...input, ...kit }),
        ),
      ).toBe(true);
      expect(adapted.exercises.length).toBeGreaterThan(0);
    }
  }
  const hotel = adaptDay(upper, { equipment: placeEquipment.hotel }, input);
  expect(hotel.exercises[0]?.exercise.id).toBe("dumbbell-bench-press");
  expect(hotel.exercises[0]?.role).toBe("main");
  // What the place can do stays as planned.
  const same = adaptDay(upper, { equipment: input.equipment }, input);
  expect(same.exercises).toEqual(upper.exercises);
  // A timed substitute starts with seconds.
  const core = lower.exercises.find((item) => item.priority);
  const away = adaptDay(lower, { equipment: [] }, input).exercises.find(
    (item) => item.priority,
  );
  expect(core).toBeDefined();
  expect(away?.exercise.id).toBe("plank");
  expect(away?.reps).toBe(30);
});

test("7 days need a light day; lifting days are capped", () => {
  expect(needsLightDay(7, "intermediate", ["strength"])).toBe(true);
  expect(needsLightDay(7, "intermediate", ["strength", "mobility"])).toBe(
    false,
  );
  expect(needsLightDay(6, "intermediate", ["strength"])).toBe(false);
  expect(needsLightDay(6, "new", ["strength"])).toBe(true);
  const week = (experience: string, modalities: string[]) =>
    makeProgram({
      ...input,
      experience,
      modalities,
      days: [1, 2, 3, 4, 5, 6, 7],
    } as OnboardingInput).days;
  const trained = week("intermediate", ["strength", "mobility"]);
  expect(trained).toHaveLength(7);
  expect(trained.filter((day) => day.exercises.length)).toHaveLength(6);
  const beginner = week("new", ["strength", "cardio", "mobility"]);
  expect(beginner.filter((day) => day.exercises.length)).toHaveLength(4);
  expect(
    beginner.every((day) => day.exercises.length || day.blocks?.length),
  ).toBe(true);
});
