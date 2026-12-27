import type { Exercise, OnboardingInput } from "@rigor/shared-types";

/**
 * Starting load when the person gave no test lift (docs/09 §2.1).
 *
 * Estimated 1RM as a fraction of body weight for a man training 1–3 years,
 * deliberately on the low side of common strength standards. Dumbbell values
 * are per hand. The first session calibrates: the progression rules take over
 * from the logged reps and effort.
 */
const ratios: Record<string, Partial<Record<Exercise["loadKind"], number>>> = {
  push: { bar: 0.85, dumbbell: 0.3, stack: 0.6 },
  pull: { bar: 0.7, dumbbell: 0.3, stack: 0.7 },
  squat: { bar: 1.05, dumbbell: 0.22, stack: 1.6 },
  hinge: { bar: 1.2, dumbbell: 0.3, stack: 0.45 },
  overhead: { bar: 0.5, dumbbell: 0.2, stack: 0.1 },
  curl: { bar: 0.35, dumbbell: 0.14, stack: 0.3 },
  triceps: { bar: 0.35, dumbbell: 0.12, stack: 0.35 },
  fly: { dumbbell: 0.12, stack: 0.3 },
  calf: { bar: 0.8, dumbbell: 0.3, stack: 1.2 },
  core: { dumbbell: 0.35, stack: 0.4 },
};
/** Isolation moves that share a pattern with heavier compounds. */
const overrides: Record<string, number> = {
  "lateral-raise": 0.08,
  "front-raise": 0.08,
  "rear-delt-fly": 0.07,
  "cable-lateral-raise": 0.06,
  "upright-row-cable": 0.3,
  "leg-extension": 0.5,
  "single-leg-extension": 0.25,
  "single-leg-press": 0.8,
  "cable-kickback": 0.15,
  "cable-hip-abduction": 0.3,
  "single-leg-curl": 0.22,
  "straight-arm-pulldown": 0.3,
  "single-arm-pulldown": 0.35,
  "dumbbell-pullover": 0.2,
  "single-leg-rdl": 0.2,
  "dumbbell-leg-curl": 0.12,
  "goblet-squat": 0.35,
  "hip-thrust": 1.3,
  "barbell-shrug": 1.0,
  shrug: 0.4,
  "wrist-curl": 0.1,
  "concentration-curl": 0.11,
  "triceps-kickback": 0.08,
};
const experience: Record<OnboardingInput["experience"], number> = {
  new: 0.55,
  beginner: 0.75,
  intermediate: 1,
  advanced: 1.15,
};
const upper = new Set(["push", "pull", "overhead", "curl", "triceps", "fly"]);

export type LoadProfile = Partial<
  Pick<OnboardingInput, "sex" | "weightKg" | "experience" | "age">
>;

/** Working load (kg) for `reps` with ~3 reps in reserve, or undefined. */
export function estimatedLoad(
  ex: Exercise,
  profile: LoadProfile,
  reps: number,
): number | undefined {
  if (ex.loadKind === "body" || !profile.weightKg || !profile.experience)
    return undefined;
  const ratio = overrides[ex.id] ?? ratios[ex.pattern]?.[ex.loadKind];
  if (!ratio) return undefined;
  const sex =
    profile.sex === "male"
      ? 1
      : upper.has(ex.pattern)
        ? profile.sex === "female"
          ? 0.55
          : 0.65
        : profile.sex === "female"
          ? 0.7
          : 0.8;
  const age =
    (profile.age ?? 30) >= 65 ? 0.7 : (profile.age ?? 30) >= 50 ? 0.85 : 1;
  // Body weight beyond 120 kg adds little strength; cap the reference.
  const weight = Math.min(profile.weightKg, 120);
  const oneRm = weight * ratio * sex * age * experience[profile.experience];
  return oneRm / (1 + (reps + 3) / 30);
}
