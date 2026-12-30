export const goals = ["hypertrophy", "strength", "fat_loss", "health"] as const;
export const experiences = [
  "new",
  "beginner",
  "intermediate",
  "advanced",
] as const;
export const presets = ["full", "small", "home"] as const;
export const equipment = [
  "barbell",
  "dumbbells",
  "bench",
  "bands",
  "rack",
  "leg_press",
  "pulldown",
  "cable",
  "leg_curl",
  "leg_extension",
  "smith",
  /** Neck harness or 4-way neck machine. */
  "neck",
] as const;
export const lifts = [
  "bench-press",
  "squat",
  "barbell-row",
  "deadlift",
] as const;
export const regions = [
  "Ombro",
  "Cotovelo",
  "Punho",
  "Pescoço",
  "Lombar",
  "Quadril",
  "Joelho",
  "Tornozelo",
] as const;
export const triggers = [
  "overhead",
  "push",
  "pull",
  "deep_flexion",
  "hinge",
] as const;
export const efforts = ["easy", "ideal", "hard"] as const;
/** "Treinar em outro lugar": ready-made places besides the saved gyms. */
export const placeKinds = ["hotel", "dumbbells", "bodyweight"] as const;
export type PlaceKind = (typeof placeKinds)[number];
/** Where a session happened when it was not the usual gym. */
export type SessionPlace = {
  kind: PlaceKind | "gym";
  name?: string;
  equipment: Equipment[];
};
/** Extra attention areas ("foco extra"): at most 2 per person. */
export const focusAreas = [
  "core",
  "arms",
  "shoulders",
  "grip",
  "neck",
  "glutes",
  "calves",
] as const;
export type FocusArea = (typeof focusAreas)[number];
/** Training modalities a person can combine (hybrid athlete). */
export const modalities = [
  "strength",
  "calisthenics",
  "cardio",
  "mobility",
] as const;
export type Modality = (typeof modalities)[number];
export const cardioTypes = ["run", "bike", "swim", "row", "walk"] as const;
export type CardioType = (typeof cardioTypes)[number];
/** Non-lifting part of a training day. */
export type Block =
  | {
      id: string;
      kind: "cardio";
      cardio: CardioType;
      intensity: "easy" | "intervals";
      minutes: number;
      /** Intervals: rounds of work/rest seconds, after warm-up. */
      rounds?: number;
      workSec?: number;
      restSec?: number;
      ruleId?:
        | "first_session"
        | "progressing"
        | "holding"
        | "easing"
        | "deload_week";
    }
  | {
      id: string;
      kind: "mobility";
      minutes: number;
      /** Ids from the mobility library. */
      items: string[];
    };
export type BlockLog = { minutes: number; rpe: number; distanceKm?: number };
export type Equipment = (typeof equipment)[number];
export type StackValues = Partial<Record<Equipment, number[]>>;
export type Effort = (typeof efforts)[number];
export type Lift = (typeof lifts)[number];
export type GymPreset = (typeof presets)[number];
export type Injury = {
  region: (typeof regions)[number];
  side: "left" | "right" | "both";
  triggers: (typeof triggers)[number][];
  trialExerciseId?: string;
  lastCheckInAt?: string;
};
export interface OnboardingInput {
  goal: (typeof goals)[number];
  experience: (typeof experiences)[number];
  sex: "male" | "female" | "other";
  age: number;
  heightCm: number;
  weightKg: number;
  days: number[];
  durationMin: number;
  gymName: string;
  preset: GymPreset;
  equipment: Equipment[];
  plates: number[];
  stacks?: StackValues;
  injuries: Injury[];
  lifts: Partial<Record<Lift, { loadKg: number; reps: number }>>;
  /** Hybrid routine; unset = lifting only (original behavior). */
  modalities?: Modality[];
  priority?: Modality;
  cardio?: CardioType;
  /** Extra attention areas; unset or empty = balanced plan. */
  focus?: FocusArea[];
}
export type Exercise = {
  id: string;
  name: string;
  muscle: string;
  pattern: string;
  equipment: Equipment[];
  steps: string[];
  loadKind: "bar" | "dumbbell" | "stack" | "body";
};
export type Prescription = {
  exercise: Exercise;
  sets: number;
  reps: number;
  loadKg: number;
  restSec: number;
  role: "main" | "secondary" | "accessory";
  rir?: number;
  recoveryAdjusted?: boolean;
  /** Accessory that time cuts last (core base, chosen focus). */
  priority?: boolean;
  stackKg?: number[];
  ruleId:
    | "stalled"
    | "injury_trial"
    | "first_session"
    | "hit_target_easy"
    | "hit_target_ideal"
    | "hit_target_hard"
    | "missed_once"
    | "missed_twice"
    | "jump_too_large"
    | "progressing_reps"
    | "progressing_time"
    | "holding_time"
    | "reduced_time"
    | "next_variation"
    | "easier_variation"
    | "deload_week";
};
export type TrainingDay = {
  label: string;
  focus: string;
  weekday: number;
  exercises: Prescription[];
  durationMin: number;
  /** Cardio and mobility parts, done after the lifting part. */
  blocks?: Block[];
};
export type Program = {
  name: string;
  creatorPlanId?: string;
  weeks: number;
  deloadWeek: number;
  days: TrainingDay[];
  /**
   * When this plan started (ISO). The day cycle counts only workouts done
   * since then, so a new plan starts at day A even with older history.
   */
  startedAt?: string;
};
export type SetEntry = {
  exerciseId: string;
  set: number;
  loadKg: number;
  reps: number;
};
export type Command = { clientId: string; occurredAt: string } & (
  | { type: "log_set"; entry: SetEntry }
  | { type: "update_set"; entry: SetEntry }
  | { type: "delete_set"; exerciseId: string; set: number }
  | { type: "skip_exercise"; exerciseId: string }
  | { type: "add_set"; exerciseId: string }
  | { type: "set_effort"; exerciseId: string; effort: Effort }
  | { type: "swap_exercise"; exerciseId: string; replacementId: string }
  | { type: "report_pain"; exerciseId: string }
  | { type: "skip_block"; blockId: string }
  | {
      type: "log_block";
      blockId: string;
      minutes: number;
      rpe: number;
      distanceKm?: number;
    }
  | { type: "complete" }
  | { type: "abandon" }
);
export type Session = {
  id: string;
  startedAt: string;
  day: TrainingDay;
  entries: SetEntry[];
  efforts: Record<string, Effort>;
  pain: string[];
  skipped?: string[];
  extraSets?: Record<string, number>;
  blockLogs?: Record<string, BlockLog>;
  completedAt?: string;
  gymId?: string;
  /** Set when the day was adapted to another place (travel, home…). */
  place?: SessionPlace;
  abandonedAt?: string;
  abandonedReason?: "timeout";
};
