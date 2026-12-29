import type {
  Block,
  CardioType,
  Modality,
  OnboardingInput,
  Program,
  Session,
  TrainingDay,
} from "@rigor/shared-types";
import { type Activity, isMobilityActivity, vigorous } from "./activities";
import { type MobilityItem, mobilityRoutine } from "./mobility";

/**
 * Hybrid week planner (lifting, calisthenics, cardio, mobility). Rules, with
 * sources in docs/09 §7:
 * - lifting and cardio are compatible for size and max strength; keep hard
 *   cardio away from heavy leg days (Schumann 2022; Wilson 2012);
 * - in the same session, lifting first, cardio after (Murlasits 2018);
 * - cardio is ~80% easy (zone 2) and at most one interval session a week
 *   (Seiler 2010); at least two strength days when lifting is chosen
 *   (Bull 2020 / WHO);
 * - mobility 2–3×/week or more, after training (Garber 2011).
 */
export type DayKind = "resistance" | "cardio" | "mobility";
const lowerFocus = ["Inferior", "Pernas", "Glúteos", "Posteriores"];
const calisthenicsKit: OnboardingInput["equipment"] = [
  "rack",
  "bench",
  "bands",
];
const upperFocus = ["Superior", "Empurrar", "Puxar"];

/** How many days of each kind, from the number of days and the priority. */
export function hybridMix(
  days: number,
  modalities: readonly Modality[],
  priority: Modality,
  beginner = false,
) {
  const resist =
    modalities.includes("strength") || modalities.includes("calisthenics");
  const cardio = modalities.includes("cardio");
  const mobility = modalities.includes("mobility");
  let mobilityDays = mobility && priority === "mobility" && days >= 3 ? 1 : 0;
  if (!resist && !cardio) mobilityDays = days;
  const left = days - mobilityDays;
  let resistance: number;
  if (!resist) resistance = 0;
  else if (!cardio) resistance = left;
  else if (priority === "cardio")
    resistance = Math.min(
      left - 1,
      Math.max(1, Math.min(2, Math.floor(left / 2))),
    );
  else
    resistance =
      left >= 4
        ? left - 1
        : left >= 3 && priority === "mobility"
          ? left - 1
          : left;
  if (cardio && resist && left >= 2) resistance = Math.max(1, resistance);
  // Lifting days cap (beginners 5, or 4 in a 7-day week; others 6): the
  // rest become light days, easy cardio or mobility (ACSM 2009: 48 h
  // between hard sessions for the same muscles).
  const cap = beginner ? (days >= 7 ? 4 : 5) : 6;
  const extra =
    resist && (cardio || mobility) ? Math.max(0, resistance - cap) : 0;
  resistance -= extra;
  if (!cardio) mobilityDays += extra;
  return {
    resistance,
    cardio: cardio ? left - resistance : 0,
    mobility: mobilityDays,
  };
}
/**
 * Weeks above the lifting cap (7 days, or 6+ for beginners) need a light
 * day, so cardio or mobility must be part of the routine.
 */
export function needsLightDay(
  days: number,
  experience: OnboardingInput["experience"] | undefined,
  modalities: readonly Modality[],
) {
  const beginner = experience === "new" || experience === "beginner";
  return (
    days >= (beginner ? 6 : 7) &&
    !modalities.includes("cardio") &&
    !modalities.includes("mobility")
  );
}
/** Spreads `count` items over `total` slots as evenly as possible. */
export function spread(count: number, total: number) {
  return Array.from({ length: count }, (_, k) =>
    Math.min(total - 1, Math.floor(((k + 0.5) * total) / count)),
  );
}
const cardioAreas = (type: CardioType): MobilityItem["area"][] =>
  type === "swim" || type === "row" ? ["upper", "spine"] : ["lower", "spine"];
const focusAreas = (focus: string): MobilityItem["area"][] =>
  lowerFocus.includes(focus)
    ? ["lower", "spine"]
    : upperFocus.includes(focus)
      ? ["upper", "spine"]
      : ["lower", "upper", "spine"];
export function intervalRounds(minutes: number) {
  return Math.max(4, Math.min(10, Math.floor((minutes - 13) / 3)));
}
function cardioBlock(
  id: string,
  type: CardioType,
  intensity: "easy" | "intervals",
  minutes: number,
): Block {
  return intensity === "intervals" && type !== "walk"
    ? {
        id,
        kind: "cardio",
        cardio: type,
        intensity,
        minutes,
        rounds: intervalRounds(minutes),
        workSec: 60,
        restSec: 120,
        ruleId: "first_session",
      }
    : {
        id,
        kind: "cardio",
        cardio: type,
        intensity: "easy",
        minutes,
        ruleId: "first_session",
      };
}
const mobilityBlock = (
  id: string,
  areas: MobilityItem["area"][],
  minutes: number,
): Block => ({
  id,
  kind: "mobility",
  minutes,
  items: mobilityRoutine(areas, minutes),
});
/** Minutes of the non-lifting part of a day. */
export const blockMinutes = (day: Pick<TrainingDay, "blocks">) =>
  (day.blocks ?? []).reduce((sum, block) => sum + block.minutes, 0);

export function planHybrid(
  input: OnboardingInput,
  strength: (input: OnboardingInput) => Program,
): Program {
  const modalities = input.modalities ?? ["strength"];
  const priority =
    input.priority && modalities.includes(input.priority)
      ? input.priority
      : (modalities[0] ?? "strength");
  const cardioType = input.cardio ?? "run";
  const week = [...new Set(input.days)].sort((a, b) => a - b);
  const beginner =
    input.experience === "new" || input.experience === "beginner";
  const mix = hybridMix(week.length, modalities, priority, beginner);
  // Place cardio and mobility days evenly; the rest lift.
  const kinds: DayKind[] = week.map(() => "resistance");
  const free = () =>
    kinds.flatMap((kind, i) => (kind === "resistance" ? [i] : []));
  for (const i of spread(mix.cardio, week.length)) kinds[i] = "cardio";
  const remaining = free();
  for (const i of spread(mix.mobility, remaining.length))
    kinds[remaining[i] ?? 0] = "mobility";
  if (!modalities.includes("strength") && !modalities.includes("calisthenics"))
    for (const [i, kind] of kinds.entries())
      if (kind === "resistance")
        kinds[i] = modalities.includes("cardio") ? "cardio" : "mobility";
  const mobility = modalities.includes("mobility");
  const cardio = modalities.includes("cardio");
  const mobilityMin = mobility ? (priority === "mobility" ? 10 : 8) : 0;
  // Easy cardio after lifting when cardio leads, when there is time, or
  // when there is no separate cardio day.
  const finisher =
    cardio &&
    (priority === "cardio" || input.durationMin >= 60 || mix.cardio === 0)
      ? 15
      : 0;
  const liftMin = Math.max(25, input.durationMin - finisher - mobilityMin);
  const resistanceDays = week.filter((_, i) => kinds[i] === "resistance");
  const calisthenicsOnly = !modalities.includes("strength");
  const both =
    modalities.includes("strength") && modalities.includes("calisthenics");
  const bodyCount = calisthenicsOnly
    ? resistanceDays.length
    : both
      ? priority === "calisthenics"
        ? Math.ceil(resistanceDays.length / 2)
        : Math.floor(resistanceDays.length / 2)
      : 0;
  const bodyIndexes = new Set(spread(bodyCount, resistanceDays.length));
  const liftDays = resistanceDays.filter((_, i) => !bodyIndexes.has(i));
  const bodyDays = resistanceDays.filter((_, i) => bodyIndexes.has(i));
  const make = (days: number[], bodyweight: boolean) =>
    days.length
      ? strength({
          ...input,
          days,
          durationMin: liftMin,
          ...(bodyweight
            ? {
                // Calisthenics: own body weight plus a bar (rack), bench or
                // bands when available; no external loads.
                equipment: input.equipment.filter((item) =>
                  calisthenicsKit.includes(item),
                ),
                lifts: {},
              }
            : {}),
        })
      : undefined;
  const lifted = make(liftDays, false);
  const body = make(bodyDays, true);
  const byWeekday = new Map<number, TrainingDay>();
  for (const day of [...(lifted?.days ?? []), ...(body?.days ?? [])])
    byWeekday.set(day.weekday, day);
  // One interval session a week (if 2+ cardio days), never the day before
  // a leg day.
  const cardioDays = week.filter((_, i) => kinds[i] === "cardio");
  const legDay = (weekday: number) => {
    const next = byWeekday.get(weekday === 7 ? 1 : weekday + 1);
    return Boolean(next && !upperFocus.includes(next.focus));
  };
  const intervalDay =
    cardioDays.length >= 2
      ? (cardioDays.find((day) => !legDay(day)) ?? cardioDays.at(-1))
      : undefined;
  const days: TrainingDay[] = week.map((weekday, i) => {
    const kind = kinds[i];
    const tail = (areas: MobilityItem["area"][]) =>
      mobility
        ? [mobilityBlock(`${weekday}-mobility`, areas, mobilityMin)]
        : [];
    if (kind === "cardio") {
      const minutes = input.durationMin - mobilityMin;
      const intensity = weekday === intervalDay ? "intervals" : "easy";
      return {
        label: "",
        weekday,
        focus: intensity === "intervals" ? "Cardio intervalado" : "Cardio leve",
        exercises: [],
        durationMin: input.durationMin,
        blocks: [
          cardioBlock(`${weekday}-cardio`, cardioType, intensity, minutes),
          ...tail(cardioAreas(cardioType)),
        ],
      };
    }
    if (kind === "mobility")
      return {
        label: "",
        weekday,
        focus: "Mobilidade",
        exercises: [],
        durationMin: Math.min(input.durationMin, 30),
        blocks: [
          mobilityBlock(
            `${weekday}-mobility`,
            ["lower", "upper", "spine"],
            Math.min(input.durationMin, 30),
          ),
        ],
      };
    const day = byWeekday.get(weekday);
    const focus = day?.focus ?? "Corpo inteiro";
    // Easy cardio after lifting, kept off leg days unless cardio leads.
    const withCardio =
      finisher > 0 &&
      (priority === "cardio" || mix.cardio === 0 || upperFocus.includes(focus));
    const blocks = [
      ...(withCardio
        ? [cardioBlock(`${weekday}-cardio`, cardioType, "easy", finisher)]
        : []),
      ...tail(focusAreas(focus)),
    ];
    return {
      label: "",
      weekday,
      focus,
      exercises: day?.exercises ?? [],
      durationMin:
        (day?.durationMin ?? 0) + blocks.reduce((s, b) => s + b.minutes, 0),
      ...(blocks.length ? { blocks } : {}),
    };
  });
  // Short name by modality, e.g. "Musculação + Cardio + Mobilidade".
  const name = [
    ...(lifted ? ["Musculação"] : []),
    ...(body ? ["Calistenia"] : []),
    ...(cardio ? ["Cardio"] : []),
    ...(mobility ? ["Mobilidade"] : []),
  ].join(" + ");
  return {
    name,
    weeks: 8,
    deloadWeek: 6,
    days: days.map((day, i) => ({
      ...day,
      label: String.fromCharCode(65 + i),
    })),
  };
}
/**
 * Next prescription for cardio blocks from the last log of the same block:
 * easy effort (RPE ≤ 6) → +10% time (up to +50% of the plan); very hard
 * (RPE ≥ 9) → −10%; otherwise keep. Deload week: −30%.
 */
export function prescribeBlocks(
  blocks: readonly Block[] | undefined,
  history: readonly Session[],
  deload = false,
): Block[] | undefined {
  if (!blocks) return undefined;
  return blocks.map((block) => {
    if (block.kind !== "cardio") return block;
    const last = history.find((session) => session.blockLogs?.[block.id]);
    const log = last?.blockLogs?.[block.id];
    const round5 = (value: number) => Math.max(5, Math.round(value / 5) * 5);
    let minutes = block.minutes;
    let ruleId: NonNullable<typeof block.ruleId> = "first_session";
    if (log) {
      if (log.rpe <= 6) {
        minutes = Math.min(
          round5(block.minutes * 1.5),
          round5(log.minutes * 1.1),
        );
        ruleId = "progressing";
      } else if (log.rpe >= 9) {
        minutes = Math.max(
          round5(block.minutes * 0.7),
          round5(log.minutes * 0.9),
        );
        ruleId = "easing";
      } else {
        minutes = Math.max(5, log.minutes);
        ruleId = "holding";
      }
    }
    if (deload) {
      minutes = round5(minutes * 0.7);
      ruleId = "deload_week";
    }
    return block.intensity === "intervals"
      ? { ...block, minutes, rounds: intervalRounds(minutes), ruleId }
      : { ...block, minutes, ruleId };
  });
}

export type WeekActivity = {
  start: string;
  cardioMinutes: number;
  intervalMinutes: number;
  mobilitySessions: number;
  distanceKm: number;
};
/**
 * Cardio minutes (and the share done as intervals), distance and mobility
 * sessions per week, oldest first, from completed sessions. Weeks start on
 * Monday (UTC dates of the logs). Used by the progress charts.
 */
export function weeklyActivity(
  history: readonly Session[],
  weeks = 6,
  now = new Date(),
  activities: readonly Activity[] = [],
): WeekActivity[] {
  const day = 86_400_000;
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * day;
  const result: WeekActivity[] = Array.from({ length: weeks }, (_, i) => ({
    start: new Date(monday - (weeks - 1 - i) * 7 * day)
      .toISOString()
      .slice(0, 10),
    cardioMinutes: 0,
    intervalMinutes: 0,
    mobilitySessions: 0,
    distanceKm: 0,
  }));
  for (const session of history) {
    if (!session.completedAt || !session.blockLogs) continue;
    const index =
      weeks -
      1 -
      Math.floor(
        (monday + 7 * day - 1 - Date.parse(session.completedAt)) / (7 * day),
      );
    const week = result[index];
    if (!week || Date.parse(session.completedAt) >= monday + 7 * day) continue;
    for (const block of session.day.blocks ?? []) {
      const log = session.blockLogs[block.id];
      if (!log) continue;
      if (block.kind === "mobility") week.mobilitySessions++;
      else {
        week.cardioMinutes += log.minutes;
        if (block.intensity === "intervals")
          week.intervalMinutes += log.minutes;
        week.distanceKm =
          Math.round((week.distanceKm + (log.distanceKm ?? 0)) * 10) / 10;
      }
    }
  }
  // Activities outside the plan: noon of their day, same weekly buckets.
  for (const activity of activities) {
    const at = Date.parse(`${activity.date}T12:00:00Z`);
    if (at >= monday + 7 * day) continue;
    const week =
      result[weeks - 1 - Math.floor((monday + 7 * day - 1 - at) / (7 * day))];
    if (!week) continue;
    if (isMobilityActivity(activity.type)) {
      week.mobilitySessions++;
      continue;
    }
    week.cardioMinutes += activity.minutes;
    if (vigorous(activity.rpe)) week.intervalMinutes += activity.minutes;
    week.distanceKm =
      Math.round((week.distanceKm + (activity.distanceKm ?? 0)) * 10) / 10;
  }
  return result;
}
/**
 * Starting modalities for the onboarding (the person can change them):
 * mobility for everyone (ACSM, 2–3×/week); cardio when the goal is fat loss
 * or health, opt-in for muscle and strength goals.
 */
export function defaultModalities(goal?: OnboardingInput["goal"]): Modality[] {
  return goal === "fat_loss" || goal === "health"
    ? ["strength", "cardio", "mobility"]
    : ["strength", "mobility"];
}
