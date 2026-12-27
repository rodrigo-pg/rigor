import {
  type Supplement,
  type SupplementUnit,
  supplementLimits,
  supplementsDue,
  validSupplement,
} from "@rigor/domain/supplements";
import { and, count, eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { supplementLogs, supplements } from "./supplement-schema";

const list = (db: Db | Tx, userId: string) =>
  db
    .select()
    .from(supplements)
    .where(eq(supplements.userId, userId))
    .orderBy(supplements.createdAt);
/** The person's supplements and whether each was taken on `day`. */
export async function supplementDay(db: Db | Tx, userId: string, day: string) {
  const [items, logs] = await Promise.all([
    list(db, userId),
    db
      .select({ id: supplementLogs.supplementId })
      .from(supplementLogs)
      .where(
        and(eq(supplementLogs.userId, userId), eq(supplementLogs.day, day)),
      ),
  ]);
  const taken = new Set(logs.map((log) => log.id));
  return {
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      dose: item.dose,
      unit: item.unit,
      ...(item.reminderHour !== null
        ? { reminderHour: item.reminderHour }
        : {}),
      ...(item.catalogId ? { catalogId: item.catalogId } : {}),
      taken: taken.has(item.id),
    })),
  };
}
export async function addSupplement(
  db: Db,
  userId: string,
  item: Supplement,
  day: string,
) {
  if (!validSupplement(item))
    throw new AppError(400, "REQUEST_INVALID", "Suplemento inválido.");
  return db.transaction(async (tx) => {
    const [total] = await tx
      .select({ value: count() })
      .from(supplements)
      .where(eq(supplements.userId, userId));
    if ((total?.value ?? 0) >= supplementLimits.items)
      throw new AppError(
        422,
        "SUPPLEMENT_LIMIT",
        "Você já cadastrou o máximo de suplementos.",
      );
    await tx
      .insert(supplements)
      .values({
        id: item.id,
        userId,
        name: item.name.trim(),
        dose: item.dose,
        unit: item.unit,
        reminderHour: item.reminderHour ?? null,
        catalogId: item.catalogId ?? null,
      })
      .onConflictDoNothing();
    const [row] = await tx
      .select({ userId: supplements.userId })
      .from(supplements)
      .where(eq(supplements.id, item.id));
    if (row?.userId !== userId)
      throw new AppError(409, "SUPPLEMENT_ID_CONFLICT", "Registro duplicado.");
    return supplementDay(tx, userId, day);
  });
}
export async function removeSupplement(db: Db, userId: string, id: string) {
  const [removed] = await db
    .delete(supplements)
    .where(and(eq(supplements.id, id), eq(supplements.userId, userId)))
    .returning({ id: supplements.id });
  if (!removed)
    throw new AppError(
      404,
      "SUPPLEMENT_NOT_FOUND",
      "Suplemento não encontrado.",
    );
  return { id };
}
/** Edits name, dose, unit and reminder (null removes the reminder). */
export async function updateSupplement(
  db: Db,
  userId: string,
  id: string,
  input: {
    name: string;
    dose: number;
    unit: SupplementUnit;
    reminderHour: number | null;
  },
) {
  const item = {
    name: input.name.trim(),
    dose: input.dose,
    unit: input.unit,
    ...(input.reminderHour !== null
      ? { reminderHour: input.reminderHour }
      : {}),
  };
  if (!validSupplement(item))
    throw new AppError(
      422,
      "SUPPLEMENT_INVALID",
      "Confira o nome, a dose e o lembrete.",
    );
  const [updated] = await db
    .update(supplements)
    .set({ ...item, reminderHour: input.reminderHour })
    .where(and(eq(supplements.id, id), eq(supplements.userId, userId)))
    .returning({ id: supplements.id });
  if (!updated)
    throw new AppError(
      404,
      "SUPPLEMENT_NOT_FOUND",
      "Suplemento não encontrado.",
    );
  return { id };
}
/** Marks (or unmarks) a supplement as taken on a day. */
export async function markSupplement(
  db: Db,
  userId: string,
  id: string,
  day: string,
  taken: boolean,
) {
  const [owned] = await db
    .select({ id: supplements.id })
    .from(supplements)
    .where(and(eq(supplements.id, id), eq(supplements.userId, userId)));
  if (!owned)
    throw new AppError(
      404,
      "SUPPLEMENT_NOT_FOUND",
      "Suplemento não encontrado.",
    );
  if (taken)
    await db
      .insert(supplementLogs)
      .values({ supplementId: id, userId, day })
      .onConflictDoNothing();
  else
    await db
      .delete(supplementLogs)
      .where(
        and(eq(supplementLogs.supplementId, id), eq(supplementLogs.day, day)),
      );
  return supplementDay(db, userId, day);
}
export async function deleteSupplements(tx: Db | Tx, userId: string) {
  await tx.delete(supplements).where(eq(supplements.userId, userId));
}
export async function exportSupplements(db: Db | Tx, userId: string) {
  const [items, logs] = await Promise.all([
    list(db, userId),
    db
      .select({
        supplementId: supplementLogs.supplementId,
        day: supplementLogs.day,
      })
      .from(supplementLogs)
      .where(eq(supplementLogs.userId, userId)),
  ]);
  return {
    items: items.map(({ userId: _, ...item }) => item),
    taken: logs,
  };
}
/** Whether a supplement reminder is due now (any not taken at this hour). */
export async function supplementReminderNeeded(
  db: Db | Tx,
  userId: string,
  day: string,
  hour: number,
) {
  const { items } = await supplementDay(db, userId, day);
  const taken = new Set(items.filter((item) => item.taken).map((i) => i.id));
  return supplementsDue(items, taken, hour).length > 0;
}
