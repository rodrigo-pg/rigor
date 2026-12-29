import { expect, test } from "bun:test";
import type {
  OnboardingInput,
  Prescription,
  Session,
} from "@rigor/shared-types";
import { exercises, isTimed, makeStrengthProgram, startingHold } from "./index";
import { prescribeDay } from "./progression";
import { recordMetrics, trainingRecords } from "./records";

const plank = exercises.find((item) => item.id === "plank");
if (!plank) throw new Error("plank");
const hold = (
  seconds: number,
  ruleId: Prescription["ruleId"] = "first_session",
): Prescription => ({
  exercise: plank,
  sets: 3,
  reps: seconds,
  loadKg: 0,
  restSec: 60,
  role: "accessory",
  priority: true,
  ruleId,
});
const day = (item: Prescription) => ({
  label: "A",
  focus: "Inferior",
  weekday: 1,
  exercises: [item],
  durationMin: 30,
});
const done = (
  item: Prescription,
  held: number,
  effort: "easy" | "ideal" | "hard" = "ideal",
  at = "2026-12-01T10:00:00Z",
): Session => ({
  id: at,
  startedAt: at,
  completedAt: at,
  day: day(item),
  entries: [1, 2, 3].map((set) => ({
    exerciseId: "plank",
    set,
    loadKg: 0,
    reps: held,
  })),
  efforts: { plank: effort },
  pain: [],
});
const next = (item: Prescription, history: Session[]) =>
  prescribeDay(day(item), history, []).exercises[0];

test("holds are timed and start at 20 s (beginner) or 30 s", () => {
  expect(isTimed("plank")).toBe(true);
  expect(isTimed("crunch")).toBe(false);
  expect(startingHold(true)).toBe(20);
  expect(startingHold(false)).toBe(30);
  const input = {
    goal: "health",
    experience: "new",
    sex: "female",
    age: 35,
    heightCm: 165,
    weightKg: 62,
    days: [1, 3, 5],
    durationMin: 60,
    equipment: [],
    plates: [],
    stacks: {},
    lifts: {},
    injuries: [],
  } as unknown as OnboardingInput;
  const plan = makeStrengthProgram(input);
  const first = plan.days
    .flatMap((item) => item.exercises)
    .find((item) => item.exercise.id === "plank");
  expect(first?.reps).toBe(20);
});

test("hold progression: +5 s, keep, then −5 s after two misses (15–90 s)", () => {
  expect(next(hold(30), [done(hold(30), 30)])).toMatchObject({
    reps: 35,
    ruleId: "progressing_time",
  });
  expect(next(hold(30), [done(hold(30), 30, "hard")])).toMatchObject({
    reps: 30,
    ruleId: "holding_time",
  });
  expect(next(hold(30), [done(hold(30), 22)])).toMatchObject({
    reps: 30,
    ruleId: "holding_time",
  });
  expect(next(hold(30), [done(hold(30, "holding_time"), 22)])).toMatchObject({
    reps: 25,
    ruleId: "reduced_time",
  });
  expect(next(hold(90), [done(hold(90), 90)])?.reps).toBe(90);
  expect(next(hold(15), [done(hold(15, "holding_time"), 10)])?.reps).toBe(15);
});

test("holds make no load or rep records", () => {
  const first = done(hold(30), 30, "ideal", "2026-12-01T10:00:00Z");
  const second = done(hold(30), 45, "ideal", "2026-12-03T10:00:00Z");
  expect(recordMetrics(second, [first])).toEqual([]);
  expect(trainingRecords([second, first])).toEqual([]);
});
