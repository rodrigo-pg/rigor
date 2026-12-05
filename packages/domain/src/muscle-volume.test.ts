import { expect, test } from "bun:test";
import type { Session } from "@rigor/shared-types";
import { exercises } from "./index";
import { progressOverview } from "./muscle-volume";

test("weekly volume uses Monday in the local timezone and counts planned versus logged sets", () => {
  const exercise = exercises.find((item) => item.id === "squat");
  if (!exercise) throw new Error("Missing squat");
  const day: Session["day"] = {
    label: "A",
    weekday: 1,
    focus: "Pernas",
    durationMin: 30,
    exercises: [
      {
        exercise,
        sets: 3,
        reps: 8,
        loadKg: 40,
        restSec: 90,
        role: "main",
        ruleId: "first_session",
      },
    ],
  };
  const log = (id: string, completedAt: string): Session => ({
    id,
    day,
    completedAt,
    startedAt: completedAt,
    entries: [{ exerciseId: "squat", set: 1, reps: 8, loadKg: 40 }],
    efforts: {},
    pain: [],
  });
  const before = log("before", "2026-11-23T02:50:00Z");
  const after = log("after", "2026-11-23T03:10:00Z");
  const future = log("future", "2026-11-23T18:00:00Z");
  const plan = { name: "A", weeks: 8, deloadWeek: 6, days: [day] };
  expect(
    progressOverview(
      [before, after, after, future],
      plan,
      new Date("2026-11-23T15:00:00Z"),
      "America/Sao_Paulo",
    ),
  ).toEqual({
    week: "2026-11-23",
    workouts: 2,
    volumeKg: 640,
    muscles: [{ name: "Pernas", done: 1, goal: 3 }],
  });
});
