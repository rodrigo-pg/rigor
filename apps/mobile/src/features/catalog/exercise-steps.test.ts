import { expect, test } from "bun:test";
import { exercises } from "@rigor/domain";
import { exerciseStep } from "@rigor/i18n";

const sources = [...new Set(exercises.flatMap(({ steps }) => steps))];

test("all catalog instructions have translations without changing pt-BR", () => {
  expect(sources.length).toBeGreaterThan(0);
  for (const source of sources) {
    expect(exerciseStep("pt-BR", source)).toBe(source);
    for (const locale of ["en", "es"] as const) {
      const translated = exerciseStep(locale, source);
      if (!translated.trim() || translated === source)
        throw new Error(`Missing ${locale} translation: ${source}`);
    }
  }
});

test("shared safety cue is translated and new source instructions fall back", () => {
  const source = "Respire de forma ritmada e pare se sentir dor.";
  expect(exerciseStep("en", source)).toBe(
    "Breathe steadily and stop if you feel pain.",
  );
  expect(exerciseStep("es", source)).toBe(
    "Respira de forma regular y detente si sientes dolor.",
  );
  expect(exerciseStep("es", "Novo passo.")).toBe("Novo passo.");
});
