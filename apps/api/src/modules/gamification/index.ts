import { achievements } from "@rigor/domain/gamification";
import { count, eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { lockUser } from "../identity";
import { getProgram } from "../programming";
import { activityDays, exportSessions } from "../training";
import { challengeWins, streakLedger } from "./schema";

async function load(
  db: Db | Tx,
  userId: string,
  requestedZone: string,
  now: Date,
) {
  const [plan, history, rows, wins, days] = await Promise.all([
    getProgram(db, userId),
    exportSessions(db, userId),
    db.select().from(streakLedger).where(eq(streakLedger.userId, userId)),
    db
      .select({ total: count() })
      .from(challengeWins)
      .where(eq(challengeWins.userId, userId)),
    activityDays(db, userId),
  ]);
  const won = wins[0]?.total ?? 0;
  const ledger = rows[0];
  const zone = ledger?.zone ?? requestedZone;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: zone });
  } catch {
    throw new AppError(400, "INVALID_TIMEZONE", "Fuso horário inválido.");
  }
  const planned = plan?.profile.days.length ?? 3;
  const used = ledger?.redeemed ?? [];
  return {
    summary: achievements(history, planned, now, zone, used, won, days),
    zone,
    planned,
    used,
    history,
    won,
    days,
  };
}
export async function gamificationSummary(
  db: Db,
  userId: string,
  zone: string,
  now = new Date(),
) {
  return (await load(db, userId, zone, now)).summary;
}
export async function useProtection(
  db: Db,
  userId: string,
  zone: string,
  week: string,
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const state = await load(tx, userId, zone, now);
    if (state.used.includes(week)) return state.summary;
    if (state.summary.protection.eligibleWeek !== week)
      throw new AppError(
        409,
        "STREAK_FREEZE_INELIGIBLE",
        "Não há proteção disponível para essa semana.",
      );
    const redeemed = [...state.used, week];
    await tx
      .insert(streakLedger)
      .values({ userId, zone: state.zone, redeemed })
      .onConflictDoUpdate({ target: streakLedger.userId, set: { redeemed } });
    return achievements(
      state.history,
      state.planned,
      now,
      state.zone,
      redeemed,
      state.won,
      state.days,
    );
  });
}
export async function exportProtection(db: Db | Tx, userId: string) {
  const [row] = await db
    .select({ zone: streakLedger.zone, redeemed: streakLedger.redeemed })
    .from(streakLedger)
    .where(eq(streakLedger.userId, userId));
  return row ?? null;
}
/** Records a challenge win once per group; the XP is derived in the domain. */
export async function recordChallengeWin(
  tx: Tx,
  userId: string,
  groupId: string,
) {
  await tx
    .insert(challengeWins)
    .values({ userId, groupId })
    .onConflictDoNothing();
}
