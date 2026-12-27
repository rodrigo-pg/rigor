import { describe, expect, test } from "bun:test";
import { latestReviewWeek, localDate, localHour } from "./nutrition-review";

describe("zoned dates without formatToParts or hourCycle", () => {
  test("calendar day and hour in the time zone", () => {
    const at = new Date("2026-12-27T02:30:00Z");
    expect(localDate(at, "America/Sao_Paulo")).toBe("2026-12-26");
    expect(localHour(at, "America/Sao_Paulo")).toBe(23);
    expect(localDate(at, "Asia/Tokyo")).toBe("2026-12-27");
    expect(localHour(at, "UTC")).toBe(2);
  });
  test("midnight is hour 0, not 24", () => {
    expect(
      localHour(new Date("2026-12-27T03:00:00Z"), "America/Sao_Paulo"),
    ).toBe(0);
    expect(localHour(new Date("2026-12-27T00:00:00Z"), "UTC")).toBe(0);
  });
  test("review week starts on the previous Monday", () => {
    expect(
      latestReviewWeek(new Date("2026-12-27T15:00:00Z"), "America/Sao_Paulo"),
    ).toBe("2026-12-14");
  });
});
