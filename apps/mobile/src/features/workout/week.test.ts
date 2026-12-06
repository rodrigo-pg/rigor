import { describe, expect, test } from "bun:test";
import { weekProgress, weekStart } from "./week";

// Thursday, local time.
const now = new Date(2026, 11, 3, 18, 0);
const at = (day: number, hour = 10) =>
  new Date(2026, 11, day, hour).toISOString();

describe("weekProgress", () => {
  test("starts the week on Monday", () => {
    expect(weekStart(now).getDate()).toBe(30);
    expect(weekStart(new Date(2026, 11, 6, 23)).getDate()).toBe(30);
  });
  test("marks done, missed, today, planned and rest days", () => {
    const week = weekProgress(
      [at(1), at(26)],
      [1, 2, 4, 5],
      now,
      new Date(2026, 10, 1),
    );
    expect(week.map((day) => day.status)).toEqual([
      "missed",
      "done",
      "rest",
      "today",
      "planned",
      "rest",
      "rest",
    ]);
  });
  test("days before the plan started are not missed", () => {
    const week = weekProgress([], [1, 2, 3], now, new Date(2026, 11, 2, 9));
    expect(week.slice(0, 3).map((day) => day.status)).toEqual([
      "rest",
      "rest",
      "missed",
    ]);
    const unknown = weekProgress([], [1, 2], now);
    expect(unknown.slice(0, 2).map((day) => day.status)).toEqual([
      "rest",
      "rest",
    ]);
  });
  test("a workout today or on an unscheduled day counts as done", () => {
    const week = weekProgress([at(3, 7), at(2)], [1], now);
    expect(week[2]?.status).toBe("done");
    expect(week[3]?.status).toBe("done");
  });
});
