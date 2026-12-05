import { expect, test } from "bun:test";
import { creatorPlans } from "@rigor/domain/creator-plans";
import { methodology } from "@rigor/domain/methodology";
import { contentText, planName } from "@rigor/i18n";

const sources = [
  ...methodology.flatMap(([, title, summary, , , application]) => [
    title,
    summary,
    application,
  ]),
  ...creatorPlans.flatMap((plan) => [
    plan.title,
    plan.summary,
    plan.tag,
    plan.creator.role,
    ...plan.phases.flatMap((phase) => [phase.title, phase.description]),
    ...plan.days.flatMap((day) => [day.title, day.focus]),
  ]),
  "Corpo inteiro",
  "Superior",
  "Inferior",
  "Empurrar",
  "Puxar",
  "Pernas",
];

test("plans, phases and studies are translated without changing pt-BR", () => {
  for (const source of new Set(sources)) {
    expect(contentText("pt-BR", source)).toBe(source);
    for (const locale of ["en", "es"] as const) {
      const text = contentText(locale, source);
      if (!text.trim()) throw new Error(`Empty ${locale}: ${source}`);
    }
    if (contentText("en", source) === source && !["Volume"].includes(source))
      throw new Error(`Missing en translation: ${source}`);
  }
});

test("generated plan names translate each focus and unknown text falls back", () => {
  expect(planName("en", "Empurrar / Puxar / Pernas")).toBe(
    "Push / Pull / Legs",
  );
  expect(planName("es", "Superior / Inferior")).toBe(
    "Tren superior / Tren inferior",
  );
  expect(contentText("es", "Novo plano")).toBe("Novo plano");
});
