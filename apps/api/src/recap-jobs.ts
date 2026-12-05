import {
  defaultRecapZone,
  monthFormat,
  monthlyRecap,
  scheduledRecapMonth,
} from "@rigor/domain/recap";
import { z } from "zod";
import { premiumAudience, status } from "./modules/billing";
import { lockUser } from "./modules/identity";
import { hasGeneratedRecap, saveRecap } from "./modules/progress";
import { exportSessions } from "./modules/training";
import type { Db, Tx } from "./platform/db";
import { enqueue, publish } from "./platform/work";

const jobType = "progress.generate_recap";
const payload = z.object({
  userId: z.uuid(),
  month: z.string().regex(monthFormat),
  timeZone: z.string(),
});

export async function scheduleRecaps(
  db: Db,
  now: Date,
  zones: ReadonlyMap<string, string>,
) {
  for (const { userId } of await premiumAudience(db, now)) {
    const timeZone = zones.get(userId) ?? defaultRecapZone;
    const month = scheduledRecapMonth(now, timeZone);
    if (!month) continue;
    await db.transaction(async (tx) => {
      // The generic queue deduplicates only active jobs. A saved report
      // prevents the next hourly scan from scheduling another completed job.
      if (
        !(await lockUser(tx, userId)) ||
        (await hasGeneratedRecap(tx, userId, month))
      )
        return;
      await enqueue(tx, {
        type: jobType,
        dedupeKey: `${jobType}:${userId}:${month}`,
        payload: { userId, month, timeZone },
        runAt: now,
      });
    });
  }
}

export function recapJobs() {
  return new Map([
    [
      jobType,
      async (tx: Tx, job: { payload: unknown }) => {
        const { userId, month, timeZone } = payload.parse(job.payload);
        const user = await lockUser(tx, userId);
        if (
          !user ||
          !(await status(tx, userId, 0, {})).premium ||
          (await hasGeneratedRecap(tx, userId, month))
        )
          return;
        const recap = monthlyRecap(
          await exportSessions(tx, userId),
          month,
          timeZone,
        );
        await saveRecap(
          tx,
          userId,
          month,
          timeZone,
          user.trainingVersion,
          recap,
        );
        if (!recap.workouts) return;
        await publish(tx, {
          id: crypto.randomUUID(),
          type: "progress.recap_ready",
          userId,
          payload: { month, workouts: recap.workouts },
          occurredAt: new Date(),
        });
      },
    ],
  ]);
}
