import type { Session, SetEntry } from "@rigor/shared-types";
import { e1rm, sessionVolume } from "./index";
import { isTimed } from "./timed";

export type RecordMetric =
  | "heaviest"
  | "e1rm"
  | "reps_at_load"
  | "volume_session";
export function recordMetrics(session: Session, history: readonly Session[]) {
  if (!session.completedAt) return [];
  const previous = history.filter(
    (item) =>
      item.id !== session.id &&
      item.completedAt &&
      Date.parse(item.completedAt) < Date.parse(session.completedAt ?? ""),
  );
  const output: {
    exerciseId: string;
    metric: RecordMetric;
    value: number;
    previous: number;
    loadKg?: number;
  }[] = [];
  // Timed holds (seconds) don't make load or rep records.
  for (const exerciseId of new Set(
    session.entries
      .map((entry) => entry.exerciseId)
      .filter((id) => !isTimed(id)),
  )) {
    const current = session.entries.filter(
      (entry) => entry.exerciseId === exerciseId,
    );
    const prior = previous
      .map((item) =>
        item.entries.filter((entry) => entry.exerciseId === exerciseId),
      )
      .filter((entries) => entries.length);
    if (!prior.length) continue;
    const all = prior.flat();
    const add = (
      metric: RecordMetric,
      value: number,
      previous: number,
      loadKg?: number,
    ) => {
      if (value > previous && previous > 0)
        output.push({
          exerciseId,
          metric,
          value,
          previous,
          ...(loadKg === undefined ? {} : { loadKg }),
        });
    };
    const max = (
      entries: readonly SetEntry[],
      measure: (entry: SetEntry) => number,
    ) => entries.reduce((result, entry) => Math.max(result, measure(entry)), 0);
    const volume = (entries: readonly SetEntry[]) =>
      entries.reduce((sum, entry) => sum + entry.loadKg * entry.reps, 0);
    add(
      "heaviest",
      max(current, (entry) => entry.loadKg),
      max(all, (entry) => entry.loadKg),
    );
    const estimated = (entry: SetEntry) => e1rm(entry.loadKg, entry.reps);
    add("e1rm", max(current, estimated), max(all, estimated));
    add("volume_session", volume(current), Math.max(...prior.map(volume)));
    for (const loadKg of new Set(current.map((entry) => entry.loadKg))) {
      const atLoad = (entry: SetEntry) =>
        entry.loadKg === loadKg ? entry.reps : 0;
      add("reps_at_load", max(current, atLoad), max(all, atLoad), loadKg);
    }
  }
  return output;
}

export function trainingRecords(history: readonly Session[], gymId?: string) {
  type Best = {
    exerciseId: string;
    metric: RecordMetric;
    value: number;
    loadKg?: number;
    sessionId: string;
    completedAt: string;
    gymId?: string;
  };
  const bestByMetric = new Map<string, Best>();
  for (const session of history) {
    const { completedAt } = session;
    if (
      !completedAt ||
      session.abandonedAt ||
      (gymId && session.gymId !== gymId)
    )
      continue;
    const update = (
      exerciseId: string,
      metric: RecordMetric,
      value: number,
      loadKg?: number,
    ) => {
      if (value <= 0) return;
      const key = `${exerciseId}:${metric}:${loadKg ?? ""}`;
      const best = bestByMetric.get(key);
      if (
        !best ||
        value > best.value ||
        (value === best.value && completedAt > best.completedAt)
      ) {
        bestByMetric.set(key, {
          exerciseId,
          metric,
          value,
          loadKg,
          sessionId: session.id,
          completedAt,
          gymId: session.gymId,
        });
      }
    };
    const volumes = new Map<string, number>();
    for (const { exerciseId, loadKg, reps } of session.entries) {
      if (isTimed(exerciseId)) continue;
      update(exerciseId, "heaviest", loadKg);
      update(exerciseId, "e1rm", e1rm(loadKg, reps));
      update(exerciseId, "reps_at_load", reps, loadKg);
      volumes.set(exerciseId, (volumes.get(exerciseId) ?? 0) + loadKg * reps);
    }
    for (const [id, volume] of volumes) update(id, "volume_session", volume);
  }
  return [...bestByMetric.values()].sort(
    (a, b) =>
      b.completedAt.localeCompare(a.completedAt) ||
      a.exerciseId.localeCompare(b.exerciseId) ||
      a.metric.localeCompare(b.metric) ||
      (a.loadKg ?? 0) - (b.loadKg ?? 0),
  );
}

function best(entries: readonly SetEntry[]) {
  return entries.reduce<SetEntry | undefined>(
    (max, entry) =>
      !max ||
      entry.loadKg > max.loadKg ||
      (entry.loadKg === max.loadKg && entry.reps > max.reps)
        ? entry
        : max,
    undefined,
  );
}
export function sessionRecords(session: Session, history: readonly Session[]) {
  const past = history
    .filter(
      (item) =>
        item.id !== session.id &&
        item.completedAt &&
        (!session.completedAt ||
          Date.parse(item.completedAt) < Date.parse(session.completedAt)),
    )
    .sort(
      (a, b) =>
        Date.parse(b.completedAt ?? "") - Date.parse(a.completedAt ?? ""),
    );
  return session.day.exercises.flatMap(({ exercise }) => {
    const entry = best(
      session.entries.filter((item) => item.exerciseId === exercise.id),
    );
    if (!entry || entry.loadKg <= 0) return [];
    const all = past.flatMap((item) => {
      const prior = best(
        item.entries.filter((set) => set.exerciseId === exercise.id),
      );
      return prior ? [prior] : [];
    });
    const previous = best(all);
    if (!previous || entry.loadKg <= previous.loadKg) return [];
    return [
      {
        exercise,
        entry,
        previous,
        trend: [
          ...all
            .slice(0, 5)
            .reverse()
            .map((item) => item.loadKg),
          entry.loadKg,
        ],
      },
    ];
  });
}

export type TrendPoint = { date: string; value: number };
/**
 * Best estimated 1RM per completed session for one exercise, oldest first
 * (only the most recent `limit` sessions). Feeds the strength chart.
 */
export function strengthTrend(
  history: readonly Session[],
  exerciseId: string,
  limit = 12,
): TrendPoint[] {
  return history
    .flatMap((session) => {
      if (!session.completedAt) return [];
      const best = Math.max(
        0,
        ...session.entries
          .filter((entry) => entry.exerciseId === exerciseId)
          .map((entry) => e1rm(entry.loadKg, entry.reps)),
      );
      return best > 0
        ? [{ date: session.completedAt, value: Math.round(best * 10) / 10 }]
        : [];
    })
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    .slice(-limit);
}
/** Exercises with the most completed sessions, for the chart picker. */
export function trackedExercises(history: readonly Session[], limit = 4) {
  const count = new Map<string, number>();
  for (const session of history) {
    if (!session.completedAt) continue;
    for (const id of new Set(session.entries.map((entry) => entry.exerciseId)))
      count.set(id, (count.get(id) ?? 0) + 1);
  }
  return [...count]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id]) => id);
}
/**
 * Data for the "Progressão" share card: estimated 1RM of the session's main
 * exercise over its last sessions (up to this one) and the volume change
 * against the previous session of the same training day.
 */
export function progressStory(
  session: Session,
  history: readonly Session[],
  exerciseId?: string,
) {
  const until = session.completedAt
    ? Date.parse(session.completedAt)
    : Number.POSITIVE_INFINITY;
  const past = history.filter(
    (item) =>
      item.id !== session.id &&
      item.completedAt &&
      Date.parse(item.completedAt) <= until,
  );
  const id =
    exerciseId ??
    session.day.exercises.find(({ exercise }) =>
      session.entries.some(
        (entry) => entry.exerciseId === exercise.id && entry.loadKg > 0,
      ),
    )?.exercise.id;
  const previousDay = past
    .filter((item) => item.day.label === session.day.label)
    .sort(
      (a, b) =>
        Date.parse(b.completedAt ?? "") - Date.parse(a.completedAt ?? ""),
    )[0];
  const before = previousDay ? sessionVolume(previousDay) : 0;
  const volumePct =
    before > 0
      ? Math.round(((sessionVolume(session) - before) / before) * 100)
      : undefined;
  if (!id) return volumePct === undefined ? undefined : { volumePct };
  const trend = strengthTrend(
    [
      ...past,
      {
        ...session,
        completedAt:
          session.completedAt ??
          new Date(
            until === Number.POSITIVE_INFINITY ? Date.now() : until,
          ).toISOString(),
      },
    ],
    id,
    8,
  );
  const first = trend[0];
  const last = trend.at(-1);
  if (!first || !last)
    return volumePct === undefined ? undefined : { volumePct };
  return {
    exerciseId: id,
    values: trend.map((point) => point.value),
    current: last.value,
    delta: Math.round((last.value - first.value) * 2) / 2,
    sessions: trend.length,
    volumePct,
  };
}
