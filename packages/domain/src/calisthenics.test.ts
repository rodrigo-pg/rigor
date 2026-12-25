import { describe, expect, test } from "bun:test";
import type { Prescription, Session } from "@rigor/shared-types";
import {
  currentVariation,
  ladderOf,
  ladders,
  stepVariation,
} from "./calisthenics";
import { exercises } from "./index";
import { prescribeDay } from "./progression";

const byId = (id: string) => {
  const found = exercises.find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found;
};
const slot = (id: string, reps = 10): Prescription => ({
  exercise: byId(id),
  sets: 3,
  reps,
  loadKg: 0,
  restSec: 75,
  role: "accessory",
  ruleId: "first_session",
});
const day = (item: Prescription) => ({
  label: "A",
  focus: "Superior",
  weekday: 1,
  exercises: [item],
  durationMin: 30,
});
const done = (
  item: Prescription,
  reps: number,
  effort: "easy" | "ideal" | "hard" = "easy",
  at = "2026-12-01T10:00:00Z",
  logged = 3,
): Session => ({
  id: at,
  startedAt: at,
  completedAt: at,
  day: day(item),
  entries: Array.from({ length: logged }, (_, i) => ({
    exerciseId: item.exercise.id,
    set: i + 1,
    loadKg: 0,
    reps,
  })),
  efforts: { [item.exercise.id]: effort },
  pain: [],
});

describe("calisthenics ladders", () => {
  test("every step exists in the catalog and is body weight", () => {
    for (const ladder of ladders)
      for (const id of ladder) expect(byId(id).loadKind).toBe("body");
    expect(ladderOf("push-up")).toContain("decline-push-up");
    expect(ladderOf("squat")).toBeUndefined();
  });
  test("steps skip variations that need missing equipment", () => {
    expect(stepVariation(byId("knee-push-up"), 1, exercises, [])?.id).toBe(
      "push-up",
    );
    expect(
      stepVariation(byId("knee-push-up"), 1, exercises, ["bench"])?.id,
    ).toBe("incline-push-up");
    expect(stepVariation(byId("pull-up"), 1, exercises, ["rack"])).toBe(
      undefined,
    );
    expect(stepVariation(byId("push-up"), -1, exercises)?.id).toBe(
      "knee-push-up",
    );
    expect(stepVariation(byId("barbell-row"), 1, exercises)).toBeUndefined();
  });
  test("mastery moves to the next variation; a miss twice moves back", () => {
    const pushUp = slot("push-up", 12);
    const next = prescribeDay(day(pushUp), [done(pushUp, 15)], [], false, [
      "bench",
    ]).exercises[0];
    expect(next).toMatchObject({ ruleId: "next_variation", reps: 8 });
    expect(next?.exercise.id).toBe("decline-push-up");
    // Hard effort keeps the variation even at 15 reps.
    expect(
      prescribeDay(day(pushUp), [done(pushUp, 15, "hard")], [], false, [])
        .exercises[0]?.exercise.id,
    ).toBe("push-up");
    const missed = { ...pushUp, ruleId: "missed_once" as const };
    const back = prescribeDay(
      day(pushUp),
      [done(missed, 5, "hard", "2026-12-03T10:00:00Z", 1)],
      [],
      false,
      [],
    ).exercises[0];
    expect(back).toMatchObject({ ruleId: "easier_variation" });
    expect(back?.exercise.id).toBe("knee-push-up");
  });
  test("the slot keeps the variation reached in history", () => {
    const planned = slot("push-up");
    const harder = slot("decline-push-up");
    expect(
      currentVariation(planned, [done(harder, 8)], exercises, ["bench"])
        .exercise.id,
    ).toBe("decline-push-up");
    // Without the bench, falls back to the plan.
    expect(
      currentVariation(planned, [done(harder, 8)], exercises, []).exercise.id,
    ).toBe("push-up");
    expect(currentVariation(planned, [], exercises).exercise.id).toBe(
      "push-up",
    );
    expect(
      currentVariation(slot("calf"), [done(planned, 8)], exercises).exercise.id,
    ).toBe("calf");
    const loaded = { ...planned, exercise: byId("bench-press") };
    expect(currentVariation(loaded, [done(harder, 8)], exercises)).toBe(loaded);
  });
});
