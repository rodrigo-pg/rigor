/**
 * Exercises measured in seconds (isometric holds and carries). Their sets
 * store the seconds in `reps`; load stays 0 for holds.
 */
export const timedExercises = new Set([
  "plank",
  "side-plank",
  "hollow-hold",
  "farmer-carry",
  "suitcase-carry",
  "dead-hang",
  "band-neck-isometric",
]);
export const isTimed = (exerciseId: string) => timedExercises.has(exerciseId);
/** Hold length: starts at 20 s (beginner) or 30 s, +5 s steps, 15–90 s. */
export const holdLimits = { min: 15, max: 90, step: 5 } as const;
export function startingHold(beginner: boolean) {
  return beginner ? 20 : 30;
}
