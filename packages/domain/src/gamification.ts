import type { Session } from "@rigor/shared-types";
import { e1rm, sessionVolume } from "./index";
import { streakClock, weeklyProtection } from "./streak";

const dayMs = 86_400_000;
function week(value: Date, formatter: Intl.DateTimeFormat) {
  const parts = formatter.formatToParts(value);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const day = new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
  return day.getTime() / dayMs - ((day.getUTCDay() + 6) % 7);
}
export function achievements(
  history: readonly Session[],
  planned: number,
  now: Date,
  timeZone: string,
  redeemed: readonly string[] = [],
  challengeWins = 0,
  /** Days (YYYY-MM-DD) with an activity outside the plan. */
  activityDays: readonly string[] = [],
) {
  const sessions = [
    ...new Map(
      history
        .filter(
          (session) =>
            session.completedAt &&
            Date.parse(session.completedAt) <= now.getTime(),
        )
        .map((session) => [session.id, session]),
    ).values(),
  ].sort(
    (a, b) => Date.parse(a.completedAt ?? "") - Date.parse(b.completedAt ?? ""),
  );
  const weeks = new Map<number, number>();
  const target = Math.max(2, planned - 1);
  let recordXp = 0;
  let volume = 0;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const records = new Map<string, { load: number; estimate: number }>();
  for (const session of sessions) {
    const key = week(new Date(session.completedAt ?? ""), formatter);
    weeks.set(key, (weeks.get(key) ?? 0) + 1);
    volume += sessionVolume(session);
    const best = new Map<string, { load: number; estimate: number }>();
    for (const entry of session.entries) {
      const prior = best.get(entry.exerciseId);
      best.set(entry.exerciseId, {
        load: Math.max(prior?.load ?? 0, entry.loadKg),
        estimate: Math.max(
          prior?.estimate ?? 0,
          e1rm(entry.loadKg, entry.reps),
        ),
      });
    }
    let count = 0;
    for (const [id, value] of best) {
      const previous = records.get(id);
      if (previous?.load && value.load > previous.load) count++;
      if (previous?.estimate && value.estimate > previous.estimate) count++;
      records.set(id, {
        load: Math.max(previous?.load ?? 0, value.load),
        estimate: Math.max(previous?.estimate ?? 0, value.estimate),
      });
    }
    recordXp += 50 * Math.min(3, count);
  }
  // Activities outside the plan also count toward the weekly streak target.
  for (const day of activityDays) {
    const at = Date.parse(`${day}T12:00:00Z`);
    if (Number.isNaN(at) || at > now.getTime()) continue;
    const key = week(new Date(at), formatter);
    weeks.set(key, (weeks.get(key) ?? 0) + 1);
  }
  const qualified = [...weeks]
    .filter(([, count]) => count >= target)
    .map(([key]) => key)
    .sort((a, b) => a - b);
  const clock = streakClock(now, timeZone);
  const {
    streak,
    best: longest,
    protection,
  } = weeklyProtection(
    weeks,
    target,
    clock.current,
    clock.day,
    clock.hour,
    redeemed,
  );
  const badges = [
    ...[1, 10, 50, 100, 250].map((value) => ({
      label: value === 1 ? "Primeiro treino" : `${value} treinos`,
      kind: "training" as const,
      value,
      earned: sessions.length >= value,
    })),
    ...[4, 12, 26, 52].map((value) => ({
      label: `${value} semanas`,
      kind: "streak" as const,
      value,
      earned: longest >= value,
    })),
    ...[1, 10, 100].map((value) => ({
      label: `${value} t levantadas`,
      kind: "volume" as const,
      value,
      earned: volume >= value * 1000,
    })),
  ];
  const xp =
    sessions.length * 100 +
    recordXp +
    qualified.length * 200 +
    challengeWins * 300 +
    badges.filter((badge) => badge.earned).length * 100;
  const level = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 250)) / 2);
  return {
    xp,
    level,
    xpInLevel: xp - 250 * level * (level - 1),
    xpToAdvance: 500 * level,
    streak,
    protection,
    badges,
  };
}
