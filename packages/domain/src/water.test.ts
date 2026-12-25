import { expect, test } from "bun:test";
import {
  waterLogLimits,
  waterQuickMl,
  waterReminderDue,
  waterTarget,
} from "./water";

test("water target: 35 ml/kg, training adds 500 ml per hour, rounded", () => {
  expect(waterTarget(80)).toBe(2750);
  expect(waterTarget(80, 60)).toBe(3250);
  expect(waterTarget(70, 45)).toBe(2750);
  expect(waterTarget(30)).toBe(1500);
  expect(waterTarget(200, 120)).toBe(6000);
  expect(waterTarget(80, -30)).toBe(2750);
});
test("reminder below 40% of the target; limits and quick buttons", () => {
  expect(waterReminderDue(1000, 3000)).toBe(true);
  expect(waterReminderDue(1200, 3000)).toBe(false);
  expect(waterQuickMl).toEqual([250, 500]);
  expect(waterLogLimits.max).toBe(2000);
});
