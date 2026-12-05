import type { Program, Session } from "@rigor/shared-types";
import { sessionVolume } from "./index";
import { localDate, offsetDate } from "./nutrition-review";

export function progressOverview(
  history: readonly Session[],
  plan: Program | undefined,
  now: Date,
  zone: string,
) {
  const today = localDate(now, zone);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay() || 7;
  const week = offsetDate(today, 1 - weekday);
  const muscles = new Map<string, { done: number; goal: number }>();
  const muscle = (name: string) => {
    const value = muscles.get(name) ?? { done: 0, goal: 0 };
    muscles.set(name, value);
    return value;
  };
  for (const day of plan?.days ?? [])
    for (const item of day.exercises)
      muscle(item.exercise.muscle).goal += item.sets;
  const seen = new Set<string>();
  let volumeKg = 0;
  for (const session of history) {
    const time = Date.parse(session.completedAt ?? "");
    if (
      !Number.isFinite(time) ||
      time > now.getTime() ||
      session.abandonedAt ||
      seen.has(session.id)
    )
      continue;
    seen.add(session.id);
    volumeKg += sessionVolume(session);
    if (localDate(new Date(time), zone) < week) continue;
    const names = new Map(
      session.day.exercises.map(({ exercise }) => [
        exercise.id,
        exercise.muscle,
      ]),
    );
    for (const entry of session.entries) {
      const name = names.get(entry.exerciseId);
      if (name) muscle(name).done++;
    }
  }
  return {
    week,
    workouts: seen.size,
    volumeKg,
    muscles: [...muscles].map(([name, counts]) => ({ name, ...counts })),
  };
}
