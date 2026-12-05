import { expect, test } from "bun:test";
import type { Session } from "@rigor/shared-types";
import { monthKey, monthlyRecap, scheduledRecapMonth } from "./recap";

test("recap scheduling honors local time and the previous year at January rollover", () => {
  const zone = "America/Sao_Paulo";
  expect(
    scheduledRecapMonth(new Date("2027-01-01T02:59:00Z"), zone),
  ).toBeNull();
  expect(
    scheduledRecapMonth(new Date("2027-01-01T12:59:00Z"), zone),
  ).toBeNull();
  expect(scheduledRecapMonth(new Date("2027-01-01T13:00:00Z"), zone)).toBe(
    "2026-12",
  );
  expect(
    scheduledRecapMonth(new Date("2027-01-02T13:00:00Z"), zone),
  ).toBeNull();
});

const make = (id: string, completedAt: string, loadKg: number): Session => ({
  id,
  startedAt: completedAt,
  completedAt,
  day: { label: "A", focus: "", weekday: 1, durationMin: 30, exercises: [] },
  entries: [{ exerciseId: "squat", set: 1, loadKg, reps: 5 }],
  efforts: {},
  pain: [],
});
test("recap uses the requested timezone and excludes abandoned and future-month sessions", () => {
  const zone = "America/Sao_Paulo";
  expect(monthKey(new Date("2026-12-01T01:00:00Z"), zone)).toBe("2026-11");
  const sessions = [
    make("prior", "2026-10-15T12:00:00Z", 20),
    make("current", "2026-12-01T01:00:00Z", 30),
    make("future", "2026-12-01T04:00:00Z", 100),
    {
      ...make("abandoned", "2026-11-12T12:00:00Z", 200),
      abandonedAt: "2026-11-12T12:00:00Z",
    },
  ];
  expect(monthlyRecap(sessions, "2026-11", zone)).toEqual({
    workouts: 1,
    volumeKg: 150,
    volumeChange: 50,
    sets: 1,
    exercises: 1,
    records: 0,
  });
  expect(monthlyRecap([], "2026-11", zone)).toMatchObject({
    workouts: 0,
    volumeChange: null,
  });
});
