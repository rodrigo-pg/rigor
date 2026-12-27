import {
  type Activity,
  type ActivityType,
  validActivity,
} from "@rigor/domain/activities";
import { and, count, desc, eq, gte } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { lockUser } from "../identity";
import { activities } from "./activity-schema";

const columns = {
  id: activities.id,
  type: activities.type,
  date: activities.day,
  minutes: activities.minutes,
  rpe: activities.rpe,
  distanceKm: activities.distanceKm,
};
const shape = (row: {
  id: string;
  type: ActivityType;
  date: string;
  minutes: number;
  rpe: number;
  distanceKm: number | null;
}): Activity => ({
  id: row.id,
  type: row.type,
  date: row.date,
  minutes: row.minutes,
  rpe: row.rpe,
  ...(row.distanceKm !== null ? { distanceKm: row.distanceKm } : {}),
});
/** Activities from `from` (YYYY-MM-DD) on, newest first (max 200). */
export async function listActivities(
  db: Db | Tx,
  userId: string,
  from: string,
) {
  const rows = await db
    .select(columns)
    .from(activities)
    .where(and(eq(activities.userId, userId), gte(activities.day, from)))
    .orderBy(desc(activities.day), desc(activities.createdAt))
    .limit(200);
  return { items: rows.map(shape) };
}
/** Idempotent by id; at most 10 per day. `today` is the caller's local day. */
export async function addActivity(
  db: Db,
  userId: string,
  input: Activity,
  today: string,
) {
  // A day ahead of UTC is fine (time zones); further ahead is invalid.
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  if (!validActivity(input, limit))
    throw new AppError(
      422,
      "ACTIVITY_INVALID",
      "Confira o tipo, o tempo e o esforço.",
    );
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [existing] = await tx
      .select({ userId: activities.userId })
      .from(activities)
      .where(eq(activities.id, input.id));
    if (existing) {
      if (existing.userId !== userId)
        throw new AppError(
          409,
          "ACTIVITY_ID_CONFLICT",
          "Identificador em uso.",
        );
      return { id: input.id };
    }
    const [today_] = await tx
      .select({ total: count() })
      .from(activities)
      .where(
        and(eq(activities.userId, userId), eq(activities.day, input.date)),
      );
    if ((today_?.total ?? 0) >= 10)
      throw new AppError(
        422,
        "ACTIVITY_LIMIT",
        "Limite de atividades neste dia.",
      );
    await tx.insert(activities).values({
      id: input.id,
      userId,
      type: input.type,
      day: input.date,
      minutes: input.minutes,
      rpe: input.rpe,
      distanceKm: input.distanceKm ?? null,
    });
    return { id: input.id };
  });
}
export async function removeActivity(db: Db, userId: string, id: string) {
  const removed = await db
    .delete(activities)
    .where(and(eq(activities.userId, userId), eq(activities.id, id)))
    .returning({ id: activities.id });
  if (!removed.length)
    throw new AppError(404, "ACTIVITY_NOT_FOUND", "Atividade não encontrada.");
  return { ok: true as const };
}
/** Every activity (portability). */
export async function exportActivities(db: Db | Tx, userId: string) {
  const rows = await db
    .select(columns)
    .from(activities)
    .where(eq(activities.userId, userId))
    .orderBy(desc(activities.day));
  return rows.map(shape);
}
/** Days with an activity (weekly streak). */
export async function activityDays(db: Db | Tx, userId: string) {
  const rows = await db
    .select({ day: activities.day })
    .from(activities)
    .where(eq(activities.userId, userId));
  return rows.map((row) => row.day);
}
