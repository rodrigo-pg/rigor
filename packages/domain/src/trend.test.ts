import { describe, expect, test } from "bun:test";
import type { Session } from "@rigor/shared-types";
import { strengthTrend, trackedExercises } from "./records";

const make = (
  id: string,
  completedAt: string | undefined,
  entries: { exerciseId: string; loadKg: number; reps: number }[],
) =>
  ({
    id,
    completedAt,
    entries: entries.map((entry, index) => ({ ...entry, set: index + 1 })),
  }) as unknown as Session;

const history = [
  make("3", "2026-12-03T10:00:00Z", [
    { exerciseId: "squat", loadKg: 100, reps: 3 },
    { exerciseId: "squat", loadKg: 90, reps: 10 },
  ]),
  make("1", "2026-11-20T10:00:00Z", [
    { exerciseId: "squat", loadKg: 80, reps: 5 },
    { exerciseId: "bench", loadKg: 60, reps: 5 },
  ]),
  make("open", undefined, [{ exerciseId: "squat", loadKg: 200, reps: 1 }]),
  make("2", "2026-11-27T10:00:00Z", [
    { exerciseId: "bench", loadKg: 62.5, reps: 5 },
  ]),
];

describe("strengthTrend", () => {
  test("best e1RM per completed session, oldest first", () => {
    expect(strengthTrend(history, "squat")).toEqual([
      { date: "2026-11-20T10:00:00Z", value: 93.3 },
      { date: "2026-12-03T10:00:00Z", value: 120 },
    ]);
  });
  test("keeps only the latest sessions", () => {
    expect(strengthTrend(history, "bench", 1)).toEqual([
      { date: "2026-11-27T10:00:00Z", value: 72.9 },
    ]);
    expect(strengthTrend(history, "row")).toEqual([]);
  });
});
describe("trackedExercises", () => {
  test("orders by number of completed sessions", () => {
    expect(trackedExercises(history)).toEqual(["bench", "squat"]);
    expect(trackedExercises(history, 1)).toEqual(["bench"]);
  });
});
