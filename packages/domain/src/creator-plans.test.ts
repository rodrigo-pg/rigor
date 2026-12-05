import { expect, test } from "bun:test";
import type { OnboardingInput } from "@rigor/shared-types";
import {
  creatorPlans,
  programFromCreatorPlan,
  rebuildProgram,
} from "./creator-plans";
import { canUse, exercises, gymEquipment } from "./index";

const profile: OnboardingInput = {
  goal: "hypertrophy",
  experience: "intermediate",
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 62,
  days: [1, 3, 5],
  durationMin: 45,
  gymName: "Casa",
  preset: "home",
  equipment: gymEquipment.home,
  plates: [],
  injuries: [],
  lifts: {},
};

test("creator plans reference known exercises", () => {
  for (const plan of creatorPlans)
    for (const day of plan.days)
      for (const slot of day.slots)
        expect(exercises.some((item) => item.id === slot.exerciseId)).toBe(
          true,
        );
});

test("creator plan adapts to equipment and injuries and survives rebuilds", () => {
  const plan = creatorPlans[0];
  if (!plan) throw new Error("Missing plan");
  const injured = {
    ...profile,
    injuries: [
      {
        region: "Joelho" as const,
        side: "both" as const,
        triggers: ["deep_flexion" as const],
      },
    ],
  };
  const program = programFromCreatorPlan(plan, injured);
  expect(program).toMatchObject({
    name: plan.title,
    creatorPlanId: plan.id,
    weeks: plan.weeks,
  });
  expect(program.days).toHaveLength(plan.daysPerWeek);
  for (const day of program.days) {
    expect(new Set(day.exercises.map((item) => item.exercise.id)).size).toBe(
      day.exercises.length,
    );
    for (const item of day.exercises)
      expect(canUse(item.exercise, injured)).toBe(true);
  }
  expect(
    rebuildProgram(program, {
      ...injured,
      preset: "full",
      equipment: gymEquipment.full,
    }).creatorPlanId,
  ).toBe(plan.id);
  expect(rebuildProgram(undefined, profile).creatorPlanId).toBeUndefined();
});
