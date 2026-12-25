import type {
  Equipment,
  Exercise,
  Prescription,
  Session,
} from "@rigor/shared-types";

/**
 * Body-weight progressions, easiest first. A slot moves to the next step when
 * the person masters the current one (Kotarsky et al., 2018: progressive
 * push-up variations build strength like the bench press).
 */
export const ladders: readonly (readonly string[])[] = [
  [
    "knee-push-up",
    "incline-push-up",
    "push-up",
    "decline-push-up",
    "dips-chest",
  ],
  ["band-row", "inverted-row", "chin-up", "pull-up"],
  ["bodyweight-squat", "reverse-lunge", "split-squat", "bulgarian-split-squat"],
  ["bridge", "single-leg-bridge", "nordic-curl"],
  ["dead-bug", "plank", "hollow-hold"],
  ["calf", "single-leg-calf"],
];
/** Reps that unlock the next variation (all sets, effort not hard). */
export const masteryReps = 15;
export const ladderOf = (id: string) =>
  ladders.find((ladder) => ladder.includes(id));
const usable = (exercise: Exercise, equipment?: readonly Equipment[]) =>
  exercise.equipment.every((item) => equipment?.includes(item) ?? false);
/**
 * The variation a body-weight slot is at now: the latest ladder step logged
 * in history (newest first), if the person can still do it.
 */
export function currentVariation(
  base: Prescription,
  history: readonly Session[],
  catalog: readonly Exercise[],
  equipment?: readonly Equipment[],
): Prescription {
  const ladder = ladderOf(base.exercise.id);
  if (!ladder || base.exercise.loadKind !== "body") return base;
  for (const session of history) {
    const logged = session.entries.find((entry) =>
      ladder.includes(entry.exerciseId),
    );
    if (!logged) continue;
    if (logged.exerciseId === base.exercise.id) return base;
    const exercise = catalog.find((item) => item.id === logged.exerciseId);
    return exercise && usable(exercise, equipment)
      ? { ...base, exercise, loadKg: 0, stackKg: undefined }
      : base;
  }
  return base;
}
/** Next harder (+1) or easier (−1) usable variation, if any. */
export function stepVariation(
  exercise: Exercise,
  direction: 1 | -1,
  catalog: readonly Exercise[],
  equipment?: readonly Equipment[],
) {
  const ladder = ladderOf(exercise.id);
  if (!ladder) return undefined;
  for (
    let index = ladder.indexOf(exercise.id) + direction;
    index >= 0 && index < ladder.length;
    index += direction
  ) {
    const candidate = catalog.find((item) => item.id === ladder[index]);
    if (candidate && usable(candidate, equipment)) return candidate;
  }
  return undefined;
}
