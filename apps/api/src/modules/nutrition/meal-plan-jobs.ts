import {
  isMealPlanTrainingDay,
  mealPlan,
  scheduledMealPlanDate,
} from "@rigor/domain/meal-plan";
import { nutritionTargets } from "@rigor/domain/nutrition";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, Tx } from "../../platform/db";
import { enqueue } from "../../platform/work";
import { premiumAudience, status } from "../billing";
import { lockUser } from "../identity";
import { getProgram } from "../programming";
import { dailyPlans } from "./meal-plan-schema";
import { profiles } from "./schema";

const type = "nutrition.generate_meal_plan";
const payload = z.object({ userId: z.uuid(), day: z.iso.date() });

async function planExists(tx: Tx, userId: string, day: string) {
  const [row] = await tx
    .select({ day: dailyPlans.day })
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), eq(dailyPlans.day, day)));
  return Boolean(row);
}

export async function scheduleMealPlans(
  db: Db,
  now: Date,
  zones: ReadonlyMap<string, string>,
) {
  const premium = new Set(
    (await premiumAudience(db, now)).map(({ userId }) => userId),
  );
  const candidates = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(sql`${profiles.preferences}->'autoMealPlan' = 'true'::jsonb`);
  for (const { userId } of candidates) {
    if (!premium.has(userId)) continue;
    const day = scheduledMealPlanDate(
      now,
      zones.get(userId) ?? "America/Sao_Paulo",
    );
    if (!day) continue;
    await db.transaction(async (tx) => {
      if (!(await lockUser(tx, userId)) || (await planExists(tx, userId, day)))
        return;
      await enqueue(tx, {
        type,
        dedupeKey: `${type}:${userId}:${day}`,
        payload: { userId, day },
        runAt: now,
      });
    });
  }
}

export function mealPlanJobs() {
  return new Map([
    [
      type,
      async (tx: Tx, job: { payload: unknown }) => {
        const { userId, day } = payload.parse(job.payload);
        if (
          !(await lockUser(tx, userId)) ||
          !(await status(tx, userId, 0, {})).premium ||
          (await planExists(tx, userId, day))
        )
          return;
        const [stored] = await tx
          .select()
          .from(profiles)
          .where(eq(profiles.userId, userId))
          .for("update");
        if (!stored?.preferences.autoMealPlan) return;
        const program = await getProgram(tx, userId);
        if (!program) return;
        const targets = nutritionTargets(
          program.profile,
          stored.preferences.mode,
          stored.weeklyOffset,
        );
        if (!targets) return;
        const training = isMealPlanTrainingDay(day, program.profile.days);
        const plan = mealPlan(
          stored.preferences,
          targets[training ? "training" : "rest"],
          training,
          [],
        );
        await tx
          .insert(dailyPlans)
          .values({ userId, day, plan })
          .onConflictDoNothing();
      },
    ],
  ]);
}
