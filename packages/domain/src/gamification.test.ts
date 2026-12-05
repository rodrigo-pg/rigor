import { expect, test } from "bun:test";
import type { Session } from "@rigor/shared-types";
import { achievements } from "./gamification";

function session(id: string, completedAt: string): Session {
  return {
    id,
    startedAt: completedAt,
    completedAt,
    day: {
      label: "A",
      focus: "Superior",
      exercises: [],
      durationMin: 30,
      weekday: 1,
    },
    entries: [],
    efforts: {},
    pain: [],
  };
}
test("counts unique completed sessions, local weeks, level thresholds and XP", () => {
  const before = session("a", "2026-11-22T15:00:00Z");
  const localSunday = session("b", "2026-11-23T01:00:00Z");
  const time = new Date("2026-11-26T15:00:00Z");
  const summary = achievements(
    [before, before, localSunday],
    3,
    time,
    "America/Sao_Paulo",
  );
  expect(summary).toMatchObject({
    streak: 1,
    xp: 500,
    level: 2,
    xpInLevel: 0,
    xpToAdvance: 1000,
  });
  expect(achievements([before, localSunday], 3, time, "UTC").streak).toBe(0);
  expect(achievements([], 3, time, "America/Sao_Paulo").level).toBe(1);
});
test("each challenge win adds 300 XP", () => {
  const now = new Date("2026-11-20T12:00:00Z");
  const base = achievements([], 3, now, "UTC").xp;
  expect(achievements([], 3, now, "UTC", [], 2).xp).toBe(base + 600);
});
