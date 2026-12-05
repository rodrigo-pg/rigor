import { expect, test } from "bun:test";
import type { Prescription, TrainingDay } from "@rigor/shared-types";
import { exercises, warmupSets } from "./index";
import { prescribeDay } from "./progression";
import { normalizeStack, stackLoads } from "./stack";

test("normalizes and validates the confirmed machine labels", () => {
  expect(normalizeStack([30, 10, 30, 20], "lb")).toEqual([4.54, 9.07, 13.61]);
  expect(normalizeStack([10, Number.NaN], "kg")).toEqual([]);
  expect(normalizeStack([1001], "kg")).toEqual([]);
});

test("progression and warmup respect the actual machine loads", () => {
  const exercise = exercises.find((exercise) => exercise.id === "pulldown");
  if (!exercise) throw new Error("Missing catalog exercise");
  const stackKg = stackLoads(exercise, { pulldown: [7, 18, 30, 41, 43, 60] });
  const item: Prescription = {
    exercise,
    role: "main",
    ruleId: "first_session",
    loadKg: 41,
    sets: 3,
    reps: 8,
    restSec: 120,
    stackKg,
  };
  const day: TrainingDay = {
    label: "A",
    focus: "Costas",
    weekday: 1,
    exercises: [item],
    durationMin: 30,
  };
  const completedAt = "2026-01-01T10:00:00Z";
  const entries = [1, 2, 3].map((set) => ({
    exerciseId: exercise.id,
    set,
    reps: 8,
    loadKg: 41,
  }));
  expect(
    prescribeDay(
      day,
      [
        {
          id: "before",
          day,
          startedAt: completedAt,
          completedAt,
          entries,
          efforts: { [exercise.id]: "ideal" },
          pain: [],
        },
      ],
      [],
    ).exercises[0]?.loadKg,
  ).toBe(43);
  expect(warmupSets(item, []).map(({ loadKg }) => loadKg)).toEqual([18, 30]);
});
