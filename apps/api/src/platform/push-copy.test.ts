import { expect, test } from "bun:test";
import { pushKinds, pushLocales, pushText } from "./push-copy";

test("every push kind has non-empty text within limits in every locale", () => {
  for (const kind of pushKinds)
    for (const locale of pushLocales) {
      const { title, body } = pushText(locale, kind, {
        remaining: 2,
        streak: 3,
        workouts: 12,
      });
      expect(title.length).toBeGreaterThan(0);
      expect(title.length).toBeLessThanOrEqual(80);
      expect(body.length).toBeGreaterThan(0);
      expect(body.length).toBeLessThanOrEqual(240);
    }
});

test("plurals and fallback to pt-BR", () => {
  expect(
    pushText("pt-BR", "streak_risk", { remaining: 1, streak: 1 }).body,
  ).toBe("Faltam 1 treino para manter 1 semana.");
  expect(pushText("en", "streak_risk", { remaining: 2, streak: 4 }).body).toBe(
    "2 workouts left to keep your 4 weeks.",
  );
  expect(pushText("es", "recap_ready", { workouts: 1 }).body).toContain(
    "1 entrenamiento.",
  );
  expect(pushText("fr", "export_ready")).toEqual(
    pushText("pt-BR", "export_ready"),
  );
  expect(pushText(null, "challenge_closed").title).toBe("Desafio encerrado");
});
