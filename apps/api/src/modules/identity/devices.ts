import { and, desc, eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { devices } from "./schema";

export async function registerDevice(
  db: Db,
  userId: string,
  input: {
    token: string;
    platform: "ios" | "android";
    appVersion: string;
    timeZone: string;
    locale?: "pt-BR" | "en" | "es";
  },
) {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: input.timeZone });
  } catch {
    throw new AppError(400, "INVALID_TIMEZONE", "Fuso horário inválido.");
  }
  const values = { ...input, userId, lastSeenAt: new Date() };
  const [row] = await db
    .insert(devices)
    .values(values)
    .onConflictDoUpdate({ target: devices.token, set: values })
    .returning({ id: devices.id });
  return { id: row?.id ?? "" };
}
export async function removeDevice(db: Db, userId: string, id: string) {
  await db
    .delete(devices)
    .where(and(eq(devices.id, id), eq(devices.userId, userId)));
  return { ok: true as const };
}
export async function deviceTokens(db: Db | Tx, userId: string) {
  return db
    .select({ id: devices.id, token: devices.token, locale: devices.locale })
    .from(devices)
    .where(eq(devices.userId, userId));
}
export async function forgetDevices(db: Db | Tx, ids: string[]) {
  for (const id of ids) await db.delete(devices).where(eq(devices.id, id));
}
/** One time zone per user that has push enabled, for scheduling local-time reminders. */
export async function pushAudience(db: Db | Tx) {
  const rows = await db
    .selectDistinctOn([devices.userId], {
      userId: devices.userId,
      timeZone: devices.timeZone,
    })
    .from(devices)
    .orderBy(devices.userId, desc(devices.lastSeenAt));
  return rows;
}
