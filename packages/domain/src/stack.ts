import type { Equipment, Exercise, StackValues } from "@rigor/shared-types";

export const stackEquipment = [
  "pulldown",
  "cable",
  "leg_curl",
  "leg_extension",
] as const satisfies readonly Equipment[];
export function normalizeStack(values: readonly number[], unit: "kg" | "lb") {
  if (
    values.length > 80 ||
    values.some(
      (value) =>
        !Number.isFinite(value) ||
        value <= 0 ||
        value > (unit === "lb" ? 2200 : 1000),
    )
  )
    return [];
  return [
    ...new Set(
      values.map(
        (value) =>
          Math.round(value * (unit === "lb" ? 0.45359237 : 1) * 100) / 100,
      ),
    ),
  ]
    .filter((value) => value > 0)
    .sort((a, b) => a - b);
}
export function stackLoads(exercise: Exercise, stacks?: StackValues) {
  if (exercise.loadKind !== "stack") return undefined;
  return exercise.equipment
    .map((piece) => stacks?.[piece])
    .find((values) => values?.length);
}
export const roundStack = (target: number, values: readonly number[]) =>
  values.filter((value) => value <= target).at(-1) ?? values[0] ?? target;
