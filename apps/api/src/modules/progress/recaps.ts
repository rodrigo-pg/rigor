import type { monthlyRecap } from "@rigor/domain/recap";
import { and, eq, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { users } from "../../platform/schema";
import { recaps } from "./recap-schema";

type Recap = ReturnType<typeof monthlyRecap>;

export async function hasGeneratedRecap(tx: Tx, userId: string, month: string) {
  const [row] = await tx
    .select({ month: recaps.month })
    .from(recaps)
    .where(and(eq(recaps.userId, userId), eq(recaps.month, `${month}-01`)))
    .limit(1);
  return Boolean(row);
}
export async function readRecap(
  db: Db,
  userId: string,
  month: string,
  timeZone: string,
) {
  const [row] = await db
    .select({ data: recaps.data })
    .from(recaps)
    .innerJoin(users, eq(users.id, recaps.userId))
    .where(
      and(
        eq(recaps.userId, userId),
        eq(recaps.month, `${month}-01`),
        eq(recaps.timeZone, timeZone),
        sql`${recaps.trainingVersion} is not distinct from ${users.trainingVersion}`,
      ),
    );
  return row?.data;
}

export async function saveRecap(
  tx: Tx,
  userId: string,
  month: string,
  timeZone: string,
  trainingVersion: string | null,
  data: Recap,
) {
  await tx
    .insert(recaps)
    .values({ userId, month: `${month}-01`, timeZone, trainingVersion, data })
    .onConflictDoUpdate({
      target: [recaps.userId, recaps.month, recaps.timeZone],
      set: { trainingVersion, data, createdAt: new Date() },
    });
}
