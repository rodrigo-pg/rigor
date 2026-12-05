import { expect, test } from "bun:test";
import { copyFor, locales, pickLocale, ptBR } from "./index";

function paths(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) =>
    paths(child, prefix ? `${prefix}.${key}` : key),
  );
}
function leaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!value || typeof value !== "object") return [];
  return Object.values(value).flatMap(leaves);
}

test("every locale has exactly the source keys and no empty text", () => {
  const source = paths(ptBR).sort();
  for (const [name, copy] of Object.entries(locales)) {
    expect({ name, keys: paths(copy).sort() }).toEqual({ name, keys: source });
    expect(leaves(copy).every((text) => text.trim().length > 0)).toBe(true);
  }
});

test("device languages resolve to a supported locale, defaulting to pt-BR", () => {
  expect(pickLocale(["pt-PT"])).toBe("pt-BR");
  expect(pickLocale(["fr-FR", "es-MX"])).toBe("es");
  expect(pickLocale(["en_US"])).toBe("en");
  expect(pickLocale(["de-DE"])).toBe("pt-BR");
  expect(pickLocale([])).toBe("pt-BR");
  expect(copyFor("en").tabs.today).toBe("Today");
});
