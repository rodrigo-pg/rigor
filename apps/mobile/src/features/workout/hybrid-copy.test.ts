import { expect, test } from "bun:test";
import { mobilityLibrary } from "@rigor/domain/mobility";
import { contentText, exerciseName, exerciseStep, planName } from "@rigor/i18n";

test("every mobility item has translated names and steps", () => {
  for (const item of mobilityLibrary)
    for (const locale of ["en", "es"] as const) {
      expect({
        id: item.id,
        locale,
        name: exerciseName(locale, { id: item.id, name: "" }).length > 0,
        steps: item.steps.every((step) => exerciseStep(locale, step) !== step),
      }).toEqual({ id: item.id, locale, name: true, steps: true });
    }
});

test("hybrid day focuses are translated", () => {
  for (const focus of [
    "Cardio leve",
    "Cardio intervalado",
    "Mobilidade",
    "Calistenia",
  ])
    expect(contentText("en", focus)).not.toBe(focus);
});

test("hybrid plan names translate each part", () => {
  expect(planName("en", "Musculação + Cardio + Mobilidade")).toBe(
    "Strength training + Cardio + Mobility",
  );
  expect(planName("es", "Superior / Inferior")).toBe(
    "Tren superior / Tren inferior",
  );
});
