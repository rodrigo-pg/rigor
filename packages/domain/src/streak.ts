import { localDate, offsetDate } from "./nutrition-review";

export function weeklyProtection(
  weeks: ReadonlyMap<number, number>,
  target: number,
  current: number,
  day: number,
  hour: number,
  used: readonly string[],
) {
  const date = (key: number) =>
    new Date(key * 86_400_000).toISOString().slice(0, 10);
  const past = date(current - 7);
  const currentWeek = date(current);
  const grace = day === current && hour < 12;
  const redeemed = new Set(used);
  let stored = 0;
  let run = 0;
  let completedInRun = 0;
  let best = 0;
  let eligible = false;
  const candidates = [
    ...weeks.keys(),
    ...used.map((value) => Date.parse(value) / 86_400_000),
  ].filter((key) => key <= current);
  const first = Math.min(current, ...candidates);
  const remaining = Math.max(0, target - (weeks.get(current) ?? 0));
  for (let key = first; key <= current; key += 7) {
    const protectedWeek = redeemed.has(date(key));
    const complete = (weeks.get(key) ?? 0) >= target;
    if (protectedWeek) stored = Math.max(0, stored - 1);
    if (complete) {
      run++;
      completedInRun++;
      if (completedInRun % 4 === 0) stored = Math.min(2, stored + 1);
    } else if (protectedWeek) {
      run++;
      completedInRun = 0;
    } else if (key === current - 7 && grace && run > 0 && stored > 0) {
      eligible = true;
    } else if (key !== current) {
      run = 0;
      completedInRun = 0;
    }
    best = Math.max(best, run);
  }
  return {
    streak: run,
    best,
    protection: {
      available: stored,
      eligibleWeek: eligible ? past : null,
      remaining,
      currentWeek,
    },
  };
}

export function streakClock(now: Date, zone: string) {
  const local = localDate(now, zone);
  const day = Date.parse(local) / 86_400_000;
  const weekday = (new Date(`${local}T12:00:00Z`).getUTCDay() + 6) % 7;
  const current = Date.parse(offsetDate(local, -weekday)) / 86_400_000;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return { current, day, hour };
}
