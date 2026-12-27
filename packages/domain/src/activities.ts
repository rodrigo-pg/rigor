/**
 * Activities done outside the plan (football, a run in the park, yoga…).
 * They count toward weekly cardio/mobility and the weekly streak, never
 * toward the strength plan (docs/09 §9).
 */
export const activityTypes = [
  "run",
  "bike",
  "swim",
  "row",
  "walk",
  "football",
  "martial_arts",
  "dance",
  "yoga",
  "other",
] as const;
export type ActivityType = (typeof activityTypes)[number];
export type Activity = {
  id: string;
  type: ActivityType;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  minutes: number;
  rpe: number;
  distanceKm?: number;
};
/** Types where a distance makes sense. */
export const distanceTypes: readonly ActivityType[] = [
  "run",
  "bike",
  "swim",
  "row",
  "walk",
];
/** Yoga counts as a mobility session; everything else as cardio minutes. */
export const isMobilityActivity = (type: ActivityType) => type === "yoga";
/** RPE from 7 is counted as vigorous (the hard side of 80/20). */
export const vigorous = (rpe: number) => rpe >= 7;
export const activityLimits = { minutes: 600, distanceKm: 300 } as const;

export function validActivity(input: Activity, today: string) {
  return (
    activityTypes.includes(input.type) &&
    /^\d{4}-\d{2}-\d{2}$/.test(input.date) &&
    !Number.isNaN(Date.parse(`${input.date}T00:00:00Z`)) &&
    input.date <= today &&
    Number.isInteger(input.minutes) &&
    input.minutes >= 1 &&
    input.minutes <= activityLimits.minutes &&
    Number.isInteger(input.rpe) &&
    input.rpe >= 1 &&
    input.rpe <= 10 &&
    (input.distanceKm === undefined ||
      (distanceTypes.includes(input.type) &&
        Number.isFinite(input.distanceKm) &&
        input.distanceKm > 0 &&
        input.distanceKm <= activityLimits.distanceKm))
  );
}
