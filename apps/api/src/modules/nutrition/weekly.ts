import { nutritionTargets, sumMeals } from "@rigor/domain/nutrition";
import {
  latestReviewWeek,
  offsetDate,
  scheduledReviewWeek,
  type WeeklyReview,
  weeklyReview,
} from "@rigor/domain/nutrition-review";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { enqueue } from "../../platform/work";
import { deviceTokens, lockUser, queueNotification } from "../identity";
import { getProgram } from "../programming";
import { listWeights } from "../progress";
import { logs, profiles, reviews } from "./schema";

function reviewKey(userId: string, week: string) {
  return and(eq(reviews.userId, userId), eq(reviews.week, week));
}
async function storedReview(db: Db | Tx, userId: string, week: string) {
  const [saved] = await db
    .select({ review: reviews.review })
    .from(reviews)
    .where(reviewKey(userId, week));
  return saved?.review;
}
async function lockProfile(tx: Tx, userId: string) {
  const [profile] = await tx
    .select({ userId: profiles.userId, weeklyOffset: profiles.weeklyOffset })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .for("update");
  return profile;
}
export async function getReview(
  db: Db | Tx,
  userId: string,
  week: string,
): Promise<WeeklyReview | null> {
  const saved = await storedReview(db, userId, week);
  // Drafts are a scheduled snapshot. Open reviews use current inputs, including late sync.
  return saved?.accepted ? saved : calculateReview(db, userId, week);
}
async function calculateReview(
  db: Db | Tx,
  userId: string,
  week: string,
): Promise<WeeklyReview | null> {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  const plan = await getProgram(db, userId);
  if (!profile || !plan) return null;
  const { mode, pace } = profile.preferences;
  const goal = { mode, pace };
  const targets = nutritionTargets(plan.profile, goal, profile.weeklyOffset);
  if (!targets) return null;
  const proposedLower = nutritionTargets(
    plan.profile,
    goal,
    profile.weeklyOffset - 100,
  );
  const end = offsetDate(week, 6),
    start = offsetDate(week, -7);
  const [weights, meals] = await Promise.all([
    listWeights(db, userId, offsetDate(week, -35), end),
    db
      .select()
      .from(logs)
      .where(
        and(eq(logs.userId, userId), gte(logs.day, start), lte(logs.day, end)),
      ),
  ]);
  const intake: Record<string, ReturnType<typeof sumMeals>> = {};
  for (const meal of meals) {
    const total = intake[meal.day];
    intake[meal.day] = sumMeals(total ? [total, meal.data] : [meal.data]);
  }
  const trainingDays = Array.from({ length: 14 }, (_, i) =>
    offsetDate(start, i),
  ).filter((day) => plan.profile.days.includes(new Date(day).getUTCDay() || 7));
  const result = weeklyReview({
    week,
    weights,
    intake,
    targets,
    trainingDays,
    mode,
    pace,
    weightKg: weights.at(-1)?.kg ?? plan.profile.weightKg,
    allowLower:
      profile.weeklyOffset > -400 &&
      proposedLower?.rest.kcal === targets.rest.kcal - 100 &&
      proposedLower.training.kcal === targets.training.kcal - 100,
  });
  return {
    ...result,
    ...(result.change > 0 && profile.weeklyOffset >= 400
      ? { change: 0, proposedKcal: result.currentKcal }
      : {}),
    accepted: null,
  };
}
export async function refreshWeightReviewDrafts(
  tx: Tx,
  userId: string,
  day: string,
) {
  if (!(await lockProfile(tx, userId))) return;
  const drafts = await tx
    .select({ week: reviews.week })
    .from(reviews)
    .where(
      and(
        eq(reviews.userId, userId),
        gte(reviews.week, offsetDate(day, -6)),
        lte(reviews.week, offsetDate(day, 35)),
        sql`${reviews.review}->>'accepted' is null`,
      ),
    );
  for (const { week } of drafts) {
    const review = await calculateReview(tx, userId, week);
    if (review)
      await tx.update(reviews).set({ review }).where(reviewKey(userId, week));
  }
}

const jobType = "nutrition.generate_weekly_review";
const jobPayload = z.object({ userId: z.uuid(), week: z.iso.date() });
export async function scheduleNutritionReviews(
  db: Db,
  now: Date,
  zones: ReadonlyMap<string, string>,
) {
  for (const { userId } of await db
    .select({ userId: profiles.userId })
    .from(profiles)) {
    const week = scheduledReviewWeek(
      now,
      zones.get(userId) ?? "America/Sao_Paulo",
    );
    if (!week) continue;
    await db.transaction(async (tx) => {
      if (
        !(await lockProfile(tx, userId)) ||
        (await storedReview(tx, userId, week))
      )
        return;
      await enqueue(tx, {
        type: jobType,
        dedupeKey: `${jobType}:${userId}:${week}`,
        payload: { userId, week },
        runAt: now,
      });
    });
  }
}
export function nutritionReviewJobs() {
  return new Map([
    [
      jobType,
      async (tx: Tx, job: { payload: unknown }) => {
        const { userId, week } = jobPayload.parse(job.payload);
        if (
          !(await lockUser(tx, userId)) ||
          !(await lockProfile(tx, userId)) ||
          (await storedReview(tx, userId, week))
        )
          return;
        const review = await calculateReview(tx, userId, week);
        if (!review) return;
        await tx.insert(reviews).values({ userId, week, review });
        if ((await deviceTokens(tx, userId)).length) {
          await queueNotification(tx, userId, `nutrition-review:${week}`, {
            kind: "weekly_review",
            route: "/nutricao/semana",
          });
        }
      },
    ],
  ]);
}

export function reviewWeek(zone: string) {
  try {
    return latestReviewWeek(new Date(), zone);
  } catch {
    throw new AppError(422, "INVALID_TIMEZONE", "Fuso horário inválido.");
  }
}
export async function acceptReview(
  db: Db,
  userId: string,
  week: string,
  decision: "keep" | "apply",
  expectedChange: number,
) {
  return db.transaction(async (tx) => {
    const profile = await lockProfile(tx, userId);
    const review = profile && (await getReview(tx, userId, week));
    if (!review)
      throw new AppError(404, "REVIEW_NOT_FOUND", "Revisão não encontrada.");
    if (review.accepted) return review;
    if (
      decision === "apply" &&
      (!review.change || review.change !== expectedChange)
    )
      throw new AppError(
        409,
        "REVIEW_CHANGED",
        "Atualize a revisão antes de aplicar.",
      );
    const saved = { ...review, accepted: decision };
    if (decision === "apply")
      await tx
        .update(profiles)
        .set({ weeklyOffset: profile.weeklyOffset + review.change })
        .where(eq(profiles.userId, userId));
    await tx
      .insert(reviews)
      .values({ userId, week, review: saved })
      .onConflictDoUpdate({
        target: [reviews.userId, reviews.week],
        set: { review: saved },
      });
    return saved;
  });
}
