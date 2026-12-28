import type { Macros, Mode } from "./nutrition";

const dayMs = 86400000;
export const offsetDate = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs)
    .toISOString()
    .slice(0, 10);
/**
 * Calendar date (YYYY-MM-DD) and hour in `timeZone`. Uses only `format()`
 * with basic options: Hermes on iOS lacks parts of Intl (`formatToParts`,
 * `hourCycle`, `signDisplay`) and threw when screens used them.
 */
export function zoned(date: Date, timeZone: string) {
  // One field per formatter: Hermes on iOS may order the fields by the
  // device locale (27/12 vs 12/27), so a single formatted string is ambiguous.
  const field = (options: Intl.DateTimeFormatOptions) =>
    Number(
      /\d+/.exec(
        new Intl.DateTimeFormat("en-US", { timeZone, ...options }).format(date),
      )?.[0] ?? Number.NaN,
    );
  const year = field({ year: "numeric" });
  const month = field({ month: "numeric" });
  const day = field({ day: "numeric" });
  const hour = field({ hour: "numeric", hour12: false }) % 24;
  const valid =
    year > 1970 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31 &&
    hour >= 0 &&
    hour < 24;
  if (!valid) throw new RangeError("Unexpected date format");
  const pad = (value: number) => String(value).padStart(2, "0");
  return { day: `${year}-${pad(month)}-${pad(day)}`, hour };
}
export function localDate(date: Date, timeZone: string) {
  return zoned(date, timeZone).day;
}
/** Hour 0–23 in `timeZone`. */
export function localHour(date: Date, timeZone: string) {
  return zoned(date, timeZone).hour;
}
function reviewLocalTime(now: Date, timeZone: string) {
  const { day: today, hour } = zoned(now, timeZone);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  return { today, weekday, hour };
}
export function latestReviewWeek(now: Date, timeZone: string) {
  const { today, weekday, hour } = reviewLocalTime(now, timeZone);
  return offsetDate(
    today,
    -((weekday + 6) % 7) - (weekday === 1 && hour < 6 ? 14 : 7),
  );
}
/** The previous week's review becomes due at 06:00 on Monday, local time. */
export function scheduledReviewWeek(now: Date, timeZone: string) {
  const { today, weekday, hour } = reviewLocalTime(now, timeZone);
  return weekday === 1 && hour >= 6 ? offsetDate(today, -7) : null;
}
export type WeighIn = { day: string; kg: number };
function slope(points: { x: number; y: number }[]) {
  if (points.length < 2) return null;
  const xBar = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const yBar = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  const denominator = points.reduce((sum, p) => sum + (p.x - xBar) ** 2, 0);
  return denominator
    ? (7 * points.reduce((sum, p) => sum + (p.x - xBar) * (p.y - yBar), 0)) /
        denominator
    : null;
}
export function weeklyReview(input: {
  week: string;
  weights: WeighIn[];
  intake: Record<string, Macros>;
  targets: { training: Macros; rest: Macros };
  trainingDays: readonly string[];
  mode: Mode;
  weightKg: number;
  allowLower: boolean;
  /** Chosen weekly pace (kg); the target range centers on it. */
  pace?: number;
}) {
  const { week, weights, intake, targets, trainingDays, mode, weightKg } =
    input;
  const end = offsetDate(week, 6);
  const samples = new Map(
    weights
      .filter((value) => Number.isFinite(value.kg) && value.kg > 0)
      .map((value) => [value.day, value.kg]),
  );
  const readings = [...samples].sort(([a], [b]) => a.localeCompare(b));
  const trendFor = (last: string) => {
    const first = offsetDate(last, -13);
    const subset = readings.filter(([date]) => date >= first && date <= last);
    if (subset.length < 4) return null;
    const averages = subset.map(([date]) => {
      const window = subset.filter(
        ([day]) => day >= offsetDate(date, -6) && day <= date,
      );
      return {
        x: Date.parse(date) / dayMs,
        y: window.reduce((sum, [, kg]) => sum + kg, 0) / window.length,
      };
    });
    return slope(averages);
  };
  const trend = trendFor(end),
    priorTrend = trendFor(offsetDate(end, -7));
  const paced =
    input.pace !== undefined && mode !== "maintain"
      ? (mode === "surplus" ? 1 : -1) * input.pace
      : null;
  const band = paced === null ? 0 : Math.max(0.15, Math.abs(paced) * 0.4);
  const [low, high] =
    paced !== null
      ? [
          Math.round((paced - band) * 100) / 100,
          Math.round((paced + band) * 100) / 100,
        ]
      : mode === "surplus"
        ? [0.25, 0.5]
        : mode === "maintain"
          ? [-0.2, 0.2]
          : [-0.0075 * weightKg, -0.0025 * weightKg];
  const counted = (start: string) =>
    Object.keys(intake).filter(
      (day) =>
        day >= start &&
        day <= offsetDate(start, 6) &&
        (intake[day]?.kcal ?? 0) > 0,
    );
  const logged = counted(week);
  const onTarget = logged.filter((day) => {
    const target = trainingDays.includes(day) ? targets.training : targets.rest;
    return (
      Math.abs((intake[day]?.kcal ?? 0) - target.kcal) <= target.kcal * 0.1
    );
  }).length;
  const protein = logged.length
    ? Math.round(
        logged.reduce((sum, day) => sum + (intake[day]?.protein ?? 0), 0) /
          logged.length,
      )
    : null;
  const enough = logged.length >= 4 && trend !== null;
  const direction = (value: number | null) =>
    value === null ? 0 : value < low ? -1 : value > high ? 1 : 0;
  const current = direction(trend);
  const change =
    enough &&
    counted(offsetDate(week, -7)).length >= 4 &&
    current === direction(priorTrend)
      ? current === -1
        ? 100
        : current === 1 && input.allowLower
          ? -100
          : 0
      : 0;
  const chart = Array.from({ length: 6 }, (_, i) => {
    const start = offsetDate(week, (i - 5) * 7);
    const subset = readings.filter(
      ([day]) => day >= start && day <= offsetDate(start, 6),
    );
    return {
      start,
      kg: subset.length
        ? subset.reduce((sum, [, kg]) => sum + kg, 0) / subset.length
        : null,
    };
  });
  return {
    id: week,
    end,
    trend,
    low,
    high,
    onTarget,
    loggedDays: logged.length,
    protein,
    proteinTarget: targets.rest.protein,
    change,
    chart,
    status: !enough
      ? ("insufficient" as const)
      : current === 0
        ? ("in_range" as const)
        : ("out_of_range" as const),
    currentKcal: targets.rest.kcal,
    proposedKcal: targets.rest.kcal + change,
  };
}
export type WeeklyReview = ReturnType<typeof weeklyReview> & {
  accepted: "keep" | "apply" | null;
};
