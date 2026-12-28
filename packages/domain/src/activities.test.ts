import { describe, expect, test } from "bun:test";
import { type Activity, validActivity } from "./activities";
import { achievements } from "./gamification";
import { weeklyActivity } from "./hybrid";

const run: Activity = {
  id: "a",
  type: "run",
  date: "2026-12-22",
  minutes: 30,
  rpe: 5,
  distanceKm: 5,
};
describe("activities", () => {
  test("validation", () => {
    expect(validActivity(run, "2026-12-27")).toBe(true);
    expect(validActivity({ ...run, date: "2026-12-28" }, "2026-12-27")).toBe(
      false,
    );
    expect(validActivity({ ...run, date: "2026-13-40" }, "2026-12-27")).toBe(
      false,
    );
    expect(validActivity({ ...run, minutes: 0 }, "2026-12-27")).toBe(false);
    expect(validActivity({ ...run, rpe: 11 }, "2026-12-27")).toBe(false);
    expect(
      validActivity({ ...run, type: "football", distanceKm: 3 }, "2026-12-27"),
    ).toBe(false);
    expect(validActivity({ ...run, distanceKm: 400 }, "2026-12-27")).toBe(
      false,
    );
    expect(
      validActivity({ ...run, type: "nope" as Activity["type"] }, "2026-12-27"),
    ).toBe(false);
  });
  test("weekly cardio and mobility include activities", () => {
    const now = new Date("2026-12-27T15:00:00Z");
    const weeks = weeklyActivity([], 2, now, [
      run,
      { ...run, id: "b", type: "football", rpe: 8, distanceKm: undefined },
      { ...run, id: "c", type: "yoga", distanceKm: undefined },
      { ...run, id: "d", date: "2026-11-01" },
      { ...run, id: "e", date: "2027-01-10" },
    ]);
    expect(weeks[1]).toMatchObject({
      cardioMinutes: 60,
      intervalMinutes: 30,
      mobilitySessions: 1,
      distanceKm: 5,
    });
    expect(weeks[0]?.cardioMinutes).toBe(0);
  });
  test("activity days count toward the weekly streak", () => {
    const now = new Date("2026-12-27T15:00:00Z");
    const without = achievements([], 3, now, "America/Sao_Paulo");
    const withDays = achievements([], 3, now, "America/Sao_Paulo", [], 0, [
      "2026-12-22",
      "2026-12-23",
      "2026-12-15",
      "2026-12-16",
      "2027-02-01",
      "bad",
    ]);
    expect(without.streak).toBe(0);
    expect(withDays.streak).toBe(2);
  });
  test("an activity logged today counts before noon UTC", () => {
    const early = new Date("2026-12-28T01:30:00Z");
    const without = achievements([], 3, early, "UTC");
    const withToday = achievements([], 3, early, "UTC", [], 0, ["2026-12-28"]);
    expect(withToday.protection.remaining).toBe(
      without.protection.remaining - 1,
    );
  });
});
