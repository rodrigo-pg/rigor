import type { Session } from "@rigor/shared-types";
import { e1rm, sessionVolume } from "./index";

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
  const qualified = [...weeks]
    .filter(([, count]) => count >= target)
    .map(([key]) => key)
    .sort((a, b) => a - b);
  const current = week(now, formatter);
  let streak = 0;
  let longest = 0;
  let consecutive = 0;
  let previous = -Infinity;
  for (const key of qualified) {
    consecutive = key === previous + 7 ? consecutive + 1 : 1;
    longest = Math.max(longest, consecutive);
    previous = key;
  }
  for (
    let key = (weeks.get(current) ?? 0) >= target ? current : current - 7;
    (weeks.get(key) ?? 0) >= target;
    key -= 7
  )
    streak++;
  const badges = [
    ...[1, 10, 50, 100, 250].map((value) => ({
      label: value === 1 ? "Primeiro treino" : `${value} treinos`,
      kind: "training" as const,
      earned: sessions.length >= value,
    })),
    ...[4, 12, 26, 52].map((value) => ({
      label: `${value} semanas`,
      kind: "streak" as const,
      earned: longest >= value,
    })),
    ...[1, 10, 100].map((value) => ({
      label: `${value} t levantadas`,
      kind: "volume" as const,
      earned: volume >= value * 1000,
    })),
  ];
  const xp =
    sessions.length * 100 +
    recordXp +
    qualified.length * 200 +
    badges.filter((badge) => badge.earned).length * 100;
  const level = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 250)) / 2);
  return {
    xp,
    level,
    xpInLevel: xp - 250 * level * (level - 1),
    xpToAdvance: 500 * level,
    streak,
    badges,
  };
}
