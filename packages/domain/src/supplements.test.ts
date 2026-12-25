import { expect, test } from "bun:test";
import {
  catalogFor,
  supplementCatalog,
  supplementsDue,
  validSupplement,
} from "./supplements";

test("catalog is shown only to adults", () => {
  expect(catalogFor(17)).toEqual([]);
  expect(catalogFor(undefined)).toEqual([]);
  expect(catalogFor(18)).toBe(supplementCatalog);
  expect(new Set(supplementCatalog.map((item) => item.id)).size).toBe(
    supplementCatalog.length,
  );
});
test("validates name, dose, unit and reminder hour", () => {
  const base = { name: "Creatina", dose: 5, unit: "g" as const };
  expect(validSupplement(base)).toBe(true);
  expect(validSupplement({ ...base, reminderHour: 8 })).toBe(true);
  expect(validSupplement({ ...base, name: "  " })).toBe(false);
  expect(validSupplement({ ...base, name: "x".repeat(61) })).toBe(false);
  expect(validSupplement({ ...base, dose: 0 })).toBe(false);
  expect(validSupplement({ ...base, dose: Number.NaN })).toBe(false);
  expect(validSupplement({ ...base, unit: "kg" as never })).toBe(false);
  expect(validSupplement({ ...base, reminderHour: 24 })).toBe(false);
  expect(validSupplement({ ...base, reminderHour: 7.5 })).toBe(false);
});
test("due reminders: matching hour and not taken", () => {
  const items = [
    { id: "a", reminderHour: 8 },
    { id: "b", reminderHour: 8 },
    { id: "c", reminderHour: 20 },
    { id: "d" },
  ];
  expect(supplementsDue(items, new Set(["b"]), 8).map((i) => i.id)).toEqual([
    "a",
  ]);
  expect(supplementsDue(items, new Set(), 12)).toEqual([]);
});
