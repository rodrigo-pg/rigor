import { nutritionTargets, sumMeals } from "@rigor/domain/nutrition";
import {
  latestReviewWeek,
  offsetDate,
  type WeeklyReview,
  weeklyReview,
} from "@rigor/domain/nutrition-review";
import { and, eq, gte, lte } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { getProgram } from "../programming";
import { listWeights } from "../progress";
import { logs, profiles, reviews } from "./schema";

export async function getReview(
  db: Db | Tx,
  userId: string,
  week: string,
): Promise<WeeklyReview | null> {
  const [saved] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.week, week)));
  if (saved) return saved.review;
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  const plan = await getProgram(db, userId);
  if (!profile || !plan) return null;
  const { mode } = profile.preferences;
  const targets = nutritionTargets(plan.profile, mode, profile.weeklyOffset);
  if (!targets) return null;
  const proposedLower = nutritionTargets(
    plan.profile,
    mode,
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
    const [profile] = await tx
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .for("update");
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
    await tx.insert(reviews).values({ userId, week, review: saved });
    return saved;
  });
}
