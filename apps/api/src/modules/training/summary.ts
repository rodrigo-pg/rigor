import { sessionVolume } from "@rigor/domain";
import { and, eq } from "drizzle-orm";
import type { Db } from "../../platform/db";
import { AppError } from "../../platform/http";
import type { SummaryWriter } from "../../platform/openai";
import { getSession } from "./index";
import { summaries } from "./summary-schema";

export async function getWorkoutSummary(db: Db, userId: string, id: string) {
  const session = await getSession(db, userId, id);
  if (!session.completedAt)
    throw new AppError(
      409,
      "TRAINING_NOT_COMPLETE",
      "Conclua o treino antes de pedir um resumo.",
    );
  const [result] = await db
    .select()
    .from(summaries)
    .where(eq(summaries.sessionId, id));
  if (
    !result ||
    result.status === "failed" ||
    (result.status === "processing" &&
      Date.now() - result.createdAt.getTime() > 30_000)
  )
    return { status: "fallback" as const };
  if (result.status === "ready" && result.headline && result.body)
    return {
      status: "ready" as const,
      headline: result.headline,
      body: result.body,
    };
  return { status: "processing" as const };
}
export async function requestWorkoutSummary(
  db: Db,
  userId: string,
  id: string,
  write?: SummaryWriter,
) {
  const session = await getSession(db, userId, id);
  if (!session.completedAt)
    throw new AppError(
      409,
      "TRAINING_NOT_COMPLETE",
      "Conclua o treino antes de pedir um resumo.",
    );
  if (!write) return { status: "fallback" as const };
  const [claimed] = await db
    .insert(summaries)
    .values({ sessionId: id, status: "processing" })
    .onConflictDoNothing()
    .returning({ id: summaries.sessionId });
  if (!claimed) return getWorkoutSummary(db, userId, id);
  try {
    const result = await write({
      exerciseCount: new Set(session.entries.map((entry) => entry.exerciseId))
        .size,
      setCount: session.entries.length,
      volumeKg: sessionVolume(session),
    });
    await db
      .update(summaries)
      .set({ status: "ready", ...result })
      .where(
        and(eq(summaries.sessionId, id), eq(summaries.status, "processing")),
      );
    return { status: "ready" as const, ...result };
  } catch {
    await db
      .update(summaries)
      .set({ status: "failed" })
      .where(eq(summaries.sessionId, id));
    return { status: "fallback" as const };
  }
}
