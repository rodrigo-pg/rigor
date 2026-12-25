import { waterReminderDue, waterTarget } from "@rigor/domain/water";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { getProgram } from "../programming";
import { waterLogs, waterSettings } from "./water-schema";

/** Logs and total for a day, plus the reminder switch. */
export async function waterDay(db: Db | Tx, userId: string, day: string) {
  const [items, settings] = await Promise.all([
    db
      .select({ id: waterLogs.id, ml: waterLogs.ml, at: waterLogs.createdAt })
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, userId), eq(waterLogs.day, day)))
      .orderBy(waterLogs.createdAt)
      .limit(100),
    db
      .select({ reminder: waterSettings.reminder })
      .from(waterSettings)
      .where(eq(waterSettings.userId, userId)),
  ]);
  return {
    items: items.map((item) => ({ ...item, at: item.at.toISOString() })),
    totalMl: items.reduce((sum, item) => sum + item.ml, 0),
    reminder: settings[0]?.reminder ?? true,
  };
}
export async function addWater(
  db: Db,
  userId: string,
  id: string,
  day: string,
  ml: number,
) {
  await db
    .insert(waterLogs)
    .values({ id, userId, day, ml })
    .onConflictDoNothing();
  const [row] = await db
    .select({ userId: waterLogs.userId })
    .from(waterLogs)
    .where(eq(waterLogs.id, id));
  if (row?.userId !== userId)
    throw new AppError(409, "WATER_ID_CONFLICT", "Registro duplicado.");
  return waterDay(db, userId, day);
}
export async function removeWater(db: Db, userId: string, id: string) {
  const [removed] = await db
    .delete(waterLogs)
    .where(and(eq(waterLogs.id, id), eq(waterLogs.userId, userId)))
    .returning({ day: waterLogs.day });
  if (!removed)
    throw new AppError(404, "WATER_NOT_FOUND", "Registro não encontrado.");
  return waterDay(db, userId, removed.day);
}
export async function setWaterReminder(db: Db, userId: string, on: boolean) {
  await db
    .insert(waterSettings)
    .values({ userId, reminder: on })
    .onConflictDoUpdate({
      target: waterSettings.userId,
      set: { reminder: on },
    });
  return { reminder: on };
}
/** Health data revoked or account cleanup: drop every water log. */
export async function deleteWater(tx: Db | Tx, userId: string) {
  await tx.delete(waterLogs).where(eq(waterLogs.userId, userId));
}
export async function exportWater(db: Db | Tx, userId: string) {
  return db
    .select({ day: waterLogs.day, ml: waterLogs.ml, at: waterLogs.createdAt })
    .from(waterLogs)
    .where(eq(waterLogs.userId, userId))
    .orderBy(waterLogs.createdAt);
}
/**
 * Whether the afternoon reminder applies: the person logged water in the
 * last 7 days, kept the reminder on and is below 40% of today's target.
 */
export async function waterReminderNeeded(
  db: Db | Tx,
  userId: string,
  day: string,
  weekday: number,
) {
  const [settings] = await db
    .select({ reminder: waterSettings.reminder })
    .from(waterSettings)
    .where(eq(waterSettings.userId, userId));
  if (settings && !settings.reminder) return false;
  const [recent] = await db
    .select({ day: waterLogs.day })
    .from(waterLogs)
    .where(
      and(
        eq(waterLogs.userId, userId),
        gte(waterLogs.day, sql`(${day}::date - 7)`),
      ),
    )
    .orderBy(desc(waterLogs.day))
    .limit(1);
  if (!recent) return false;
  const plan = await getProgram(db, userId);
  if (!plan) return false;
  const training = plan.program.days.find((item) => item.weekday === weekday);
  const target = waterTarget(plan.profile.weightKg, training?.durationMin ?? 0);
  const { totalMl } = await waterDay(db, userId, day);
  return waterReminderDue(totalMl, target);
}
