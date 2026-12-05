import { expect, test } from "bun:test";
import {
  isMealPlanTrainingDay,
  scheduledMealPlanDate,
  shouldSuggestPostWorkoutDinner,
} from "./meal-plan";

test("suggests post-workout dinner only after a completed workout and before dinner is logged", () => {
  expect(shouldSuggestPostWorkoutDinner(true, true, ["Café", "Almoço"])).toBe(
    true,
  );
  expect(shouldSuggestPostWorkoutDinner(true, true, ["Jantar"])).toBe(false);
  expect(shouldSuggestPostWorkoutDinner(true, false, [])).toBe(false);
  expect(shouldSuggestPostWorkoutDinner(false, true, [])).toBe(false);
});

test("meal plans target tomorrow from 20h in the user's local time", () => {
  const zone = "America/Sao_Paulo";
  expect(
    scheduledMealPlanDate(new Date("2026-12-31T22:59:00Z"), zone),
  ).toBeNull();
  expect(scheduledMealPlanDate(new Date("2026-12-31T23:00:00Z"), zone)).toBe(
    "2027-01-01",
  );
  expect(
    scheduledMealPlanDate(new Date("2027-01-01T03:00:00Z"), zone),
  ).toBeNull();
  expect(isMealPlanTrainingDay("2027-01-03", [7])).toBe(true);
  expect(isMealPlanTrainingDay("2027-01-03", [1, 2])).toBe(false);
});
