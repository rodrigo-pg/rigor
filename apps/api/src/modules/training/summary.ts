import { sessionVolume } from "@rigor/domain";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { reserveAiCall, trackAiCall } from "../../platform/ai-usage";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import type { SummaryWriter } from "../../platform/openai";
import { enqueue } from "../../platform/work";

const jobType = "training.write_summary";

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
      Date.now() - result.createdAt.getTime() > 120_000)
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
  locale: "pt-BR" | "en" | "es" = "pt-BR",
) {
  const session = await getSession(db, userId, id);
  if (!session.completedAt)
    throw new AppError(
      409,
      "TRAINING_NOT_COMPLETE",
      "Conclua o treino antes de pedir um resumo.",
    );
  if (!write) return { status: "fallback" as const };
  await db.transaction(async (tx) => {
    const [claimed] = await tx
      .insert(summaries)
      .values({ sessionId: id, status: "processing", locale })
      .onConflictDoNothing()
      .returning({ id: summaries.sessionId });
    if (claimed) await enqueue(tx, { type: jobType, payload: { userId, id } });
  });
  return getWorkoutSummary(db, userId, id);
}

export function summaryJobs(write?: SummaryWriter, model?: string) {
  return new Map([
    [
      jobType,
      async (db: Tx, job: { payload: unknown }) => {
        const { userId, id } = z
          .object({ userId: z.uuid(), id: z.uuid() })
          .parse(job.payload);
        const [pending] = await db
          .select()
          .from(summaries)
          .where(
            and(
              eq(summaries.sessionId, id),
              eq(summaries.status, "processing"),
            ),
          )
          .for("update");
        if (!pending) return;
        try {
          if (!write || Date.now() - pending.createdAt.getTime() > 120_000)
            throw new Error("Summary unavailable");
          const session = await getSession(db, userId, id);
          const call = await reserveAiCall(
            db,
            userId,
            "workout_summary",
            model,
          );
          if (!call) throw new Error("Summary limit");
          const result = await trackAiCall(db, call, () =>
            write(
              {
                exerciseCount: new Set(
                  session.entries.map((entry) => entry.exerciseId),
                ).size,
                setCount: session.entries.length,
                volumeKg: sessionVolume(session),
              },
              pending.locale,
            ),
          );
          await db
            .update(summaries)
            .set({ status: "ready", ...result })
            .where(
              and(
                eq(summaries.sessionId, id),
                eq(summaries.status, "processing"),
              ),
            );
        } catch {
          await db
            .update(summaries)
            .set({ status: "failed" })
            .where(eq(summaries.sessionId, id));
        }
      },
    ],
  ]);
}
