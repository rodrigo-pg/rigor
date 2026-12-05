import { expect, test } from "bun:test";
import { streakClock, weeklyProtection } from "./streak";

test("only redeems previous week Monday morning, preserves streak and spends one earned freeze", () => {
  const zone = "America/Sao_Paulo";
  const monday = new Date("2026-11-30T14:59:59Z");
  const { current, day, hour } = streakClock(monday, zone);
  const weeks = new Map(
    Array.from({ length: 4 }, (_, index) => [current - 7 * (index + 2), 2]),
  );
  const before = weeklyProtection(weeks, 2, current, day, hour, []);
  expect(before.streak).toBe(4);
  expect(before.protection).toMatchObject({
    available: 1,
    eligibleWeek: "2026-11-23",
    remaining: 2,
  });
  expect(weeklyProtection(weeks, 2, current, day, 12, []).streak).toBe(0);
  const after = weeklyProtection(weeks, 2, current, day, 12, ["2026-11-23"]);
  expect(after.streak).toBe(5);
  expect(after.protection).toMatchObject({ available: 0, eligibleWeek: null });
});

test("bank is capped at two and only qualifying weeks earn a freeze", () => {
  const current = Date.parse("2026-11-30") / 86400000;
  const weeks = new Map(
    Array.from({ length: 12 }, (_, index) => [current - 7 * (index + 2), 3]),
  );
  expect(
    weeklyProtection(weeks, 3, current, current, 10, []).protection.available,
  ).toBe(2);
  expect(
    weeklyProtection(weeks, 4, current, current, 10, []).protection.available,
  ).toBe(0);
});
