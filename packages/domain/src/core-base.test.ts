import { expect, test } from "bun:test";
import type { OnboardingInput } from "@rigor/shared-types";
import { coreDays, fitDuration, makeStrengthProgram } from "./index";

const input: OnboardingInput = {
  goal: "hypertrophy",
  experience: "intermediate",
  sex: "male",
  age: 30,
  heightCm: 178,
  weightKg: 80,
  days: [1, 2, 4, 5],
  durationMin: 60,
  equipment: ["barbell", "dumbbell", "cable", "pullup_bar", "bench"],
  plates: [20, 10, 5, 2.5, 1.25],
  stacks: {},
  lifts: {},
  injuries: [],
} as unknown as OnboardingInput;

test("core days: twice a week, lower/full-body days first, far apart", () => {
  expect(coreDays(["Superior", "Inferior", "Superior", "Inferior"])).toEqual([
    1, 3,
  ]);
  expect(coreDays(["Superior", "Inferior", "Corpo inteiro"])).toEqual([1, 2]);
  expect(
    coreDays(["Empurrar", "Puxar", "Pernas", "Superior", "Inferior"]),
  ).toEqual([2, 4]);
  expect(coreDays(["Corpo inteiro"])).toEqual([0]);
  expect(coreDays(["Superior", "Inferior"])).toEqual([0, 1]);
  expect(coreDays([])).toEqual([]);
});

test("every plan gets core twice a week, two different exercises", () => {
  const program = makeStrengthProgram(input);
  const core = program.days.flatMap((day) =>
    day.exercises.filter((item) => item.exercise.pattern === "core"),
  );
  expect(core).toHaveLength(2);
  expect(new Set(core.map((item) => item.exercise.id)).size).toBe(2);
  expect(core.every((item) => item.priority && item.sets === 3)).toBe(true);
  const beginner = makeStrengthProgram({ ...input, experience: "new" });
  expect(
    beginner.days
      .flatMap((day) => day.exercises)
      .filter((item) => item.exercise.pattern === "core")
      .map((item) => item.exercise.id),
  ).toContain("dead-bug");
});

test("upper and push days include triceps", () => {
  const upper = makeStrengthProgram({ ...input, durationMin: 90 });
  expect(
    upper.days[0]?.exercises.some(
      (item) => item.exercise.pattern === "triceps",
    ),
  ).toBe(true);
  const push = makeStrengthProgram({
    ...input,
    days: [1, 2, 3, 4, 5, 6],
    durationMin: 90,
  });
  expect(push.days[0]?.focus).toBe("Empurrar");
  expect(
    push.days[0]?.exercises.some((item) => item.exercise.pattern === "triceps"),
  ).toBe(true);
});

test("short sessions cut regular accessories before the core base", () => {
  const day = makeStrengthProgram({ ...input, durationMin: 90 }).days[1];
  if (!day) throw new Error("missing day");
  const short = fitDuration(day.exercises, 30, input.plates);
  expect(short.some((item) => item.priority)).toBe(true);
  expect(short.length).toBeLessThan(day.exercises.length);
  const tiny = fitDuration(day.exercises, 5, input.plates);
  expect(tiny.some((item) => item.priority)).toBe(false);
});
