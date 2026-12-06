/** Status of each weekday (Monday first) in the current local week. */
export type WeekDay = {
  weekday: number;
  status: "done" | "missed" | "planned" | "today" | "rest";
};

/** Monday 00:00 (local) of the week containing `now`. */
export function weekStart(now: Date) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/**
 * Builds the weekly tracker: a day is "done" when any workout was completed on
 * it, regardless of the schedule; scheduled days before today without one are
 * "missed" — only from `since` (the day the plan started) on. `scheduled` uses
 * 1 = Monday … 7 = Sunday.
 */
export function weekProgress(
  completedAt: readonly string[],
  scheduled: readonly number[],
  now = new Date(),
  since?: Date,
): WeekDay[] {
  const start = weekStart(now).getTime();
  const end = start + 7 * 86_400_000;
  const done = new Set<number>();
  for (const iso of completedAt) {
    const date = new Date(iso);
    if (date.getTime() >= start && date.getTime() < end)
      done.add(((date.getDay() + 6) % 7) + 1);
  }
  const today = ((now.getDay() + 6) % 7) + 1;
  const first = since
    ? Math.round(
        (new Date(
          since.getFullYear(),
          since.getMonth(),
          since.getDate(),
        ).getTime() -
          start) /
          86_400_000,
      ) + 1
    : 8;
  return Array.from({ length: 7 }, (_, index) => {
    const weekday = index + 1;
    const status: WeekDay["status"] = done.has(weekday)
      ? "done"
      : weekday === today
        ? "today"
        : !scheduled.includes(weekday)
          ? "rest"
          : weekday >= today
            ? "planned"
            : weekday >= first
              ? "missed"
              : "rest";
    return { weekday, status };
  });
}
