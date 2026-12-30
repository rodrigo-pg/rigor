import {
  cardioTypes,
  equipment,
  experiences,
  focusAreas,
  goals,
  modalities,
  placeKinds,
  presets,
  regions,
  triggers,
} from "@rigor/shared-types";
import { t } from "elysia";

export const uuid = t.String({
  pattern: "^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$",
});
const clientId = t.String({
  pattern:
    "^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$",
});
const exId = t.String({ minLength: 1, maxLength: 70, pattern: "^[a-z0-9-]+$" });
export function literals<const V extends string>(values: readonly [V, ...V[]]) {
  const [first, ...rest] = values;
  return t.Union([t.Literal(first), ...rest.map((value) => t.Literal(value))]);
}
const lift = t.Object({
  loadKg: t.Number({ exclusiveMinimum: 0, maximum: 500 }),
  reps: t.Integer({ minimum: 1, maximum: 15 }),
});
/** "Foco extra": up to two areas; [] clears it. */
export const focusBody = t.Array(literals(focusAreas), {
  maxItems: 2,
  uniqueItems: true,
});
export const onboardingBody = t.Object({
  goal: literals(goals),
  experience: literals(experiences),
  sex: literals(["male", "female", "other"]),
  age: t.Integer({ minimum: 16, maximum: 100 }),
  heightCm: t.Number({ minimum: 100, maximum: 250 }),
  weightKg: t.Number({ minimum: 25, maximum: 400 }),
  days: t.Array(t.Integer({ minimum: 1, maximum: 7 }), {
    minItems: 2,
    maxItems: 7,
    uniqueItems: true,
  }),
  durationMin: t.Integer({ minimum: 30, maximum: 90 }),
  gymName: t.String({ minLength: 1, maxLength: 80, pattern: "\\S" }),
  preset: literals(presets),
  equipment: t.Array(literals(equipment), {
    maxItems: equipment.length,
    uniqueItems: true,
  }),
  plates: t.Array(t.Number({ minimum: 1.25, maximum: 25 }), {
    maxItems: 7,
    uniqueItems: true,
  }),
  injuries: t.Array(
    t.Object({
      region: literals(regions),
      side: literals(["left", "right", "both"]),
      triggers: t.Array(literals(triggers), {
        minItems: 1,
        maxItems: triggers.length,
        uniqueItems: true,
      }),
    }),
    { maxItems: 8 },
  ),
  lifts: t.Object({
    "bench-press": t.Optional(lift),
    squat: t.Optional(lift),
    "barbell-row": t.Optional(lift),
    deadlift: t.Optional(lift),
  }),
  healthConsent: t.Optional(t.Literal("v1")),
  modalities: t.Optional(
    t.Array(literals(modalities), {
      minItems: 1,
      maxItems: modalities.length,
      uniqueItems: true,
    }),
  ),
  priority: t.Optional(literals(modalities)),
  cardio: t.Optional(literals(cardioTypes)),
  focus: t.Optional(focusBody),
});
export const startBody = t.Object({
  clientId,
  date: t.String({ format: "date" }),
  durationMin: t.Optional(t.Integer({ minimum: 30, maximum: 90 })),
  /** Index of the plan day the app showed, so both start the same day. */
  dayIndex: t.Optional(t.Integer({ minimum: 0, maximum: 13 })),
  /** "Treinar em outro lugar": a saved gym or a ready-made place. */
  place: t.Optional(
    t.Union([
      t.Object({ kind: t.Literal("gym"), gymId: uuid }),
      t.Object({ kind: literals(placeKinds) }),
    ]),
  ),
});
const commandBase = { clientId, occurredAt: t.String({ format: "date-time" }) };
export const commandBody = t.Object({
  commands: t.Array(
    t.Union([
      t.Object({
        ...commandBase,
        type: literals(["log_set", "update_set"]),
        entry: t.Object({
          exerciseId: exId,
          set: t.Integer({ minimum: 1, maximum: 20 }),
          loadKg: t.Number({ minimum: 0, maximum: 1000 }),
          reps: t.Integer({ minimum: 1, maximum: 99 }),
        }),
      }),
      t.Object({
        ...commandBase,
        type: t.Literal("set_effort"),
        exerciseId: exId,
        effort: literals(["easy", "ideal", "hard"]),
      }),
      t.Object({
        ...commandBase,
        type: t.Literal("swap_exercise"),
        exerciseId: exId,
        replacementId: exId,
      }),
      t.Object({
        ...commandBase,
        type: literals(["report_pain", "skip_exercise", "add_set"]),
        exerciseId: exId,
      }),
      t.Object({
        ...commandBase,
        type: t.Literal("delete_set"),
        exerciseId: exId,
        set: t.Integer({ minimum: 1, maximum: 20 }),
      }),
      t.Object({
        ...commandBase,
        type: t.Literal("skip_block"),
        blockId: t.String({
          minLength: 1,
          maxLength: 40,
          pattern: "^[a-z0-9-]+$",
        }),
      }),
      t.Object({
        ...commandBase,
        type: t.Literal("log_block"),
        blockId: t.String({
          minLength: 1,
          maxLength: 40,
          pattern: "^[a-z0-9-]+$",
        }),
        minutes: t.Integer({ minimum: 1, maximum: 300 }),
        rpe: t.Integer({ minimum: 1, maximum: 10 }),
        distanceKm: t.Optional(t.Number({ exclusiveMinimum: 0, maximum: 300 })),
      }),
      t.Object({ ...commandBase, type: t.Literal("complete") }),
      t.Object({ ...commandBase, type: t.Literal("abandon") }),
    ]),
    { minItems: 1, maxItems: 100 },
  ),
});
