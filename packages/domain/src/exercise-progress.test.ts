import { describe, expect, test } from "bun:test";
import type { Session } from "@rigor/shared-types";
import { exerciseProgress } from "./exercise-progress";
import { backRegions, mapView, muscleMap, regions } from "./muscle-map";

const make = (
  id: string,
  completedAt: string | undefined,
  sets: [string, number, number][],
) =>
  ({
    id,
    completedAt,
    entries: sets.map(([exerciseId, loadKg, reps], index) => ({
      exerciseId,
      loadKg,
      reps,
      set: index + 1,
    })),
  }) as unknown as Session;
const now = Date.parse("2026-12-20T12:00:00Z");
const history = [
  make("a", "2026-12-01T10:00:00Z", [
    ["bench", 60, 8],
    ["bench", 60, 7],
  ]),
  make("b", "2026-12-18T10:00:00Z", [
    ["bench", 62.5, 8],
    ["bench", 62.5, 6],
    ["squat", 90, 5],
  ]),
  make("open", undefined, [["bench", 100, 1]]),
  make("c", "2026-11-20T10:00:00Z", [["bench", 57.5, 8]]),
];

describe("exerciseProgress", () => {
  test("summarizes the latest sessions", () => {
    const result = exerciseProgress(history, "bench", now);
    expect(result?.last).toEqual({
      loadKg: 62.5,
      reps: 8,
      date: "2026-12-18T10:00:00Z",
    });
    expect(result?.change).toBe(2.5);
    expect(result?.best.loadKg).toBe(62.5);
    expect(result?.e1rm).toBe(79.2);
    expect(result?.e1rmChange).toBe(6.3);
    expect(result?.record).toBe(true);
    expect(result?.sessions.map((s) => s.reps)).toEqual([[8, 6], [8, 7], [8]]);
  });
  test("no record when old, single session, or not the heaviest", () => {
    expect(
      exerciseProgress(history, "bench", now + 30 * 86_400_000)?.record,
    ).toBe(false);
    const single = exerciseProgress(history, "squat", now);
    expect(single?.record).toBe(false);
    expect(single?.change).toBeNull();
    expect(single?.e1rmChange).toBeNull();
    const drop = exerciseProgress(
      [...history, make("d", "2026-12-19T10:00:00Z", [["bench", 50, 10]])],
      "bench",
      now,
    );
    expect(drop?.record).toBe(false);
    expect(drop?.change).toBe(-12.5);
    expect(drop?.best.loadKg).toBe(62.5);
    expect(exerciseProgress(history, "row", now)).toBeNull();
  });
});
describe("muscleMap", () => {
  test("uses group and pattern, with a fallback", () => {
    expect(muscleMap({ muscle: "Peito", pattern: "push" })).toEqual({
      primary: ["chest"],
      secondary: ["shoulders", "triceps"],
    });
    expect(muscleMap({ muscle: "Core", pattern: "other" }).primary).toEqual([
      "abs",
    ]);
    expect(muscleMap({ muscle: "Outro", pattern: "x" }).primary).toEqual([]);
    expect(backRegions.every((item) => regions.includes(item))).toBe(true);
  });
  test("picks the view where the main work is", () => {
    expect(mapView({ muscle: "Costas", pattern: "pull" })).toBe("back");
    expect(mapView({ muscle: "Posterior", pattern: "hinge" })).toBe("back");
    expect(mapView({ muscle: "Peito", pattern: "push" })).toBe("front");
    expect(mapView({ muscle: "Costas", pattern: "hinge" })).toBe("back");
    expect(mapView({ muscle: "Outro", pattern: "x" })).toBe("front");
  });
});
