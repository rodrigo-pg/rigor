import type {
  Equipment,
  Prescription,
  Session,
  TrainingDay,
} from "@rigor/shared-types";
import { currentVariation, masteryReps, stepVariation } from "./calisthenics";
import { prescribeBlocks } from "./hybrid";
import { exercises as catalog, plates } from "./index";
import { holdLimits, isTimed } from "./timed";

function loadSteps(item: Prescription, inventory: readonly number[]) {
  if (item.exercise.loadKind === "stack" && item.stackKg?.length)
    return item.stackKg;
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

export function adjustForRecovery(
  day: TrainingDay,
  history: readonly Session[],
  now: number,
): TrainingDay {
  const setsByMuscle = new Map<string, number>();
  const seen = new Set<string>();
  for (const session of history) {
    const completed = Date.parse(session.completedAt ?? "");
    if (
      !Number.isFinite(completed) ||
      completed > now ||
      completed <= now - 48 * 60 * 60 * 1000 ||
      session.abandonedAt ||
      seen.has(session.id)
    )
      continue;
    seen.add(session.id);
    const muscles = new Map(
      session.day.exercises.map(({ exercise }) => [
        exercise.id,
        exercise.muscle,
      ]),
    );
    for (const entry of session.entries) {
      const muscle = muscles.get(entry.exerciseId);
      if (muscle && session.efforts[entry.exerciseId] === "hard")
        setsByMuscle.set(muscle, (setsByMuscle.get(muscle) ?? 0) + 1);
    }
  }
  const adjusted = new Set<string>();
  return {
    ...day,
    exercises: day.exercises.map((item) => {
      const { muscle } = item.exercise;
      if (
        adjusted.has(muscle) ||
        item.sets < 2 ||
        item.ruleId === "deload_week" ||
        (setsByMuscle.get(muscle) ?? 0) < 6
      )
        return item;
      adjusted.add(muscle);
      return { ...item, sets: item.sets - 1, recoveryAdjusted: true };
    }),
  };
}

/** Completed sessions must be ordered most recent first. Warmups are not in entries. */
export function prescribeDay(
  day: TrainingDay,
  history: readonly Session[],
  inventory: readonly number[],
  deload = false,
  /** Equipment available; unlocks body-weight variations that need it. */
  equipment?: readonly Equipment[],
): TrainingDay {
  const exercises = day.exercises.flatMap((planned) => {
    const base = currentVariation(planned, history, catalog, equipment);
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
      last?.entries.filter(
        (entry) =>
          entry.exerciseId === id && entry.set <= (prior?.sets ?? base.sets),
      ) ?? [];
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
    // Holds progress in seconds: +5 s after an easy/ideal full session,
    // same time after a hard one or the first miss, −5 s after two misses.
    if (isTimed(id)) {
      const loadKg = Math.min(...entries.map((entry) => entry.loadKg));
      const held = Math.min(...entries.map((entry) => entry.reps));
      const done = entries.length >= prior.sets && held >= prior.reps;
      const keep = { ...base, loadKg, reps: prior.reps };
      if (!done)
        return [
          prior.ruleId === "holding_time"
            ? {
                ...keep,
                reps: Math.max(holdLimits.min, prior.reps - holdLimits.step),
                ruleId: "reduced_time" as const,
              }
            : { ...keep, ruleId: "holding_time" as const },
        ];
      if (!effort || effort === "hard")
        return [{ ...keep, ruleId: "holding_time" as const }];
      return [
        {
          ...keep,
          reps: Math.min(holdLimits.max, prior.reps + holdLimits.step),
          ruleId: "progressing_time" as const,
        },
      ];
    }
    const recordedLoad = Math.min(...entries.map((entry) => entry.loadKg));
    const loadKg = base.stackKg?.length
      ? (available.filter((value) => value <= recordedLoad).at(-1) ??
        available[0] ??
        recordedLoad)
      : recordedLoad;
    const ranged = base.role !== "main";
    const minimum = base.reps;
    const ceiling = minimum + 4;
    const current = { ...base, loadKg, reps: prior.reps };
    const achieved = Math.min(...entries.map((entry) => entry.reps));
    const all =
      entries.length >= prior.sets &&
      achieved >= (ranged ? minimum : prior.reps);
    if (!all) {
      if (prior.ruleId !== "missed_once")
        return [{ ...current, ruleId: "missed_once" as const }];
      const easier =
        base.exercise.loadKind === "body"
          ? stepVariation(base.exercise, -1, catalog, equipment)
          : undefined;
      if (easier)
        return [
          {
            ...current,
            exercise: easier,
            reps: base.reps,
            ruleId: "easier_variation" as const,
          },
        ];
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
    const cycles = previous.slice(0, 4);
    const stalled =
      loadKg > 0 &&
      cycles.length === 4 &&
      cycles.every((item) => {
        const prescribed = item.day.exercises.find(
          (slot) => slot.exercise.id === id,
        );
        if (!prescribed) return false;
        const logged = item.entries.filter(
          (entry) => entry.exerciseId === id && entry.set <= prescribed.sets,
        );
        return (
          !["stalled", "deload_week", "jump_too_large"].includes(
            prescribed.ruleId,
          ) &&
          logged.length >= prescribed.sets &&
          Math.min(...logged.map((entry) => entry.loadKg)) === loadKg
        );
      });
    const rebuild = available.filter((value) => value <= loadKg * 0.9).at(-1);
    if (stalled && rebuild !== undefined && rebuild < loadKg) {
      return [
        {
          ...current,
          loadKg: rebuild,
          reps: minimum,
          ruleId: "stalled" as const,
        },
      ];
    }
    if (!effort || effort === "hard")
      return [{ ...current, ruleId: "hit_target_hard" as const }];
    const harder =
      base.exercise.loadKind === "body" && achieved >= masteryReps
        ? stepVariation(base.exercise, 1, catalog, equipment)
        : undefined;
    if (harder)
      return [
        {
          ...current,
          exercise: harder,
          reps: Math.min(base.reps, 8),
          ruleId: "next_variation" as const,
        },
      ];
    if (ranged && achieved < ceiling) {
      return [
        {
          ...current,
          reps: Math.min(
            ceiling,
            Math.max(minimum, Math.min(prior.reps, achieved) + 1),
          ),
          ruleId: "progressing_reps" as const,
        },
      ];
    }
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
    const bridgeTarget = (ranged ? ceiling : minimum) + 2;
    if (large && achieved < bridgeTarget)
      return [
        {
          ...current,
          reps: Math.min(bridgeTarget, Math.max(current.reps, achieved) + 1),
          ruleId: "jump_too_large" as const,
        },
      ];
    const target =
      effort === "easy" && !large && !ranged ? (above[1] ?? next) : next;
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
  const blocks = prescribeBlocks(day.blocks, history, deload);
  return { ...day, exercises, ...(blocks ? { blocks } : {}) };
}
