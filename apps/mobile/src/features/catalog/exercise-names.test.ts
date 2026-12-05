import { expect, test } from "bun:test";
import { exercises } from "@rigor/domain";
import { exerciseName } from "@rigor/i18n";

test("every exercise in the mobile catalog has a name in both translated locales", () => {
  for (const { id, name } of exercises) {
    // A sentinel distinguishes missing entries from intentional loanwords.
    for (const locale of ["en", "es"] as const) {
      expect({
        id,
        locale,
        translated: exerciseName(locale, { id, name: "" }).trim().length > 0,
      }).toEqual({ id, locale, translated: true });
    }
    expect(exerciseName("pt-BR", { id, name })).toBe(name);
  }
});

test("unknown exercise IDs retain their original name", () => {
  expect(exerciseName("es", { id: "new-exercise", name: "Original" })).toBe(
    "Original",
  );
});
