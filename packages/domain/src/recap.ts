import type { Session } from "@rigor/shared-types";
import { sessionVolume } from "./index";
import { localDate } from "./nutrition-review";
import { sessionRecords } from "./records";

export const monthFormat = /^\d{4}-(0[1-9]|1[0-2])$/;
export const defaultRecapZone = "America/Sao_Paulo";

function previousMonthKey(month: string) {
  const previous = new Date(`${month}-15T12:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1);
  return previous.toISOString().slice(0, 7);
}

/** The previous month is due from 10:00 local time on the first day. */
export function scheduledRecapMonth(now: Date, timeZone: string) {
  const date = localDate(now, timeZone);
  if (!date.endsWith("-01")) return null;
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return hour >= 10 ? previousMonthKey(date.slice(0, 7)) : null;
}
export function monthKey(date: Date, zone: string) {
  return localDate(date, zone).slice(0, 7);
}
export function monthlyRecap(
  sessions: readonly Session[],
  month: string,
  zone: string,
) {
  const previousMonth = previousMonthKey(month);
  const history = sessions.filter(
    (session) => session.completedAt && !session.abandonedAt,
  );
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
  });
  const current: Session[] = [];
  let volumeKg = 0;
  let previousKg = 0;
  for (const session of history) {
    const parts = formatter.formatToParts(new Date(session.completedAt ?? ""));
    const key = `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
    if (key === month) {
      current.push(session);
      volumeKg += sessionVolume(session);
    } else if (key === previousMonth) previousKg += sessionVolume(session);
  }
  return {
    workouts: current.length,
    volumeKg,
    volumeChange:
      previousKg > 0 ? Math.round((volumeKg / previousKg - 1) * 100) : null,
    sets: current.reduce((sum, item) => sum + item.entries.length, 0),
    exercises: new Set(
      current.flatMap((item) => item.entries.map((entry) => entry.exerciseId)),
    ).size,
    records: current.reduce(
      (sum, item) => sum + sessionRecords(item, history).length,
      0,
    ),
  };
}
