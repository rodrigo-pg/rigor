import type { Prescription, Session, TrainingDay } from "@rigor/shared-types";
import { plates } from "./index";

function loadSteps(item: Prescription, inventory: readonly number[]) {
  if (item.exercise.loadKind === "bar") {
    let sums = new Set([20]);
    for (const plate of inventory)
      sums = new Set([
        ...sums,
        ...Array.from(sums, (load) => load + 2 * plate),
      ]);
    return [...sums].sort((a, b) => a - b);
  }
  if (item.exercise.loadKind === "body") return [0];
  return Array.from(
    { length: 220 },
    (_, i) => (i + 1) * (item.exercise.loadKind === "dumbbell" ? 2 : 5),
  );
}

/** Completed sessions must be ordered most recent first. Warmups are not in entries. */
export function prescribeDay(
  day: TrainingDay,
  history: readonly Session[],
  inventory: readonly number[],
  deload = false,
): TrainingDay {
  const exercises = day.exercises.flatMap((base) => {
    const id = base.exercise.id;
    const previous = history.filter(
      (session) =>
        session.entries.some((entry) => entry.exerciseId === id) ||
        session.pain.includes(id),
    );
    const last = previous[0];
    if (last?.pain.includes(id)) return [];
    if (base.ruleId === "injury_trial") return [base];
    const prior = last?.day.exercises.find((item) => item.exercise.id === id);
    const entries =
      last?.entries.filter((entry) => entry.exerciseId === id) ?? [];
    const effort = last?.efforts[id];
    const available = loadSteps(base, inventory);
    if (deload) {
      const target = (prior?.loadKg ?? base.loadKg) * 0.9;
      const loadKg =
        base.exercise.loadKind === "bar"
          ? plates(target, inventory).loadKg
          : (available.filter((x) => x <= target).at(-1) ?? available[0] ?? 0);
      return [
        {
          ...base,
          sets: Math.max(1, Math.floor(base.sets * 0.6)),
          loadKg,
          ruleId: "deload_week" as const,
        },
      ];
    }
    if (!prior || !entries.length || !last) return [base];
    if (prior.ruleId === "deload_week")
      return prescribeDay(
        { ...day, exercises: [base] },
        previous.slice(1),
        inventory,
      ).exercises;
    const loadKg = Math.min(...entries.map((entry) => entry.loadKg));
    const current = { ...base, loadKg, reps: prior.reps };
    const all =
      entries.length >= prior.sets &&
      entries.every((entry) => entry.reps >= prior.reps);
    if (!all) {
      if (prior.ruleId !== "missed_once")
        return [{ ...current, ruleId: "missed_once" as const }];
      const target = loadKg * 0.95;
      return [
        {
          ...current,
          loadKg:
            available.filter((x) => x < loadKg && x <= target).at(-1) ??
            available[0] ??
            loadKg,
          ruleId: "missed_twice" as const,
        },
      ];
    }
    if (!effort || effort === "hard")
      return [{ ...current, ruleId: "hit_target_hard" as const }];
    if (base.exercise.loadKind === "body")
      return [
        {
          ...current,
          reps: Math.min(20, current.reps + 1),
          ruleId: "progressing_reps" as const,
        },
      ];
    const above = available.filter((x) => x > loadKg);
    const next = above[0];
    if (!next) return [current];
    const large = next > loadKg * 1.05;
    if (large && prior.ruleId !== "jump_too_large")
      return [
        {
          ...current,
          reps: current.reps + 1,
          ruleId: "jump_too_large" as const,
        },
      ];
    const target = effort === "easy" && !large ? (above[1] ?? next) : next;
    return [
      {
        ...current,
        loadKg: target,
        reps: base.reps,
        ruleId:
          effort === "easy"
            ? ("hit_target_easy" as const)
            : ("hit_target_ideal" as const),
      },
    ];
  });
  return { ...day, exercises };
}
