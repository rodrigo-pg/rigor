import { injuryInterval } from "@rigor/domain/injury";
import { waterReminderHour } from "@rigor/domain/water";
import { gamificationSummary } from "./modules/gamification";
import { pushAudience, queueNotification } from "./modules/identity";
import {
  scheduleMealPlans,
  scheduleNutritionReviews,
  supplementReminderNeeded,
  waterReminderNeeded,
} from "./modules/nutrition";
import { getProgram } from "./modules/programming";
import { closeExpiredChallenges } from "./modules/social";
import type { Db, Tx } from "./platform/db";
import { scheduleRecaps } from "./recap-jobs";

function clock(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  return {
    weekday: parts.find((part) => part.type === "weekday")?.value,
    hour: Number(parts.find((part) => part.type === "hour")?.value),
  };
}
/** Hourly: queues local-time reminders. Receipts make each reminder idempotent. */
export async function scheduleReminders(db: Db, now = new Date()) {
  const audience = await pushAudience(db);
  const zones = new Map(
    audience.map(({ userId, timeZone }) => [userId, timeZone]),
  );
  await scheduleRecaps(db, now, zones);
  await scheduleNutritionReviews(db, now, zones);
  await scheduleMealPlans(db, now, zones);
  while (await closeExpiredChallenges(db, now)) {}
  for (const { userId, timeZone } of audience) {
    const local = clock(now, timeZone);
    const queue = (
      key: string,
      message: Parameters<typeof queueNotification>[3],
    ) =>
      db.transaction((tx: Tx) => queueNotification(tx, userId, key, message));
    if (
      (local.weekday === "Thu" && local.hour === 18) ||
      (local.weekday === "Mon" && local.hour === 8)
    ) {
      const summary = await gamificationSummary(db, userId, timeZone, now);
      const { streak, protection } = summary;
      if (local.weekday === "Thu" && streak > 0 && protection.remaining > 0)
        await queue(`streak:${protection.currentWeek}`, {
          kind: "streak_risk",
          params: { remaining: protection.remaining, streak },
          route: "/sequencia",
        });
      if (local.weekday === "Mon" && protection.eligibleWeek)
        await queue(`freeze:${protection.eligibleWeek}`, {
          kind: "freeze_available",
          route: "/sequencia",
        });
    }
    {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
      if (await supplementReminderNeeded(db, userId, day, local.hour))
        await queue(`supplement:${day}:${local.hour}`, {
          kind: "supplement_reminder",
          route: "/alimentacao",
        });
    }
    if (local.hour === waterReminderHour) {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
      const weekday = new Date(`${day}T12:00:00Z`).getUTCDay() || 7;
      if (await waterReminderNeeded(db, userId, day, weekday))
        await queue(`water:${day}`, {
          kind: "water_reminder",
          route: "/alimentacao",
        });
    }
    if (local.hour === 9) {
      const plan = await getProgram(db, userId);
      const consentAt = plan?.healthConsentAt?.getTime();
      for (const injury of plan?.profile.injuries ?? []) {
        const since = injury.lastCheckInAt
          ? Date.parse(injury.lastCheckInAt)
          : consentAt;
        if (since === undefined || now.getTime() - since < injuryInterval)
          continue;
        await queue(`checkin:${injury.region}:${since}`, {
          kind: "injury_checkin",
          route: `/check-in-lesao?id=${encodeURIComponent(injury.region)}`,
        });
      }
    }
  }
}
