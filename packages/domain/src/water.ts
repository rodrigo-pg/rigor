/**
 * Daily water target: 35 ml per kg of body weight, plus ~500 ml per hour of
 * planned training on training days (fluid replacement; ACSM 2007), rounded
 * to 250 ml and kept between 1.5 and 6 L.
 */
export function waterTarget(weightKg: number, trainingMinutes = 0) {
  const base = 35 * weightKg + (Math.max(0, trainingMinutes) / 60) * 500;
  return Math.min(6000, Math.max(1500, Math.round(base / 250) * 250));
}
/** Quick buttons: a glass and a bottle. */
export const waterQuickMl = [250, 500] as const;
/** One log must be between a sip and a large bottle. */
export const waterLogLimits = { min: 50, max: 2000 } as const;
/** Afternoon reminder when the day is still below 40% of the target. */
export const waterReminderHour = 15;
export function waterReminderDue(totalMl: number, targetMl: number) {
  return totalMl < targetMl * 0.4;
}
