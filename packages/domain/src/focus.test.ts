import { expect, test } from "bun:test";
import type { OnboardingInput } from "@rigor/shared-types";
import {
  cleanFocus,
  focusPlan,
  makeStrengthProgram,
  spreadDays,
} from "./index";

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
    "cable",
    "pulldown",
    "neck",
  ],
  plates: [20, 10, 5, 2.5, 1.25],
  stacks: {},
  lifts: {},
  injuries: [],
} as unknown as OnboardingInput;
const extras = (program: ReturnType<typeof makeStrengthProgram>) =>
  program.days.map((day) =>
    day.exercises
      .filter((item) => item.priority && item.exercise.pattern !== "core")
      .map((item) => item.exercise.id),
  );

test("cleanFocus keeps known areas, no repeats, at most two", () => {
  expect(cleanFocus(["neck", "neck", "wings", "arms", "core"])).toEqual([
    "neck",
    "arms",
  ]);
  expect(cleanFocus(undefined)).toEqual([]);
});

test("spreadDays prefers the day types, spreads, avoids busy days", () => {
  const split = ["Superior", "Inferior", "Superior", "Inferior"];
  expect(spreadDays(split, ["Superior"], 2)).toEqual([0, 2]);
  expect(spreadDays(split, ["Inferior"], 1)).toEqual([1]);
  expect(spreadDays(split, ["Pernas"], 2)).toEqual([0, 3]);
  expect(
    spreadDays(split, ["Superior", "Inferior"], 2, new Set([0, 3])),
  ).toEqual([1, 2]);
  expect(spreadDays(["Corpo inteiro"], ["Superior"], 2)).toEqual([0]);
  expect(spreadDays(split, ["Superior"], 3)).toEqual([0, 2, 3]);
});

test("each area adds one priority exercise on two different days", () => {
  const plan = makeStrengthProgram({ ...input, focus: ["neck", "grip"] });
  const all = extras(plan).flat();
  expect(all.filter((id) => id === "neck-machine")).toHaveLength(2);
  expect(all.some((id) => ["wrist-curl", "dead-hang"].includes(id))).toBe(true);
  expect(extras(plan).every((day) => day.length <= 1)).toBe(true);
  const grip = plan.days
    .flatMap((day) => day.exercises)
    .find((item) => item.exercise.id === "dead-hang");
  expect(grip?.reps).toBe(30);
});

test("core focus makes three core days; no equipment hides neck machine", () => {
  const plan = makeStrengthProgram({
    ...input,
    days: [1, 3, 5],
    experience: "new",
    focus: ["core"],
  });
  expect(
    plan.days.filter((day) =>
      day.exercises.some((item) => item.exercise.pattern === "core"),
    ),
  ).toHaveLength(3);
  const home = makeStrengthProgram({
    ...input,
    equipment: ["bands"],
    focus: ["neck"],
  });
  expect(extras(home).flat()).toContain("band-neck-isometric");
  expect(extras(home).flat()).not.toContain("neck-machine");
});

test("an injury in the area skips it; an exercise already in the day is not repeated", () => {
  expect(
    focusPlan(
      ["Superior", "Inferior"],
      {
        ...input,
        focus: ["neck"],
        injuries: [{ region: "Pescoço", side: "both", triggers: [] }],
      },
      false,
    ).size,
  ).toBe(0);
  const push = makeStrengthProgram({
    ...input,
    days: [1, 2, 3, 4, 5, 6],
    focus: ["shoulders"],
  });
  for (const day of push.days) {
    const ids = day.exercises.map((item) => item.exercise.id);
    expect(new Set(ids).size).toBe(ids.length);
  }
});
