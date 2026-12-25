import type { Session } from "@rigor/shared-types";
import { e1rm } from "./index";

export type TopSet = { loadKg: number; reps: number; date: string };
const better = (a: { loadKg: number; reps: number }, b: typeof a) =>
  a.loadKg > b.loadKg || (a.loadKg === b.loadKg && a.reps > b.reps);
const dayMs = 86_400_000;

/**
 * A person's history with one exercise, from completed sessions: the top set
 * of each session (newest first), change vs the previous session, best set,
 * estimated 1RM and whether the last session set a recent record.
 */
export function exerciseProgress(
  history: readonly Session[],
  exerciseId: string,
  now = Date.now(),
) {
  const sessions = history
    .flatMap((session) => {
      if (!session.completedAt) return [];
      const entries = session.entries.filter(
        (entry) => entry.exerciseId === exerciseId,
      );
      const top = entries.reduce<(typeof entries)[number] | undefined>(
        (best, entry) => (!best || better(entry, best) ? entry : best),
        undefined,
      );
      return top
        ? [
            {
              date: session.completedAt,
              top: { loadKg: top.loadKg, reps: top.reps },
              reps: entries
                .slice()
                .sort((a, b) => a.set - b.set)
                .map((entry) => entry.reps),
              e1rm: Math.max(
                ...entries.map((entry) => e1rm(entry.loadKg, entry.reps)),
              ),
            },
          ]
        : [];
    })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const [last, previous] = sessions;
  if (!last) return null;
  const best = sessions.reduce<TopSet>(
    (current, session) =>
      better(session.top, current)
        ? { ...session.top, date: session.date }
        : current,
    { ...last.top, date: last.date },
  );
  const older = sessions.slice(1);
  const record =
    older.length > 0 &&
    older.every((session) => better(last.top, session.top)) &&
    now - Date.parse(last.date) <= 14 * dayMs;
  const round = (value: number) => Math.round(value * 10) / 10;
  const first = sessions.at(-1);
  return {
    last: { ...last.top, date: last.date },
    change: previous ? round(last.top.loadKg - previous.top.loadKg) : null,
    best,
    e1rm: round(last.e1rm),
    e1rmChange: first && first !== last ? round(last.e1rm - first.e1rm) : null,
    record,
    sessions: sessions.map((session) => ({
      date: session.date,
      loadKg: session.top.loadKg,
      reps: session.reps,
    })),
  };
}
