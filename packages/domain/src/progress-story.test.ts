import { describe, expect, test } from "bun:test";
import type { Session } from "@rigor/shared-types";
import { exercises } from "./index";
import { progressStory } from "./records";

const bench = exercises.find((item) => item.id === "bench-press");
if (!bench) throw new Error("bench");
const day = (label: string) => ({
  label,
  focus: "Superior",
  weekday: 1,
  durationMin: 50,
  exercises: [
    {
      exercise: bench,
      sets: 3,
      reps: 8,
      loadKg: 50,
      restSec: 120,
      role: "main" as const,
      ruleId: "first_session" as const,
    },
  ],
});
const session = (
  id: string,
  date: string,
  load: number,
  label = "A",
  done = true,
): Session => ({
  id,
  startedAt: date,
  ...(done ? { completedAt: date } : {}),
  day: day(label),
  entries: [1, 2, 3].map((set) => ({
    exerciseId: "bench-press",
    set,
    loadKg: load,
    reps: 8,
  })),
  efforts: {},
  pain: [],
});

describe("progress story", () => {
  const history = [
    session("1", "2026-12-01T10:00:00Z", 50),
    session("2", "2026-12-08T10:00:00Z", 52.5, "B"),
    session("3", "2026-12-15T10:00:00Z", 55),
    session("later", "2026-12-30T10:00:00Z", 70),
  ];
  test("1RM trend up to the session and volume vs the same day", () => {
    const today = session("4", "2026-12-22T10:00:00Z", 60);
    const story = progressStory(today, [...history, today]);
    expect(story?.exerciseId).toBe("bench-press");
    expect(story?.sessions).toBe(4);
    expect(story?.values?.at(-1)).toBeCloseTo(76, 0);
    expect(story?.delta).toBeGreaterThan(12);
    expect(story?.volumePct).toBe(9);
  });
  test("works for a session in progress and with a chosen exercise", () => {
    const live = session("5", "2026-12-23T10:00:00Z", 40, "C", false);
    const story = progressStory(live, history, "bench-press");
    expect(story?.sessions).toBe(5);
    expect(story?.volumePct).toBeUndefined();
  });
  test("cardio-only sessions have nothing to compare", () => {
    const cardio: Session = {
      ...session("6", "2026-12-24T10:00:00Z", 0),
      entries: [],
    };
    expect(progressStory(cardio, [])).toBeUndefined();
    const withPrevious = progressStory(cardio, [
      { ...session("7", "2026-12-20T10:00:00Z", 0), entries: [] },
      session("8", "2026-12-21T10:00:00Z", 50),
    ]);
    expect(withPrevious).toEqual({ volumePct: -100 });
  });
});
