import type { Session, SetEntry } from "@rigor/shared-types";
import { e1rm } from "./index";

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
  for (const exerciseId of new Set(
    session.entries.map((entry) => entry.exerciseId),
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
