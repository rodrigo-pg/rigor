import { expect, test } from "bun:test";
import { muscleGroups, searchExercises } from "./catalog";

test("catalog matches unordered and unaccented terms, equipment and muscle", () => {
  const result = searchExercises({
    q: "livre AGACHAMENTO",
    equipment: "barbell",
    muscle: "pernas",
  });
  expect(result.items.map((item) => item.id)).toEqual(["squat"]);
  expect(muscleGroups).toContain("Pernas");
  expect(
    searchExercises({ q: "AGACHAMENTO", equipment: "bands" }).items,
  ).not.toContainEqual(expect.objectContaining({ id: "squat" }));
});

test("localized names complement the original search without bypassing filters", () => {
  const localizedName = (item: { id: string; name: string }) =>
    item.id === "squat" ? "Sentadilla trasera con barra" : item.name;
  expect(
    searchExercises(
      { q: "trasera sentadilla", muscle: "pernas" },
      undefined,
      localizedName,
    ).items.map((item) => item.id),
  ).toEqual(["squat"]);
  const original = { q: "livre agachamento", muscle: "pernas" };
  expect(searchExercises(original, undefined, localizedName)).toEqual(
    searchExercises(original),
  );
  expect(
    searchExercises(
      { q: "sentadilla", equipment: "bands" },
      undefined,
      localizedName,
    ).items,
  ).toEqual([]);
});

test("catalog pagination and equipment restrictions are applied before slicing", () => {
  const profile = { equipment: [], injuries: [] };
  const first = searchExercises({ limit: 1 }, profile);
  const second = searchExercises(
    { limit: 1, cursor: Number(first.nextCursor) },
    profile,
  );
  expect(first.items).toHaveLength(1);
  expect(first.items.every((item) => item.equipment.length === 0)).toBe(true);
  if (first.nextCursor)
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
});

test("catalog has at least 150 unique exercises with valid metadata", async () => {
  const { exercises } = await import("./index");
  const { equipment } = await import("@rigor/shared-types");
  expect(exercises.length).toBeGreaterThanOrEqual(150);
  expect(new Set(exercises.map((item) => item.id)).size).toBe(exercises.length);
  for (const item of exercises) {
    expect(item.name.length).toBeGreaterThan(2);
    expect(item.steps.length).toBeGreaterThanOrEqual(2);
    for (const piece of item.equipment) expect(equipment).toContain(piece);
  }
});
